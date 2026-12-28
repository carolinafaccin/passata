# Passata

A pomodoro timer for the phone. It runs in the browser, installs on the home screen and works offline. *Passata* is Italian for sieved tomatoes, and also for *passed*, like the time.

## How to use it

Tap *Start focus* and work until the screen fills up. When the time is over the phone rings, the whole screen lights up and a tomato drops in, to keep you company during the break; tap *Start break*, rest, and start again. After four focus periods the break is a long one.

- The dots show how many focus periods of the set are done. The arrow beside them starts over from the first one, after a second tap.
- While paused, you can reset the period or skip to the next one. A skipped focus period is not counted.
- *Settings* changes the lengths (25, 5 and 15 minutes at first), the number of focus periods in a set, the sound, the vibration, and whether the screen stays on. *Try it* plays the sound.
- The count starts again every day.

## Install on a phone

Open the published address, then choose *Add to Home Screen* in the Share menu (iPhone, Safari) or *Install app* in the browser menu (Android, Chrome).

## Privacy

Everything stays on the device. There are no accounts, cookies, analytics or requests to other services.

## Run

It needs Node 22 or later to run the tests and [Wrangler](https://developers.cloudflare.com/workers/wrangler/) to serve the site. There are no dependencies and no build step.

```
npm test         # timer rules and file checks
npm run dev      # http://localhost:8789
npm run deploy   # publishes public/ to Cloudflare Workers
```

Every push to `main` also publishes the site, through Cloudflare Workers Builds.

## Layout

| Path | What it is |
| --- | --- |
| `public/js/timer.js` | The rules of the cycle, with no screen and no timers |
| `public/js/format.js` | Times as text |
| `public/js/feedback.js` | Sound, vibration and keeping the screen on |
| `public/js/main.js` | The screen |
| `public/sw.js` | Offline support; a test checks that it lists every file |
| `scripts/icons.mjs` | Draws the icons |

## Limits

- Phones stop web apps in the background. With the phone locked or another app open, the time keeps counting, but Passata cannot ring: it shows how long ago the period ended when you come back. That is why it keeps the screen on while the time runs.
- On an iPhone, *Ring in silent mode* makes the sound ignore the silent switch, but it can pause the music of other apps. Turn it off to mix with them.
- iPhones have no vibration in web apps. The option only shows where the phone supports it.

## License

GPL-3.0. See `LICENSE`, and `ACKNOWLEDGMENTS.md` for authorship and tools.
