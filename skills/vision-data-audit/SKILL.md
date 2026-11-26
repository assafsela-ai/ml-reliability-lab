---
name: vision-data-audit
description: Audit an image classification dataset or evaluation for capture groups shared between splits, prediction changes on controlled background swaps, and training labels worth reviewing. Use for vision model reliability checks, split reviews, or weak-label investigations.
---

# Vision Data Audit

Use [manifest.md](references/manifest.md) to map the user's dataset to the local audit runner. Read the project's split code and metadata first. A group should represent the source that must stay together, such as one video, capture session, or burst. Preserve the actual split assignments. If the grouping unit is unclear, distinguish missing evidence from confirmed overlap.

Run `node "<skill directory>/scripts/audit.mjs" "<manifest.json>"` with Node.js 20 or later. The script reads the manifest and prints JSON. If no manifest exists, build a temporary one from existing metadata. Use exact file hashes when accessible. For label review, reuse existing comparable numeric image features or embeddings. For background tests, use paired predictions from the same model only when the visible object is preserved and only the background changes. Leave optional evidence absent when it is unavailable.

Report shared groups and hash matches with sample IDs. For swaps, report flips out of assessed pairs and show an example. For labels, share candidate IDs, their recorded and suggested labels, and peer evidence. Neighbor votes are review signals. Keep label corrections subject to human review. Explain uncovered checks and any missing splits. Report retraining results only when both models were evaluated on the same untouched set.

Keep inputs local. Preserve source files and labels during an audit. For a requested CI gate, `--fail-on-overlap` exits 2 only for a shared group or supplied hash across splits. A malformed manifest or runtime error exits 1.
