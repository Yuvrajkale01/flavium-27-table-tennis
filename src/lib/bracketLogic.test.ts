import { describe, expect, it } from 'vitest';
import teamDrawRaw from '../data/teamDraw.json';
import singlesDrawRaw from '../data/singlesDraw.json';
import type { EventDocument } from '../types/tournament';
import {
  applyMatchUpdate,
  findMatchingEntries,
  getDependentMatchesToClear,
  mergeSeedNonDestructively,
  traceParticipantPath,
} from './bracketLogic';

const teamDraw = teamDrawRaw as unknown as EventDocument;
const singlesDraw = singlesDrawRaw as unknown as EventDocument;

describe('Draw integrity counts', () => {
  it('Team draw has exactly 22 teams, 10 byes, and 21 matches', () => {
    expect(teamDraw.entries).toHaveLength(22);
    expect(teamDraw.entries.filter((e) => e.bye)).toHaveLength(10);
    expect(Object.keys(teamDraw.matches)).toHaveLength(21);
    expect(teamDraw.totalParticipants).toBe(22);
    expect(teamDraw.totalMatches).toBe(21);
  });

  it('Singles draw has exactly 72 players, 56 byes, and 71 matches', () => {
    expect(singlesDraw.entries).toHaveLength(72);
    expect(singlesDraw.entries.filter((e) => e.bye)).toHaveLength(56);
    expect(Object.keys(singlesDraw.matches)).toHaveLength(71);
    expect(singlesDraw.totalParticipants).toBe(72);
    expect(singlesDraw.totalMatches).toBe(71);
  });
});

describe('Tournament advancement, corrections & clearing', () => {
  it('advances a Team tournament all the way from Round 1 to the Final Champion', () => {
    let doc = structuredClone(teamDraw);

    // Complete every match #1..#21 choosing side A as winner each time
    for (let num = 1; num <= 21; num++) {
      const m = doc.matches[String(num)];
      expect(m.sideA).toBeTruthy();
      expect(m.sideB).toBeTruthy();

      doc = applyMatchUpdate(doc, {
        matchNumber: num,
        status: 'completed',
        scoreA: '3',
        scoreB: '1',
        setsText: '11-8, 11-9, 9-11, 11-6',
        tableLabel: 'Table 1',
        winner: 'A',
      });
    }

    // Group A pos 1 ("3rd Year B.Tech IT") is in Match 7 sideA -> 15 sideA -> 19 sideA -> 21 sideA -> Champion
    expect(doc.champion).toBe('3rd Year B.Tech IT');
    expect(doc.matches['21'].winnerName).toBe('3rd Year B.Tech IT');
  });

  it('advances a Singles tournament all the way from Round 1 to Final Champion', () => {
    let doc = structuredClone(singlesDraw);
    for (let num = 1; num <= 71; num++) {
      const m = doc.matches[String(num)];
      expect(m.sideA).toBeTruthy();
      expect(m.sideB).toBeTruthy();
      doc = applyMatchUpdate(doc, {
        matchNumber: num,
        status: 'completed',
        scoreA: '3',
        scoreB: '0',
        setsText: '11-5, 11-7, 11-4',
        tableLabel: 'Table 2',
        winner: 'A',
      });
    }
    expect(doc.champion).toBe('Mrinal Thacker');
  });

  it('rejects completing a match if winner is not one of the two sides or sides are undecided', () => {
    expect(() =>
      applyMatchUpdate(teamDraw, {
        matchNumber: 1,
        status: 'completed',
        scoreA: '3',
        scoreB: '0',
        setsText: '',
        tableLabel: '',
        winner: null,
      })
    ).toThrow();

    expect(() =>
      applyMatchUpdate(teamDraw, {
        matchNumber: 8,
        status: 'completed',
        scoreA: '3',
        scoreB: '0',
        setsText: '',
        tableLabel: '',
        winner: 'A',
      })
    ).toThrow();
  });

  it('warns and clears dependent downstream matches when correcting an earlier result', () => {
    let doc = structuredClone(teamDraw);
    // Complete Match 1 (sideA wins -> advances to Match 8 sideA)
    doc = applyMatchUpdate(doc, {
      matchNumber: 1,
      status: 'completed',
      scoreA: '3',
      scoreB: '1',
      setsText: '',
      tableLabel: '',
      winner: 'A',
    });
    // Complete Match 2 (sideA wins -> advances to Match 8 sideB)
    doc = applyMatchUpdate(doc, {
      matchNumber: 2,
      status: 'completed',
      scoreA: '3',
      scoreB: '2',
      setsText: '',
      tableLabel: '',
      winner: 'A',
    });
    // Complete Match 8 (sideA wins -> advances to Match 15 sideB)
    doc = applyMatchUpdate(doc, {
      matchNumber: 8,
      status: 'completed',
      scoreA: '3',
      scoreB: '0',
      setsText: '',
      tableLabel: '',
      winner: 'A',
    });
    // Mark Match 7 live & complete, then Match 15 live
    doc = applyMatchUpdate(doc, {
      matchNumber: 7,
      status: 'completed',
      scoreA: '3',
      scoreB: '1',
      setsText: '',
      tableLabel: '',
      winner: 'A',
    });
    doc = applyMatchUpdate(doc, {
      matchNumber: 15,
      status: 'live',
      scoreA: '1',
      scoreB: '1',
      setsText: '11-9, 8-11',
      tableLabel: 'Table 1',
      winner: null,
    });

    // Now check dependent warning if we flip Match 1 winner from A to B
    const warnings = getDependentMatchesToClear(doc.matches, 1, 'completed', 'B');
    expect(warnings.map((w) => w.matchNumber)).toEqual([8, 15]);

    // Apply the correction
    doc = applyMatchUpdate(doc, {
      matchNumber: 1,
      status: 'completed',
      scoreA: '1',
      scoreB: '3',
      setsText: '',
      tableLabel: '',
      winner: 'B',
    });

    expect(doc.matches['1'].winnerName).toBe('1st Year B.Tech AIML (T1)');
    expect(doc.matches['8'].sideA).toBe('1st Year B.Tech AIML (T1)');
    expect(doc.matches['8'].status).toBe('upcoming');
    expect(doc.matches['8'].winner).toBeNull();
    expect(doc.matches['15'].sideB).toBeNull();
    expect(doc.matches['15'].status).toBe('upcoming');
  });
});

describe('Search, path tracing, and non-destructive seeding', () => {
  it('traces a player path to the final', () => {
    const matches = findMatchingEntries(singlesDraw.entries, 'Janmesh');
    expect(matches).toHaveLength(1);
    const path = traceParticipantPath(singlesDraw, matches[0]);
    expect([...path.matchNumbers]).toEqual([1, 14, 43, 58, 65, 69, 71]);
  });

  it('never overwrites existing results when re-seeding', () => {
    let doc = structuredClone(teamDraw);
    doc = applyMatchUpdate(doc, {
      matchNumber: 1,
      status: 'completed',
      scoreA: '3',
      scoreB: '0',
      setsText: '11-4, 11-5, 11-7',
      tableLabel: 'Table 1',
      winner: 'A',
    });

    const merged = mergeSeedNonDestructively(doc, teamDraw);
    expect(merged.created).toBe(false);
    expect(merged.preservedMatches).toBe(1);
    expect(merged.doc.matches['1'].winnerName).toBe('1st Year B.Tech CS DS');
    expect(merged.doc.matches['8'].sideA).toBe('1st Year B.Tech CS DS');
  });
});
