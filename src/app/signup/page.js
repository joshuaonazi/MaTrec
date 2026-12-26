'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { inputCls, btnCls } from '@/components/ui';

export default function Signup() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (name.trim().split(/\s+/).length < 2) {
      setError('Please enter your full name (first and last name).');
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match. Please type them again.');
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: name.trim() } },
    });
    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }
    router.replace('/');
  }

  const type = show ? 'text' : 'password';
  const mismatch = confirm.length > 0 && password !== confirm;

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold">Create your account</h1>
        <p className="text-sm text-slate-500">
          Use your full name exactly as the company knows you. An admin must approve your account before you can use the portal.
        </p>
        <input className={inputCls} placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} required />
        <input className={inputCls} type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className={inputCls} type={type} placeholder="Password (at least 6 characters)" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required />
        <input className={inputCls} type={type} placeholder="Confirm password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        {mismatch && <p className="text-sm text-amber-600">Passwords do not match yet.</p>}
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
          Show passwords
        </label>
        <p className="text-xs text-slate-500">
          Write your password down somewhere safe. If you forget it, an admin has to reset it for you.
        </p>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className={btnCls + ' w-full'} disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
        <p className="text-center text-sm text-slate-500">
          Already have an account? <Link href="/login" className="text-blue-600 hover:underline">Sign in</Link>
        </p>
      </form>
    </div>
  );
}