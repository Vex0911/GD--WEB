// auto-safe-mode.js
// Reads the shared numeric cheat state used by VEX MENU.
// 0 = noclip off; 1 = noclip on.

(function () {
  "use strict";

  if (typeof window.noclip !== "number") {
    window.noclip = 0;
  }

  function isSafeModeActive() {
    return window.noclip === 1;
  }

  function canSaveProgress() {
    return !isSafeModeActive();
  }

  function onNoclipToggle(value) {
    window.noclip = value === 1 ? 1 : 0;

    console.log("[AutoSafeMode] Noclip: " + window.noclip);
    console.log(
      "[AutoSafeMode] Saving: " +
      (canSaveProgress() ? "ALLOWED" : "BLOCKED")
    );

    if (typeof window.__gdCheatStateChanged === "function") {
      window.__gdCheatStateChanged();
    }
  }

  window.AutoSafeMode = {
    isSafeModeActive: isSafeModeActive,
    canSaveProgress: canSaveProgress,
    onNoclipToggle: onNoclipToggle
  };
})();
