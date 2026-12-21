import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Mail, Lock, ShieldCheck, ArrowRight } from 'lucide-react';
import AuthShell from './AuthShell';
import { Button, Field, Input, PasswordInput } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { errMsg, warmUp } from '../../api/client';

const schema = z.object({
  email: z.string().trim().refine((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || v.replace(/\D/g, '').length >= 10, 'Enter your email or 10-digit mobile number'),
  password: z.string().min(1, 'Password is required'),
});

export default function Login() {
  const { login, loginMfa } = useAuth();
  const navigate = useNavigate();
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
  const [mfa, setMfa] = useState(null); // { mfaToken } once the password step passes
  const [code, setCode] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema) });

  const doLogin = async (email, password) => {
    setBusy(true);
    try {
      const res = await login(email, password);
      if (res?.mfaRequired) { setMfa({ mfaToken: res.mfaToken }); return; }
      toast.success(`Welcome back, ${res.name.split(' ')[0]}!`);
      navigate(`/${res.role}`);
    } catch (e) {
      toast.error(errMsg(e, 'Login failed'));
    } finally {
      setBusy(false);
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
        <Button type="submit" loading={busy} className="w-full group" size="lg">
          {busy ? 'Logging in…' : 'Log in'}
          {!busy && <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />}
        </Button>
        {slow && (
          <p role="status" className="kt-fade-up rounded-xl bg-brand-50 px-3 py-2.5 text-center text-[13px] text-brand-800">
            Server is waking up — the first login can take up to a minute. Please wait…
          </p>
        )}
      </form>
    </AuthShell>
  );
}
