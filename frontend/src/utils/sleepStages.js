export const SLEEP_STAGES = [
  {
    id: 0,
    key: "Wake",
    label: "Wake",
    description: "Alert or drowsy wakefulness",
    current: "1-2",
    color: "#f87171",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  },
  {
    id: 1,
    key: "N1",
    label: "N1 (Light)",
    description: "Transition into light sleep",
    current: "1-1.5",
    color: "#38bdf8",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  },
  {
    id: 2,
    key: "N2",
    label: "N2 (Light)",
    description: "Consolidated light sleep",
    current: "1-1.5",
    color: "#34d399",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  {
    id: 3,
    key: "N3",
    label: "N3 (Deep)",
    description: "Slow-wave restorative sleep",
    current: "0.75-1.5",
    color: "#a78bfa",
    badgeClass: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  },
  {
    id: 4,
    key: "REM",
    label: "REM",
    description: "Rapid eye movement dreaming",
    current: "1-2",
    color: "#fbbf24",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
];

export const getStageById = (id) =>
  SLEEP_STAGES.find((stage) => stage.id === id) || {
    id,
    key: "Unknown",
    label: "Unknown",
    description: "Unclassified epoch",
    current: "0",
    color: "#94a3b8",
    badgeClass: "bg-slate-500/15 text-slate-300 border-slate-500/30",
  };

export const getStageByKey = (key) =>
  SLEEP_STAGES.find((stage) => stage.key === key) || getStageById(-1);

export const formatEpochTime = (epochIndex, secondsPerEpoch = 3) => {
  const totalSeconds = epochIndex * secondsPerEpoch;
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
};

export const formatMinutes = (value) =>
  typeof value === "number" && !Number.isNaN(value) ? value.toFixed(2) : "0.00";
