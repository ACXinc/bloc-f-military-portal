(() => {
  const url = window.BLOC_F_SUPABASE_URL;
  const key = window.BLOC_F_SUPABASE_ANON_KEY;

  window.blocFSupabaseReady = Boolean(
    window.supabase?.createClient &&
    url && key &&
    !url.includes("YOUR-PROJECT-REF") &&
    !key.includes("YOUR_SUPABASE")
  );

  if (window.blocFSupabaseReady) {
    window.blocFSupabase = window.supabase.createClient(url, key);
  }
})();
