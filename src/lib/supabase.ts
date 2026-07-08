import { createClient } from '@supabase/supabase-js';

// In the Bolt preview environment, the browser cannot make direct outbound
// HTTPS calls to Supabase. In dev mode we route through a Vite server proxy.
const supabaseUrl = import.meta.env.DEV
  ? `${window.location.origin}/supabase-proxy`
  : import.meta.env.VITE_SUPABASE_URL;

const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
