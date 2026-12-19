import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Mail, Lock, ShieldCheck, User, Wrench, ArrowRight } from 'lucide-react';
import AuthShell from './AuthShell';
import { Button, Field, Input, PasswordInput } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { getPublicConfig } from '../../lib/demo';
import { errMsg, warmUp } from '../../api/client';

const schema = z.object({
  email: z.string().trim().refine((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || v.replace(/\D/g, '').length >= 10, 'Enter your email or 10-digit mobile number'),
  password: z.string().min(1, 'Password is required'),
});

const DEMO = [
  { label: 'Owner',  email: 'owner@kirayanama.in',  password: 'Admin@123',  icon: ShieldCheck, tone: 'from-brand-500 to-brand-700', ring: 'ring-brand-200', text: 'text-brand-700', bg: 'hover:bg-brand-50' },
  { label: 'Tenant', email: 'tenant@kirayanama.in', password: 'Tenant@123', icon: User,        tone: 'from-brand-500 to-brand-700', ring: 'ring-brand-200', text: 'text-brand-700', bg: 'hover:bg-brand-50' },
  { label: 'Staff',  email: 'staff@kirayanama.in',  password: 'Staff@123',  icon: Wrench,      tone: 'from-brand-500 to-brand-700', ring: 'ring-brand-200', text: 'text-brand-700', bg: 'hover:bg-brand-50' },
];

export default function Login() {
  const { login, loginMfa, demoLogin } = useAuth();
  const navigate = useNavigate();
  // Demo buttons only on the demo server (or local dev) — never on a real PG's install.
  const [showDemo, setShowDemo] = useState(import.meta.env.DEV);
  useEffect(() => { getPublicConfig().then((c) => c?.demo && setShowDemo(true)).catch(() => {}); }, []);
  const [params] = useSearchParams();
  const autoRan = useRef(false);
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  // Start waking the server the moment the page opens (free hosting sleeps).
  useEffect(() => { warmUp(); }, []);
  // If login takes a while, tell the user why instead of a silent spinner.
  useEffect(() => {
    if (!busy) { setSlow(false); return undefined; }
    const t = setTimeout(() => setSlow(true), 3500);
    const onWake = () => setSlow(true);
    window.addEventListener('kirayanama:waking', onWake);
    return () => { clearTimeout(t); window.removeEventListener('kirayanama:waking', onWake); };
  }, [busy]);
  const [activeDemo, setActiveDemo] = useState(null);
  const [mfa, setMfa] = useState(null); // { mfaToken } once the password step passes
  const [code, setCode] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema) });

  const doLogin = async (email, password, demoLabel) => {
    setBusy(true);
    if (demoLabel) setActiveDemo(demoLabel);
    try {
      const res = await login(email, password);
      if (res?.mfaRequired) { setMfa({ mfaToken: res.mfaToken }); return; }
      toast.success(`Welcome back, ${res.name.split(' ')[0]}!`);
      navigate(`/${res.role}`);
    } catch (e) {
      toast.error(errMsg(e, 'Login failed'));
    } finally {
      setBusy(false);
      setActiveDemo(null);
    }
  };

  const submitMfa = async (e) => {
    e.preventDefault();
    if (!code.trim()) return toast.error('Enter your authentication code');
    setBusy(true);
    try {
      const user = await loginMfa(mfa.mfaToken, code.trim());
      toast.success(`Welcome back, ${user.name.split(' ')[0]}!`);
      navigate(`/${user.role}`);
    } catch (err) {
      toast.error(errMsg(err, 'Verification failed'));
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = ({ email, password }) => doLogin(email, password);

  // Dev convenience: /login?demo=tenant (or admin/staff) auto-logs in with a
  // demo account so a single link lands on that role's dashboard. Dev-only.
  useEffect(() => {
    if (!import.meta.env.DEV || autoRan.current) return;
    const role = params.get('demo');
    const d = role && DEMO.find((x) => x.label.toLowerCase() === role.toLowerCase());
    if (d) { autoRan.current = true; doLogin(d.email, d.password, d.label); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2FA step — shown after a correct password on an MFA-enabled account.
  if (mfa) {
    return (
      <AuthShell title="Two-step verification" subtitle="Enter the 6-digit code from your authenticator app">
        <form onSubmit={submitMfa} className="space-y-4" noValidate>
          <Field label="Authentication code" required>
            <div className="relative">
              <ShieldCheck className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              <Input
                inputMode="numeric" autoComplete="one-time-code" autoFocus
                placeholder="123 456" value={code}
                onChange={(e) => setCode(e.target.value)} className="pl-10 tracking-[0.3em]"
              />
            </div>
          </Field>
          <Button type="submit" loading={busy} className="w-full" size="lg">Verify &amp; sign in</Button>
          <p className="text-center text-xs text-slate-400">
            Lost your device? Enter one of your <span className="font-medium text-slate-500">backup codes</span>.
          </p>
          <button type="button" onClick={() => { setMfa(null); setCode(''); }} className="mx-auto block text-sm text-brand-600 hover:underline">
            ← Back to sign in
          </button>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in with your email or mobile number"
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link to="/register" className="text-brand-600 font-semibold hover:underline">Create one</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Email or mobile number" error={errors.email?.message} required>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <Input type="text" inputMode="email" placeholder="98765 43210 or you@example.com" autoComplete="username" error={errors.email} className="pl-10" {...register('email')} />
          </div>
        </Field>
        <Field label="Password" error={errors.password?.message} required>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none z-10" />
            <PasswordInput placeholder="••••••••" autoComplete="current-password" error={errors.password} className="pl-10" {...register('password')} />
          </div>
        </Field>
        <div className="flex justify-end -mt-1">
          <Link to="/forgot-password" className="text-sm text-brand-600 hover:underline font-medium">Forgot password?</Link>
        </div>
        <Button type="submit" loading={busy && !activeDemo} className="w-full group" size="lg">
          {busy && !activeDemo ? 'Logging in…' : 'Log in'}
          {!(busy && !activeDemo) && <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />}
        </Button>
        {slow && (
          <p role="status" className="kt-fade-up rounded-xl bg-brand-50 px-3 py-2.5 text-center text-[13px] text-brand-800">
            Server is waking up — the first login can take up to a minute. Please wait…
          </p>
        )}
      </form>

      {showDemo && <div className="mt-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex-1 h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />
          <p className="text-xs font-medium text-slate-500">Or try the demo as</p>
          <div className="flex-1 h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {DEMO.map((d) => {
            const isActive = activeDemo === d.label;
            return (
              <button
                key={d.label}
                type="button"
                disabled={busy}
                onClick={async () => {
                  // Demo server → real demo session (auto-renews); local dev → password login.
                  const role = { Owner: 'admin', Tenant: 'tenant', Staff: 'staff' }[d.label];
                  try { setBusy(true); setActiveDemo(d.label); const u = await demoLogin(role); navigate(`/${u.role}`); }
                  catch { doLogin(d.email, d.password, d.label); }
                }}
                className={`group relative h-[58px] rounded-xl border border-slate-200 bg-white px-2 flex flex-col items-center justify-center gap-1 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-soft hover:border-transparent hover:ring-2 dark:border-white/10 dark:bg-white/5 ${d.ring} ${d.bg} disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:cursor-not-allowed`}
              >
                <span className={`w-7 h-7 rounded-lg bg-gradient-to-br ${d.tone} flex items-center justify-center text-white shadow-sm`}>
                  <d.icon className="w-3.5 h-3.5" strokeWidth={2.4} />
                </span>
                <span className={`text-[11px] font-semibold ${d.text}`}>{d.label}</span>
                {isActive && (
                  <span className="absolute inset-0 rounded-xl bg-white/60 flex items-center justify-center">
                    <span className="w-4 h-4 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-slate-400 text-center mt-3">One tap, no password. Demo data resets every night.</p>
      </div>}
    </AuthShell>
  );
}
