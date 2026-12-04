from collections import Counter
import io
import os

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
import google.generativeai as genai
import numpy as np
from pydantic import BaseModel
import pywt
import scipy.signal as signal
from sklearn.preprocessing import StandardScaler
import torch
import torch.nn as nn
from torch.utils.data import Dataset, DataLoader

try:
    from dotenv import load_dotenv
    load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))
    load_dotenv()
except ImportError:
    pass

# Bandpass filter using scipy
def bandpass_filter(data, lowcut=0.5, highcut=50, fs=1000, order=4):
    nyquist = 0.5 * fs
    low = lowcut / nyquist
    high = highcut / nyquist
    b, a = signal.butter(order, [low, high], btype='band')
    filtered_data = signal.lfilter(b, a, data, axis=-1)
    return filtered_data

# Fourier Transform Feature Extraction
def fourier_transform(data):
    # Apply FFT to the data and return the frequency spectrum
    return np.abs(np.fft.fft(data, axis=-1))

# Wavelet Transform Feature Extraction
def wavelet_transform(data, wavelet='cmor'):
    coeffs, _ = pywt.dwt(data, wavelet)
    return coeffs

# Normalization (Standardization)
def normalize_data(data):
    scaler = StandardScaler()
    return scaler.fit_transform(data.reshape(-1, data.shape[-1])).reshape(data.shape)

# Custom Dataset for EEG
class EEGDataset(Dataset):
    def __init__(self, samples, labels, transform=None):
        self.samples = samples
        self.labels = labels
        self.transform = transform

    def __len__(self):
        return len(self.samples)

    def __getitem__(self, idx):
        sample = self.samples[idx]
        label = self.labels[idx]
        if self.transform:
            sample = self.transform(sample)
        return sample, label
    
class CNN_LSTM(nn.Module):
    def __init__(self, input_channels=1, num_classes=2):
        super(CNN_LSTM, self).__init__()
        self.conv1 = nn.Conv1d(input_channels, 64, kernel_size=3, stride=1, padding=1)
        self.pool = nn.MaxPool1d(kernel_size=2, stride=2)
        self.lstm = nn.LSTM(64, 128, batch_first=True)
        self.fc1 = nn.Linear(128, 256)
        self.fc2 = nn.Linear(256, num_classes)

    def forward(self, x):
        x = self.pool(self.conv1(x))
        x = x.permute(0, 2, 1)
        x, _ = self.lstm(x)
        x = x[:, -1, :]  
        x = self.fc1(x)
        x = self.fc2(x)
        return x
    
torch.serialization.add_safe_globals([CNN_LSTM])

model_path = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "cnn_lstm_model_weights.pth",
)
model = CNN_LSTM(1, 5)
model.load_state_dict(
    torch.load(model_path, map_location=torch.device("cpu"), weights_only=True)
)
model.eval()

app = FastAPI()

