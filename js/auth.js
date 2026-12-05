(() => {
  const clientReady = () => {
    if (!window.blocFSupabaseReady || !window.blocFSupabase) {
      throw new Error("Supabase is not configured yet. Add your project URL and publishable key in js/supabase-config.js.");
    }
    return window.blocFSupabase;
  };

  const showMessage = (element, message, kind = "error") => {
    if (!element) return;
    element.textContent = message;
    element.className = `form-message ${kind}`;
    element.hidden = false;
  };

  const loginForm = document.querySelector("#login-form");
  if (loginForm) {
    const message = document.querySelector("#login-message");
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = loginForm.querySelector('button[type="submit"]');
      button.disabled = true;
      button.textContent = "Signing in…";
      try {
        const supabase = clientReady();
        const email = loginForm.elements.email.value.trim();
        const password = loginForm.elements.password.value;
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        window.location.href = "personnel.html";
      } catch (error) {
        showMessage(message, error.message || "Unable to sign in.");
      } finally {
        button.disabled = false;
        button.textContent = "Sign in securely";
      }
    });
  }

  const logoutButton = document.querySelector("[data-logout]");
  if (logoutButton) {
    logoutButton.addEventListener("click", async () => {
      try {
        const supabase = clientReady();
        await supabase.auth.signOut();
        window.location.href = "login.html";
      } catch (error) {
        alert(error.message || "Unable to sign out.");
      }
    });
  }

  window.blocFShowMessage = showMessage;
  window.blocFRequireClient = clientReady;
})();
