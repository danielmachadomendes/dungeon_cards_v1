import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import CardsPage from './features/admin/CardsPage.jsx';
import LoginPage from './features/admin/LoginPage.jsx';
import ProtectedAdminRoute from './features/admin/ProtectedAdminRoute.jsx';
import CharacterBuilder from './features/character/CharacterBuilder.jsx';
import CharacterDeck from './features/character/CharacterDeck.jsx';
import { clearAdminToken } from './utils/api.js';

function BrandMark() {
  return (
    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1f6b66] text-sm font-black text-white shadow-sm">
      D
    </span>
  );
}

function SiteHeader() {
  return (
    <header className="border-b border-slate-200/80 bg-white/90 print:hidden">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 sm:px-8">
        <Link to="/" className="flex items-center gap-3 text-slate-900">
          <BrandMark />
          <span className="text-[17px] font-bold tracking-tight">DungeonCards</span>
        </Link>
        <nav className="flex items-center gap-2 text-sm font-semibold">
          <Link
            to="/"
            className="rounded-lg px-3 py-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            Character builder
          </Link>
          <Link
            to="/admin/cards"
            className="rounded-lg px-3 py-2 text-slate-400 transition hover:bg-[#eff7f6] hover:text-[#216661]"
          >
            Admin access
          </Link>
        </nav>
      </div>
    </header>
  );
}

function NotFoundPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-24 text-center">
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#28736d]">404</p>
      <h1 className="mt-3 text-3xl font-bold text-slate-900">Page not found</h1>
      <Link to="/" className="mt-6 inline-flex font-semibold text-[#216661] hover:underline">
        Return home
      </Link>
    </main>
  );
}

function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-[#f5f6f8]">
        <SiteHeader />
        <Routes>
          <Route path="/" element={<CharacterBuilder />} />
          <Route path="/admin/login" element={<LoginPage />} />
          <Route path="/character/:id" element={<CharacterDeck />} />
          <Route
            path="/admin/cards"
            element={(
              <ProtectedAdminRoute>
                <CardsPage onLogout={clearAdminToken} />
              </ProtectedAdminRoute>
            )}
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

export default App;
