import { Trophy, ArrowRight } from 'lucide-react';
import type { MatchRecord } from '../types/tournament';
import { getDisplaySide } from '../lib/bracketLogic';

interface MatchCardProps {
  match: MatchRecord;
  eventLabel?: string;
  compact?: boolean;
  isHighlighted?: boolean;
  highlightedName?: string | null;
  onSelectMatch?: (matchNumber: number) => void;
}

export function MatchCard({
  match,
  eventLabel,
  compact = false,
  isHighlighted = false,
  highlightedName = null,
  onSelectMatch,
}: MatchCardProps) {
  const sideAInfo = getDisplaySide(match, 'A');
  const sideBInfo = getDisplaySide(match, 'B');

  const isLive = match.status === 'live';
  const isCompleted = match.status === 'completed';

  const aWon = isCompleted && match.winner === 'A';
  const bWon = isCompleted && match.winner === 'B';

  const aMatchesSearch =
    highlightedName && sideAInfo.isResolved && sideAInfo.name === highlightedName;
  const bMatchesSearch =
    highlightedName && sideBInfo.isResolved && sideBInfo.name === highlightedName;

  const containerClasses = [
    'rounded-xl border transition-all duration-200 overflow-hidden bg-white',
    isLive
      ? 'border-rose-500 ring-2 ring-rose-500/25 shadow-md'
      : isHighlighted
      ? 'border-gold-500 ring-2 ring-gold-400/50 shadow-md bg-gold-100/25'
      : isCompleted
      ? 'border-slate-200 shadow-sm'
      : 'border-slate-200/90 shadow-xs',
    onSelectMatch ? 'cursor-pointer hover:border-navy-600' : '',
  ].join(' ');

  const renderRow = (
    info: ReturnType<typeof getDisplaySide>,
    score: string,
    won: boolean,
    isSearchedSide: boolean
  ) => (
    <div
      className={`flex items-center justify-between gap-2 ${
        compact ? 'px-2.5 py-1.5' : 'px-3.5 py-2.5'
      } ${
        won
          ? 'bg-emerald-50/90'
          : isSearchedSide
          ? 'bg-gold-100/70'
          : ''
      }`}
    >
      <div className="flex items-center gap-1.5 min-w-0">
        {info.pos !== null && (
          <span className="inline-flex items-center justify-center min-w-[1.35rem] h-5 px-1 rounded bg-slate-100 text-[10px] font-bold text-slate-600 tabular-nums shrink-0">
            {info.pos}
          </span>
        )}
        <span
          className={`truncate ${compact ? 'text-xs' : 'text-sm sm:text-[15px]'} ${
            !info.isResolved
              ? 'italic text-slate-400 font-normal'
              : won
              ? 'font-bold text-navy-900'
              : isSearchedSide
              ? 'font-bold text-navy-900 underline decoration-gold-500 decoration-2 underline-offset-2'
              : 'font-semibold text-slate-800'
          }`}
          title={info.name}
        >
          {info.name}
        </span>
        {won && <Trophy className="w-3.5 h-3.5 text-gold-600 shrink-0" />}
        {info.isByeEntry && !compact && (
          <span className="px-1.5 py-0.5 rounded bg-navy-900/10 text-navy-800 text-[10px] font-bold uppercase shrink-0">
            BYE
          </span>
        )}
      </div>

      <span
        className={`tabular-nums shrink-0 font-mono font-bold ${
          compact ? 'text-sm min-w-[1.25rem] text-right' : 'text-xl sm:text-2xl min-w-[1.75rem] text-right'
        } ${
          won
            ? 'text-emerald-700'
            : isLive
            ? 'text-rose-600'
            : score !== ''
            ? 'text-navy-900'
            : 'text-slate-300'
        }`}
      >
        {score !== '' ? score : isLive ? '0' : '–'}
      </span>
    </div>
  );

  return (
    <div
      className={containerClasses}
      onClick={onSelectMatch ? () => onSelectMatch(match.matchNumber) : undefined}
    >
      {/* Header Strip */}
      <div
        className={`flex items-center justify-between gap-2 border-b border-slate-100 ${
          compact ? 'px-2.5 py-1 bg-slate-50/80' : 'px-3.5 py-1.5 bg-slate-50'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-mono text-[11px] font-bold text-navy-800 bg-navy-900/10 px-1.5 py-0.5 rounded">
            M{match.matchNumber}
          </span>
          {eventLabel && (
            <span className="text-[11px] font-semibold text-gold-600 truncate">
              {eventLabel}
            </span>
          )}
          {!compact && (
            <span className="text-[11px] font-medium text-slate-500 truncate">
              {match.group === 'KNOCKOUT' ? match.roundLabel : `Grp ${match.group} • ${match.roundLabel}`}
            </span>
          )}
          {match.tableLabel && (
            <span className="text-[10px] font-semibold text-navy-700 bg-blue-50 px-1.5 py-0.5 rounded shrink-0">
              {match.tableLabel}
            </span>
          )}
        </div>

        {/* Status Badge */}
        {isLive ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold uppercase tracking-wider shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-live-dot" />
            LIVE
          </span>
        ) : isCompleted ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase tracking-wide shrink-0">
            Final
          </span>
        ) : (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-semibold uppercase tracking-wide shrink-0">
            Upcoming
          </span>
        )}
      </div>

      {/* Sides */}
      <div className="divide-y divide-slate-100">
        {renderRow(sideAInfo, match.scoreA, aWon, Boolean(aMatchesSearch))}
        {renderRow(sideBInfo, match.scoreB, bWon, Boolean(bMatchesSearch))}
      </div>

      {/* Footer (set details / advancement) */}
      {(!compact && (match.setsText || match.nextMatch)) || isHighlighted ? (
        <div className="px-3 py-1.5 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
          <span className="truncate font-mono">
            {match.setsText ? `Sets: ${match.setsText}` : isHighlighted ? 'Highlighted Path' : ''}
          </span>
          {match.nextMatch && (
            <span className="inline-flex items-center gap-0.5 text-navy-700 font-medium shrink-0">
              <span>To M{match.nextMatch}</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          )}
        </div>
      ) : null}
    </div>
  );
}
