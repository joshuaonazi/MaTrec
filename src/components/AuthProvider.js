'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export default function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState(null);
  const [profileUid, setProfileUid] = useState(null);
  const loadedFor = useRef(null);

  const loadProfile = useCallback(async (uid) => {
    try {
      const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
      setProfile(data ?? null);
    } catch {
      setProfile(null);
    }
    setProfileUid(uid);
  }, []);

  useEffect(() => {
    const apply = (s) => {
      setSession(s);
      setReady(true);
      const uid = s?.user?.id ?? null;
      if (!uid) {
        loadedFor.current = null;
        setProfile(null);
        setProfileUid(null);
        return;
      }
      if (uid !== loadedFor.current) {
        loadedFor.current = uid;
        setTimeout(() => loadProfile(uid), 0);
      }
    };

    const { data } = supabase.auth.onAuthStateChange((_event, s) => apply(s));
    supabase.auth.getSession().then(({ data: d }) => apply(d.session));
    return () => data.subscription.unsubscribe();
  }, [loadProfile]);

  const uid = session?.user?.id ?? null;
  const loading = !ready || (uid !== null && profileUid !== uid);

  const value = {
    session,
    profile,
    loading,
    reloadProfile: () => (uid ? loadProfile(uid) : Promise.resolve()),
    signOut: () => supabase.auth.signOut(),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}