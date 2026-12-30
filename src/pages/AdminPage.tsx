import { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  Check,
  Database,
  LogIn,
  LogOut,
  Minus,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import {
  auth,
  configuredAdminUid,
  db,
  googleProvider,
  isFirebaseConfigured,
} from '../lib/firebase';
import {
  applyMatchUpdate,
  getDependentMatchesToClear,
  getDisplaySide,
  mergeSeedNonDestructively,
} from '../lib/bracketLogic';
import { initialSinglesDoc, initialTeamDoc } from '../hooks/useTournamentEvents';
import type {
  DependentMatchWarning,
  EventDocument,
  EventId,
  MatchRecord,
  MatchSide,
  MatchStatus,
} from '../types/tournament';

interface AdminPageProps {
  team: EventDocument;
  singles: EventDocument;
  teamExistsInDb: boolean;
  singlesExistsInDb: boolean;
}

export function AdminPage({
  team,
  singles,
  teamExistsInDb,
  singlesExistsInDb,
}: AdminPageProps) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(isFirebaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeEvent, setActiveEvent] = useState<EventId>('team');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'ready' | 'live' | 'completed'>('all');

  const [selectedMatchNum, setSelectedMatchNum] = useState<number>(1);
  const [draftStatus, setDraftStatus] = useState<MatchStatus>('upcoming');
  const [draftScoreA, setDraftScoreA] = useState('');
  const [draftScoreB, setDraftScoreB] = useState('');
  const [draftSetsText, setDraftSetsText] = useState('');
  const [draftTableLabel, setDraftTableLabel] = useState('');
  const [draftWinner, setDraftWinner] = useState<MatchSide | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [dependentWarnings, setDependentWarnings] = useState<DependentMatchWarning[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [showResetBox, setShowResetBox] = useState(false);

  useEffect(() => {
    if (!auth) {
      setAuthLoading(false);
      return;
    }
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthLoading(false);
    });
  }, []);

  const currentDoc = activeEvent === 'team' ? team : singles;
  const currentExistsInDb = activeEvent === 'team' ? teamExistsInDb : singlesExistsInDb;

  const selectedMatch: MatchRecord | undefined = currentDoc.matches[String(selectedMatchNum)];

  // Load draft fields whenever selected match or active event changes
  useEffect(() => {
    if (!selectedMatch) return;
    setDraftStatus(selectedMatch.status);
    setDraftScoreA(selectedMatch.scoreA);
    setDraftScoreB(selectedMatch.scoreB);
    setDraftSetsText(selectedMatch.setsText);
    setDraftTableLabel(selectedMatch.tableLabel);
    setDraftWinner(selectedMatch.winner);
    setFeedback(null);
  }, [
    activeEvent,
    selectedMatchNum,
    selectedMatch?.status,
    selectedMatch?.scoreA,
    selectedMatch?.scoreB,
    selectedMatch?.setsText,
    selectedMatch?.tableLabel,
    selectedMatch?.winner,
  ]);

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^#|^m/, '');
    return Object.values(currentDoc.matches)
      .sort((a, b) => a.matchNumber - b.matchNumber)
      .filter((m) => {
        if (statusFilter === 'ready') {
          if (m.status === 'completed' || !m.sideA || !m.sideB) return false;
        } else if (statusFilter === 'live' && m.status !== 'live') {
          return false;
        } else if (statusFilter === 'completed' && m.status !== 'completed') {
          return false;
        }

        if (!q) return true;
        if (String(m.matchNumber) === q) return true;
        const a = getDisplaySide(m, 'A').name.toLowerCase();
        const b = getDisplaySide(m, 'B').name.toLowerCase();
        return (
          a.includes(q) ||
          b.includes(q) ||
          m.roundLabel.toLowerCase().includes(q) ||
          `group ${m.group.toLowerCase()}` === q
        );
      });
  }, [currentDoc.matches, searchQuery, statusFilter]);

  const handleSignIn = async () => {
    if (!auth || !googleProvider) return;
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setAuthError(msg);
    }
  };

  const handleSignOut = async () => {
    if (!auth) return;
    await signOut(auth);
  };

  const isAuthorizedAdmin =
    Boolean(user) && Boolean(configuredAdminUid) && user?.uid === configuredAdminUid;

  const handleSeedNonDestructive = async () => {
    if (!db || !user) return;
    setSaving(true);
    setFeedback(null);
    try {
      const results: string[] = [];
      for (const fresh of [initialTeamDoc, initialSinglesDoc]) {
        const ref = doc(db, 'events', fresh.id);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await setDoc(ref, {
            ...fresh,
            updatedAt: new Date().toISOString(),
            updatedBy: user.email || user.uid,
          });
          results.push(`${fresh.id}: seeded (${fresh.totalMatches} matches)`);
        } else {
          const existing = snap.data() as EventDocument;
          const merged = mergeSeedNonDestructively(existing, fresh);
          const missing = Object.keys(fresh.matches).filter((k) => !existing.matches?.[k]).length;
          if (missing > 0) {
            await setDoc(ref, merged.doc);
            results.push(`${fresh.id}: added ${missing} missing matches, kept ${merged.preservedMatches} results`);
          } else {
            results.push(`${fresh.id}: already seeded (${merged.preservedMatches} results preserved)`);
          }
        }
      }
      setFeedback({ type: 'ok', text: results.join(' • ') });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to seed Firestore.';
      setFeedback({ type: 'err', text: msg });
    } finally {
      setSaving(false);
    }
  };

  const bumpScore = (side: MatchSide, delta: number) => {
    const raw = side === 'A' ? draftScoreA : draftScoreB;
    const current = raw === '' ? 0 : Number(raw);
    const safeCurrent = Number.isFinite(current) ? current : 0;
    const next = Math.max(0, safeCurrent + delta);
    if (side === 'A') setDraftScoreA(String(next));
    else setDraftScoreB(String(next));
  };

  const handleReviewSave = () => {
    if (!selectedMatch) return;
    setFeedback(null);

    if (draftStatus === 'completed') {
      if (!selectedMatch.sideA || !selectedMatch.sideB) {
        setFeedback({
          type: 'err',
          text: 'Both sides must be decided before marking this match Completed.',
        });
        return;
      }
      if (draftWinner !== 'A' && draftWinner !== 'B') {
        setFeedback({
          type: 'err',
          text: 'Select the Winner (Side A or Side B) before saving a Completed match.',
        });
        return;
      }
    }

    const warnings = getDependentMatchesToClear(
      currentDoc.matches,
      selectedMatch.matchNumber,
      draftStatus,
      draftStatus === 'completed' ? draftWinner : null
    );
    setDependentWarnings(warnings);
    setConfirmOpen(true);
  };

  const handleConfirmSave = async () => {
    if (!db || !user || !selectedMatch) return;
    setSaving(true);
    setFeedback(null);
    try {
      const updatedDoc = applyMatchUpdate(currentDoc, {
        matchNumber: selectedMatch.matchNumber,
        status: draftStatus,
        scoreA: draftScoreA,
        scoreB: draftScoreB,
        setsText: draftSetsText,
        tableLabel: draftTableLabel,
        winner: draftStatus === 'completed' ? draftWinner : null,
        updatedBy: user.email || user.uid,
      });

      await setDoc(doc(db, 'events', currentDoc.id), updatedDoc);
      setConfirmOpen(false);
      setFeedback({
        type: 'ok',
        text: `Saved Match #${selectedMatch.matchNumber}${
          updatedDoc.matches[String(selectedMatch.matchNumber)].winnerName
            ? ` • ${updatedDoc.matches[String(selectedMatch.matchNumber)].winnerName} advanced!`
            : ''
        }`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save match update.';
      setFeedback({ type: 'err', text: msg });
      setConfirmOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleResetEvent = async () => {
    if (!db || !user || resetConfirmText !== 'RESET') return;
    setSaving(true);
    setFeedback(null);
    try {
      const fresh = activeEvent === 'team' ? initialTeamDoc : initialSinglesDoc;
      await setDoc(doc(db, 'events', fresh.id), {
        ...fresh,
        updatedAt: new Date().toISOString(),
        updatedBy: user.email || user.uid,
      });
      setResetConfirmText('');
      setShowResetBox(false);
      setFeedback({
        type: 'ok',
        text: `Reset ${fresh.id} draw back to initial clean state.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to reset draw.';
      setFeedback({ type: 'err', text: msg });
    } finally {
      setSaving(false);
    }
  };

  if (!isFirebaseConfigured) {
    return (
      <div className="max-w-2xl mx-auto rounded-2xl bg-white border border-amber-300 p-6 sm:p-8 shadow-sm space-y-4">
        <div className="flex items-center gap-3 text-amber-700">
          <AlertTriangle className="w-6 h-6 shrink-0" />
          <h1 className="font-display text-2xl font-extrabold uppercase">
            Firebase Not Configured Yet
          </h1>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">
          Add your Firebase Web Config and <code className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-xs">VITE_ADMIN_UID</code> to <code className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-xs">.env</code> (locally) and Vercel Environment Variables to enable Google Sign-In and live Firestore updates.
        </p>
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className="max-w-md mx-auto rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
        Checking authentication…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-lg text-center space-y-5">
        <img src="/logo.png" alt="FLAVIUM" className="w-20 h-20 mx-auto object-contain" />
        <div>
          <h1 className="font-display text-3xl font-extrabold text-navy-900 uppercase">
            Admin Score Console
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Sign in with your authorized Google account to update live scores and winners.
          </p>
        </div>

        {authError && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 text-left">
            {authError}
          </div>
        )}

        <button
          type="button"
          onClick={handleSignIn}
          className="w-full py-3 px-4 rounded-xl bg-navy-900 hover:bg-navy-800 text-gold-300 font-bold text-sm flex items-center justify-center gap-2 shadow-md transition-colors"
        >
          <LogIn className="w-4 h-4" />
          <span>Sign in with Google</span>
        </button>
      </div>
    );
  }

  if (!isAuthorizedAdmin) {
    return (
      <div className="max-w-lg mx-auto rounded-2xl bg-white border border-rose-300 p-6 sm:p-8 shadow-lg space-y-4">
        <div className="flex items-center gap-3 text-rose-700">
          <ShieldAlert className="w-7 h-7 shrink-0" />
          <h1 className="font-display text-2xl font-extrabold uppercase">
            Access Restricted
          </h1>
        </div>
        <p className="text-sm text-slate-600">
          Signed in as <strong>{user.email}</strong>, which is not authorized as the tournament admin. Firestore security rules reject writes from any other account.
        </p>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs font-mono text-slate-700 break-all">
          Your UID: <span className="font-bold select-all">{user.uid}</span>
        </div>
        {!configuredAdminUid && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3">
            Note: <code>VITE_ADMIN_UID</code> is currently empty. Set it to your UID in <code>.env</code>, <code>firestore.rules</code>, and Vercel Environment Variables.
          </p>
        )}
        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    );
  }

  const sideADisplay = selectedMatch ? getDisplaySide(selectedMatch, 'A') : null;
  const sideBDisplay = selectedMatch ? getDisplaySide(selectedMatch, 'B') : null;

  return (
    <div className="space-y-6">
      {/* Admin Top Bar */}
      <section className="rounded-2xl bg-navy-900 text-white p-4 sm:p-5 border border-gold-500/40 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-wide uppercase leading-none">
              Admin Score Console
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              Signed in as <span className="text-gold-300 font-semibold">{user.email}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={handleSeedNonDestructive}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 text-xs font-extrabold transition-colors disabled:opacity-50"
          >
            <Database className="w-4 h-4" />
            <span>
              {teamExistsInDb && singlesExistsInDb
                ? 'Verify / Sync Draws'
                : 'Seed Draws to Firestore'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowResetBox((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold border border-white/15"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Test Data</span>
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-rose-600/80 text-white text-xs font-semibold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </section>

      {/* Database Seed Warning if unseeded */}
      {(!teamExistsInDb || !singlesExistsInDb) && (
        <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-amber-900">
            <strong>Firestore draw not yet initialized:</strong>{' '}
            {!teamExistsInDb && 'Team '}
            {!teamExistsInDb && !singlesExistsInDb && '& '}
            {!singlesExistsInDb && 'Singles '}
            missing in Firestore. Click <strong>Seed Draws to Firestore</strong> above (safe &amp; non-destructive).
          </div>
        </div>
      )}

      {/* Optional Reset Test Results Panel */}
      {showResetBox && (
        <div className="rounded-2xl bg-rose-50 border border-rose-300 p-4 space-y-3">
          <div className="flex items-center gap-2 text-rose-800 text-sm font-bold">
            <AlertTriangle className="w-4 h-4" />
            <span>Reset {activeEvent.toUpperCase()} Results to Clean Draw</span>
          </div>
          <p className="text-xs text-rose-700">
            Use this only to wipe test results before the tournament starts. Type{' '}
            <code className="font-mono font-bold bg-rose-100 px-1">RESET</code> below to reset{' '}
            <strong>events/{activeEvent}</strong>.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={resetConfirmText}
              onChange={(e) => setResetConfirmText(e.target.value)}
              placeholder="Type RESET"
              className="px-3 py-1.5 rounded-lg border border-rose-300 bg-white text-xs font-mono"
            />
            <button
              type="button"
              disabled={resetConfirmText !== 'RESET' || saving}
              onClick={handleResetEvent}
              className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold disabled:opacity-40"
            >
              Confirm Reset {activeEvent.toUpperCase()}
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs sm:text-sm font-semibold border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
              : 'bg-rose-50 border-rose-300 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Event Switcher */}
      <div className="flex items-center gap-2">
        {(
          [
            { id: 'team', label: `Team Draw (21 matches)`, exists: teamExistsInDb },
            { id: 'singles', label: `Singles Draw (71 matches)`, exists: singlesExistsInDb },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setActiveEvent(tab.id);
              setSelectedMatchNum(1);
            }}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-all flex items-center gap-2 ${
              activeEvent === tab.id
                ? 'bg-navy-900 text-gold-300 border-navy-900 shadow-sm'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`w-2 h-2 rounded-full ${
                tab.exists ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
              title={tab.exists ? 'Synced in Firestore' : 'Not yet seeded'}
            />
          </button>
        ))}
      </div>

      {/* Main Split: Match Picker + Match Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Quick Match Finder */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-3.5 border-b border-slate-200 space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search match # (e.g. 15) or name…"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-gold-500"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'ready', label: 'Ready' },
                  { id: 'live', label: 'Live' },
                  { id: 'completed', label: 'Done' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                    statusFilter === f.id
                      ? 'bg-navy-900 text-gold-300'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[460px] overflow-y-auto divide-y divide-slate-100">
            {filteredMatches.map((m) => {
              const a = getDisplaySide(m, 'A');
              const b = getDisplaySide(m, 'B');
              const active = m.matchNumber === selectedMatchNum;
              return (
                <button
                  key={m.matchNumber}
                  type="button"
                  onClick={() => setSelectedMatchNum(m.matchNumber)}
                  className={`w-full text-left px-3.5 py-2.5 transition-colors flex items-center justify-between gap-2 ${
                    active ? 'bg-gold-100/70 border-l-4 border-gold-500' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-navy-900">
                        M{m.matchNumber}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {m.group === 'KNOCKOUT' ? m.roundLabel : `Grp ${m.group} • ${m.roundLabel}`}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-800 truncate">
                      <span className={!a.isResolved ? 'italic text-slate-400' : ''}>
                        {a.name}
                      </span>{' '}
                      <span className="text-slate-400 font-normal">vs</span>{' '}
                      <span className={!b.isResolved ? 'italic text-slate-400' : ''}>
                        {b.name}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                      m.status === 'live'
                        ? 'bg-rose-600 text-white'
                        : m.status === 'completed'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {m.status === 'completed' ? `${m.scoreA}-${m.scoreB}` : m.status}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Match Editor */}
        {selectedMatch && sideADisplay && sideBDisplay && (
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-gold-600">
                  {activeEvent.toUpperCase()} •{' '}
                  {selectedMatch.group === 'KNOCKOUT'
                    ? selectedMatch.roundLabel
                    : `Group ${selectedMatch.group} • ${selectedMatch.roundLabel}`}
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-navy-900">
                  Match #{selectedMatch.matchNumber}
                </h2>
              </div>
              {selectedMatch.nextMatch && (
                <span className="px-2.5 py-1 rounded-lg bg-navy-900/5 text-navy-800 text-xs font-semibold">
                  Winner advances → Match #{selectedMatch.nextMatch} (Slot {selectedMatch.nextSlot})
                </span>
              )}
            </div>

            {/* Status Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Match Status
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'upcoming', label: 'Upcoming' },
                    { id: 'live', label: 'Live Now' },
                    { id: 'completed', label: 'Completed' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setDraftStatus(st.id);
                      if (st.id !== 'completed') setDraftWinner(null);
                    }}
                    className={`py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-all ${
                      draftStatus === st.id
                        ? st.id === 'live'
                          ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                          : st.id === 'completed'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-navy-900 text-gold-300 border-navy-900 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Score Entry for Side A & Side B */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { side: 'A' as const, info: sideADisplay, val: draftScoreA, setter: setDraftScoreA },
                { side: 'B' as const, info: sideBDisplay, val: draftScoreB, setter: setDraftScoreB },
              ].map((item) => (
                <div
                  key={item.side}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase text-slate-400">
                      Side {item.side}
                    </span>
                    {item.info.pos && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-slate-200">
                        Pos #{item.info.pos}
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-sm font-bold truncate ${
                      item.info.isResolved ? 'text-navy-900' : 'italic text-slate-400'
                    }`}
                    title={item.info.name}
                  >
                    {item.info.name}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => bumpScore(item.side, -1)}
                      className="w-10 h-10 rounded-lg bg-white border border-slate-300 flex items-center justify-center text-navy-900 hover:bg-slate-100"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="text"
                      value={item.val}
                      onChange={(e) => item.setter(e.target.value)}
                      placeholder="0"
                      className="flex-1 min-w-0 text-center font-mono text-2xl font-extrabold py-1.5 rounded-lg border border-slate-300 bg-white text-navy-900"
                    />
                    <button
                      type="button"
                      onClick={() => bumpScore(item.side, 1)}
                      className="w-10 h-10 rounded-lg bg-navy-900 text-gold-300 flex items-center justify-center hover:bg-navy-800"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Optional Table & Set Scores */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500">
                  Table / Court (optional)
                </label>
                <input
                  type="text"
                  value={draftTableLabel}
                  onChange={(e) => setDraftTableLabel(e.target.value)}
                  placeholder="e.g. Table 1"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500">
                  Set / Rubber Details (optional)
                </label>
                <input
                  type="text"
                  value={draftSetsText}
                  onChange={(e) => setDraftSetsText(e.target.value)}
                  placeholder="e.g. 11-7, 9-11, 11-5"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                />
              </div>
            </div>

            {/* Winner Selection (strictly one of the two sides) */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Winner (auto-advances when Completed)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(['A', 'B'] as const).map((side) => {
                  const info = side === 'A' ? sideADisplay : sideBDisplay;
                  const disabled =
                    draftStatus !== 'completed' || !sideADisplay.isResolved || !sideBDisplay.isResolved;
                  const selected = draftStatus === 'completed' && draftWinner === side;
                  return (
                    <button
                      key={side}
                      type="button"
                      disabled={disabled}
                      onClick={() => setDraftWinner(side)}
                      className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                        selected
                          ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-400/40 text-navy-900'
                          : disabled
                          ? 'bg-slate-50 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed'
                          : 'bg-white border-slate-200 hover:border-navy-700 text-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                          Winner = Side {side}
                        </div>
                        <div className="text-sm font-bold truncate">{info.name}</div>
                      </div>
                      {selected ? (
                        <Trophy className="w-5 h-5 text-gold-600 shrink-0" />
                      ) : (
                        <Check className="w-4 h-4 text-slate-300 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
              {(!sideADisplay.isResolved || !sideBDisplay.isResolved) && (
                <p className="text-[11px] text-amber-700">
                  Both feeder matches must be completed before selecting a winner for Match #{selectedMatch.matchNumber}.
                </p>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                disabled={saving || !currentExistsInDb}
                onClick={handleReviewSave}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-navy-900 hover:bg-navy-800 text-gold-300 font-extrabold text-sm shadow-md disabled:opacity-40 transition-colors"
              >
                <Save className="w-4 h-4" />
                <span>Review &amp; Save Match #{selectedMatch.matchNumber}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Confirm Save Modal (with Dependent Result Warning) */}
      {confirmOpen && selectedMatch && (
        <div className="fixed inset-0 z-50 bg-navy-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <h3 className="font-display text-2xl font-extrabold text-navy-900">
              Confirm Match #{selectedMatch.matchNumber} Update
            </h3>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Status</span>
                <span className="font-bold uppercase text-navy-900">{draftStatus}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 truncate pr-2">
                  {sideADisplay?.name} vs {sideBDisplay?.name}
                </span>
                <span className="font-mono font-extrabold text-navy-900 shrink-0">
                  {draftScoreA || '0'} – {draftScoreB || '0'}
                </span>
              </div>
              {draftStatus === 'completed' && draftWinner && (
                <div className="flex justify-between pt-1 border-t border-slate-200">
                  <span className="text-slate-500">Advancing Winner</span>
                  <span className="font-bold text-emerald-700">
                    {draftWinner === 'A' ? sideADisplay?.name : sideBDisplay?.name}
                  </span>
                </div>
              )}
            </div>

            {dependentWarnings.length > 0 && (
              <div className="rounded-xl bg-amber-50 border-2 border-amber-400 p-4 space-y-2">
                <div className="flex items-center gap-2 text-amber-900 font-extrabold text-sm">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                  <span>Warning: Later Results Will Be Cleared</span>
                </div>
                <p className="text-xs text-amber-800">
                  Changing or clearing the winner of Match #{selectedMatch.matchNumber} invalidates these downstream match(es) that already have recorded data:
                </p>
                <ul className="space-y-1 text-xs font-semibold text-amber-950 list-disc pl-5">
                  {dependentWarnings.map((w) => (
                    <li key={w.matchNumber}>
                      Match #{w.matchNumber} ({w.roundLabel}) — currently {w.status}
                      {w.winnerName ? ` (Winner: ${w.winnerName})` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleConfirmSave}
                className={`px-5 py-2.5 rounded-xl text-xs font-extrabold text-white shadow-sm ${
                  dependentWarnings.length > 0
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {saving
                  ? 'Saving…'
                  : dependentWarnings.length > 0
                  ? 'Yes, Clear Dependent & Save'
                  : 'Confirm & Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