raw_origins = os.getenv("ALLOWED_ORIGINS", "*").strip()
origins = (
    [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
    if raw_origins != "*"
    else ["*"]
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=origins != ["*"],
    allow_methods=["*"],  # Allows all HTTP methods
    allow_headers=["*"],  # Allows all headers
)


@app.get("/health")
async def health():
    return {"status": "ok"}


class EEGInput(BaseModel):
    file_path: str  # Path to EEG data file


def _run_prediction(eeg_data: dict, page: int, page_size: int):
    if page < 1 or page_size < 1:
        raise HTTPException(
            status_code=400, detail="page and page_size must be >= 1"
        )

    samples = eeg_data["samples"]  # Shape: trials x 3000 x 1
    labels = eeg_data["labels"]  # Shape: trials x 1

    # Ensure that the page size doesn't exceed the number of available trials
    num_trials = samples.shape[0]
    if page_size > num_trials:
        page_size = num_trials

    # Calculate the indices for slicing
    start_idx = (page - 1) * page_size
    end_idx = start_idx + page_size

    # Make sure we don't go out of bounds
    if start_idx >= num_trials:
        raise HTTPException(status_code=400, detail="Page number is too large")
    if end_idx > num_trials:
        end_idx = num_trials  # Cap end_idx to the total number of trials

    # Slice the samples and labels to return only the trials for this page
    page_samples = samples[start_idx:end_idx]
    page_labels = labels[start_idx:end_idx]

    # Apply filtering, feature extraction, and normalization
    page_samples = bandpass_filter(page_samples)
    page_samples = fourier_transform(page_samples)
    page_samples = normalize_data(page_samples)

    # Convert to DataLoader for inference
    dataset = EEGDataset(page_samples, page_labels)
    loader = DataLoader(dataset, batch_size=1, shuffle=False)

    # Run prediction for the batch
    page_predictions = []
    model.eval()
    with torch.no_grad():
        for sample, _ in loader:
            sample = sample.float().permute(0, 2, 1)
            output = model(sample)
            _, predicted = torch.max(output, 1)
            page_predictions.append(predicted.item())

    stage_labels = {
        0: "Wake",
        1: "N1",
        2: "N2",
        3: "N3",
        4: "REM",
    }
    page_predictions_labels = [stage_labels[p] for p in page_predictions]

    label_frequency = dict(Counter(page_predictions_labels))
    label_frequency = {
        key: (value * 3) / 60 for key, value in label_frequency.items()
    }

    current_labels = {
        "Wake": "1-2",
        "N1": "1-1.5",
        "N2": "1-1.5",
        "N3": "0.75-1.5",
        "REM": "1-2",
    }

    final_prediction_labels = [
        {"Label": p, "currentValue": current_labels[p]}
        for p in page_predictions_labels
    ]

    raw_page_samples = samples[start_idx:end_idx, :]
    if raw_page_samples.ndim == 3 and raw_page_samples.shape[-1] == 1:
        raw_page_samples = raw_page_samples.squeeze(-1)

    return {
        "predictions": page_predictions,
        "labeled_preds": final_prediction_labels,
        "label_frequency": label_frequency,
        "page": page,
        "page_size": page_size,
        "total_trials": num_trials,
        "samples": raw_page_samples.tolist(),
    }


@app.post("/predict")
async def predict(data: EEGInput, page: int = 1, page_size: int = 5000):
    try:
        file_path = os.path.normpath(data.file_path)
        if not os.path.isfile(file_path):
            raise HTTPException(
                status_code=404, detail=f"EEG file not found: {file_path}"
            )

        eeg_data = torch.load(file_path, weights_only=False)
        return _run_prediction(eeg_data, page, page_size)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/predict-upload")
async def predict_upload(
    file: UploadFile = File(...), page: int = 1, page_size: int = 5000
):
    try:
        contents = await file.read()
        if not contents:
            raise HTTPException(status_code=400, detail="Uploaded file is empty")

        eeg_data = torch.load(io.BytesIO(contents), weights_only=False)
        return _run_prediction(eeg_data, page, page_size)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


class SleepReportInput(BaseModel):
    predictions: list[int]


generation_config = {
    "temperature": 1,
    "top_p": 0.95,
    "top_k": 64,
    "max_output_tokens": 1024,
    "response_mime_type": "text/plain",
}


@app.post("/generate_sleep_report")
async def generate_sleep_report(data: SleepReportInput):
    try:
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        if not api_key or api_key == "your_gemini_api_key_here":
            raise HTTPException(
                status_code=503,
                detail="GEMINI_API_KEY is not configured.",
            )

        genai.configure(api_key=api_key)
        gen_model = genai.GenerativeModel(
            model_name="gemini-2.5-flash",
            generation_config=generation_config,
        )

        sleep_stage_map = {
            0: "Wake",
            1: "N1 (Light Sleep)",
            2: "N2 (Light Sleep)",
            3: "N3 (Deep Sleep)",
            4: "REM Sleep",
        }
        sleep_stages = [
            sleep_stage_map.get(pred, f"Unknown ({pred})")
            for pred in data.predictions
        ]

        time_based_sleep_stages = "\n".join(
            [
                f"Interval {i * 3}-{(i + 1) * 3} seconds: {stage}"
                for i, stage in enumerate(sleep_stages)
            ]
        )

        prompt = (
            "The following is a sequence of sleep stages recorded at 3-second intervals. "
            "Each prediction corresponds to a 3-second period of time. "
            "Generate a detailed sleep report based on the following sleep stages:\n\n"
            f"{time_based_sleep_stages}\n\n"
            "Don't use markdown and give respone in plain text only."
        )

        response = gen_model.generate_content(prompt)

        sleep_report = response.text.strip()

        return {"sleep_report": sleep_report}

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))