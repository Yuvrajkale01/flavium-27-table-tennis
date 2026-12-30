import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import teamDrawRaw from '../data/teamDraw.json';
import singlesDrawRaw from '../data/singlesDraw.json';
import { db, isFirebaseConfigured } from '../lib/firebase';
import type { EventDocument, EventId } from '../types/tournament';

export const initialTeamDoc = teamDrawRaw as unknown as EventDocument;
export const initialSinglesDoc = singlesDrawRaw as unknown as EventDocument;

export interface TournamentEventsState {
  team: EventDocument;
  singles: EventDocument;
  teamExistsInDb: boolean;
  singlesExistsInDb: boolean;
  loading: boolean;
  isOffline: boolean;
  isFromCache: boolean;
  syncError: string | null;
  lastSyncedAt: string | null;
}

export function useTournamentEvents(): TournamentEventsState {
  const [team, setTeam] = useState<EventDocument>(initialTeamDoc);
  const [singles, setSingles] = useState<EventDocument>(initialSinglesDoc);
  const [teamExistsInDb, setTeamExistsInDb] = useState(false);
  const [singlesExistsInDb, setSinglesExistsInDb] = useState(false);
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [browserOffline, setBrowserOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [fromCacheMap, setFromCacheMap] = useState<Record<EventId, boolean>>({
    team: false,
    singles: false,
  });
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  useEffect(() => {
    const handleOnline = () => setBrowserOffline(false);
    const handleOffline = () => setBrowserOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !db) {
      setLoading(false);
      return;
    }

    let resolvedCount = 0;
    const markResolved = () => {
      resolvedCount += 1;
      if (resolvedCount >= 2) {
        setLoading(false);
      }
    };

    const unsubTeam = onSnapshot(
      doc(db, 'events', 'team'),
      { includeMetadataChanges: true },
      (snap) => {
        setFromCacheMap((prev) => ({ ...prev, team: snap.metadata.fromCache }));
        if (snap.exists()) {
          setTeam(snap.data() as EventDocument);
          setTeamExistsInDb(true);
        } else {
          setTeam(initialTeamDoc);
          setTeamExistsInDb(false);
        }
        setSyncError(null);
        setLastSyncedAt(new Date().toISOString());
        markResolved();
      },
      (err) => {
        setSyncError(err.message || 'Connection interrupted');
        setLoading(false);
      }
    );

    const unsubSingles = onSnapshot(
      doc(db, 'events', 'singles'),
      { includeMetadataChanges: true },
      (snap) => {
        setFromCacheMap((prev) => ({ ...prev, singles: snap.metadata.fromCache }));
        if (snap.exists()) {
          setSingles(snap.data() as EventDocument);
          setSinglesExistsInDb(true);
        } else {
          setSingles(initialSinglesDoc);
          setSinglesExistsInDb(false);
        }
        setSyncError(null);
        setLastSyncedAt(new Date().toISOString());
        markResolved();
      },
      (err) => {
        setSyncError(err.message || 'Connection interrupted');
        setLoading(false);
      }
    );

    return () => {
      unsubTeam();
      unsubSingles();
    };
  }, []);

  const isFromCache = fromCacheMap.team || fromCacheMap.singles;
  const isOffline = browserOffline || Boolean(syncError);

  return {
    team,
    singles,
    teamExistsInDb,
    singlesExistsInDb,
    loading,
    isOffline,
    isFromCache,
    syncError,
    lastSyncedAt,
  };
}
