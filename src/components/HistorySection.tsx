import React, { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import {
  DURATION_LABEL_MAP,
  MODE_LABEL_MAP,
  StoredTestResult,
} from '../types/typing';

interface HistorySectionProps {
  history: StoredTestResult[];
  bestNetWpm: number;
  isSignedIn: boolean;
  isLoading: boolean;
  onClearHistory: () => Promise<void>;
}

function formatDateTime(ms: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return 'Recent';
  }
}

export const HistorySection: React.FC<HistorySectionProps> = ({
  history,
  bestNetWpm,
  isSignedIn,
  isLoading,
  onClearHistory,
}) => {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  const handleConfirmClear = async () => {
    setIsClearing(true);
    try {
      await onClearHistory();
    } finally {
      setIsClearing(false);
      setConfirmOpen(false);
    }
  };

  return (
    <section
      aria-labelledby="history-heading"
      className="rounded-2xl border border-slate-200 dark:border-[#223047] bg-white dark:bg-[#121a27] overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-[#223047]">
        <div>
          <h2 id="history-heading" className="text-base font-semibold font-display">
            Recent History
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Latest 10 results
            <span aria-hidden="true" className="mx-1.5">·</span>
            {isSignedIn ? 'Synced to your Google account' : 'Saved on this device'}
          </p>
        </div>

        <div className="flex items-center gap-5">
          <div className="text-right">
            <div className="text-xs text-slate-500 dark:text-slate-400">Best Score</div>
            <div className="font-mono-code tabular-nums text-lg font-semibold text-emerald-600 dark:text-emerald-400">
              {bestNetWpm} WPM
            </div>
          </div>

          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a3b55] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-500/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear History
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="px-6 py-8 space-y-3" aria-live="polite" aria-busy="true">
          <div className="h-4 w-full rounded bg-slate-200 dark:bg-[#1c283b] animate-pulse" />
          <div className="h-4 w-11/12 rounded bg-slate-200 dark:bg-[#1c283b] animate-pulse" />
          <div className="h-4 w-10/12 rounded bg-slate-200 dark:bg-[#1c283b] animate-pulse" />
        </div>
      ) : history.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No completed tests yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Start typing in the canvas above. Finished runs will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto tf-scroll">
          <table className="w-full text-sm border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#223047] text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="px-5 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Mode</th>
                <th className="px-4 py-3 font-medium">Duration</th>
                <th className="px-4 py-3 font-medium text-right">Net WPM</th>
                <th className="px-4 py-3 font-medium text-right">Gross WPM</th>
                <th className="px-4 py-3 font-medium text-right">CPM</th>
                <th className="px-4 py-3 font-medium text-right">Accuracy</th>
                <th className="px-5 py-3 font-medium text-right">Correct / Incorrect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1b273a]">
              {history.map((item) => (
                <tr
                  key={item.id}
                  className="hover:bg-slate-50 dark:hover:bg-[#162031] transition-colors"
                >
                  <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                    {formatDateTime(item.completedAtMs)}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    {MODE_LABEL_MAP[item.mode]}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                    {DURATION_LABEL_MAP[item.durationSeconds]}
                  </td>
                  <td className="px-4 py-3 font-mono-code text-right font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                    {item.netWpm}
                  </td>
                  <td className="px-4 py-3 font-mono-code text-right text-slate-700 dark:text-slate-300 tabular-nums">
                    {item.grossWpm}
                  </td>
                  <td className="px-4 py-3 font-mono-code text-right text-slate-700 dark:text-slate-300 tabular-nums">
                    {item.cpm}
                  </td>
                  <td className="px-4 py-3 font-mono-code text-right font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {item.accuracy.toFixed(1)}%
                  </td>
                  <td className="px-5 py-3 font-mono-code text-right text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                    <span className="text-emerald-600 dark:text-emerald-400">{item.correctChars}</span>
                    <span aria-hidden="true" className="mx-1">/</span>
                    <span className="text-rose-600 dark:text-rose-400">{item.incorrectChars}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Accessible Clear History Confirmation Modal */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-history-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isClearing) setConfirmOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#223047] bg-white dark:bg-[#121a27] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <h3 id="clear-history-title" className="text-lg font-semibold font-display">
                Clear typing history?
              </h3>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={isClearing}
                aria-label="Cancel"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-[#182233] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {isSignedIn
                ? 'This will permanently delete your saved typing results and reset your Best Score in your account.'
                : 'This will remove all locally saved typing results and reset your Best Score on this device.'}
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={isClearing}
                className="rounded-lg border border-slate-300 dark:border-[#2a3b55] px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182233] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmClear}
                disabled={isClearing}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {isClearing ? 'Clearing…' : 'Clear History'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
