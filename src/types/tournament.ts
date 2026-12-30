export type EventId = 'team' | 'singles';

export type GroupId = 'A' | 'B' | 'C' | 'D';
export type MatchGroup = GroupId | 'KNOCKOUT';
export type MatchStatus = 'upcoming' | 'live' | 'completed';
export type MatchSide = 'A' | 'B';

export interface EntrySlot {
  type: 'entry';
  pos: number;
  name: string;
  bye: boolean;
}

export interface WinnerSlot {
  type: 'winner';
  fromMatch: number;
}

export type SlotSource = EntrySlot | WinnerSlot;

export interface MatchRecord {
  matchNumber: number;
  roundKey: string;
  roundLabel: string;
  group: MatchGroup;
  slotA: SlotSource;
  slotB: SlotSource;
  sideA: string | null;
  sideB: string | null;
  status: MatchStatus;
  scoreA: string;
  scoreB: string;
  setsText: string;
  tableLabel: string;
  winner: MatchSide | null;
  winnerName: string | null;
  nextMatch: number | null;
  nextSlot: MatchSide | null;
  updatedAt: string | null;
}

export interface DrawEntry {
  pos: number;
  name: string;
  group: GroupId;
  bye: boolean;
}

export interface RoundMeta {
  key: string;
  label: string;
  matchNumbers: number[];
}

export interface SeedInfo {
  group: GroupId;
  places: string;
  players: number;
  playR1: number;
  byes: number;
  seededPlayer: string;
}

export interface EventDocument {
  id: EventId;
  title: string;
  categoryLabel: string;
  subtitle: string;
  pdfUrl: string;
  totalParticipants: number;
  totalMatches: number;
  rounds: RoundMeta[];
  seeds?: SeedInfo[];
  entries: DrawEntry[];
  matches: Record<string, MatchRecord>;
  champion: string | null;
  updatedAt: string | null;
  updatedBy?: string;
}

export interface MatchUpdateInput {
  matchNumber: number;
  status: MatchStatus;
  scoreA: string;
  scoreB: string;
  setsText: string;
  tableLabel: string;
  winner: MatchSide | null;
  updatedBy?: string;
}

export interface DependentMatchWarning {
  matchNumber: number;
  roundLabel: string;
  group: MatchGroup;
  status: MatchStatus;
  sideA: string | null;
  sideB: string | null;
  winnerName: string | null;
}
