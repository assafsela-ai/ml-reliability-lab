# Audit manifest

Pass a UTF-8 JSON object to the runner. Each sample needs a unique `id`, a `group` holding related captures together, a stored `label` and a `split` of `train`, `validation` or `test`. Use stable IDs that the project can trace to a sample.

Optional `hash` is an exact content identifier, such as a SHA-256 digest. Provide the same representation for all audited files. Optional `features` are equal-length, finite numeric arrays extracted with one consistent method. Normalize dimensions as appropriate for Euclidean distance. Only training samples with features contribute to label review. A candidate needs three peers from outside its own capture group. At least two must agree on an alternative label. Duplicate frames from another group can still influence the votes.

Optional `backgroundPairs` is an array of objects with a unique `id`, `originalPrediction` and `swappedPrediction`. Record predictions from one model on hand-checked pairs with the same object and a changed background. The check measures how often the predicted class changes in these pairs. A flip alone cannot tell which prediction is correct.

```json
{
  "samples": [
    {"id":"train/frame-01.png","split":"train","group":"video-a","label":"bottle"},
    {"id":"test/frame-10.png","split":"test","group":"video-a","label":"bottle"}
  ],
  "backgroundPairs": [
    {"id":"bottle-001","originalPrediction":"bottle","swappedPrediction":"can"}
  ]
}
```

This example finds a shared capture group and one prediction flip. Zero assessed label rows means the manifest did not include enough feature evidence. A zero overlap count requires interpreting which groups, splits, and hashes the input actually covers.
