// auto-safe-mode.js
// State manager for VEX MENU Auto Safe Mode.
// This file does not hook the game's save system yet.

(function () {
  "use strict";

  const activeCheats = new Set();

  function isSafeModeActive() {
    return activeCheats.size > 0;
  }

  function onCheatToggle(cheatName, enabled) {
    if (enabled) {
      activeCheats.add(cheatName);
    } else {
      activeCheats.delete(cheatName);
    }

    console.log(
      `[AutoSafeMode] Active cheats: ${[...activeCheats].join(", ") || "none"}`
    );

    console.log(
      `[AutoSafeMode] Saving: ${isSafeModeActive() ? "BLOCKED" : "ALLOWED"}`
    );
  }

  // The game's save/record handlers must check this before saving.
  function canSaveProgress() {
    return !isSafeModeActive();
  }

  window.AutoSafeMode = {
    onCheatToggle,
    isSafeModeActive,
    canSaveProgress
  };
})();
