# Stress Burner for Claude Code

Type it. Destroy it. Leave no traces.

A small side panel for Claude Code. Type whatever is bugging you, then shred it, burn it or launch it. Watch it go, and get back to work.

<p align="center"><img src="../docs/media/plugin-panel.gif" alt="The Stress Burner panel burning a rant" width="440"></p>

This is a community plugin. It is not made by or affiliated with Anthropic. It's a stress-relief toy, not therapy.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install stress-burner --marketplace Thecrew1111/stress-burner
```

Answer `y` to add the marketplace, then pick a scope.

Or from a shell:

```
claude plugin install stress-burner --marketplace Thecrew1111/stress-burner
```

## Use

- `/burner` opens the panel. It also opens on its own when a session starts. You can turn that off in the plugin's settings.
- Type, then press **Enter** to burn, or pick **SHRED**, **BURN** or **LAUNCH**.
- **SOUND ON / OFF** in the panel header turns sound on or off. Your choice is remembered.
- Quick version without the panel: `/burn <text>`, `/shred <text>` or `/launch <text>`.

## Privacy

- What you type never reaches Claude, never goes over the network and is never written to disk.
- With `/burn <text>`, the text is removed before the command is recorded, so the transcript and history only show `/burn`.
- The text is cleared from memory as soon as the animation ends.
- The optional heat nudge is off by default. It is checked on your machine only.

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| Open panel on start | on | Opens the panel when a session starts |
| Heat nudge | off | Shows a small note when a message reads very heated |
| Reduce motion | off | Shows a single still frame and a short click instead of the animation |

## Also on the web

The full version runs in your browser at https://stress-burner.pages.dev

MIT licensed.
