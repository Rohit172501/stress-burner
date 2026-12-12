<p align="center">
  <a href="https://stress-burner.pages.dev"><img src="docs/media/banner.png" alt="Stress Burner: type it, destroy it, leave no traces" width="820"></a>
</p>

<p align="center">
  <a href="https://stress-burner.pages.dev"><img src="https://img.shields.io/badge/try_it-stress--burner.pages.dev-3ddc84?style=for-the-badge&labelColor=15181c" alt="Try it live"></a>
  <a href="#stress-burner-for-claude-code"><img src="https://img.shields.io/badge/also_for-Claude_Code-e0904a?style=for-the-badge&labelColor=15181c" alt="Also for Claude Code"></a>
  <a href="#privacy-plainly"><img src="https://img.shields.io/badge/your_text-never_sent-5b8fe0?style=for-the-badge&labelColor=15181c" alt="Your text is never sent"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-9aa1a9?style=for-the-badge&labelColor=15181c" alt="MIT license"></a>
</p>

<h3 align="center">Type what's bugging you. Pick how it goes. Watch it disappear.</h3>

<p align="center">
  A small, private stress-relief toy that runs in your browser.<br>
  No account. No history. Nothing you type is stored or sent anywhere.
</p>

<p align="center"><a href="https://stress-burner.pages.dev"><b>→ Open Stress Burner</b></a></p>

---

## Three ways to let it go

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/media/web-shred.gif" alt="Text being fed through a shredder" width="100%"></td>
    <td align="center" width="33%"><img src="docs/media/web-burn.gif" alt="Text catching fire and turning to ash" width="100%"></td>
    <td align="center" width="33%"><img src="docs/media/web-launch.gif" alt="Text collapsing into a rocket that launches away" width="100%"></td>
  </tr>
  <tr>
    <td align="center"><b>🔵 SHRED</b><br><sub>Pulled through the blades. Comes out in strips.</sub></td>
    <td align="center"><b>🔴 BURN</b><br><sub>Catches, glows, flames up. Embers and ash.</sub></td>
    <td align="center"><b>🟠 LAUNCH</b><br><sub>Crushed into a point. Sent off the top of the screen.</sub></td>
  </tr>
</table>

Each one takes about three seconds, has its own sound, and then the text is gone for good: from the screen and from memory.

**Also in the box**

- 🌡️ **Tension meter.** Reads your caps, your exclamation marks and how fast you type. CHILL ZONE → SIMMERING → BOILING → CRITICAL.
- 📡 **Stress Log.** A live, anonymous feed of what everyone else is destroying: *"Someone just shredded something in German."* Never the words.
- 🔇 **Sound toggle**, remembered between visits.
- 🐢 **Reduced motion** respected automatically.

---

## Privacy, plainly

| | |
| --- | --- |
| ✅ **Stays in your browser** | Everything you type. It's never saved, never logged, never sent. |
| ✅ **Cleared after** | Once the animation ends, the text is wiped from the page and from memory. |
| ⚙️ **Optional, off by default** | "Count my destroys" shares **two words** per destroy: the method and the language (e.g. `BURN` + `ENGLISH`). No name, no account, no ID. |
| 📊 **Visits** | Counted with Cloudflare Web Analytics: no cookies, no cross-site tracking, never sees your text. |

The full version is on the site's [privacy page](https://stress-burner.pages.dev/privacy).

---

## Stress Burner for Claude Code

<img src="docs/media/plugin-panel.gif" alt="The Stress Burner panel inside Claude Code, burning a rant" width="420" align="right">

A side panel for [Claude Code](https://claude.com/claude-code). Type it, shred / burn / launch it, get back to work. Same timings, same sounds as the site, drawn in characters.

**Nothing you type in the panel reaches Claude**, and nothing is kept.

**Install.** At the Claude Code prompt:

```
/plugin install stress-burner --marketplace Thecrew1111/stress-burner
```

Answer `y`, pick a scope. The panel opens with your next session; `/burner` opens it any time.

More in [claude-plugin/](claude-plugin/).

<br clear="right">

---

## Not therapy

Stress Burner is a toy for everyday friction: the meeting, the bug, the inbox. It isn't a mental health tool, a crisis service or therapy.

---

## For developers

Built with React 19, Vite, TypeScript, Tailwind v4, Motion and the Web Audio API. The effects are hand-written Canvas 2D (no particle libraries). Hosted on Cloudflare Pages, with one Pages Function and KV for the anonymous counter.

```bash
npm install
npm run dev      # dev server with an in-memory mock counter
npm run build    # production build to dist/
npm run lint     # oxlint
```

```
src/
  components/   Terminal, TensionMeter, MethodPicker, StressLog, dialogs
  effects/      shred.ts, burn.ts, launch.ts (each owns its canvas and cleanup)
  audio/        engine.ts, sounds.ts (all synthesized, no audio files)
  lib/          tension, language detection, counter client
functions/
  api/counter.ts   Cloudflare Pages Function + KV
claude-plugin/     the Claude Code side panel
```

- Project rules (privacy, tone, animation): [CLAUDE.md](CLAUDE.md)
- Deploying your own copy: [DEPLOY.md](DEPLOY.md)

## License

[MIT](LICENSE)
