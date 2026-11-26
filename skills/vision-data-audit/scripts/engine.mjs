export function validateManifest(input) {
  const { samples, backgroundPairs = [] } = input ?? {};
  if (!Array.isArray(samples) || !samples.length || !Array.isArray(backgroundPairs)) {
    throw new Error('Provide a nonempty samples array and, optionally, a backgroundPairs array.');
  }
  const ids = new Set();
  let dimensions;
  for (const sample of samples) {
    const { id, group, split, label, features, hash } = sample ?? {};
    if (![id, group, label].every(item => typeof item === 'string' && item.trim()) ||
        !['train', 'test', 'validation'].includes(split) || ids.has(id) ||
        (hash !== undefined && (typeof hash !== 'string' || !hash.trim()))) {
      throw new Error('Each sample needs a unique id, group, label, valid split and an optional nonempty hash.');
    }
    ids.add(id);
    if (features !== undefined) {
      if (!Array.isArray(features) || !features.length ||
          features.some(value => !Number.isFinite(value) || Math.abs(value) > 1e100) ||
          (dimensions !== undefined && features.length !== dimensions)) {
        throw new Error('Features must be equal-length arrays of finite numbers (absolute value at most 1e100).');
      }
      dimensions = features.length;
    }
  }

  const pairIds = new Set();
  for (const pair of backgroundPairs) {
    if (!pair || typeof pair.id !== 'string' || !pair.id.trim() || pairIds.has(pair.id) ||
        ![pair.originalPrediction, pair.swappedPrediction].every(item => typeof item === 'string' && item.trim())) {
      throw new Error('Each background pair needs a unique id and two nonempty prediction labels.');
    }
    pairIds.add(pair.id);
  }
  return { samples, backgroundPairs };
}

export function splitOverlaps(samples) {
  const scan = key => {
    const index = new Map();
    for (const sample of samples) {
      const value = sample[key];
      if (value === undefined) continue;
      if (!index.has(value)) index.set(value, new Map());
      const splits = index.get(value);
      if (!splits.has(sample.split)) splits.set(sample.split, []);
      splits.get(sample.split).push(sample.id);
    }
    return [...index]
      .filter(([, splits]) => splits.size > 1)
      .map(([value, splits]) => ({ value, splits: Object.fromEntries(splits) }));
  };
  return { groups: scan('group'), exactHashes: scan('hash') };
}

function squaredDistance(a, b) {
  return a.reduce((sum, value, index) => sum + (value - b[index]) ** 2, 0);
}

function nearest(query, candidates, count) {
  return candidates
    .map(sample => ({ sample, distance: squaredDistance(query, sample.features) }))
    .sort((a, b) => a.distance - b.distance || (a.sample.id < b.sample.id ? -1 : a.sample.id === b.sample.id ? 0 : 1))
    .slice(0, count)
    .map(item => item.sample);
}

function majority(neighbors) {
  const votes = new Map();
  for (const { label } of neighbors) votes.set(label, (votes.get(label) ?? 0) + 1);
  const leader = [...votes].sort((a, b) => b[1] - a[1])[0];
  return { label: leader[0], votes: leader[1] };
}

export function fitNearestNeighbors(training, count = 1) {
  if (!training.length) throw new Error('At least one training sample is required.');
  return features => majority(nearest(features, training, count)).label;
}

export function evaluate(predict, samples) {
  const predictions = samples.map(sample => ({
    id: sample.id,
    actual: sample.label,
    predicted: predict(sample.features)
  }));
  const correct = predictions.filter(row => row.actual === row.predicted).length;
  return { correct, total: predictions.length, accuracy: predictions.length ? correct / predictions.length : null, predictions };
}

export function reviewLabels(samples) {
  const training = samples.filter(row => row.split === 'train' && row.features);
  const candidates = [];
  let assessed = 0;
  for (const sample of training) {
    const peers = nearest(sample.features, training.filter(row => row.group !== sample.group), 3);
    if (peers.length < 3) continue;
    assessed++;
    const suggested = majority(peers);
    if (suggested.votes >= 2 && suggested.label !== sample.label) {
      candidates.push({
        id: sample.id,
        label: sample.label,
        suggestedLabel: suggested.label,
        votes: suggested.votes,
        peerIds: peers.map(peer => peer.id)
      });
    }
  }
  candidates.sort((a, b) => b.votes - a.votes);
  return { assessed, trainingWithFeatures: training.length, candidates };
}

export function compareBackgrounds(pairs) {
  const flips = pairs.filter(pair => pair.originalPrediction !== pair.swappedPrediction);
  return { assessed: pairs.length, flipRate: pairs.length ? flips.length / pairs.length : null, flips };
}

export function auditManifest(input) {
  const { samples, backgroundPairs } = validateManifest(input);
  return {
    sampleCount: samples.length,
    splits: Object.fromEntries(['train', 'validation', 'test'].map(split => [split, samples.filter(row => row.split === split).length])),
    hashesProvided: samples.filter(row => row.hash !== undefined).length,
    overlap: splitOverlaps(samples),
    background: compareBackgrounds(backgroundPairs),
    labels: reviewLabels(samples)
  };
}
