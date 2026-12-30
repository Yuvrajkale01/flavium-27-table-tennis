import { useMemo, useState } from 'react';
import { ArrowRight, ZoomIn, ZoomOut } from 'lucide-react';
import type { EventDocument, GroupId, MatchRecord } from '../types/tournament';
import { MatchCard } from './MatchCard';

interface BracketTreeProps {
  eventDoc: EventDocument;
  highlightedMatchNumbers: Set<number>;
  highlightedName: string | null;
  onSelectMatch?: (matchNumber: number) => void;
}

type DesktopScope = 'ALL' | GroupId | 'KNOCKOUT';

interface PositionedNode {
  match: MatchRecord;
  colIndex: number;
  x: number;
  y: number;
}

interface ConnectorEdge {
  fromMatch: number;
  toMatch: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  highlighted: boolean;
}

const CARD_W = 224;
const CARD_H = 88;
const COL_GAP = 54;
const ROW_STEP = 104;
const PAD_X = 16;
const PAD_Y = 20;

export function BracketTree({
  eventDoc,
  highlightedMatchNumbers,
  highlightedName,
  onSelectMatch,
}: BracketTreeProps) {
  const [mobileRoundKey, setMobileRoundKey] = useState<string>(
    eventDoc.rounds[0]?.key || 'round1'
  );
  const [mobileGroupFilter, setMobileGroupFilter] = useState<'ALL' | GroupId | 'KNOCKOUT'>('ALL');
  const [desktopScope, setDesktopScope] = useState<DesktopScope>(
    eventDoc.id === 'singles' ? 'A' : 'ALL'
  );
  const [compactZoom, setCompactZoom] = useState(false);

  const roundIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    eventDoc.rounds.forEach((r, idx) => map.set(r.key, idx));
    return map;
  }, [eventDoc.rounds]);

  // Mobile active round matches
  const activeMobileRound = useMemo(
    () => eventDoc.rounds.find((r) => r.key === mobileRoundKey) || eventDoc.rounds[0],
    [eventDoc.rounds, mobileRoundKey]
  );

  const mobileMatches = useMemo(() => {
    if (!activeMobileRound) return [];
    return activeMobileRound.matchNumbers
      .map((num) => eventDoc.matches[String(num)])
      .filter((m): m is MatchRecord => Boolean(m))
      .filter((m) => mobileGroupFilter === 'ALL' || m.group === mobileGroupFilter);
  }, [activeMobileRound, eventDoc.matches, mobileGroupFilter]);

  // Desktop tree layout computation
  const desktopLayout = useMemo(() => {
    const matches = eventDoc.matches;
    const allRounds = eventDoc.rounds;

    // Choose root match(es) and visible rounds based on desktopScope
    let rootNumbers: number[] = [];
    let visibleRounds = allRounds;

    if (desktopScope === 'ALL') {
      const finalRound = allRounds[allRounds.length - 1];
      rootNumbers = finalRound.matchNumbers;
    } else if (desktopScope === 'KNOCKOUT') {
      const qfRound = allRounds.find((r) => r.key === 'quarterfinal');
      const finalRound = allRounds[allRounds.length - 1];
      rootNumbers = finalRound.matchNumbers;
      const startIdx = qfRound ? allRounds.indexOf(qfRound) : Math.max(0, allRounds.length - 3);
      visibleRounds = allRounds.slice(startIdx);
    } else {
      // Single Group A/B/C/D: root is that group's quarter-final match
      const qfRound = allRounds.find((r) => r.key === 'quarterfinal');
      const groupQf = qfRound?.matchNumbers.find(
        (num) => matches[String(num)]?.group === desktopScope
      );
      rootNumbers = groupQf ? [groupQf] : [];
      const qfIdx = qfRound ? allRounds.indexOf(qfRound) : allRounds.length - 1;
      visibleRounds = allRounds.slice(0, qfIdx + 1);
    }

    const visibleRoundKeySet = new Set(visibleRounds.map((r) => r.key));
    const colOfRoundKey = new Map<string, number>();
    visibleRounds.forEach((r, idx) => colOfRoundKey.set(r.key, idx));

    const yPositions = new Map<number, number>();
    const includedMatchNums = new Set<number>();
    let leafCursor = 0;

    function layoutSubtree(matchNum: number): number {
      const m = matches[String(matchNum)];
      if (!m || !visibleRoundKeySet.has(m.roundKey)) return 0;
      includedMatchNums.add(matchNum);

      const childNums: number[] = [];
      if (m.slotA.type === 'winner') {
        const left = matches[String(m.slotA.fromMatch)];
        if (left && visibleRoundKeySet.has(left.roundKey)) {
          childNums.push(left.matchNumber);
        }
      }
      if (m.slotB.type === 'winner') {
        const right = matches[String(m.slotB.fromMatch)];
        if (right && visibleRoundKeySet.has(right.roundKey)) {
          childNums.push(right.matchNumber);
        }
      }

      let y: number;
      if (childNums.length === 0) {
        y = PAD_Y + leafCursor * ROW_STEP;
        leafCursor += 1;
      } else if (childNums.length === 1) {
        y = layoutSubtree(childNums[0]);
      } else {
        const y1 = layoutSubtree(childNums[0]);
        const y2 = layoutSubtree(childNums[1]);
        y = (y1 + y2) / 2;
      }

      yPositions.set(matchNum, y);
      return y;
    }

    for (const rootNum of rootNumbers) {
      layoutSubtree(rootNum);
    }

    const nodes: PositionedNode[] = [];
    for (const num of includedMatchNums) {
      const m = matches[String(num)];
      const colIndex = colOfRoundKey.get(m.roundKey) ?? roundIndexMap.get(m.roundKey) ?? 0;
      nodes.push({
        match: m,
        colIndex,
        x: PAD_X + colIndex * (CARD_W + COL_GAP),
        y: yPositions.get(num) ?? PAD_Y,
      });
    }

    const nodeByNum = new Map(nodes.map((n) => [n.match.matchNumber, n]));
    const edges: ConnectorEdge[] = [];

    for (const node of nodes) {
      const m = node.match;
      for (const slot of [m.slotA, m.slotB]) {
        if (slot.type === 'winner') {
          const child = nodeByNum.get(slot.fromMatch);
          if (child) {
            edges.push({
              fromMatch: child.match.matchNumber,
              toMatch: m.matchNumber,
              x1: child.x + CARD_W,
              y1: child.y + CARD_H / 2,
              x2: node.x,
              y2: node.y + CARD_H / 2,
              highlighted:
                highlightedMatchNumbers.has(child.match.matchNumber) &&
                highlightedMatchNumbers.has(m.matchNumber),
            });
          }
        }
      }
    }

    const totalWidth = PAD_X * 2 + visibleRounds.length * CARD_W + Math.max(0, visibleRounds.length - 1) * COL_GAP;
    const totalHeight = Math.max(320, PAD_Y * 2 + Math.max(1, leafCursor) * ROW_STEP);

    return {
      visibleRounds,
      nodes,
      edges,
      totalWidth,
      totalHeight,
    };
  }, [eventDoc.matches, eventDoc.rounds, desktopScope, highlightedMatchNumbers, roundIndexMap]);

  return (
    <div className="space-y-4">
      {/* ================= MOBILE BRACKET (360px - 1023px): One Round at a Time with Tabs ================= */}
      <div className="lg:hidden space-y-3">
        {/* Round Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 no-scrollbar">
          {eventDoc.rounds.map((round) => {
            const active = round.key === activeMobileRound?.key;
            const liveInRound = round.matchNumbers.filter(
              (n) => eventDoc.matches[String(n)]?.status === 'live'
            ).length;
            const hasHighlight = round.matchNumbers.some((n) => highlightedMatchNumbers.has(n));

            return (
              <button
                key={round.key}
                type="button"
                onClick={() => setMobileRoundKey(round.key)}
                className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 border ${
                  active
                    ? 'bg-navy-900 text-gold-300 border-navy-900 shadow-sm'
                    : hasHighlight
                    ? 'bg-gold-100 text-navy-900 border-gold-400'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span>{round.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    active ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {round.matchNumbers.length}
                </span>
                {liveInRound > 0 && (
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-live-dot" />
                )}
              </button>
            );
          })}
        </div>

        {/* Mobile Group Filter Pills (when round has group matches) */}
        {activeMobileRound &&
          activeMobileRound.key !== 'semifinal' &&
          activeMobileRound.key !== 'final' && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(['ALL', 'A', 'B', 'C', 'D'] as const).map((grp) => (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setMobileGroupFilter(grp)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors shrink-0 ${
                    mobileGroupFilter === grp
                      ? 'bg-gold-500 text-navy-950'
                      : 'bg-white border border-slate-200 text-slate-600'
                  }`}
                >
                  {grp === 'ALL' ? 'All Groups' : `Group ${grp}`}
                </button>
              ))}
            </div>
          )}

        {/* Matches for Active Round */}
        <div className="space-y-3">
          {mobileMatches.length === 0 ? (
            <div className="rounded-xl bg-white border border-slate-200 p-6 text-center text-sm text-slate-500">
              No matches in this group for {activeMobileRound?.label}.
            </div>
          ) : (
            mobileMatches.map((match) => (
              <MatchCard
                key={match.matchNumber}
                match={match}
                isHighlighted={highlightedMatchNumbers.has(match.matchNumber)}
                highlightedName={highlightedName}
                onSelectMatch={onSelectMatch}
              />
            ))
          )}
        </div>

        {/* Jump to Next Round helper */}
        {activeMobileRound &&
          eventDoc.rounds.indexOf(activeMobileRound) < eventDoc.rounds.length - 1 && (
            <button
              type="button"
              onClick={() => {
                const nextIdx = eventDoc.rounds.indexOf(activeMobileRound) + 1;
                setMobileRoundKey(eventDoc.rounds[nextIdx].key);
              }}
              className="w-full py-2.5 rounded-xl bg-navy-900/5 hover:bg-navy-900/10 text-navy-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>
                Next: {eventDoc.rounds[eventDoc.rounds.indexOf(activeMobileRound) + 1].label}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
      </div>

      {/* ================= DESKTOP BRACKET (>= 1024px): Full Tree with SVG Connectors ================= */}
      <div className="hidden lg:block space-y-3">
        {/* Desktop Scope & Zoom Toolbar */}
        <div className="flex items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-2.5 shadow-xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mr-1">
              Bracket View:
            </span>
            {(
              [
                { id: 'ALL', label: `Full Draw (${eventDoc.totalMatches} matches)` },
                { id: 'A', label: 'Group A' },
                { id: 'B', label: 'Group B' },
                { id: 'C', label: 'Group C' },
                { id: 'D', label: 'Group D' },
                { id: 'KNOCKOUT', label: 'QF → Final' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDesktopScope(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  desktopScope === tab.id
                    ? 'bg-navy-900 text-gold-300 shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setCompactZoom((z) => !z)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            {compactZoom ? (
              <>
                <ZoomIn className="w-3.5 h-3.5" />
                <span>Normal Scale</span>
              </>
            ) : (
              <>
                <ZoomOut className="w-3.5 h-3.5" />
                <span>Fit More</span>
              </>
            )}
          </button>
        </div>

        {/* Scrollable Tree Canvas */}
        <div className="bracket-scroll overflow-x-auto rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50 to-white shadow-sm p-4">
          <div
            style={{
              width: desktopLayout.totalWidth * (compactZoom ? 0.82 : 1),
              height: (desktopLayout.totalHeight + 40) * (compactZoom ? 0.82 : 1),
            }}
            className="relative"
          >
            <div
              style={{
                width: desktopLayout.totalWidth,
                height: desktopLayout.totalHeight + 40,
                transform: compactZoom ? 'scale(0.82)' : 'scale(1)',
                transformOrigin: 'top left',
              }}
              className="relative"
            >
              {/* Column Round Headers */}
              {desktopLayout.visibleRounds.map((round, idx) => (
                <div
                  key={round.key}
                  style={{
                    left: PAD_X + idx * (CARD_W + COL_GAP),
                    width: CARD_W,
                  }}
                  className="absolute top-0 h-8 flex items-center justify-between px-3 rounded-lg bg-navy-900 text-white text-xs font-bold shadow-xs"
                >
                  <span className="truncate">{round.label}</span>
                  <span className="text-gold-300 text-[11px] font-mono">
                    {round.matchNumbers.length}
                  </span>
                </div>
              ))}

              {/* SVG Connector Lines */}
              <svg
                width={desktopLayout.totalWidth}
                height={desktopLayout.totalHeight}
                className="absolute left-0 top-10 pointer-events-none"
              >
                {desktopLayout.edges.map((edge) => {
                  const midX = edge.x1 + (edge.x2 - edge.x1) / 2;
                  const pathD = `M ${edge.x1} ${edge.y1} H ${midX} V ${edge.y2} H ${edge.x2}`;
                  return (
                    <path
                      key={`${edge.fromMatch}-${edge.toMatch}`}
                      d={pathD}
                      fill="none"
                      stroke={edge.highlighted ? '#C89B3C' : '#CBD5E1'}
                      strokeWidth={edge.highlighted ? 3 : 1.75}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  );
                })}
              </svg>

              {/* Positioned Match Nodes */}
              <div className="absolute left-0 top-10 w-full">
                {desktopLayout.nodes.map((node) => (
                  <div
                    key={node.match.matchNumber}
                    style={{
                      left: node.x,
                      top: node.y,
                      width: CARD_W,
                    }}
                    className="absolute"
                  >
                    <MatchCard
                      match={node.match}
                      compact
                      isHighlighted={highlightedMatchNumbers.has(node.match.matchNumber)}
                      highlightedName={highlightedName}
                      onSelectMatch={onSelectMatch}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
