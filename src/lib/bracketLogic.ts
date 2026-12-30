import type {
  DependentMatchWarning,
  DrawEntry,
  EventDocument,
  MatchRecord,
  MatchSide,
  MatchStatus,
  MatchUpdateInput,
  SlotSource,
} from '../types/tournament';

export function describeSlot(slot: SlotSource): string {
  if (slot.type === 'entry') {
    return slot.name;
  }
  return `Winner of Match #${slot.fromMatch}`;
}

export function getDisplaySide(match: MatchRecord, side: MatchSide): {
  name: string;
  isResolved: boolean;
  isByeEntry: boolean;
  pos: number | null;
} {
  const slot = side === 'A' ? match.slotA : match.slotB;
  const resolved = side === 'A' ? match.sideA : match.sideB;
  if (resolved) {
    return {
      name: resolved,
      isResolved: true,
      isByeEntry: slot.type === 'entry' ? slot.bye : false,
      pos: slot.type === 'entry' ? slot.pos : null,
    };
  }
  return {
    name: describeSlot(slot),
    isResolved: false,
    isByeEntry: false,
    pos: null,
  };
}

function hasRecordedProgress(m: MatchRecord): boolean {
  return (
    m.status !== 'upcoming' ||
    m.scoreA.trim() !== '' ||
    m.scoreB.trim() !== '' ||
    m.setsText.trim() !== '' ||
    m.tableLabel.trim() !== '' ||
    m.winner !== null ||
    m.winnerName !== null
  );
}

/**
 * Computes which downstream matches already have recorded status, scores, or winners
 * that would be cleared if `matchNumber`'s winner changes or is removed.
 */
export function getDependentMatchesToClear(
  matches: Record<string, MatchRecord>,
  matchNumber: number,
  nextStatus: MatchStatus,
  nextWinner: MatchSide | null
): DependentMatchWarning[] {
  const current = matches[String(matchNumber)];
  if (!current) return [];

  const nextWinnerName =
    nextStatus === 'completed' && nextWinner
      ? nextWinner === 'A'
        ? current.sideA
        : current.sideB
      : null;

  // If the winner didn't change, nothing downstream is invalidated
  if (current.winnerName === nextWinnerName) {
    return [];
  }

  // Only warn if this match previously fed a winner downstream
  if (!current.winnerName) {
    return [];
  }

  const warnings: DependentMatchWarning[] = [];
  let cursor: MatchRecord | undefined = current;

  while (cursor?.nextMatch) {
    const next: MatchRecord | undefined = matches[String(cursor.nextMatch)];
    if (!next) break;
    if (hasRecordedProgress(next)) {
      warnings.push({
        matchNumber: next.matchNumber,
        roundLabel: next.roundLabel,
        group: next.group,
        status: next.status,
        sideA: next.sideA,
        sideB: next.sideB,
        winnerName: next.winnerName,
      });
    }
    // Only continue deeper if `next` had produced a winner that fed even further
    if (!next.winnerName) break;
    cursor = next;
  }

  return warnings;
}

/**
 * Applies a match update immutably, validating winner rules, advancing the winner
 * to the next match, and clearing any invalidated downstream results when correcting.
 */
export function applyMatchUpdate(
  eventDoc: EventDocument,
  input: MatchUpdateInput
): EventDocument {
  const now = new Date().toISOString();
  const matches: Record<string, MatchRecord> = {};
  for (const [k, v] of Object.entries(eventDoc.matches)) {
    matches[k] = { ...v };
  }

  const current = matches[String(input.matchNumber)];
  if (!current) {
    throw new Error(`Match #${input.matchNumber} not found in ${eventDoc.id}.`);
  }

  let nextWinner: MatchSide | null = null;
  let nextWinnerName: string | null = null;

  if (input.status === 'completed') {
    if (input.winner !== 'A' && input.winner !== 'B') {
      throw new Error('Completed match must have a winner selected (Side A or Side B).');
    }
    if (!current.sideA || !current.sideB) {
      throw new Error('Both sides must be decided before completing this match.');
    }
    nextWinner = input.winner;
    nextWinnerName = input.winner === 'A' ? current.sideA : current.sideB;
  }

  const prevWinnerName = current.winnerName;

  matches[String(input.matchNumber)] = {
    ...current,
    status: input.status,
    scoreA: input.scoreA.trim(),
    scoreB: input.scoreB.trim(),
    setsText: input.setsText.trim(),
    tableLabel: input.tableLabel.trim(),
    winner: nextWinner,
    winnerName: nextWinnerName,
    updatedAt: now,
  };

  // Advance or clear downstream matches if winner changed
  if (prevWinnerName !== nextWinnerName && current.nextMatch && current.nextSlot) {
    let targetMatchNum: number | null = current.nextMatch;
    let targetSlot: MatchSide | null = current.nextSlot;
    let incomingName: string | null = nextWinnerName;

    while (targetMatchNum && targetSlot) {
      const downstream: MatchRecord | undefined = matches[String(targetMatchNum)];
      if (!downstream) break;

      const hadProgress = hasRecordedProgress(downstream);
      const prevDownstreamWinner = downstream.winnerName;

      const updatedDownstream: MatchRecord = {
        ...downstream,
        sideA: targetSlot === 'A' ? incomingName : downstream.sideA,
        sideB: targetSlot === 'B' ? incomingName : downstream.sideB,
      };

      if (hadProgress) {
        updatedDownstream.status = 'upcoming';
        updatedDownstream.scoreA = '';
        updatedDownstream.scoreB = '';
        updatedDownstream.setsText = '';
        updatedDownstream.tableLabel = '';
        updatedDownstream.winner = null;
        updatedDownstream.winnerName = null;
        updatedDownstream.updatedAt = now;
      }

      matches[String(targetMatchNum)] = updatedDownstream;

      // If this downstream match previously had a winner, clear it recursively from subsequent matches
      if (prevDownstreamWinner && updatedDownstream.nextMatch && updatedDownstream.nextSlot) {
        targetMatchNum = updatedDownstream.nextMatch;
        targetSlot = updatedDownstream.nextSlot;
        incomingName = null;
      } else {
        break;
      }
    }
  } else if (nextWinnerName && current.nextMatch && current.nextSlot) {
    // Ensure nextMatch slot is synced even if prevWinnerName === nextWinnerName
    const downstream = matches[String(current.nextMatch)];
    if (downstream) {
      matches[String(current.nextMatch)] = {
        ...downstream,
        sideA: current.nextSlot === 'A' ? nextWinnerName : downstream.sideA,
        sideB: current.nextSlot === 'B' ? nextWinnerName : downstream.sideB,
      };
    }
  }

  const finalRound = eventDoc.rounds[eventDoc.rounds.length - 1];
  const finalMatchNum = finalRound?.matchNumbers[0];
  const champion = finalMatchNum ? matches[String(finalMatchNum)]?.winnerName ?? null : null;

  return {
    ...eventDoc,
    matches,
    champion,
    updatedAt: now,
    ...(input.updatedBy ? { updatedBy: input.updatedBy } : {}),
  };
}

