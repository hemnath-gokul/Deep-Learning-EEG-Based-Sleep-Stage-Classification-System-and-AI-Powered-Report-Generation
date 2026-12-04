import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import moment from "moment";
import {
  FaCopy,
  FaExternalLinkAlt,
  FaEye,
  FaFileAlt,
  FaPlus,
  FaSearch,
  FaStar,
  FaTrash,
} from "react-icons/fa";
import { IoClose } from "react-icons/io5";
import Header from "../components/Header";
import { BACKEND_URL } from "../config/api";
import { getStoredUser } from "../utils/auth";

const getFileName = (filePath) => {
  if (!filePath) return "EEG Recording";
  const parts = filePath.split("/");
  return parts[parts.length - 1] || filePath;
};

const Files = () => {
  const userInfo = getStoredUser();
  const userID = userInfo?._id;

  const [allFiles, setAllFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [copiedModalReport, setCopiedModalReport] = useState(false);

  const fetchUserFiles = useCallback(async () => {
    if (!userID) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setErrorMessage("");
      const { data } = await axios.post(`${BACKEND_URL}/user/getUser`, {
        userID,
      });
      const files = data?.user?.files || [];
      setAllFiles([...files].reverse());
    } catch (error) {
      setErrorMessage(
        error.response?.data?.message ||
          "Could not load your saved reports. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [userID]);

  useEffect(() => {
    fetchUserFiles();
  }, [fetchUserFiles]);

  // Close report modal on Escape
  useEffect(() => {
    if (!selectedFile) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setSelectedFile(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedFile]);

  const handleDeleteFile = async (fileID) => {
    if (!userID) return;
    try {
      setDeletingId(fileID);
      await axios.post(`${BACKEND_URL}/files/delete`, {
        userId: userID,
        fileId: fileID,
      });
      setAllFiles((prev) => prev.filter((file) => file._id !== fileID));
      setConfirmDeleteId(null);
      if (selectedFile?._id === fileID) {
        setSelectedFile(null);
      }
    } catch (error) {
      setErrorMessage(
        error.response?.data?.message || "Failed to delete recording."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const openFile = (path) => {
    if (!path) return;
    const fullPath = path.startsWith("http")
      ? path
      : new URL(path, BACKEND_URL).toString();
    window.open(fullPath, "_blank", "noopener,noreferrer");
  };

  const handleCopyModalReport = async () => {
    if (!selectedFile?.report) return;
    try {
      await navigator.clipboard.writeText(selectedFile.report);
      setCopiedModalReport(true);
      setTimeout(() => setCopiedModalReport(false), 2000);
    } catch {
      setCopiedModalReport(false);
    }
  };

  const filteredFiles = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return allFiles;
    return allFiles.filter(
      (file) =>
        getFileName(file.path).toLowerCase().includes(query) ||
        (file.report || "").toLowerCase().includes(query)
    );
  }, [allFiles, searchQuery]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Page Header & Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Saved Sleep Reports
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-900 border border-slate-800 text-xs font-medium text-slate-300 tabular-nums">
                {allFiles.length}
              </span>
            </div>
            <p className="text-sm text-slate-400 mt-1">
              Review past EEG recordings, inspect AI-generated sleep summaries, or download raw{" "}
              <code className="text-slate-300">.pt</code> files.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <FaSearch
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-xs"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search filename or report..."
                aria-label="Search saved reports"
                className="w-full sm:w-64 rounded-xl border border-slate-800 bg-slate-900 pl-9 pr-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
            <Link
              to="/upload"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition-colors"
            >
              <FaPlus className="text-xs" aria-hidden="true" />
              New Analysis
            </Link>
          </div>
        </div>

        {/* Error Banner */}
        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-center justify-between gap-3"
          >
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={fetchUserFiles}
              className="px-3 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-xs font-semibold text-rose-100 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading Skeletons */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4 animate-pulse"
              >
                <div className="flex justify-between">
                  <div className="h-10 w-10 rounded-xl bg-slate-800" />
                  <div className="h-6 w-20 rounded-full bg-slate-800" />
                </div>
                <div className="h-4 w-3/4 rounded bg-slate-800" />
                <div className="h-12 w-full rounded bg-slate-800/80" />
                <div className="h-8 w-full rounded bg-slate-800" />
              </div>
            ))}
          </div>
        ) : filteredFiles.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto mb-4">
              <FaFileAlt className="text-indigo-400 text-lg" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-semibold text-white">
              {allFiles.length === 0
                ? "No saved sleep reports yet"
                : "No reports match your search"}
            </h2>
            <p className="text-sm text-slate-400 mt-1.5 max-w-md mx-auto">
              {allFiles.length === 0
                ? "Upload your first EEG .pt recording to classify sleep stages and save an AI sleep report."
                : "Try clearing your search filter to see all saved recordings."}
            </p>
            {allFiles.length === 0 && (
              <Link
                to="/upload"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white"
              >
                Analyze First Recording
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredFiles.map((file) => {
              const filename = getFileName(file.path);
              const isConfirming = confirmDeleteId === file._id;
              return (
                <article
                  key={file._id}
                  className="rounded-2xl border border-slate-800 bg-slate-900/75 hover:border-slate-700 p-5 flex flex-col justify-between gap-4 transition-colors shadow-lg shadow-black/20"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center shrink-0">
                          <FaFileAlt className="text-indigo-300" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <h2
                            className="text-sm font-semibold text-white truncate"
                            title={filename}
                          >
                            {filename}
                          </h2>
                          <p
                            className="text-xs text-slate-400"
                            title={moment(file.createdAt).format("LLL")}
                          >
                            {moment(file.createdAt).fromNow()}
                          </p>
                        </div>
                      </div>

                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/25 text-xs font-semibold text-amber-300 tabular-nums shrink-0">
                        <FaStar className="text-[10px]" aria-hidden="true" />
                        {file?.sleepRating ?? "N/A"}
                      </span>
                    </div>

                    <p className="text-xs text-slate-300/90 leading-relaxed line-clamp-3 min-h-[3.25rem]">
                      {file.report || "No sleep report text recorded."}
                    </p>
                  </div>

                  {/* Card Actions */}
                  <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                    {isConfirming ? (
                      <div className="w-full flex items-center justify-between gap-2">
                        <span className="text-xs text-rose-300 font-medium">
                          Delete report?
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === file._id}
                            onClick={() => handleDeleteFile(file._id)}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                          >
                            {deletingId === file._id ? "Deleting..." : "Confirm"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setCopiedModalReport(false);
                              setSelectedFile(file);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-xs font-medium text-indigo-200 cursor-pointer"
                          >
                            <FaEye aria-hidden="true" />
                            View Report
                          </button>
                          {(file.path?.startsWith("/") ||
                            file.path?.startsWith("http")) && (
                            <button
                              type="button"
                              onClick={() => openFile(file.path)}
                              aria-label={`Open ${filename}`}
                              title="Open or download raw .pt file"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-slate-600 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                            >
                              <FaExternalLinkAlt
                                className="text-[11px]"
                                aria-hidden="true"
                              />
                              File
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(file._id)}
                          aria-label={`Delete ${filename}`}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
                        >
                          <FaTrash className="text-xs" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Accessible Report Reader Modal */}
      {selectedFile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
          onClick={() => setSelectedFile(null)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
          >
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h2
                  id="report-modal-title"
                  className="text-lg font-semibold text-white truncate"
                >
                  Sleep Report — {getFileName(selectedFile.path)}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {moment(selectedFile.createdAt).format("MMM D, YYYY · h:mm A")} ·
                  Sleep Rating: {selectedFile.sleepRating ?? "N/A"}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyModalReport}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 hover:border-slate-600 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  <FaCopy aria-hidden="true" />
                  {copiedModalReport ? "Copied" : "Copy"}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedFile(null)}
                  aria-label="Close report modal"
                  className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                >
                  <IoClose size={20} />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto text-sm text-slate-200 leading-relaxed whitespace-pre-line">
              {selectedFile.report}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Files;
