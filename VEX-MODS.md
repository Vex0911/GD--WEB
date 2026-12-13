# VEX JavaScript Mod API

VEX Mod Loader is a small JavaScript mod registry for the GD--WEB port. It is not Calcite and does not provide Calcite/Phaser compatibility. The current game runtime is Cocos2d/WebAssembly, so mods must use APIs exposed by this port.

## Loading

The loader is included by `index.html` before `vex-menu.js`. Use the Mods tab to upload a `.js` file or install from a direct HTTP(S) URL. Each file must register exactly one mod. Installed source is saved in browser local storage and restored on the next page load.

You can also install programmatically with `VexMods.install(source, filename)` or `VexMods.installFromUrl(url)`, and remove a mod with `VexMods.uninstall(id)`.

## Minimal mod

```js
VexMods.register({
  id: "example-mod",
  name: "Example Mod",
  version: "1.0.0",
  author: "Your name",
  description: "An example VEX mod.",
  onEnable(api) {
    api.log("enabled");
    // Add your mod's behavior here.
  },
  onDisable(api) {
    api.log("disabled");
    // Remove listeners and undo changes here.
  }
});
```

IDs must be 2–48 lowercase letters, numbers, dots, underscores, or hyphens. A mod should clean up every listener or hook it creates in `onDisable`.

## API

- `VexMods.register(definition)` — register a mod.
- `VexMods.list()` — list registered mod metadata.
- `VexMods.get(id)` — get one mod's metadata.
- `VexMods.enable(id)`, `disable(id)`, `toggle(id)` — change its enabled state.
- `VexMods.subscribe(callback)` — observe registry changes; returns an unsubscribe function.
- `VexMods.install(source, filename)`, `installFromUrl(url)`, `uninstall(id)` — manage installed mods.
- `VexMods.logs(id)` — the last 100 lines a mod logged (`{level, text, time}`).
- `VexMods.problems()` — install and restore failures, including ones that left no mod behind.
- `VexMods.diagnostics()` — loader version, installed ids, mod states, problems, and whether `console.log` is visible.

The `api` passed to lifecycle methods provides:

- `api.id`, `api.version`
- `api.getGameState()` — basic runtime, in-level, and level-complete flags.
- `api.getSetting(key, fallback)`, `api.setSetting(key, value)` — persistent primitive settings.
- `api.on(eventName, callback)` — listen for a window event; returns a cleanup function.
- `api.log(...args)`, `api.warn(...args)`, `api.error(...args)` — namespaced logging (see below).

Mod enabled states and settings are stored in browser local storage.

## Logging and diagnostics

The game page silences `console.log`, `console.info` and `console.debug` unless it is opened with `?debug`. VEX Mod Loader keeps the real `console.log` (saved by `index.html` as `window.__vexConsole`), so `api.log()` and the loader's own lifecycle messages (`registered`, `installed`, `enabling`, `enabled`, `disabling`, `disabled`, `uninstalled`, `restoring`) show in the browser console in normal play. Mod output is prefixed `[VexMod:<id>]` and loader output `[VexMods]`. Page code that calls `console.log` directly stays silenced.

If a page does not provide `__vexConsole` and `console.log` has been replaced, the loader falls back to `console.warn` instead of dropping messages.

Failures are reported, not hidden:

- A mod that throws in `onEnable` or `onDisable` is left disabled with `status: "error"`, `error` (the message) and `errorPhase` (`"onEnable"` or `"onDisable"`). The full stack goes to `console.error` and to `VexMods.logs(id)`.
- A file that fails to install (syntax error, throws, registers no mod or more than one) is rolled back completely, so no half-registered mod is left behind. The reason is recorded in `VexMods.problems()` and shown in the Mods tab.
- A saved mod that fails to restore on refresh is recorded the same way, and the other saved mods still load.
- Installed mods appear in devtools as `vex-mod://<filename>`, so stack traces and breakpoints point at your file.

The Mods tab shows each mod's recent log lines and its error with the phase it happened in.

## Current limitations

- The installer accepts JavaScript files only; it does not support .geode packages or automatic discovery from mod repositories.
- URL installation requires the host to permit cross-origin fetches (CORS).
- Mods are not sandboxed. A loaded script runs with the page's privileges, so only use code you trust.
- The API deliberately does not expose arbitrary native WebAssembly calls or claim that collision, physics, or rendering hooks are implemented.
- Noclip remains a UI toggle with save protection; actual collision bypass is still pending.
