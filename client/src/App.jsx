import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import CardsPage from './features/admin/CardsPage.jsx';
import LoginPage from './features/admin/LoginPage.jsx';
import ProtectedAdminRoute from './features/admin/ProtectedAdminRoute.jsx';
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
    <header className="border-b border-slate-200/80 bg-white/90">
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
            className="rounded-lg px-3 py-2 text-[#216661] transition hover:bg-[#eff7f6]"
          >
            Admin
          </Link>
        </nav>
      </div>
    </header>
  );
}

function HomePage() {
  return (
    <main className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-20">
      <div className="grid gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
        <section>
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#d6e8e5] bg-white px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#236d68]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2b8a78]" />
            A clearer way to play
          </p>
          <h1 className="max-w-2xl text-5xl font-bold leading-[1.08] tracking-[-0.045em] text-slate-900 sm:text-6xl">
            Your next adventure, <span className="text-[#28736d]">card by card.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
            Build a character and turn the rules you need into a deck that is easy to learn, use, and print.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <span className="rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200">
              Character builder coming soon
            </span>
            <Link
              to="/admin/cards"
              className="rounded-xl bg-[#1f6b66] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#185a56]"
            >
              Open card admin
            </Link>
          </div>
        </section>

        <section
          aria-label="Example ability cards"
          className="relative mx-auto grid w-full max-w-[540px] grid-cols-2 gap-4"
        >
          <div className="absolute -inset-8 -z-10 rounded-[40px] bg-[radial-gradient(circle_at_50%_50%,#dcece8,transparent_68%)]" />
          <article className="min-h-[245px] rotate-[-3deg] rounded-3xl border border-white bg-[#fffdf8] p-6 shadow-[0_24px_70px_-35px_rgba(27,52,55,0.42)]">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-[#e7f2ef] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#276d66]">Action</span>
              <span className="text-xs font-semibold text-slate-400">01</span>
            </div>
            <div className="mt-12 h-10 w-10 rounded-2xl bg-[#e5f1ed] p-2.5 text-[#347c72]">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M4 13.5 9.5 8l4 4L20 5.5M14.5 5.5H20v5.5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M4 19h16" strokeLinecap="round" />
              </svg>
            </div>
            <h2 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">Dash</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">Gain extra movement equal to your Speed this turn.</p>
          </article>
          <article className="mt-11 min-h-[245px] rotate-[2.5deg] rounded-3xl border border-white bg-[#fffdf8] p-6 shadow-[0_24px_70px_-35px_rgba(27,52,55,0.42)]">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-[#f7efe0] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#926a2d]">Spell</span>
              <span className="text-xs font-semibold text-slate-400">01</span>
            </div>
            <div className="mt-12 flex h-10 w-10 items-center justify-center rounded-2xl bg-[#f7efe0] text-xl text-[#a98143]">✦</div>
            <h2 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">Shield</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">A quick reaction that turns a hit aside.</p>
          </article>
          <div className="col-span-2 mx-auto -mt-2 flex items-center gap-2 text-xs font-semibold text-slate-400">
            <span className="h-px w-8 bg-slate-300" />
            ONE DECK. JUST THE RULES YOU NEED.
            <span className="h-px w-8 bg-slate-300" />
          </div>
        </section>
      </div>
    </main>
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
          <Route path="/" element={<HomePage />} />
          <Route path="/admin/login" element={<LoginPage />} />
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
