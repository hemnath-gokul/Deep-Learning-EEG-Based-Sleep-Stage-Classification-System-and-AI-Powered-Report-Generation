import { FaBrain } from "react-icons/fa";
import { SLEEP_STAGES } from "../utils/sleepStages";

const AuthLayout = ({ title, subtitle, children }) => {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 grid grid-cols-1 lg:grid-cols-12">
      {/* Brand & EEG visual panel */}
      <section className="relative lg:col-span-6 xl:col-span-7 overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950/60 to-slate-950 border-b lg:border-b-0 lg:border-r border-slate-800/80 px-6 py-10 sm:px-12 lg:px-16 flex flex-col justify-between">
        <div
          className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-indigo-600/15 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 right-0 w-96 h-96 rounded-full bg-violet-600/15 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/25">
            <FaBrain className="text-white text-lg" aria-hidden="true" />
          </span>
          <div>
            <p className="text-lg font-bold tracking-tight text-white">SleepSense AI</p>
            <p className="text-xs text-slate-400">CNN-LSTM Polysomnography Staging</p>
          </div>
        </div>

        <div className="relative z-10 my-10 lg:my-0 max-w-xl">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/25 text-indigo-300 text-xs font-medium mb-5">
            3-Second Epoch EEG Classification
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
            Turn raw EEG recordings into structured sleep insights.
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed">
            Upload .pt EEG trials to inspect live waveforms, classify Wake, N1, N2, N3, and REM
            epochs, and generate plain-language clinical sleep summaries.
          </p>

          {/* Stylized EEG waveform SVG */}
          <div className="mt-8 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 sm:p-5 backdrop-blur-sm">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-3">
              <span>Sample Hypnogram &amp; EEG Trace</span>
              <span className="font-mono text-indigo-300">1000 Hz · 3s epochs</span>
            </div>
            <svg
              viewBox="0 0 420 72"
              className="w-full h-16 text-indigo-400"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M0 36 Q12 10 24 36 T48 36 T72 36 Q84 6 96 36 T120 36 Q135 58 150 36 T180 36 Q192 14 204 36 T228 36 Q244 64 260 36 T292 36 Q304 12 316 36 T340 36 Q356 60 372 36 T404 36 L420 36"
                stroke="url(#eegGradient)"
                strokeWidth="2.25"
                strokeLinecap="round"
              />
              <defs>
                <linearGradient id="eegGradient" x1="0" y1="0" x2="420" y2="0" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#818cf8" />
                  <stop offset="0.5" stopColor="#34d399" />
                  <stop offset="1" stopColor="#a78bfa" />
                </linearGradient>
              </defs>
            </svg>
            <div className="mt-3 flex flex-wrap gap-2">
              {SLEEP_STAGES.map((stage) => (
                <span
                  key={stage.id}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-medium ${stage.badgeClass}`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: stage.color }}
                  />
                  {stage.key}
                </span>
              ))}
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500 hidden lg:block">
          SleepSense AI · Research &amp; Sleep Staging Workspace
        </p>
      </section>

      {/* Auth Form Panel */}
      <main className="lg:col-span-6 xl:col-span-5 flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/80 p-6 sm:p-8 shadow-2xl shadow-black/40">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-white tracking-tight">{title}</h2>
            <p className="mt-1.5 text-sm text-slate-400">{subtitle}</p>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
};

export default AuthLayout;
