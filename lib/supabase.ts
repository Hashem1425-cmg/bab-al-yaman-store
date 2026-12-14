import { createClient } from '@supabase/supabase-js';

const cleanHeaderToken = (val?: string) =>
  (val || '').replace(/[^\x20-\x7E]/g, '').trim();

const supabaseUrl = cleanHeaderToken(process.env.NEXT_PUBLIC_SUPABASE_URL);
const supabaseAnonKey = cleanHeaderToken(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
