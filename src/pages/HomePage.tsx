import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileDown,
  Radio,
  Trophy,
  ArrowRight,
  CheckCircle2,
  Clock,
  Search,
  Users,
  User,
} from 'lucide-react';
import type { EventDocument, EventId, MatchRecord } from '../types/tournament';
import { findMatchingEntries } from '../lib/bracketLogic';
import { MatchCard } from '../components/MatchCard';
import { ChampionBanner } from '../components/ChampionBanner';

interface HomePageProps {
  team: EventDocument;
  singles: EventDocument;
}

interface TaggedMatch {
  eventId: EventId;
  eventLabel: string;
  match: MatchRecord;
}

export function HomePage({ team, singles }: HomePageProps) {
  const [quickQuery, setQuickQuery] = useState('');

  const stats = useMemo(() => {
    const teamList = Object.values(team.matches);
    const singlesList = Object.values(singles.matches);
    const allTagged: TaggedMatch[] = [
      ...teamList.map((match) => ({ eventId: 'team' as const, eventLabel: 'Team', match })),
      ...singlesList.map((match) => ({ eventId: 'singles' as const, eventLabel: 'Singles', match })),
    ];

    const live = allTagged.filter((t) => t.match.status === 'live');
    const completed = allTagged
      .filter((t) => t.match.status === 'completed')
      .sort((a, b) => (b.match.updatedAt || '').localeCompare(a.match.updatedAt || ''));

    const readyUpcoming = allTagged.filter(
      (t) => t.match.status === 'upcoming' && t.match.sideA && t.match.sideB
    );

    return {
      teamDone: teamList.filter((m) => m.status === 'completed').length,
      singlesDone: singlesList.filter((m) => m.status === 'completed').length,
      live,
      recentResults: completed.slice(0, 6),
      upNext: readyUpcoming.slice(0, 6),
    };
  }, [team, singles]);

  const quickResults = useMemo(() => {
    if (!quickQuery.trim()) return [];
    const tHits = findMatchingEntries(team.entries, quickQuery).map((entry) => ({
      eventId: 'team' as const,
      eventName: 'Team',
      entry,
    }));
    const sHits = findMatchingEntries(singles.entries, quickQuery).map((entry) => ({
      eventId: 'singles' as const,
      eventName: 'Singles',
      entry,
    }));
    return [...tHits, ...sHits].slice(0, 8);
  }, [quickQuery, team.entries, singles.entries]);

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 text-white border border-gold-500/35 shadow-2xl p-5 sm:p-8 lg:p-10">
        <div className="absolute -right-20 -top-20 w-72 h-72 rounded-full bg-gold-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -left-16 -bottom-24 w-64 h-64 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-7">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <img
              src="/logo.png"
              alt="FLAVIUM NMIMS Crest"
              className="w-24 h-24 sm:w-28 sm:h-28 object-contain shrink-0 drop-shadow-[0_10px_25px_rgba(0,0,0,0.45)]"
            />
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold-500/15 border border-gold-400/40 text-gold-300 text-xs font-extrabold uppercase tracking-widest">
                NMIMS Sports Tournament • Official Live Scoreboard
              </div>
              <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-none text-white">
                FLAVIUM &apos;27{' '}
                <span className="text-gold-400">TABLE TENNIS</span>
              </h1>
              <p className="text-sm sm:text-base text-slate-300 max-w-2xl">
                Boys Championship — Follow live match scores, knockout brackets, and your
                path to the final in real time.
              </p>
            </div>
          </div>

          {/* Quick Action Cards */}
          <div className="grid grid-cols-2 gap-3 sm:min-w-[300px]">
            <Link
              to="/team"
              className="group rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 hover:border-gold-400/60 p-4 transition-all"
            >
              <div className="flex items-center justify-between text-gold-300 mb-1.5">
                <Users className="w-5 h-5" />
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </div>
              <div className="font-display text-xl font-bold">Team Draw</div>
              <div className="text-xs text-slate-300 mt-0.5">
                22 Teams • {stats.teamDone}/21 done
              </div>
            </Link>

            <Link
              to="/singles"
              className="group rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 hover:border-gold-400/60 p-4 transition-all"
            >
              <div className="flex items-center justify-between text-gold-300 mb-1.5">
                <User className="w-5 h-5" />
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </div>
              <div className="font-display text-xl font-bold">Singles Draw</div>
              <div className="text-xs text-slate-300 mt-0.5">
                72 Players • {stats.singlesDone}/71 done
              </div>
            </Link>
          </div>
        </div>

        {/* Bottom Strip: Quick Search + Draw PDF Downloads */}
        <div className="relative mt-7 pt-6 border-t border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Quick Search across both draws */}
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Find any player or class across Team & Singles…"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-navy-950/75 border border-white/20 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-gold-400"
            />
            {quickQuery.trim() && (
              <div className="absolute z-30 left-0 right-0 mt-1.5 rounded-xl bg-white text-navy-900 border border-slate-200 shadow-2xl overflow-hidden max-h-72 overflow-y-auto">
                {quickResults.length === 0 ? (
                  <div className="px-4 py-3 text-sm text-slate-500">
                    No matches for &ldquo;{quickQuery}&rdquo;
                  </div>
                ) : (
                  quickResults.map((hit) => (
                    <Link
                      key={`${hit.eventId}-${hit.entry.pos}`}
                      to={`/${hit.eventId}?pos=${hit.entry.pos}`}
                      className="flex items-center justify-between gap-2 px-4 py-2.5 hover:bg-gold-100/60 border-b border-slate-100 last:border-0"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-1.5 py-0.5 rounded bg-navy-900 text-gold-300 text-xs font-bold tabular-nums">
                          #{hit.entry.pos}
                        </span>
                        <span className="text-sm font-semibold truncate">{hit.entry.name}</span>
                      </div>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-navy-800 shrink-0">
                        {hit.eventName} • Grp {hit.entry.group}
                      </span>
                    </Link>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Official Draw PDFs */}
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={team.pdfUrl}
              download="FLAVIUM-27-Team-Draw.pdf"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 text-xs font-extrabold transition-colors shadow-sm"
            >
              <FileDown className="w-4 h-4" />
              <span>Team Draw PDF</span>
            </a>
            <a
              href={singles.pdfUrl}
              download="FLAVIUM-27-Singles-Draw.pdf"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 text-xs font-bold transition-colors"
            >
              <FileDown className="w-4 h-4" />
              <span>Singles Draw PDF</span>
            </a>
          </div>
        </div>
      </section>

      {/* Champion Banners (appear automatically once finals finish) */}
      {(team.champion || singles.champion) && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {team.champion && (
            <ChampionBanner champion={team.champion} eventTitle="Team Championship" />
          )}
          {singles.champion && (
            <ChampionBanner champion={singles.champion} eventTitle="Singles Championship" />
          )}
        </section>
      )}

      {/* LIVE MATCHES */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-sm">
              <Radio className="w-4 h-4" />
            </span>
            <div>
              <h2 className="font-display text-2xl font-extrabold text-navy-900 tracking-wide uppercase leading-none">
                Live Now
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Updates automatically across all devices
              </p>
            </div>
          </div>
          {stats.live.length > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-xs font-extrabold">
              {stats.live.length} Active
            </span>
          )}
        </div>

        {stats.live.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 text-center shadow-xs">
            <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-slate-100 text-slate-500 mb-2">
              <Clock className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-navy-900 text-base">
              No matches are live right now
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              When a match starts on court, live scores will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {stats.live.map(({ eventId, eventLabel, match }) => (
              <Link key={`${eventId}-${match.matchNumber}`} to={`/${eventId}`}>
                <MatchCard match={match} eventLabel={eventLabel} />
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* LATEST RESULTS + UP NEXT */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Latest Results */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-navy-900 uppercase tracking-wide">
                Latest Results
              </h2>
            </div>
            <Link
              to="/team"
              className="text-xs font-bold text-navy-700 hover:text-gold-600 flex items-center gap-1"
            >
              <span>Full Brackets</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {stats.recentResults.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-6 text-center text-sm text-slate-500">
              No completed matches yet. Results will stream here as soon as matches finish.
            </div>
          ) : (
            <div className="space-y-3">
              {stats.recentResults.map(({ eventId, eventLabel, match }) => (
                <Link key={`${eventId}-${match.matchNumber}`} to={`/${eventId}`} className="block">
                  <MatchCard match={match} eventLabel={eventLabel} />
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Ready / Up Next */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-gold-600" />
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-navy-900 uppercase tracking-wide">
                Upcoming Matchups
              </h2>
            </div>
            <Link
              to="/singles"
              className="text-xs font-bold text-navy-700 hover:text-gold-600 flex items-center gap-1"
            >
              <span>View Singles</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {stats.upNext.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-6 text-center text-sm text-slate-500">
                All scheduled matches completed!
              </div>
            ) : (
              stats.upNext.map(({ eventId, eventLabel, match }) => (
                <Link key={`${eventId}-${match.matchNumber}`} to={`/${eventId}`} className="block">
                  <MatchCard match={match} eventLabel={eventLabel} />
                </Link>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
