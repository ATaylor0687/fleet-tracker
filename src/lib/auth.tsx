import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from './supabase';
import type { User, Session } from '@supabase/supabase-js';
import type { Company, CompanyFeatures, UserProfile, Location } from './types';
import { fetchUserCompany } from './queries';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  company: Company | null;
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  assignedLocations: Location[];
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: Error | null }>;
  refreshProfile: () => Promise<void>;
  refreshCompany: (companyId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [assignedLocations, setAssignedLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error) {
      console.error('Error fetching profile:', error);
      return null;
    }
    return data as UserProfile | null;
  }, []);

  const fetchAssignedLocations = useCallback(async (userId: string, isAdmin: boolean, companyId: string | null) => {
    if (isAdmin) {
      let query = supabase.from('locations').select('*').order('created_at');
      if (companyId) query = query.eq('company_id', companyId);
      const { data, error } = await query;
      if (error) { console.error(error); return []; }
      return (data || []) as Location[];
    } else {
      const { data, error } = await supabase
        .from('user_location_assignments')
        .select('location:locations(*)')
        .eq('user_id', userId);
      if (error) { console.error(error); return []; }
      return (data || []).map((a: { location: Location }) => a.location).filter(Boolean);
    }
  }, []);

  const loadUserData = useCallback(async (userId: string) => {
    const p = await fetchProfile(userId);
    setProfile(p);
    if (p) {
      const locs = await fetchAssignedLocations(userId, p.role === 'admin', p.company_id);
      setAssignedLocations(locs);
      if (p.company_id) {
        const co = await fetchUserCompany(p.company_id);
        setCompany(co);
      }
    }
  }, [fetchProfile, fetchAssignedLocations]);

  const refreshProfile = useCallback(async () => {
    if (user) await loadUserData(user.id);
  }, [user, loadUserData]);

  const refreshCompany = useCallback(async (companyId: string) => {
    const co = await fetchUserCompany(companyId);
    setCompany(co);
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        setTimeout(() => {
          loadUserData(session.user.id).finally(() => setLoading(false));
        }, 0);
      } else {
        setProfile(null);
        setCompany(null);
        setAssignedLocations([]);
        setLoading(false);
      }
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        loadUserData(session.user.id).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [loadUserData]);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setCompany(null);
    setSession(null);
    setAssignedLocations([]);
  };

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    return { error };
  };

  return (
    <AuthContext.Provider value={{
      user, profile, company, session, loading,
      isAdmin: profile?.role === 'admin',
      assignedLocations,
      signIn, signOut, resetPassword, refreshProfile, refreshCompany,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}

export function useFeatures(): CompanyFeatures {
  const { company } = useAuth();
  return {
    poweredTrucks: company?.feature_powered_trucks ?? false,
    inventory: company?.feature_inventory ?? false,
    qrCodes: company?.feature_qr_codes ?? false,
    safetyChecks: company?.feature_safety_checks ?? false,
    nh3: company?.feature_nh3 ?? false,
  };
}
