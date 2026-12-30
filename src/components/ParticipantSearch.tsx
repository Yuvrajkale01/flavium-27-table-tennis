import { useMemo, useState } from 'react';
import { Search, X, Route, CheckCircle2, Radio, Clock } from 'lucide-react';
import type { DrawEntry, EventDocument } from '../types/tournament';
import { findMatchingEntries, traceParticipantPath } from '../lib/bracketLogic';

interface ParticipantSearchProps {
  eventDoc: EventDocument;
  selectedEntry: DrawEntry | null;
  onSelectEntry: (entry: DrawEntry | null) => void;
  placeholder?: string;
}

export function ParticipantSearch({
  eventDoc,
  selectedEntry,
  onSelectEntry,
  placeholder,
}: ParticipantSearchProps) {
  const [query, setQuery] = useState('');

  const matches = useMemo(
    () => findMatchingEntries(eventDoc.entries, query).slice(0, 8),
    [eventDoc.entries, query]
  );

  const pathInfo = useMemo(
    () => (selectedEntry ? traceParticipantPath(eventDoc, selectedEntry) : null),
    [eventDoc, selectedEntry]
  );

  const handleChoose = (entry: DrawEntry) => {
    onSelectEntry(entry);
    setQuery(entry.name);
  };

  const handleClear = () => {
    setQuery('');
    onSelectEntry(null);
  };

  return (
    <div className="space-y-3">
      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!e.target.value.trim()) onSelectEntry(null);
          }}
          placeholder={
            placeholder ||
            `Search ${eventDoc.id === 'team' ? 'class / team' : 'player'} name or draw #…`
          }
          className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-navy-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-gold-500 focus:border-gold-500 shadow-xs"
        />
        {(query || selectedEntry) && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-navy-900 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Suggestions dropdown when typing and not yet locked to exact entry */}
        {query.trim() && (!selectedEntry || selectedEntry.name !== query) && (
          <div className="absolute z-30 left-0 right-0 mt-1.5 rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden max-h-72 overflow-y-auto">
            {matches.length === 0 ? (
              <div className="px-4 py-3 text-sm text-slate-500">
                No {eventDoc.id === 'team' ? 'teams' : 'players'} found for &ldquo;{query}&rdquo;
              </div>
            ) : (
              matches.map((entry) => (
                <button
                  key={entry.pos}
                  type="button"
                  onClick={() => handleChoose(entry)}
                  className="w-full text-left px-4 py-2.5 hover:bg-gold-100/50 flex items-center justify-between gap-3 border-b border-slate-100 last:border-0 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex items-center justify-center min-w-[1.75rem] h-6 px-1.5 rounded bg-navy-900 text-gold-300 text-xs font-bold tabular-nums">
                      #{entry.pos}
                    </span>
                    <span className="text-sm font-semibold text-navy-900 truncate">
                      {entry.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                      Grp {entry.group}
                    </span>
                    {entry.bye && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-navy-900/10 text-navy-800">
                        BYE
                      </span>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Selected Participant Path Summary */}
      {pathInfo && (
        <div className="rounded-xl bg-navy-900 text-white p-4 border border-gold-500/50 shadow-md space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="px-2 py-0.5 rounded-md bg-gold-500 text-navy-950 text-xs font-extrabold tabular-nums">
                Draw #{pathInfo.entry.pos}
              </span>
              <h3 className="font-display text-lg sm:text-xl font-bold tracking-wide truncate">
                {pathInfo.entry.name}
              </h3>
              <span className="text-xs px-2 py-0.5 rounded bg-white/10 text-gold-300 font-semibold">
                Group {pathInfo.entry.group}
              </span>
              {pathInfo.entry.bye && (
                <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-semibold">
                  Round 1 BYE
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleClear}
              className="text-xs text-slate-300 hover:text-white underline"
            >
              Clear highlight
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs sm:text-sm text-gold-300 font-semibold">
            <Route className="w-4 h-4 shrink-0" />
            <span>Path to Final: {pathInfo.outcomeLabel}</span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {pathInfo.matches.map((m, idx) => {
              const isWinner = m.status === 'completed' && m.winnerName === pathInfo.entry.name;
              const isLost =
                m.status === 'completed' &&
                m.winnerName !== null &&
                m.winnerName !== pathInfo.entry.name &&
                (m.sideA === pathInfo.entry.name || m.sideB === pathInfo.entry.name);
              const isLive = m.status === 'live';

              return (
                <div key={m.matchNumber} className="flex items-center gap-1.5 shrink-0">
                  <div
                    className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 ${
                      isLive
                        ? 'bg-rose-600/25 border-rose-400 text-white'
                        : isWinner
                        ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                        : isLost
                        ? 'bg-slate-800 border-slate-600 text-slate-400 line-through'
                        : 'bg-white/10 border-white/15 text-slate-200'
                    }`}
                  >
                    {isLive ? (
                      <Radio className="w-3.5 h-3.5 text-rose-400" />
                    ) : isWinner ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Clock className="w-3 h-3 text-slate-400" />
                    )}
                    <span className="font-bold">M{m.matchNumber}</span>
                    <span className="text-[11px] opacity-85">{m.roundLabel}</span>
                  </div>
                  {idx < pathInfo.matches.length - 1 && (
                    <span className="text-gold-400/70 text-xs">→</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
