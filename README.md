# ML Reliability Lab

Run three hands-on checks on a small image classifier. The demo generates its own bottle and can images, extracts RGB features, and classifies them with nearest neighbors. The browser computes each score from the fixture data.

## Open the demo

[Try the live demo on GitHub Pages.](https://assafsela-ai.github.io/ml-reliability-lab/)

Use Node.js 20 or later.

```sh
npm ci
npm run build
```

Open `dist/index.html` in a browser. The build produces one HTML file that can also be served by a static web host. The demo runs offline after the build.

| Check | What to try |
| --- | --- |
| Split leakage | Select **Split by video**. The model loses access to sibling frames from six videos. The test images stay fixed. |
| Background shortcuts | Select **Swap background**. Compare two predictions for the same object. Try both objects. |
| Label review | Inspect a candidate and apply its suggested label. The model is refit and evaluated on the same test images as before. Reset to repeat. |

The images are synthetic. They deliberately make the failure modes easy to see. The resulting scores are fixture results.

## Audit your dataset

The CLI and the skill runner use the same checks as the demo. The runner works with Node alone.

```sh
npm run audit -- examples/manifest.json
npm run audit -- examples/manifest.json --fail-on-overlap
```

The example deliberately shares a capture group across splits. The second command exits 2. Invalid input or a runtime error exits 1. See the [manifest format](skills/vision-data-audit/references/manifest.md) for sample groups, exact hashes, feature vectors, and predictions from matched background swaps. The runner reads the supplied evidence. It reports absent evidence through coverage counts and leaves source data untouched.

## Install the skill

Install from this checkout into your current project or pass a path to another project. This copies the same skill into `.agents/skills/` for Codex and `.claude/skills/` for Claude Code. No npm dependencies are needed for this step.

```sh
npm run install:skill
npm run install:skill -- path/to/project
```

Open a new session in the target project. In Codex, select **vision-data-audit** with `$vision-data-audit`. In Claude Code, run `/vision-data-audit`. Ask it to audit your image classification manifest or inspect the existing split metadata to assemble one. The [skill source](skills/vision-data-audit/SKILL.md) is shared by both tools.

## Verify

```sh
npm test
```

The tests cover the three fixture demos, overlap findings, and how the engine handles missing evidence. Released under the [MIT license](LICENSE).
