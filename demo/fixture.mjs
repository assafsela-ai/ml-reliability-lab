import { compareBackgrounds, evaluate, fitNearestNeighbors, reviewLabels, splitOverlaps } from '../skills/vision-data-audit/scripts/engine.mjs';

export const backgrounds = {
  teal: [22, 126, 117],
  violet: [121, 55, 166]
};
const width = 320;
const height = 224;
const trainingSessions = [
  ['bottle', 'teal', -32], ['can', 'violet', -32],
  ['bottle', 'teal', -16], ['can', 'violet', -16],
  ['bottle', 'teal', 0], ['can', 'violet', 0],
  ['bottle', 'teal', 16], ['can', 'violet', 16],
  ['bottle', 'teal', 32], ['can', 'violet', 32]
];
const heldOutSessions = [
  ['bottle', 'teal', -17.5, 0], ['can', 'violet', -17.5, 0],
  ['bottle', 'teal', 22], ['can', 'violet', 22],
  ['bottle', 'violet', 42], ['can', 'teal', 42]
];

function pixel(scene, x, y) {
  const base = backgrounds[scene.background];
  const xOffset = (x - width / 2) / width;
  const yOffset = y / height;
  const glow = 31 - 82 * Math.hypot(xOffset + .18, yOffset - .24);
  const grain = ((x * 13 + y * 17 + x * y * 3) % 23 - 11) * .30;
  const ground = yOffset > .73 ? 8 : 0;
  const shadow = 68 * Math.exp(-(((xOffset - .045) / .16) ** 2 + ((yOffset - .85) / .047) ** 2));
  const background = base.map(channel => channel + glow + scene.exposure + grain + ground - shadow);
  const bottle = scene.object === 'bottle';
  const top = bottle ? .13 : .29;
  const bottom = .84;
  const relativeY = (yOffset - top) / (bottom - top);
  const offset = x - width * .5 - scene.shift - (relativeY - .5) * scene.tilt;
  const radius = bottle
    ? relativeY < .18 ? 16 : relativeY < .36 ? 16 + (relativeY - .18) * 119 : 37
    : 38 - 4 * (Math.max(0, .10 - relativeY) + Math.max(0, relativeY - .90)) * 10;
  if (relativeY < 0 || relativeY > 1 || Math.abs(offset) >= radius) return background;

  const edge = offset / radius;
  const shade = 49 * Math.cos(edge * Math.PI / 2) + 36 * Math.exp(-((edge + .53) ** 2) / .024) - 23 * edge;
  const band = (relativeY > .43 && relativeY < .71);
  let pigment = bottle ? [30, 96, 98] : [149, 49, 30];
  if (band) pigment = bottle ? [142, 151, 124] : [189, 93, 44];
  if (bottle && relativeY < .09) pigment = [66, 86, 74];
  const rim = relativeY > .965 || (!bottle && relativeY < .10);
  if (rim) pigment = [119, 133, 133];
  const labelLines = band && Math.abs(edge) < .59 && [0.51, 0.53, 0.58, 0.63].some(line => Math.abs(relativeY - line) < .006);
  const rib = bottle && relativeY < .09 ? ((x % 4) * 4 - 8) : 0;
  const contrast = labelLines ? (bottle ? -60 : 36) : 0;
  return pigment.map(channel => channel + shade + contrast + grain + rib - 18);
}

export function renderFrame(canvas, scene) {
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  const image = context.createImageData(width, height);
  let index = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = pixel(scene, x, y);
      image.data.set([r, g, b, 255], index);
      index += 4;
    }
  }
  context.putImageData(image, 0, 0);
}

function imageFeatures(scene) {
  const coordinates = [[.10, .20], [.84, .24], [.50, .19], [.50, .53], [.44, .68]];
  return coordinates.flatMap(([x, y], index) => {
    const weight = index < 2 ? 1 : .22;
    return pixel(scene, Math.round(x * width), Math.round(y * height))
      .map(value => Math.min(255, Math.max(0, Math.round(value))) / 255 * weight);
  });
}

function makeFrames(sessions, split) {
  return sessions.flatMap(([object, background, exposure, center], session) =>
    Array.from({ length: split === 'train' ? 5 : 4 }, (_, frame) => {
      const group = (split === 'train' ? 'T' : 'H') + String(session + 1).padStart(2, '0');
      const scene = {
        object, background,
        exposure: exposure + (frame - 1) * .28,
        shift: (center ?? (session % 5 - 2) * 5) + frame * .6,
        tilt: center === undefined ? session % 3 - 1 : 0
      };
      const isNoisy = split === 'train' && session < 6 && frame === 0;
      return {
        id: group + '-' + (frame + 1), group, split, label: isNoisy ? opposite(object) : object,
        scene, features: imageFeatures(scene)
      };
    }));
}

const opposite = label => label === 'bottle' ? 'can' : 'bottle';
export const training = makeFrames(trainingSessions, 'train');
const heldOut = makeFrames(heldOutSessions, 'test');
const heldOutScore = heldOut.filter((_, index) => index % 4 >= 2);
const sameSessionReferences = heldOut.filter((_, index) => index % 4 < 2)
  .map(sample => ({ ...sample, split: 'train' }));
const cleanTraining = training.map(sample => ({ ...sample, label: sample.scene.object }));
const splitSamples = [...cleanTraining, ...sameSessionReferences, ...heldOutScore];

export const leakage = {
  leaky: evaluate(fitNearestNeighbors([...cleanTraining, ...sameSessionReferences]), heldOutScore),
  grouped: evaluate(fitNearestNeighbors(cleanTraining), heldOutScore),
  leakyGroups: splitOverlaps(splitSamples).groups,
  groupedGroups: splitOverlaps([...cleanTraining, ...heldOutScore]).groups,
  example: {
    reference: sameSessionReferences.find(sample => sample.id === 'H05-2'),
    test: heldOutScore.find(sample => sample.id === 'H05-3')
  }
};

const normalModel = fitNearestNeighbors(cleanTraining);
export function backgroundSample(object, swapped) {
  const oppositeColor = (object === 'bottle') === swapped;
  const scene = { object, background: oppositeColor ? 'violet' : 'teal', exposure: 2, shift: 0, tilt: 0 };
  return { scene, prediction: normalModel(imageFeatures(scene)) };
}

export const queue = reviewLabels(training).candidates;

export function labelScore(corrections = new Map()) {
  const revised = training.map(sample => ({ ...sample, label: corrections.get(sample.id) ?? sample.label }));
  return evaluate(fitNearestNeighbors(revised), heldOutScore);
}

export function exampleManifest() {
  return {
    samples: [
      ...training.map(({ scene, ...sample }) => sample),
      ...sameSessionReferences.map(({ id, group, split, label }) => ({ id, group, split, label })),
      ...heldOutScore.map(({ scene, ...sample }) => sample)
    ],
    backgroundPairs: ['bottle', 'can'].map(id => ({
      id,
      originalPrediction: backgroundSample(id, false).prediction,
      swappedPrediction: backgroundSample(id, true).prediction
    }))
  };
}
