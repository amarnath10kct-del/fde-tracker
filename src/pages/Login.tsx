import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';

const input =
  'h-12 w-full rounded-xl border border-line bg-card2 px-3 text-[16px] outline-none placeholder:text-mute/70 focus:border-accent';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setErr(error.message);
    setBusy(false);
  }

  return (
    <div className="pt-safe mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
      <div className="mb-8">
        <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-accent text-2xl font-black text-on-accent">F</div>
        <h1 className="text-2xl font-bold tracking-tight">FDE Roadmap Tracker</h1>
        <p className="mt-1 text-sm text-mute">24 weeks · 168 days · show up every day.</p>
      </div>
      <form onSubmit={submit} className="space-y-3">
        <input
          className={input}
          type="email"
          autoComplete="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          className={input}
          type="password"
          autoComplete="current-password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {err && <p className="text-sm text-bad">{err}</p>}
        <button
          type="submit"
          disabled={busy}
          className="h-12 w-full rounded-xl bg-accent font-semibold text-on-accent transition active:scale-[.98] disabled:opacity-60"
        >
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
