import React, { useEffect, useState } from 'react';
import { Check, Pencil } from 'lucide-react';

interface CustomTextPanelProps {
  savedText: string;
  isEditing: boolean;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onUseCustomText: (text: string) => void;
}

export const CustomTextPanel: React.FC<CustomTextPanelProps> = ({
  savedText,
  isEditing,
  onStartEdit,
  onCancelEdit,
  onUseCustomText,
}) => {
  const [draft, setDraft] = useState(savedText);
  const [error, setError] = useState('');

  useEffect(() => {
    setDraft(savedText);
    setError('');
  }, [savedText, isEditing]);

  if (!isEditing && savedText.trim().length > 0) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-[#223047] bg-white dark:bg-[#121a27] px-4 py-3">
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Using your custom plain-text passage ({savedText.length} characters).
        </p>
        <button
          type="button"
          onClick={onStartEdit}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a3b55] px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182233] transition-colors cursor-pointer"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Edit or Replace Text
        </button>
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = draft.replace(/\r\n/g, '\n');
    if (normalized.trim().length === 0) {
      setError('Please enter or paste at least one character of text before starting.');
      return;
    }
    if (normalized.length > 10000) {
      setError('Custom text must be 10,000 characters or fewer.');
      return;
    }
    setError('');
    onUseCustomText(normalized);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 dark:border-[#223047] bg-white dark:bg-[#121a27] p-5 space-y-3"
      noValidate
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor="custom-practice-textarea"
          className="text-sm font-medium text-slate-900 dark:text-slate-100"
        >
          Custom Practice Text
        </label>
        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {draft.length} / 10,000 characters
        </span>
      </div>

      <textarea
        id="custom-practice-textarea"
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          if (error) setError('');
        }}
        rows={5}
        maxLength={10000}
        placeholder="Paste or type your own passage here. Spaces, punctuation, symbols, and line breaks are preserved safely as plain text."
        className="w-full rounded-xl border border-slate-300 dark:border-[#2a3b55] bg-slate-50 dark:bg-[#0b111b] px-4 py-3 font-mono-code text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 resize-y"
      />

      {error && (
        <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
        {savedText.trim().length > 0 && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="rounded-lg border border-slate-300 dark:border-[#2a3b55] px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#182233] transition-colors cursor-pointer"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 transition-colors cursor-pointer"
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          Use Custom Text
        </button>
      </div>
    </form>
  );
};
