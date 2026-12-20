import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  createPassageAdmin,
  deletePassageAdmin,
  deleteSingleResultAdmin,
  fetchAllPassagesAdmin,
  fetchAllUsersAdmin,
  fetchUserResultsAdmin,
  resetUserStatsAdmin,
  updatePassageAdmin,
} from '../services/adminService';
import {
  AdminUserSummary,
  DURATION_LABEL_MAP,
  MODE_LABEL_MAP,
  PassageMode,
  PracticePassage,
  StoredTestResult,
} from '../types/typing';

type AdminTab = 'overview' | 'users' | 'passages';

interface AdminPanelProps {
  adminUid: string;
  onBack: () => void;
  onPassagesChanged: (activePassages: PracticePassage[]) => void;
}

const PASSAGE_MODES: Array<{ id: PassageMode; label: string }> = [
  { id: 'easy', label: 'Easy Words' },
  { id: 'quotes', label: 'Quotes' },
  { id: 'symbols', label: 'Numbers & Symbols' },
  { id: 'code', label: 'Coding' },
];

function formatDate(ms: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(ms));
  } catch {
    return 'Recent';
  }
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

export const AdminPanel: React.FC<AdminPanelProps> = ({
  adminUid,
  onBack,
  onPassagesChanged,
}) => {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [passages, setPassages] = useState<PracticePassage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // Users search & inspection drawer/modal
  const [userSearch, setUserSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<AdminUserSummary | null>(null);
  const [selectedUserResults, setSelectedUserResults] = useState<StoredTestResult[]>([]);
  const [isLoadingUserResults, setIsLoadingUserResults] = useState(false);

  // Confirm dialogs (no window.confirm)
  const [confirmAction, setConfirmAction] = useState<
    | { kind: 'resetUser'; user: AdminUserSummary }
    | { kind: 'deletePassage'; passage: PracticePassage }
    | { kind: 'deleteResult'; uid: string; resultId: string }
    | null
  >(null);
  const [isConfirming, setIsConfirming] = useState(false);

  // Passage editor state
  const [editingPassageId, setEditingPassageId] = useState<string | null>(null);
  const [showPassageForm, setShowPassageForm] = useState(false);
  const [formMode, setFormMode] = useState<PassageMode>('quotes');
  const [formLabel, setFormLabel] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formActive, setFormActive] = useState(true);
  const [formError, setFormError] = useState('');
  const [isSavingPassage, setIsSavingPassage] = useState(false);

  const loadData = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) setIsRefreshing(true);
      else setIsLoading(true);
      setErrorMsg('');

      try {
        const [loadedUsers, loadedPassages] = await Promise.all([
          fetchAllUsersAdmin(),
          fetchAllPassagesAdmin(),
        ]);
        setUsers(loadedUsers);
        setPassages(loadedPassages);
        onPassagesChanged(loadedPassages.filter((p) => p.active));
      } catch (err) {
        console.error('Admin load error:', err);
        setErrorMsg('Could not load admin data. Ensure your verified admin account has access.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [onPassagesChanged],
  );

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const showNotice = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => {
      setStatusMsg((curr) => (curr === msg ? '' : curr));
    }, 3000);
  };

  // Derived real metrics
  const stats = useMemo(() => {
    const totalUsers = users.length;
    const totalTests = users.reduce((sum, u) => sum + u.totalTests, 0);
    const highestWpm = users.reduce((max, u) => Math.max(max, u.bestNetWpm), 0);
    const activeUsersWithTests = users.filter((u) => u.bestNetWpm > 0);
    const avgBestWpm =
      activeUsersWithTests.length > 0
        ? Math.round(
            activeUsersWithTests.reduce((sum, u) => sum + u.bestNetWpm, 0) /
              activeUsersWithTests.length,
          )
        : 0;
    const activePassagesCount = passages.filter((p) => p.active).length;

    return {
      totalUsers,
      totalTests,
      highestWpm,
      avgBestWpm,
      activePassagesCount,
    };
  }, [users, passages]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q),
    );
  }, [users, userSearch]);

  const topLeaderboard = useMemo(() => users.slice(0, 10), [users]);

  const handleInspectUser = async (target: AdminUserSummary) => {
    setSelectedUser(target);
    setSelectedUserResults([]);
    setIsLoadingUserResults(true);
    try {
      const results = await fetchUserResultsAdmin(target.uid);
      setSelectedUserResults(results);
    } catch (err) {
      console.error('Failed to load user results:', err);
      setErrorMsg('Could not load this user’s test history.');
    } finally {
      setIsLoadingUserResults(false);
    }
  };

  const openCreatePassageForm = () => {
    setEditingPassageId(null);
    setFormMode('quotes');
    setFormLabel('');
    setFormContent('');
    setFormActive(true);
    setFormError('');
    setShowPassageForm(true);
  };

  const openEditPassageForm = (p: PracticePassage) => {
    setEditingPassageId(p.id);
    setFormMode(p.mode);
    setFormLabel(p.label);
    setFormContent(p.content);
    setFormActive(p.active);
    setFormError('');
    setShowPassageForm(true);
  };

  const handleSavePassage = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanLabel = formLabel.trim();
    const cleanContent = formContent.replace(/\r\n/g, '\n');

    if (!cleanLabel) {
      setFormError('Label is required.');
      return;
    }
    if (cleanContent.trim().length < 10) {
      setFormError('Passage content must be at least 10 characters.');
      return;
    }

    setIsSavingPassage(true);
    try {
      if (editingPassageId) {
        await updatePassageAdmin({
          passageId: editingPassageId,
          mode: formMode,
          label: cleanLabel,
          content: cleanContent,
          active: formActive,
        });
        const nextList = passages.map((p) =>
          p.id === editingPassageId
            ? {
                ...p,
                mode: formMode,
                label: cleanLabel,
                content: cleanContent,
                active: formActive,
                updatedAtMs: Date.now(),
              }
            : p,
        );
        setPassages(nextList);
        onPassagesChanged(nextList.filter((p) => p.active));
        showNotice('Passage updated.');
      } else {
        const created = await createPassageAdmin({
          adminUid,
          mode: formMode,
          label: cleanLabel,
          content: cleanContent,
          active: formActive,
        });
        const nextList = [created, ...passages];
        setPassages(nextList);
        onPassagesChanged(nextList.filter((p) => p.active));
        showNotice('New passage published.');
      }
      setShowPassageForm(false);
      setEditingPassageId(null);
    } catch (err) {
      setFormError(
        err instanceof Error && err.message.length < 140
          ? err.message
          : 'Could not save passage.',
      );
    } finally {
      setIsSavingPassage(false);
    }
  };

  const handleTogglePassageActive = async (p: PracticePassage) => {
    try {
      const nextActive = !p.active;
      await updatePassageAdmin({
        passageId: p.id,
        mode: p.mode,
        label: p.label,
        content: p.content,
        active: nextActive,
      });
      const nextList = passages.map((item) =>
        item.id === p.id
          ? { ...item, active: nextActive, updatedAtMs: Date.now() }
          : item,
      );
      setPassages(nextList);
      onPassagesChanged(nextList.filter((item) => item.active));
      showNotice(nextActive ? 'Passage set to active.' : 'Passage moved to draft.');
    } catch {
      setErrorMsg('Could not update passage visibility.');
    }
  };

  const executeConfirmAction = async () => {
    if (!confirmAction) return;
    setIsConfirming(true);
    setErrorMsg('');

    try {
      if (confirmAction.kind === 'resetUser') {
        await resetUserStatsAdmin(confirmAction.user.uid);
        setUsers((prev) =>
          prev.map((u) =>
            u.uid === confirmAction.user.uid
              ? { ...u, bestNetWpm: 0, totalTests: 0, updatedAtMs: Date.now() }
              : u,
          ),
        );
        if (selectedUser?.uid === confirmAction.user.uid) {
          setSelectedUserResults([]);
          setSelectedUser((curr) =>
            curr ? { ...curr, bestNetWpm: 0, totalTests: 0 } : null,
          );
        }
        showNotice(`Reset stats for ${confirmAction.user.displayName}.`);
      } else if (confirmAction.kind === 'deletePassage') {
        await deletePassageAdmin(confirmAction.passage.id);
        const nextList = passages.filter((p) => p.id !== confirmAction.passage.id);
        setPassages(nextList);
        onPassagesChanged(nextList.filter((p) => p.active));
        showNotice('Passage deleted.');
      } else if (confirmAction.kind === 'deleteResult') {
        await deleteSingleResultAdmin(confirmAction.uid, confirmAction.resultId);
        setSelectedUserResults((prev) =>
          prev.filter((r) => r.id !== confirmAction.resultId),
        );
        showNotice('Result entry removed.');
      }
    } catch (err) {
      console.error('Admin action failed:', err);
      setErrorMsg('The requested action could not be completed.');
    } finally {
      setIsConfirming(false);
      setConfirmAction(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors mb-2 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Typing Test
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Admin Panel
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage registered users, leaderboard scores, and custom practice passages.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadData(true)}
          disabled={isRefreshing || isLoading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-[#2a3b55] bg-white dark:bg-[#121a27] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182233] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          Refresh Data
        </button>
      </div>

      {/* Inline Status / Error Feedback */}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-300/60 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/30 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-200 flex items-center justify-between gap-4"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            className="underline hover:no-underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-300/60 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-200"
        >
          {statusMsg}
        </div>
      )}

      {/* Segmented Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-[#223047] bg-white dark:bg-[#121a27]"
      >
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'users', label: `Users (${users.length})` },
            { id: 'passages', label: `Practice Passages (${passages.length})` },
          ] as Array<{ id: AdminTab; label: string }>
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#182233]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Loading Skeleton */}
      {isLoading ? (
        <div className="rounded-2xl border border-slate-200 dark:border-[#223047] bg-white dark:bg-[#121a27] p-6 space-y-4">
          <div className="h-5 w-48 rounded bg-slate-200 dark:bg-[#1c283b] animate-pulse" />
          <div className="h-4 w-full rounded bg-slate-200 dark:bg-[#1c283b] animate-pulse" />
          <div className="h-4 w-11/12 rounded bg-slate-200 dark:bg-[#1c283b] animate-pulse" />
          <div className="h-4 w-9/12 rounded bg-slate-200 dark:bg-[#1c283b] animate-pulse" />
        </div>
      ) : (
        <>
          {/* OVERVIEW TAB */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-[#223047] rounded-2xl border border-slate-200 dark:border-[#223047] bg-white dark:bg-[#121a27] overflow-hidden">
                <div className="px-5 py-4">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Registered Users
                  </div>
                  <div className="mt-1 font-mono-code tabular-nums text-3xl font-semibold text-slate-900 dark:text-white">
                    {stats.totalUsers}
                  </div>
                </div>
                <div className="px-5 py-4">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Total Completed Tests
                  </div>
                  <div className="mt-1 font-mono-code tabular-nums text-3xl font-semibold text-blue-600 dark:text-blue-400">
                    {stats.totalTests}
                  </div>
                </div>
                <div className="px-5 py-4">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Top Best WPM
                  </div>
                  <div className="mt-1 font-mono-code tabular-nums text-3xl font-semibold text-emerald-600 dark:text-emerald-400">
                    {stats.highestWpm}
                  </div>
                </div>
                <div className="px-5 py-4">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Active Cloud Passages
                  </div>
                  <div className="mt-1 font-mono-code tabular-nums text-3xl font-semibold text-slate-900 dark:text-white">
                    {stats.activePassagesCount}
                  </div>
                </div>
              </div>

              {/* Leaderboard Table */}
              <section className="rounded-2xl border border-slate-200 dark:border-[#223047] bg-white dark:bg-[#121a27] overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 dark:border-[#223047]">
                  <h2 className="text-base font-semibold font-display">
                    Leaderboard (Top 10)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Average best speed across active users: {stats.avgBestWpm} WPM
                  </p>
                </div>

                {topLeaderboard.length === 0 ? (
                  <div className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    No registered users yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto tf-scroll">
                    <table className="w-full text-sm border-collapse min-w-[560px]">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-[#223047] text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                          <th className="px-6 py-3 font-medium">Rank</th>
                          <th className="px-4 py-3 font-medium">User</th>
                          <th className="px-4 py-3 font-medium text-right">Best WPM</th>
                          <th className="px-4 py-3 font-medium text-right">Tests</th>
                          <th className="px-6 py-3 font-medium text-right">Last Active</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[#1b273a]">
                        {topLeaderboard.map((u, idx) => (
                          <tr
                            key={u.uid}
                            className="hover:bg-slate-50 dark:hover:bg-[#162031] transition-colors"
                          >
                            <td className="px-6 py-3 font-mono-code tabular-nums text-xs text-slate-500 dark:text-slate-400">
                              {idx + 1}
                            </td>
                            <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                              <button
                                type="button"
                                onClick={() => {
                                  setTab('users');
                                  void handleInspectUser(u);
                                }}
                                className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer text-left"
                              >
                                {u.displayName}
                              </button>
                            </td>
                            <td className="px-4 py-3 font-mono-code tabular-nums text-right font-semibold text-emerald-600 dark:text-emerald-400">
                              {u.bestNetWpm}
                            </td>
                            <td className="px-4 py-3 font-mono-code tabular-nums text-right text-slate-700 dark:text-slate-300">
                              {u.totalTests}
                            </td>
                            <td className="px-6 py-3 text-right text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                              {formatDate(u.updatedAtMs)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* USERS TAB */}
          {tab === 'users' && (
            <div className="space-y-4">
              <div className="relative max-w-sm">
                <Search
                  className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search by name or user ID…"
                  aria-label="Search users"
                  className="w-full rounded-xl border border-slate-200 dark:border-[#223047] bg-white dark:bg-[#121a27] pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>

              <section className="rounded-2xl border border-slate-200 dark:border-[#223047] bg-white dark:bg-[#121a27] overflow-hidden">
                {filteredUsers.length === 0 ? (
                  <div className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    No matching users found.
                  </div>
                ) : (
                  <div className="overflow-x-auto tf-scroll">
                    <table className="w-full text-sm border-collapse min-w-[680px]">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-[#223047] text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                          <th className="px-5 py-3 font-medium">User</th>
                          <th className="px-4 py-3 font-medium text-right">Best WPM</th>
                          <th className="px-4 py-3 font-medium text-right">Tests</th>
                          <th className="px-4 py-3 font-medium">Theme</th>
                          <th className="px-4 py-3 font-medium">Last Active</th>
                          <th className="px-5 py-3 font-medium text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[#1b273a]">
                        {filteredUsers.map((u) => (
                          <tr
                            key={u.uid}
                            className="hover:bg-slate-50 dark:hover:bg-[#162031] transition-colors"
                          >
                            <td className="px-5 py-3">
                              <div className="font-medium text-slate-900 dark:text-slate-100">
                                {u.displayName}
                              </div>
                              <div className="font-mono-code text-[11px] text-slate-500 dark:text-slate-400">
                                {u.uid.slice(0, 12)}…
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono-code tabular-nums text-right font-semibold text-emerald-600 dark:text-emerald-400">
                              {u.bestNetWpm}
                            </td>
                            <td className="px-4 py-3 font-mono-code tabular-nums text-right text-slate-700 dark:text-slate-300">
                              {u.totalTests}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 capitalize">
                              {u.preferredTheme}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                              {formatDateTime(u.updatedAtMs)}
                            </td>
                            <td className="px-5 py-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleInspectUser(u)}
                                  className="rounded-lg border border-slate-200 dark:border-[#2a3b55] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182233] transition-colors cursor-pointer"
                                >
                                  View History
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmAction({ kind: 'resetUser', user: u })}
                                  className="rounded-lg border border-slate-200 dark:border-[#2a3b55] px-2.5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                >
                                  Reset
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* PRACTICE PASSAGES TAB */}
          {tab === 'passages' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Active passages automatically appear alongside built-in texts in the typing test.
                </p>
                <button
                  type="button"
                  onClick={openCreatePassageForm}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add Passage
                </button>
              </div>

              {showPassageForm && (
                <form
                  onSubmit={handleSavePassage}
                  className="rounded-2xl border border-slate-200 dark:border-[#223047] bg-white dark:bg-[#121a27] p-5 space-y-4"
                  noValidate
                >
                  <div className="flex items-center justify-between gap-4">
                    <h2 className="text-base font-semibold font-display">
                      {editingPassageId ? 'Edit Passage' : 'New Practice Passage'}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowPassageForm(false)}
                      aria-label="Close form"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-[#182233] cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="passage-mode"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                      >
                        Practice Mode
                      </label>
                      <select
                        id="passage-mode"
                        value={formMode}
                        onChange={(e) => setFormMode(e.target.value as PassageMode)}
                        className="w-full rounded-lg border border-slate-300 dark:border-[#2a3b55] bg-slate-50 dark:bg-[#0b111b] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                      >
                        {PASSAGE_MODES.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="passage-label"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                      >
                        Title / Language Label
                      </label>
                      <input
                        id="passage-label"
                        type="text"
                        value={formLabel}
                        maxLength={60}
                        onChange={(e) => setFormLabel(e.target.value)}
                        placeholder="e.g., JavaScript, Focus Quote, Billing Math"
                        className="w-full rounded-lg border border-slate-300 dark:border-[#2a3b55] bg-slate-50 dark:bg-[#0b111b] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="passage-content"
                        className="text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        Plain-Text Content
                      </label>
                      <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {formContent.length} / 5,000
                      </span>
                    </div>
                    <textarea
                      id="passage-content"
                      rows={5}
                      maxLength={5000}
                      value={formContent}
                      onChange={(e) => setFormContent(e.target.value)}
                      placeholder="Write or paste typing practice text here. Indentation and line breaks are preserved."
                      className="w-full rounded-xl border border-slate-300 dark:border-[#2a3b55] bg-slate-50 dark:bg-[#0b111b] px-3.5 py-2.5 font-mono-code text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 resize-y"
                    />
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formActive}
                      onChange={(e) => setFormActive(e.target.checked)}
                      className="rounded border-slate-300 dark:border-[#2a3b55] text-blue-600 focus:ring-blue-500"
                    />
                    Publish immediately (visible to all users in this mode)
                  </label>

                  {formError && (
                    <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                      {formError}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowPassageForm(false)}
                      disabled={isSavingPassage}
                      className="rounded-lg border border-slate-300 dark:border-[#2a3b55] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182233] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingPassage}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      {isSavingPassage
                        ? 'Saving…'
                        : editingPassageId
                        ? 'Save Changes'
                        : 'Publish Passage'}
                    </button>
                  </div>
                </form>
              )}

              <section className="rounded-2xl border border-slate-200 dark:border-[#223047] bg-white dark:bg-[#121a27] overflow-hidden">
                {passages.length === 0 ? (
                  <div className="px-6 py-10 text-center">
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      No custom cloud passages yet
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Built-in texts are currently active. Add a passage above to expand any mode.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-[#1b273a]">
                    {passages.map((p) => (
                      <div
                        key={p.id}
                        className="px-5 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-[#162031]/70 transition-colors"
                      >
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                              {p.label}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{MODE_LABEL_MAP[p.mode]}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                p.active
                                  ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                                  : 'text-slate-500 dark:text-slate-400'
                              }
                            >
                              {p.active ? 'Active' : 'Draft'}
                            </span>
                          </div>
                          <p className="font-mono-code text-xs text-slate-600 dark:text-slate-300 line-clamp-2 whitespace-pre-wrap">
                            {p.content}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleTogglePassageActive(p)}
                            className="rounded-lg border border-slate-200 dark:border-[#2a3b55] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182233] transition-colors cursor-pointer"
                          >
                            {p.active ? 'Pause' : 'Publish'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditPassageForm(p)}
                            aria-label={`Edit ${p.label}`}
                            className="rounded-lg border border-slate-200 dark:border-[#2a3b55] p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#182233] transition-colors cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmAction({ kind: 'deletePassage', passage: p })}
                            aria-label={`Delete ${p.label}`}
                            className="rounded-lg border border-slate-200 dark:border-[#2a3b55] p-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}

      {/* Inspect User History Modal */}
      {selectedUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-user-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedUser(null);
          }}
        >
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-[#223047] bg-white dark:bg-[#121a27] overflow-hidden shadow-2xl max-h-[88vh] flex flex-col">
            <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-[#223047]">
              <div>
                <h3 id="inspect-user-title" className="text-lg font-semibold font-display">
                  {selectedUser.displayName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Best: {selectedUser.bestNetWpm} WPM
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  Total tests: {selectedUser.totalTests}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                aria-label="Close history modal"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-[#182233] cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-y-auto tf-scroll p-6">
              {isLoadingUserResults ? (
                <div className="space-y-3">
                  <div className="h-4 w-full rounded bg-slate-200 dark:bg-[#1c283b] animate-pulse" />
                  <div className="h-4 w-5/6 rounded bg-slate-200 dark:bg-[#1c283b] animate-pulse" />
                </div>
              ) : selectedUserResults.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-8">
                  No completed results stored for this user.
                </p>
              ) : (
                <div className="overflow-x-auto tf-scroll">
                  <table className="w-full text-sm border-collapse min-w-[520px]">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-[#223047] text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                        <th className="py-2.5 pr-3 font-medium">Date</th>
                        <th className="py-2.5 px-3 font-medium">Mode</th>
                        <th className="py-2.5 px-3 font-medium">Duration</th>
                        <th className="py-2.5 px-3 font-medium text-right">WPM</th>
                        <th className="py-2.5 px-3 font-medium text-right">Accuracy</th>
                        <th className="py-2.5 pl-3 font-medium text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#1b273a]">
                      {selectedUserResults.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2.5 pr-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                            {formatDateTime(r.completedAtMs)}
                          </td>
                          <td className="py-2.5 px-3 text-xs font-medium">
                            {MODE_LABEL_MAP[r.mode]}
                          </td>
                          <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {DURATION_LABEL_MAP[r.durationSeconds]}
                          </td>
                          <td className="py-2.5 px-3 font-mono-code text-right font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                            {r.netWpm}
                          </td>
                          <td className="py-2.5 px-3 font-mono-code text-right text-emerald-600 dark:text-emerald-400 tabular-nums">
                            {r.accuracy.toFixed(1)}%
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmAction({
                                  kind: 'deleteResult',
                                  uid: selectedUser.uid,
                                  resultId: r.id,
                                })
                              }
                              aria-label="Delete result"
                              className="rounded-lg p-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isConfirming) setConfirmAction(null);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#223047] bg-white dark:bg-[#121a27] p-6 shadow-2xl">
            <h3 className="text-lg font-semibold font-display">
              {confirmAction.kind === 'resetUser'
                ? 'Reset user stats?'
                : confirmAction.kind === 'deletePassage'
                ? 'Delete practice passage?'
                : 'Delete test result?'}
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {confirmAction.kind === 'resetUser'
                ? `This will delete all saved results for ${confirmAction.user.displayName} and reset their Best WPM and test count to 0.`
                : confirmAction.kind === 'deletePassage'
                ? `This will permanently remove "${confirmAction.passage.label}" from cloud practice passages.`
                : 'This will permanently remove this typing test record from the user’s history.'}
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                disabled={isConfirming}
                className="rounded-lg border border-slate-300 dark:border-[#2a3b55] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182233] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeConfirmAction}
                disabled={isConfirming}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-500 disabled:opacity-60 cursor-pointer"
              >
                {isConfirming ? 'Working…' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
