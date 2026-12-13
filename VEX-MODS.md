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

The `api` passed to lifecycle methods provides:

- `api.id`, `api.version`
- `api.getGameState()` — basic runtime, in-level, and level-complete flags.
- `api.getSetting(key, fallback)`, `api.setSetting(key, value)` — persistent primitive settings.
- `api.on(eventName, callback)` — listen for a window event; returns a cleanup function.
- `api.log(...args)` — namespaced console logging.

Mod enabled states and settings are stored in browser local storage.

## Current limitations

- The installer accepts JavaScript files only; it does not support .geode packages or automatic discovery from mod repositories.
- URL installation requires the host to permit cross-origin fetches (CORS).
- Mods are not sandboxed. A loaded script runs with the page's privileges, so only use code you trust.
- The API deliberately does not expose arbitrary native WebAssembly calls or claim that collision, physics, or rendering hooks are implemented.
- Noclip remains a UI toggle with save protection; actual collision bypass is still pending.
