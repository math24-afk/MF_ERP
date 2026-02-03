import { createClient as createSupabaseClient } from "@supabase/supabase-js";

const DEFAULT_URL = "https://gmwnugvqieuwbjxwdtcy.supabase.co";
const DEFAULT_ANON_KEY = "sb_publishable_FoGqEwu3iq_lrQEMYQ9yDg_29UBo3Ip";

export function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_ANON_KEY;
  return { url, key };
}

export function createClient() {
  const { url, key } = getSupabaseConfig();
  return createSupabaseClient(url, key);
}
