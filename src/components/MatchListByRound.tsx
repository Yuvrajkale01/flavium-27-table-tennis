import { useState } from 'react';
import type { EventDocument, MatchRecord, MatchStatus } from '../types/tournament';
import { MatchCard } from './MatchCard';

interface MatchListByRoundProps {
  eventDoc: EventDocument;
  highlightedMatchNumbers: Set<number>;
  highlightedName: string | null;
  onSelectMatch?: (matchNumber: number) => void;
}

export function MatchListByRound({
  eventDoc,
  highlightedMatchNumbers,
  highlightedName,
  onSelectMatch,
}: MatchListByRoundProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | MatchStatus>('all');
  const [roundFilter, setRoundFilter] = useState<string>('all');

  const visibleRounds = eventDoc.rounds.filter(
    (r) => roundFilter === 'all' || r.key === roundFilter
  );

  return (
    <div className="space-y-5">
      {/* Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-3 shadow-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'live', label: 'Live' },
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'completed', label: 'Completed' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors shrink-0 ${
                statusFilter === f.id
                  ? f.id === 'live'
                    ? 'bg-rose-600 text-white'
                    : 'bg-navy-900 text-gold-300'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <select
          value={roundFilter}
          onChange={(e) => setRoundFilter(e.target.value)}
          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-navy-900 focus:outline-none focus:ring-2 focus:ring-gold-500"
        >
          <option value="all">All Rounds</option>
          {eventDoc.rounds.map((r) => (
            <option key={r.key} value={r.key}>
              {r.label} ({r.matchNumbers.length})
            </option>
          ))}
        </select>
      </div>

      {/* Round Sections */}
      {visibleRounds.map((round) => {
        const roundMatches = round.matchNumbers
          .map((n) => eventDoc.matches[String(n)])
          .filter((m): m is MatchRecord => Boolean(m))
          .filter((m) => statusFilter === 'all' || m.status === statusFilter);

        if (roundMatches.length === 0) return null;

        return (
          <section key={round.key} className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div className="flex items-center gap-2">
                <h3 className="font-display text-lg sm:text-xl font-extrabold text-navy-900 tracking-wide uppercase">
                  {round.label}
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-navy-900/10 text-navy-800 text-xs font-bold">
                  {roundMatches.length} {roundMatches.length === 1 ? 'match' : 'matches'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {roundMatches.map((match) => (
                <MatchCard
                  key={match.matchNumber}
                  match={match}
                  isHighlighted={highlightedMatchNumbers.has(match.matchNumber)}
                  highlightedName={highlightedName}
                  onSelectMatch={onSelectMatch}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
