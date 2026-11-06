# AccentTrainer

An AI pronunciation coach for non-native English speakers. Say a word or sentence into the mic; AccentTrainer finds the sound that went wrong, tells you what it turned into, and nudges you toward the right one, tuned to your first language.

- A Russian speaker says **this** as "zis" → *"Put your tongue tip between your teeth and hum."*
- An Arabic or Vietnamese speaker says **pizza** as "bizza" → *"Release /p/ with a puff of air — hold a sheet of paper in front of your mouth."*

## What's here

| Path | What it is |
|---|---|
| [`mockup/index.html`](mockup/index.html) | Clickable prototype. Pick a native language, record yourself, get per-sound feedback, mouth diagrams and minimal-pair drills. The AI step is simulated. |
| [`docs/flowchart.html`](docs/flowchart.html) | Interactive flowchart of the whole program. Click any step to see what it does, what's needed to build it, and whether the prototype has it yet. |
| [`docs/BLUEPRINT.md`](docs/BLUEPRINT.md) | Technical blueprint: AI pipeline, L1 error map, architecture, data model, API, roadmap. |

## Try the prototype

Open `mockup/index.html` in Chrome or Edge (double-click works). Allow microphone access when asked.

- **Demo result** dropdown controls the simulated analysis: *Improves each try* (mistake → almost → correct), *Always the typical mistake*, *Always correct*, or *Use browser speech recognition* (rough, word-level only).
- No mic? Use **Skip mic, simulate an attempt**.
