import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AiFillThunderbolt } from "react-icons/ai";
import {
  FaCheckCircle,
  FaChevronLeft,
  FaChevronRight,
  FaCloudUploadAlt,
  FaCopy,
  FaFileMedicalAlt,
  FaPause,
  FaPlay,
  FaStar,
  FaTimes,
} from "react-icons/fa";
import Header from "../components/Header";
import { BACKEND_URL, ML_API_URL } from "../config/api";
import { getStoredUser } from "../utils/auth";
import {
  SLEEP_STAGES,
  formatEpochTime,
  formatMinutes,
  getStageById,
} from "../utils/sleepStages";

const EPOCH_WINDOW_SIZE = 20;

const PIPELINE_STEPS = [
  { id: 1, label: "Upload .pt file" },
  { id: 2, label: "Classify EEG stages" },
  { id: 3, label: "Generate AI report" },
  { id: 4, label: "Save to library" },
];

const Upload = () => {
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [pipelineStep, setPipelineStep] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const [warningMessage, setWarningMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [samples, setSamples] = useState([]);
  const [predictionIds, setPredictionIds] = useState([]);
  const [labelFrequency, setLabelFrequency] = useState({});
  const [sleepRating, setSleepRating] = useState(null);
  const [sleepReport, setSleepReport] = useState("");
  const [copiedReport, setCopiedReport] = useState(false);

  const [activeEpochIndex, setActiveEpochIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [timelinePage, setTimelinePage] = useState(0);

  const userInfo = getStoredUser();
  const userID = userInfo?._id;

  const hasResults = predictionIds.length > 0;

  const handleFileSelect = (file) => {
    if (!file) return;
    setErrorMessage("");
    setWarningMessage("");
    setSuccessMessage("");
    setSelectedFile(file);
  };

  const handleFileChange = (event) => {
    if (event.target.files?.length > 0) {
      handleFileSelect(event.target.files[0]);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer.files?.length > 0) {
      handleFileSelect(event.dataTransfer.files[0]);
    }
  };

  const clearSelectedFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleUpload = async () => {
    if (!userID) {
      setErrorMessage("Your session has expired. Please sign in again.");
      return;
    }

    if (!selectedFile) {
      setErrorMessage("Please select an EEG .pt file before starting analysis.");
      return;
    }

    setErrorMessage("");
    setWarningMessage("");
    setSuccessMessage("");
    setCopiedReport(false);

    try {
      setIsUploading(true);
      setPipelineStep(1);

      const mlFormData = new FormData();
      mlFormData.append("file", selectedFile);

      const backendFormData = new FormData();
      backendFormData.append("file", selectedFile);

      setPipelineStep(2);
      const [predictResponse, uploadResult] = await Promise.all([
        axios.post(`${ML_API_URL}/predict-upload`, mlFormData, {
          headers: { "Content-Type": "multipart/form-data" },
        }),
        axios
          .post(`${BACKEND_URL}/upload`, backendFormData, {
            headers: { "Content-Type": "multipart/form-data" },
          })
          .catch(() => null),
      ]);
      const savedFilePath = uploadResult?.data?.url || selectedFile.name;

      const allPredictions = predictResponse?.data?.predictions || [];
      const computedSleepRating =
        allPredictions.length > 0
          ? allPredictions.reduce((acc, num) => acc + num, 0) /
              allPredictions.length +
            1
          : null;

      setSamples(predictResponse?.data?.samples || []);
      setPredictionIds(allPredictions);
      setLabelFrequency(predictResponse?.data?.label_frequency || {});
      setSleepRating(computedSleepRating);
      setActiveEpochIndex(0);
      setTimelinePage(0);
      setIsPlaying(true);

      setPipelineStep(3);
      let generatedReport = "";
      try {
        const reportResponse = await axios.post(
          `${ML_API_URL}/generate_sleep_report`,
          { predictions: allPredictions }
        );
        generatedReport = reportResponse?.data?.sleep_report || "";
        setSleepReport(generatedReport);
      } catch (reportError) {
        setSleepReport("");
        const detail =
          reportError.response?.data?.detail ||
          "Sleep report generation failed, so this run was not saved to your library.";
        setWarningMessage(detail);
        return;
      }

      setPipelineStep(4);
      await axios.post(`${BACKEND_URL}/files/create`, {
        userId: userID,
        path: savedFilePath,
        report: generatedReport,
        sleepRating:
          computedSleepRating !== null
            ? computedSleepRating.toFixed(2)
            : undefined,
      });

      setSuccessMessage(
        "Analysis complete and saved to your report library."
      );
    } catch (error) {
      const detail =
        error.response?.data?.detail ||
        error.response?.data?.message ||
        "Analysis failed. Verify that the file is a valid EEG .pt recording.";
      setErrorMessage(detail);
    } finally {
      setIsUploading(false);
      setPipelineStep(0);
    }
  };

  // Cycle sleep stage & stimulation current for the active epoch
  const handleCycleEpochStage = () => {
    setPredictionIds((prev) =>
      prev.map((stageId, idx) =>
        idx === activeEpochIndex ? (stageId + 1) % SLEEP_STAGES.length : stageId
      )
    );
  };

  // Auto-advance EEG epoch playback when playing
  useEffect(() => {
    if (!isPlaying || samples.length <= 1) return undefined;

    const interval = setInterval(() => {
      setActiveEpochIndex((prev) => {
        if (prev < samples.length - 1) {
          return prev + 1;
        }
        setIsPlaying(false);
        return prev;
      });
    }, 3000);

    return () => clearInterval(interval);
  }, [isPlaying, samples.length]);

  const activeWaveformData = useMemo(() => {
    if (samples.length === 0 || activeEpochIndex >= samples.length) return [];
    const currentSample = samples[activeEpochIndex] || [];
    return currentSample.map((value, idx) => ({
      sampleIdx: idx,
      value,
    }));
  }, [samples, activeEpochIndex]);

  const totalTimelinePages = Math.max(
    1,
    Math.ceil(predictionIds.length / EPOCH_WINDOW_SIZE)
  );

  const timelineChartData = useMemo(() => {
    const start = timelinePage * EPOCH_WINDOW_SIZE;
    const end = start + EPOCH_WINDOW_SIZE;
    return predictionIds.slice(start, end).map((stageId, offset) => {
      const epochIndex = start + offset;
      const stage = getStageById(stageId);
      return {
        epoch: `#${epochIndex + 1}`,
        time: formatEpochTime(epochIndex),
        stageKey: stage.key,
        stageLabel: stage.label,
        value: stageId + 1,
        color: stage.color,
      };
    });
  }, [predictionIds, timelinePage]);

  const activeStage = getStageById(predictionIds[activeEpochIndex]);
  const totalMinutes = (predictionIds.length * 3) / 60;

  const dominantStage = useMemo(() => {
    if (!predictionIds.length) return null;
    let bestKey = null;
    let bestVal = -1;
    for (const stage of SLEEP_STAGES) {
      const val = labelFrequency?.[stage.key] ?? 0;
      if (val > bestVal) {
        bestVal = val;
        bestKey = stage.key;
      }
    }
    return SLEEP_STAGES.find((s) => s.key === bestKey) || null;
  }, [labelFrequency, predictionIds.length]);

  const handleCopyReport = async () => {
    if (!sleepReport) return;
    try {
      await navigator.clipboard.writeText(sleepReport);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2000);
    } catch {
      setCopiedReport(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Top Upload & Pipeline Section */}
        <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-6 sm:p-8 shadow-xl shadow-black/20">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="max-w-xl space-y-2">
              <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/25 text-indigo-300 text-xs font-medium">
                EEG Sleep Staging Pipeline
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Analyze a Sleep Recording
              </h1>
              <p className="text-sm text-slate-400 leading-relaxed">
                Upload a PyTorch EEG trial file (<code className="text-slate-300">.pt</code>) to
                run 3-second epoch classification, inspect live signal playback, and generate an
                AI clinical sleep report.
              </p>
            </div>

            {/* Dropzone */}
            <div className="w-full lg:max-w-md space-y-3">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`relative rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                  isDragging
                    ? "border-indigo-400 bg-indigo-500/10"
                    : "border-slate-700 hover:border-slate-600 bg-slate-950/60"
                }`}
              >
                <input
                  ref={fileInputRef}
                  id="eeg-file-input"
                  type="file"
                  accept=".pt"
                  onChange={handleFileChange}
                  className="sr-only"
                />
                {!selectedFile ? (
                  <label
                    htmlFor="eeg-file-input"
                    className="flex flex-col items-center cursor-pointer"
                  >
                    <FaCloudUploadAlt className="text-3xl text-indigo-400 mb-2" aria-hidden="true" />
                    <span className="text-sm font-medium text-slate-200">
                      Click to choose a <span className="text-indigo-400">.pt</span> file or drag
                      &amp; drop
                    </span>
                    <span className="text-xs text-slate-500 mt-1">
                      PyTorch dictionary with samples &amp; labels tensors
                    </span>
                  </label>
                ) : (
                  <div className="flex items-center justify-between gap-3 text-left">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center shrink-0">
                        <FaFileMedicalAlt className="text-indigo-300" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">
                          {selectedFile.name}
                        </p>
                        <p className="text-xs text-slate-400">
                          {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={clearSelectedFile}
                      disabled={isUploading}
                      aria-label="Remove selected file"
                      className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                    >
                      <FaTimes />
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleUpload}
                disabled={isUploading || !selectedFile}
                className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                {isUploading ? "Analyzing Recording..." : "Upload & Analyze EEG"}
              </button>
            </div>
          </div>

          {/* Step-by-step progress */}
          {isUploading && (
            <div className="mt-6 pt-5 border-t border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {PIPELINE_STEPS.map((step) => {
                const isDone = pipelineStep > step.id;
                const isActive = pipelineStep === step.id;
                return (
                  <div
                    key={step.id}
                    className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs font-medium ${
                      isDone
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                        : isActive
                        ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-200 animate-pulse"
                        : "border-slate-800 bg-slate-950/60 text-slate-500"
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full border border-current flex items-center justify-center text-[11px] shrink-0">
                      {isDone ? "✓" : step.id}
                    </span>
                    <span className="truncate">{step.label}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Feedback Banners */}
          {errorMessage && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
            >
              {errorMessage}
            </div>
          )}
          {warningMessage && (
            <div
              role="status"
              className="mt-5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200"
            >
              {warningMessage}
            </div>
          )}
          {successMessage && (
            <div
              role="status"
              className="mt-5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200 flex flex-wrap items-center justify-between gap-3"
            >
              <span className="inline-flex items-center gap-2">
                <FaCheckCircle className="text-emerald-400 shrink-0" aria-hidden="true" />
                {successMessage}
              </span>
              <Link
                to="/files"
                className="font-semibold text-emerald-300 hover:text-emerald-200 underline underline-offset-4"
              >
                View in Saved Reports →
              </Link>
            </div>
          )}
        </section>

        {/* Empty State before first upload */}
        {!hasResults ? (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                step: "01",
                title: "Upload EEG Trial Data",
                body: "Select a .pt recording containing 3-second EEG trial segments sampled at 1000 Hz.",
              },
              {
                step: "02",
                title: "Inspect Live Waveforms",
                body: "Scrub through individual 3-second epochs, view stage transitions, and test stimulation cues.",
              },
              {
                step: "03",
                title: "Review AI Sleep Report",
                body: "Read the generated sleep summary right here or revisit it anytime under Saved Reports.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-6"
              >
                <span className="text-xs font-mono font-semibold text-indigo-400">
                  STEP {item.step}
                </span>
                <h2 className="mt-2 text-base font-semibold text-white">{item.title}</h2>
                <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">{item.body}</p>
              </div>
            ))}
          </section>
        ) : (
          <>
            {/* Summary Metrics Strip */}
            <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {/* Sleep Rating */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                <div className="flex items-center justify-between text-xs font-medium text-slate-400">
                  <span>Sleep Rating</span>
                  <FaStar className="text-amber-400" aria-hidden="true" />
                </div>
                <p className="mt-2 text-3xl font-bold text-white tabular-nums">
                  {sleepRating !== null ? sleepRating.toFixed(2) : "—"}
                  <span className="text-sm font-normal text-slate-500"> / 5.0</span>
                </p>
                <div className="mt-3 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-400"
                    style={{
                      width: `${Math.min(100, Math.max(0, ((sleepRating || 0) / 5) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              {/* Duration & Epochs */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                <p className="text-xs font-medium text-slate-400">Analyzed Duration</p>
                <p className="mt-2 text-3xl font-bold text-white tabular-nums">
                  {totalMinutes.toFixed(1)}
                  <span className="text-sm font-normal text-slate-400"> min</span>
                </p>
                <p className="mt-2 text-xs text-slate-400 tabular-nums">
                  {predictionIds.length} epochs · 3s per epoch
                </p>
              </div>

              {/* Dominant Stage */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                <p className="text-xs font-medium text-slate-400">Dominant Stage</p>
                {dominantStage ? (
                  <>
                    <div className="mt-2 flex items-center gap-2.5">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: dominantStage.color }}
                      />
                      <span className="text-2xl font-bold text-white">
                        {dominantStage.label}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-400">
                      {formatMinutes(labelFrequency?.[dominantStage.key])} min recorded
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-2xl font-bold text-slate-500">—</p>
                )}
              </div>

              {/* Active Epoch & Stimulation Cue */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-400">
                    Active Epoch ({activeEpochIndex + 1}/{predictionIds.length})
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${activeStage.badgeClass}`}
                  >
                    {activeStage.key}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCycleEpochStage}
                  title="Click to cycle stage & stimulation current for this epoch"
                  className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/35 px-3.5 py-2.5 text-sm font-semibold text-indigo-200 transition-colors cursor-pointer"
                >
                  <AiFillThunderbolt className="text-amber-400" aria-hidden="true" />
                  <span>{activeStage.current} mA</span>
                  <span className="text-xs font-normal text-indigo-300/80">(Cycle)</span>
                </button>
              </div>
            </section>

            {/* Live EEG Waveform Playback */}
            {samples.length > 0 && (
              <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-lg font-semibold text-white">
                        EEG Signal Waveform
                      </h2>
                      <span
                        className={`px-2.5 py-0.5 rounded-full border text-xs font-medium ${activeStage.badgeClass}`}
                      >
                        {activeStage.label}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 tabular-nums">
                      Epoch {activeEpochIndex + 1} of {samples.length} · Timestamp{" "}
                      {formatEpochTime(activeEpochIndex)} · 3000 samples
                    </p>
                  </div>

                  {/* Playback Controls */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setActiveEpochIndex((prev) => Math.max(0, prev - 1));
                      }}
                      disabled={activeEpochIndex === 0}
                      aria-label="Previous epoch"
                      className="p-2.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-300 hover:text-white hover:border-slate-600 disabled:opacity-40 cursor-pointer"
                    >
                      <FaChevronLeft className="text-xs" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!isPlaying && activeEpochIndex >= samples.length - 1) {
                          setActiveEpochIndex(0);
                        }
                        setIsPlaying((prev) => !prev);
                      }}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white cursor-pointer"
                    >
                      {isPlaying ? <FaPause /> : <FaPlay />}
                      {isPlaying ? "Pause" : "Play"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setActiveEpochIndex((prev) =>
                          Math.min(samples.length - 1, prev + 1)
                        );
                      }}
                      disabled={activeEpochIndex >= samples.length - 1}
                      aria-label="Next epoch"
                      className="p-2.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-300 hover:text-white hover:border-slate-600 disabled:opacity-40 cursor-pointer"
                    >
                      <FaChevronRight className="text-xs" />
                    </button>
                  </div>
                </div>

                {/* Epoch scrubber */}
                {samples.length > 1 && (
                  <div className="mb-4 flex items-center gap-3">
                    <label htmlFor="epoch-scrubber" className="text-xs text-slate-400 shrink-0">
                      Jump to epoch
                    </label>
                    <input
                      id="epoch-scrubber"
                      type="range"
                      min={0}
                      max={samples.length - 1}
                      value={activeEpochIndex}
                      onChange={(e) => {
                        setIsPlaying(false);
                        setActiveEpochIndex(Number(e.target.value));
                      }}
                      className="w-full accent-indigo-500 cursor-pointer"
                    />
                  </div>
                )}

                <div className="w-full h-64 sm:h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={activeWaveformData}>
                      <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                      <XAxis
                        dataKey="sampleIdx"
                        stroke="#64748b"
                        tick={{ fontSize: 11, fill: "#94a3b8" }}
                        label={{
                          value: "Sample Index (3s @ 1000 Hz)",
                          position: "insideBottom",
                          offset: -4,
                          fill: "#94a3b8",
                          fontSize: 11,
                        }}
                      />
                      <YAxis
                        stroke="#64748b"
                        tick={{ fontSize: 11, fill: "#94a3b8" }}
                        width={56}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          border: "1px solid #334155",
                          borderRadius: "8px",
                          color: "#f8fafc",
                          fontSize: "12px",
                        }}
                        labelFormatter={(val) => `Sample #${val}`}
                      />
                      <Line
                        type="monotone"
                        dataKey="value"
                        stroke={activeStage.color}
                        strokeWidth={1.75}
                        dot={false}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </section>
            )}

            {/* Hypnogram Timeline & Stage Breakdown */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-lg font-semibold text-white">
                      Epoch Stage Timeline
                    </h2>
                    <p className="text-xs text-slate-400">
                      Showing epochs {timelinePage * EPOCH_WINDOW_SIZE + 1}–
                      {Math.min(
                        (timelinePage + 1) * EPOCH_WINDOW_SIZE,
                        predictionIds.length
                      )}{" "}
                      of {predictionIds.length} (3-second intervals)
                    </p>
                  </div>
                  {totalTimelinePages > 1 && (
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setTimelinePage((p) => Math.max(0, p - 1))}
                        disabled={timelinePage === 0}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
                      >
                        Prev
                      </button>
                      <span className="text-slate-400 tabular-nums">
                        {timelinePage + 1} / {totalTimelinePages}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setTimelinePage((p) =>
                            Math.min(totalTimelinePages - 1, p + 1)
                          )
                        }
                        disabled={timelinePage >= totalTimelinePages - 1}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  )}
                </div>

                <div className="w-full h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={timelineChartData}
                      margin={{ top: 10, right: 10, left: -10, bottom: 5 }}
                    >
                      <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                      <XAxis
                        dataKey="time"
                        stroke="#64748b"
                        tick={{ fontSize: 11, fill: "#94a3b8" }}
                      />
                      <YAxis
                        domain={[0, 5]}
                        ticks={[1, 2, 3, 4, 5]}
                        tickFormatter={(val) => getStageById(val - 1).key}
                        stroke="#64748b"
                        tick={{ fontSize: 11, fill: "#94a3b8" }}
                      />
                      <Tooltip
                        cursor={{ fill: "rgba(148, 163, 184, 0.08)" }}
                        content={({ payload }) => {
                          if (!payload?.[0]) return null;
                          const item = payload[0].payload;
                          return (
                            <div className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 shadow-lg">
                              <p className="font-semibold">
                                Epoch {item.epoch} ({item.time})
                              </p>
                              <p className="text-slate-300 mt-0.5">
                                Stage: {item.stageLabel}
                              </p>
                            </div>
                          );
                        }}
                      />
                      <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                        {timelineChartData.map((entry, idx) => (
                          <Cell key={`cell-${idx}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-4 flex flex-wrap gap-3">
                  {SLEEP_STAGES.map((stage) => (
                    <div
                      key={stage.id}
                      className="inline-flex items-center gap-1.5 text-xs text-slate-300"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-sm"
                        style={{ backgroundColor: stage.color }}
                      />
                      <span>{stage.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Stage Durations Breakdown */}
              <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 sm:p-6">
                <h2 className="text-lg font-semibold text-white">
                  Stage Distribution
                </h2>
                <p className="text-xs text-slate-400 mt-0.5 mb-5">
                  Time spent in each sleep stage across this recording
                </p>

                <div className="space-y-4">
                  {SLEEP_STAGES.map((stage) => {
                    const mins = labelFrequency?.[stage.key] ?? 0;
                    const pct =
                      totalMinutes > 0 ? Math.min(100, (mins / totalMinutes) * 100) : 0;
                    return (
                      <div key={stage.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: stage.color }}
                            />
                            <span className="font-medium text-slate-200">
                              {stage.label}
                            </span>
                          </div>
                          <span className="text-xs text-slate-300 tabular-nums">
                            {formatMinutes(mins)} min ({pct.toFixed(0)}%)
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: stage.color,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* AI Sleep Report */}
            {sleepReport && (
              <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-lg font-semibold text-white">
                      AI Sleep Report
                    </h2>
                    <p className="text-xs text-slate-400">
                      Generated from 3-second epoch sequence
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyReport}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 hover:border-slate-600 px-3 py-1.5 text-xs font-medium text-slate-200 cursor-pointer"
                  >
                    <FaCopy aria-hidden="true" />
                    {copiedReport ? "Copied" : "Copy Report"}
                  </button>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:p-5 text-sm text-slate-200 leading-relaxed whitespace-pre-line max-h-96 overflow-y-auto">
                  {sleepReport}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default Upload;
