// Remove only the obsolete browser credential, not the secure session.
try { localStorage.removeItem("openBrainTasks.appKey"); } catch { /* storage unavailable */ }
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistration(new URL("./", location.href).href).then((registration) => {
    if (registration && registration.scope === new URL("./", location.href).href) return registration.unregister();
  }).catch(() => {});
}
location.replace("../secure/");
