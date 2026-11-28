/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_SETU_AA_CLIENT_ID?: string;
  readonly VITE_SETU_AA_REDIRECT_URL?: string;
  readonly VITE_VAPID_PUBLIC_KEY?: string;
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
