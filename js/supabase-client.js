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
    // Supabase persists the session in browser storage and refreshes it
    // automatically. It remains active until the user signs out or the
    // session is otherwise invalidated by Supabase.
    window.blocFSupabase = window.supabase.createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  }
})();
