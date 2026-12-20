import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { apiRequest, getAdminToken, setAdminToken } from '../../utils/api.js';

function LoginPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (getAdminToken()) {
    return <Navigate to="/admin/cards" replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const { token } = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { password },
      });

      if (!token) {
        throw new Error('The server did not return an admin token');
      }

      setAdminToken(token);
      navigate('/admin/cards', { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-72px)] max-w-7xl items-center justify-center px-5 py-12 sm:px-8">
      <section className="grid w-full max-w-4xl overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_28px_90px_-50px_rgba(27,52,55,0.42)] md:grid-cols-[0.92fr_1.08fr]">
        <div className="relative hidden min-h-[470px] flex-col justify-between overflow-hidden bg-[#1f625e] p-9 text-white md:flex">
          <div className="absolute -right-24 -top-20 h-72 w-72 rounded-full border border-white/10" />
          <div className="absolute -right-8 -top-4 h-40 w-40 rounded-full border border-white/10" />
          <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-lg font-black">D</div>
          <div className="relative">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-teal-100/70">DungeonCards</p>
            <h1 className="mt-4 text-4xl font-bold leading-tight tracking-[-0.04em]">
              Make every card count.
            </h1>
            <p className="mt-4 max-w-xs text-sm leading-6 text-teal-50/75">
              Manage the rules, translations, and links that shape each player’s deck.
            </p>
          </div>
          <p className="relative text-xs text-teal-50/55">ADMIN WORKSPACE · SRD 5.2</p>
        </div>

        <div className="p-7 sm:p-10 md:p-12">
          <Link to="/" className="text-sm font-semibold text-slate-400 transition hover:text-[#216661]">
            ← Back to DungeonCards
          </Link>
          <div className="mt-12">
            <span className="rounded-full bg-[#edf6f4] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#236d68]">
              Admin access
            </span>
            <h2 className="mt-5 text-3xl font-bold tracking-[-0.035em] text-slate-900">Welcome back</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">Enter your admin password to manage the card library.</p>
          </div>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">Admin password</span>
              <input
                autoComplete="current-password"
                autoFocus
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#4a9690] focus:bg-white focus:ring-4 focus:ring-[#2f817b]/10"
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                required
                type="password"
                value={password}
              />
            </label>

            {error && (
              <div role="alert" className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}

            <button
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1f6b66] px-4 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#185a56] disabled:cursor-not-allowed disabled:opacity-60"
              disabled={submitting}
              type="submit"
            >
              {submitting ? 'Signing in…' : 'Sign in'}
              {!submitting && <span aria-hidden="true">→</span>}
            </button>
          </form>

          <p className="mt-8 text-center text-xs leading-5 text-slate-400">
            Admin access is intended for DungeonCards content maintainers.
          </p>
        </div>
      </section>
    </main>
  );
}

export default LoginPage;
