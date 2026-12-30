import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileDown, GitBranch, ListOrdered, X } from 'lucide-react';
import type { DrawEntry, EventDocument } from '../types/tournament';
import { traceParticipantPath } from '../lib/bracketLogic';
import { ChampionBanner } from '../components/ChampionBanner';
import { ParticipantSearch } from '../components/ParticipantSearch';
import { BracketTree } from '../components/BracketTree';
import { MatchListByRound } from '../components/MatchListByRound';
import { MatchCard } from '../components/MatchCard';

interface EventPageProps {
  eventDoc: EventDocument;
}

export function EventPage({ eventDoc }: EventPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<'bracket' | 'list'>('bracket');
  const [selectedEntry, setSelectedEntry] = useState<DrawEntry | null>(null);
  const [inspectedMatchNum, setInspectedMatchNum] = useState<number | null>(null);

  // Sync ?pos= query param if linked from Home quick search
  useEffect(() => {
    const posParam = searchParams.get('pos');
    if (posParam) {
      const posNum = Number(posParam);
      const found = eventDoc.entries.find((e) => e.pos === posNum) || null;
      setSelectedEntry(found);
    } else {
      setSelectedEntry(null);
    }
  }, [eventDoc.id, eventDoc.entries, searchParams]);

  const handleSelectEntry = (entry: DrawEntry | null) => {
    setSelectedEntry(entry);
    if (entry) {
      setSearchParams({ pos: String(entry.pos) });
    } else {
      setSearchParams({});
    }
  };

  const highlightedPath = useMemo(
    () => (selectedEntry ? traceParticipantPath(eventDoc, selectedEntry) : null),
    [eventDoc, selectedEntry]
  );

  const stats = useMemo(() => {
    const list = Object.values(eventDoc.matches);
    return {
      live: list.filter((m) => m.status === 'live').length,
      completed: list.filter((m) => m.status === 'completed').length,
      total: list.length,
    };
  }, [eventDoc.matches]);

  const inspectedMatch = inspectedMatchNum
    ? eventDoc.matches[String(inspectedMatchNum)] || null
    : null;

  return (
    <div className="space-y-6">
      {/* Event Header Card */}
      <section className="rounded-2xl bg-navy-900 text-white p-5 sm:p-6 border border-gold-500/35 shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-gold-400">
              <span>{eventDoc.categoryLabel}</span>
              <span>•</span>
              <span>
                {stats.completed}/{stats.total} Matches Completed
              </span>
              {stats.live > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px]">
                  {stats.live} LIVE
                </span>
              )}
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-wide">
              {eventDoc.title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">{eventDoc.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href={eventDoc.pdfUrl}
              download
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 text-xs font-extrabold transition-colors shadow-sm"
            >
              <FileDown className="w-4 h-4" />
              <span>Download Draw PDF</span>
            </a>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4 h-2 rounded-full bg-navy-950 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-gold-500 to-emerald-400 transition-all duration-500"
            style={{ width: `${Math.round((stats.completed / Math.max(1, stats.total)) * 100)}%` }}
          />
        </div>
      </section>

      {/* Champion Banner */}
      {eventDoc.champion && (
        <ChampionBanner champion={eventDoc.champion} eventTitle={eventDoc.categoryLabel} />
      )}

      {/* Seed Summary for Singles */}
      {eventDoc.seeds && eventDoc.seeds.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {eventDoc.seeds.map((s) => (
            <div
              key={s.group}
              className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 shadow-xs"
            >
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                <span className="text-navy-800">GROUP {s.group}</span>
                <span>Places {s.places}</span>
              </div>
              <div className="text-sm font-bold text-navy-900 mt-0.5 truncate">
                Seed: {s.seededPlayer}
              </div>
              <div className="text-[11px] text-slate-500">
                {s.players} players • {s.byes} byes
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Search + View Toggle */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
          <div className="flex-1">
            <ParticipantSearch
              eventDoc={eventDoc}
              selectedEntry={selectedEntry}
              onSelectEntry={handleSelectEntry}
            />
          </div>

          <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 shadow-xs self-start shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('bracket')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'bracket'
                  ? 'bg-navy-900 text-gold-300 shadow-xs'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <GitBranch className="w-4 h-4" />
              <span>Bracket Tree</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'list'
                  ? 'bg-navy-900 text-gold-300 shadow-xs'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <ListOrdered className="w-4 h-4" />
              <span>By Round</span>
            </button>
          </div>
        </div>

        {/* Main Bracket or List */}
        {viewMode === 'bracket' ? (
          <BracketTree
            eventDoc={eventDoc}
            highlightedMatchNumbers={highlightedPath?.matchNumbers ?? new Set()}
            highlightedName={highlightedPath?.entry.name ?? null}
            onSelectMatch={(num) => setInspectedMatchNum(num)}
          />
        ) : (
          <MatchListByRound
            eventDoc={eventDoc}
            highlightedMatchNumbers={highlightedPath?.matchNumbers ?? new Set()}
            highlightedName={highlightedPath?.entry.name ?? null}
            onSelectMatch={(num) => setInspectedMatchNum(num)}
          />
        )}
      </div>

      {/* Match Detail Modal */}
      {inspectedMatch && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setInspectedMatchNum(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-extrabold text-navy-900">
                Match #{inspectedMatch.matchNumber} Details
              </h3>
              <button
                type="button"
                onClick={() => setInspectedMatchNum(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-navy-900 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <MatchCard
              match={inspectedMatch}
              eventLabel={eventDoc.id === 'team' ? 'Team' : 'Singles'}
            />
            {inspectedMatch.updatedAt && (
              <p className="text-[11px] text-slate-400 text-right">
                Last updated: {new Date(inspectedMatch.updatedAt).toLocaleString()}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
