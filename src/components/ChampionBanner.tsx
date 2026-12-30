import { Trophy, Sparkles } from 'lucide-react';

interface ChampionBannerProps {
  champion: string;
  eventTitle: string;
}

export function ChampionBanner({ champion, eventTitle }: ChampionBannerProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-navy-950 via-navy-800 to-navy-900 border-2 border-gold-400 shadow-xl p-5 sm:p-7 text-white">
      <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-gold-500/15 blur-2xl pointer-events-none" />
      <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-gold-300 to-gold-600 text-navy-950 flex items-center justify-center shadow-lg shrink-0">
            <Trophy className="w-8 h-8" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-gold-300 mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{eventTitle} • Champion</span>
            </div>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-wide text-white leading-tight">
              {champion}
            </h2>
          </div>
        </div>
        <div className="self-start sm:self-center px-3.5 py-1.5 rounded-full bg-gold-500 text-navy-950 text-xs font-extrabold uppercase tracking-wider shadow">
          FLAVIUM &apos;27 Winner
        </div>
      </div>
    </div>
  );
}
