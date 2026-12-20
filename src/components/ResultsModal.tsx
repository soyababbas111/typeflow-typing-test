import React, { useEffect, useRef, useState } from 'react';
import { Award, Check, RefreshCw, RotateCcw, Share2, X } from 'lucide-react';
import {
  DURATION_LABEL_MAP,
  formatReadableDuration,
  MODE_LABEL_MAP,
  PerformanceRating,
  TestMetrics,
  TimerDuration,
  TypingMode,
} from '../types/typing';

interface ResultsModalProps {
  open: boolean;
  metrics: TestMetrics;
  mode: TypingMode;
  durationSeconds: TimerDuration;
  isNewBest: boolean;
  finishReason: 'time' | 'completed';
  onTryAgain: () => void;
  onNewTest: () => void;
  onClose: () => void;
}

const RATING_STYLES: Record<PerformanceRating, { color: string; desc: string }> = {
  Beginner: {
    color: 'text-slate-700 dark:text-slate-300 bg-slate-200/70 dark:bg-slate-800',
    desc: 'Steady foundation — keep focusing on accuracy first.',
  },
  Intermediate: {
    color: 'text-blue-700 dark:text-blue-300 bg-blue-500/12',
    desc: 'Solid rhythm with reliable pacing across sentences.',
  },
  Fast: {
    color: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/12',
    desc: 'Sharp fluency and strong keystroke control.',
  },
  Pro: {
    color: 'text-emerald-800 dark:text-emerald-200 bg-emerald-500/18',
    desc: 'Exceptional speed paired with disciplined accuracy.',
  },
};

export const ResultsModal: React.FC<ResultsModalProps> = ({
  open,
  metrics,
  mode,
  durationSeconds,
  isNewBest,
  finishReason,
  onTryAgain,
  onNewTest,
  onClose,
}) => {
  const [shareState, setShareState] = useState<'idle' | 'copied' | 'error'>('idle');
  const tryAgainBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      setShareState('idle');
      return;
    }
    const timer = window.setTimeout(() => {
      tryAgainBtnRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const ratingMeta = RATING_STYLES[metrics.rating];

  const handleShare = async () => {
    const summary = [
      'TypeFlow Typing Test Result',
      `Speed: ${metrics.netWpm} WPM (Gross: ${metrics.grossWpm} WPM | CPM: ${metrics.cpm})`,
      `Accuracy: ${metrics.accuracy.toFixed(1)}%`,
      `Mode: ${MODE_LABEL_MAP[mode]}`,
      `Duration: ${DURATION_LABEL_MAP[durationSeconds]} (Typed: ${formatReadableDuration(metrics.elapsedSeconds)})`,
      `Rating: ${metrics.rating}`,
    ].join('\n');

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(summary);
        setShareState('copied');
      } else {
        // Fallback for older browsers without async Clipboard API
        const textarea = document.createElement('textarea');
        textarea.value = summary;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        setShareState(ok ? 'copied' : 'error');
      }
    } catch {
      setShareState('error');
    }

    window.setTimeout(() => {
      setShareState('idle');
    }, 2600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="results-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-[#223047] bg-white dark:bg-[#121a27] text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b border-slate-200 dark:border-[#223047]">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {finishReason === 'completed' ? 'Passage completed' : 'Time elapsed'}
              <span aria-hidden="true" className="mx-1.5">·</span>
              {MODE_LABEL_MAP[mode]}
              <span aria-hidden="true" className="mx-1.5">·</span>
              {DURATION_LABEL_MAP[durationSeconds]}
            </p>
            <h2
              id="results-modal-title"
              className="mt-1 text-2xl font-semibold tracking-tight font-display"
            >
              Session Results
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close results"
            className="rounded-lg p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#182233] transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto tf-scroll p-6 space-y-6">
          {/* Primary headline readout */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pb-6 border-b border-slate-200 dark:border-[#223047]">
            <div className="flex items-baseline gap-8">
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Net WPM
                </div>
                <div className="font-mono-code tabular-nums text-5xl sm:text-6xl font-semibold tracking-tight text-blue-600 dark:text-blue-400">
                  {metrics.netWpm}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Accuracy
                </div>
                <div className="font-mono-code tabular-nums text-3xl sm:text-4xl font-semibold text-emerald-600 dark:text-emerald-400">
                  {metrics.accuracy.toFixed(1)}%
                </div>
              </div>
            </div>

            <div className="sm:text-right">
              <div className="flex sm:justify-end items-center gap-2">
                {isNewBest && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <Award className="h-3.5 w-3.5" aria-hidden="true" />
                    New best
                  </span>
                )}
                <span
                  className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs font-semibold ${ratingMeta.color}`}
                >
                  {metrics.rating}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 max-w-xs sm:ml-auto">
                {ratingMeta.desc}
              </p>
            </div>
          </div>

          {/* Detailed metric grid */}
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-5">
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Gross WPM</dt>
              <dd className="mt-1 font-mono-code tabular-nums text-xl font-semibold">
                {metrics.grossWpm}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">CPM</dt>
              <dd className="mt-1 font-mono-code tabular-nums text-xl font-semibold">
                {metrics.cpm}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Time typed</dt>
              <dd className="mt-1 font-mono-code tabular-nums text-xl font-semibold">
                {formatReadableDuration(metrics.elapsedSeconds)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Correct characters</dt>
              <dd className="mt-1 font-mono-code tabular-nums text-xl font-semibold text-emerald-600 dark:text-emerald-400">
                {metrics.correctChars}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Incorrect characters</dt>
              <dd className="mt-1 font-mono-code tabular-nums text-xl font-semibold text-rose-600 dark:text-rose-400">
                {metrics.incorrectChars}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Total keystrokes</dt>
              <dd className="mt-1 font-mono-code tabular-nums text-xl font-semibold">
                {metrics.totalKeystrokes}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Total errors</dt>
              <dd className="mt-1 font-mono-code tabular-nums text-xl font-semibold text-rose-600 dark:text-rose-400">
                {metrics.totalErrors}
              </dd>
            </div>
          </dl>

          {shareState === 'copied' && (
            <p
              role="status"
              aria-live="polite"
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400"
            >
              Result summary copied to clipboard.
            </p>
          )}
          {shareState === 'error' && (
            <p
              role="alert"
              className="text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              Could not copy automatically. Please check browser clipboard permissions.
            </p>
          )}
        </div>

        {/* Action bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 dark:border-[#223047] bg-slate-50 dark:bg-[#0f1622]">
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-[#2a3b55] bg-white dark:bg-[#182233] px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1f2c42] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {shareState === 'copied' ? (
              <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <Share2 className="h-4 w-4" aria-hidden="true" />
            )}
            {shareState === 'copied' ? 'Copied' : 'Share Result'}
          </button>

          <button
            ref={tryAgainBtnRef}
            type="button"
            onClick={onTryAgain}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-[#2a3b55] bg-white dark:bg-[#182233] px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1f2c42] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Try Again
          </button>

          <button
            type="button"
            onClick={onNewTest}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            New Test
          </button>
        </div>
      </div>
    </div>
  );
};
