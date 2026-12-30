import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { useTournamentEvents } from './hooks/useTournamentEvents';
import { Navbar } from './components/Navbar';
import { HomePage } from './pages/HomePage';
import { EventPage } from './pages/EventPage';
import { AdminPage } from './pages/AdminPage';

export function App() {
  const {
    team,
    singles,
    teamExistsInDb,
    singlesExistsInDb,
    isOffline,
    isFromCache,
    loading,
  } = useTournamentEvents();

  const liveCount =
    Object.values(team.matches).filter((m) => m.status === 'live').length +
    Object.values(singles.matches).filter((m) => m.status === 'live').length;

  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col bg-[#f4f6fa] text-navy-900">
        <Navbar isOffline={isOffline} isFromCache={isFromCache} liveCount={liveCount} />

        <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 sm:py-8">
          {loading ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center text-sm text-slate-500 shadow-xs">
              Loading live tournament brackets…
            </div>
          ) : (
            <Routes>
              <Route path="/" element={<HomePage team={team} singles={singles} />} />
              <Route path="/team" element={<EventPage eventDoc={team} />} />
              <Route path="/singles" element={<EventPage eventDoc={singles} />} />
              <Route
                path="/admin"
                element={
                  <AdminPage
                    team={team}
                    singles={singles}
                    teamExistsInDb={teamExistsInDb}
                    singlesExistsInDb={singlesExistsInDb}
                  />
                }
              />
            </Routes>
          )}
        </main>

        <footer className="border-t border-slate-200 bg-white mt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <img src="/logo.png" alt="FLAVIUM" className="w-6 h-6 object-contain" />
              <span className="font-semibold text-navy-900">
                FLAVIUM &apos;27 – Table Tennis (Boys)
              </span>
              <span>• NMIMS</span>
            </div>
            <div>Official Draws: Team (22 teams, 21 matches) • Singles (72 players, 71 matches)</div>
          </div>
        </footer>
      </div>
    </BrowserRouter>
  );
}

export default App;
