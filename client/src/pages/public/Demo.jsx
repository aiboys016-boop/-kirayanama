/**
 * /demo?d=<lead-slug>&as=owner|tenant — one-tap demo entry for pitching.
 * Sets the prospect's PG name (cosmetic) and opens the app already logged in.
 */
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { setDemoLead, getPublicConfig } from '../../lib/demo';
import { LogoMark } from '../../components/brand/Logo';

export default function Demo() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { demoLogin } = useAuth();
  const [lead] = useState(() => setDemoLead(params.get('d')));
  const [msg, setMsg] = useState('');

  useEffect(() => {
    const as = params.get('as') === 'tenant' ? 'tenant' : 'admin';
    let tries = 0;
    const go = async () => {
      const cfg = await getPublicConfig();
      if (!cfg.demo) { navigate('/login', { replace: true }); return; }
      try {
        await demoLogin(as);
        navigate(as === 'tenant' ? '/tenant' : '/admin', { replace: true });
      } catch {
        // Server may still be waking up / seeding — retry a few times quietly.
        if (++tries < 8) { setMsg('Starting…'); setTimeout(go, 2500); } else setMsg('Please refresh the page.');
      }
    };
    go();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f7f6f2] px-6 text-center">
      <LogoMark size={56} />
      <p className="mt-5 text-[13px] font-semibold uppercase tracking-[0.14em] text-slate-400">Kirayanama demo</p>
      <h1 className="mt-1 text-xl font-bold text-slate-900">{lead ? lead.name : 'PG management app'}</h1>
      <Loader2 className="mt-6 h-6 w-6 animate-spin text-brand-600" />
      {msg && <p className="mt-3 text-sm text-slate-500">{msg}</p>}
    </div>
  );
}