export interface ParticipantPathInfo {
  entry: DrawEntry;
  matchNumbers: Set<number>;
  matches: MatchRecord[];
  outcomeLabel: string;
}

/**
 * Finds all entries matching a search string and computes the exact path to the final
 * for a given participant name.
 */
export function findMatchingEntries(entries: DrawEntry[], query: string): DrawEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return entries.filter(
    (e) =>
      e.name.toLowerCase().includes(q) ||
      String(e.pos) === q ||
      `#${e.pos}` === q ||
      `group ${e.group.toLowerCase()}` === q
  );
}

export function traceParticipantPath(
  eventDoc: EventDocument,
  entry: DrawEntry
): ParticipantPathInfo {
  const allMatches = Object.values(eventDoc.matches);
  const startMatch = allMatches.find(
    (m) =>
      (m.slotA.type === 'entry' && m.slotA.pos === entry.pos) ||
      (m.slotB.type === 'entry' && m.slotB.pos === entry.pos)
  );

  const matchNumbers = new Set<number>();
  const pathMatches: MatchRecord[] = [];

  let cursor = startMatch;
  while (cursor) {
    matchNumbers.add(cursor.matchNumber);
    pathMatches.push(cursor);
    cursor = cursor.nextMatch ? eventDoc.matches[String(cursor.nextMatch)] : undefined;
  }

  let outcomeLabel = `Starts in ${startMatch?.roundLabel ?? 'Draw'}`;
  for (const m of pathMatches) {
    const isInMatch = m.sideA === entry.name || m.sideB === entry.name;
    if (!isInMatch) continue;
    if (m.status === 'live') {
      outcomeLabel = `LIVE now in ${m.roundLabel} (Match #${m.matchNumber})`;
      break;
    }
    if (m.status === 'completed') {
      if (m.winnerName === entry.name) {
        if (!m.nextMatch) {
          outcomeLabel = 'CHAMPION';
        } else {
          const next = eventDoc.matches[String(m.nextMatch)];
          outcomeLabel = `Advanced to ${next?.roundLabel ?? 'Next Round'} (Match #${m.nextMatch})`;
        }
      } else {
        outcomeLabel = `Knocked out in ${m.roundLabel} (Match #${m.matchNumber})`;
        break;
      }
    } else {
      outcomeLabel = `Upcoming in ${m.roundLabel} (Match #${m.matchNumber})`;
    }
  }

  return {
    entry,
    matchNumbers,
    matches: pathMatches,
    outcomeLabel,
  };
}

/**
 * Non-destructive merge for seeding: never overwrites existing match results or scores.
 */
export function mergeSeedNonDestructively(
  existingDoc: Partial<EventDocument> | null | undefined,
  freshDoc: EventDocument
): { doc: EventDocument; created: boolean; preservedMatches: number } {
  if (!existingDoc || !existingDoc.matches) {
    return { doc: freshDoc, created: true, preservedMatches: 0 };
  }

  const mergedMatches: Record<string, MatchRecord> = {};
  let preservedCount = 0;

  for (const [key, freshMatch] of Object.entries(freshDoc.matches)) {
    const existingMatch = existingDoc.matches[key];
    if (existingMatch) {
      mergedMatches[key] = existingMatch;
      if (hasRecordedProgress(existingMatch)) {
        preservedCount += 1;
      }
    } else {
      mergedMatches[key] = freshMatch;
    }
  }

  return {
    doc: {
      ...freshDoc,
      matches: mergedMatches,
      champion: existingDoc.champion ?? null,
      updatedAt: existingDoc.updatedAt ?? freshDoc.updatedAt,
      ...(existingDoc.updatedBy ? { updatedBy: existingDoc.updatedBy } : {}),
    },
    created: false,
    preservedMatches: preservedCount,
  };
}
