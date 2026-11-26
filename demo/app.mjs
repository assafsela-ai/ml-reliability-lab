import { backgroundSample, labelScore, leakage, queue, renderFrame, training } from './fixture.mjs';

const get = id => document.getElementById(id);
const write = (id, value) => { get(id).textContent = value; };
const percent = value => new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 0 }).format(value);
const tabs = [...document.querySelectorAll('[role="tab"]')];
const corrections = new Map();
let grouped = false;
let swapped = false;

function showTab(active, focus = false) {
  for (const tab of tabs) {
    const selected = tab === active;
    tab.setAttribute('aria-selected', selected);
    tab.tabIndex = selected ? 0 : -1;
    get(tab.id.slice(4)).hidden = !selected;
  }
  if (focus) active.focus();
}

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => showTab(tab));
  tab.addEventListener('keydown', event => {
    const next = {
      ArrowLeft: (index - 1 + tabs.length) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    showTab(tabs[next], true);
  });
});

function draw(canvas, scene) {
  renderFrame(canvas, scene);
  canvas.setAttribute('aria-label', `Synthetic ${scene.object} on a ${scene.background} background`);
}

function drawScore(valueId, barId, accuracy) {
  write(valueId, percent(accuracy));
  get(barId).style.width = percent(accuracy);
}

function updateSplit() {
  const score = grouped ? leakage.grouped : leakage.leaky;
  const overlap = grouped ? leakage.groupedGroups : leakage.leakyGroups;
  const example = score.predictions.find(row => row.id === leakage.example.test.id);
  const trainImage = grouped ? training.find(row => row.id === 'T09-2') : leakage.example.reference;
  const testImage = leakage.example.test;
  draw(get('train-frame'), trainImage.scene);
  draw(get('test-frame'), testImage.scene);
  write('train-caption', grouped ? 'Training frame · different video' : 'Training frame · same video');
  write('train-id', trainImage.id);
  write('test-id', testImage.id);
  write('split-overlap', `${overlap.length} shared videos`);
  drawScore('accuracy', 'split-bar', score.accuracy);
  write('split-count', `${score.correct} of ${score.total} held-out frames correct`);
  write('split-finding', grouped
    ? `Without sibling frames in training, this ${example.actual} is predicted as a ${example.predicted}. The test set stayed fixed.`
    : 'Frames from six test videos are also in training. Try splitting by video to remove the overlap.');
  get('toggle-split').setAttribute('aria-pressed', grouped);
}

function updateBackground() {
  const object = get('object').value;
  const original = backgroundSample(object, false);
  const changed = backgroundSample(object, true);
  const result = swapped ? changed : original;
  draw(get('original-frame'), original.scene);
  draw(get('swapped-frame'), changed.scene);
  get('original-figure').classList.toggle('active-frame', !swapped);
  get('swapped-figure').classList.toggle('active-frame', swapped);
  write('original-prediction', original.prediction);
  write('swapped-prediction', changed.prediction);
  write('background-which', swapped ? 'Prediction after swap' : 'Prediction on original');
  write('prediction', result.prediction);
  write('actual', `Actual object: ${object}`);
  write('background-finding', swapped
    ? 'The background alone changed the predicted class.'
    : 'Select the swapped background to see how the model responds.');
  get('toggle-background').setAttribute('aria-pressed', swapped);
}

const initialLabels = labelScore();
const queueButtons = new Map();
function updateLabels() {
  const score = labelScore(corrections);
  drawScore('label-accuracy', 'label-bar', score.accuracy);
  write('label-count', `${score.correct} of ${score.total} held-out frames correct · ${percent(initialLabels.accuracy)} before review`);
  write('label-finding', corrections.size
    ? `${corrections.size} of ${queue.length} suggested fixes applied. Evaluation still uses the same images.`
    : 'Neighbor votes flag possible mistakes. Check the picture before applying a suggestion.');
  get('reset-labels').disabled = corrections.size === 0;
  for (const [id, button] of queueButtons) button.setAttribute('aria-pressed', corrections.has(id));
}

for (const item of queue) {
  const row = document.createElement('li');
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  draw(canvas, training.find(sample => sample.id === item.id).scene);
  const details = document.createElement('div');
  details.className = 'queue-copy';
  const title = document.createElement('strong');
  title.textContent = `${item.id} · ${item.label} → ${item.suggestedLabel}`;
  const evidence = document.createElement('small');
  evidence.textContent = `${item.votes} of 3 neighbors suggest ${item.suggestedLabel}`;
  details.append(title, evidence);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'secondary';
  button.textContent = `Mark as ${item.suggestedLabel}`;
  button.setAttribute('aria-label', `Mark ${item.id} as ${item.suggestedLabel}`);
  button.addEventListener('click', () => {
    if (corrections.has(item.id)) corrections.delete(item.id);
    else corrections.set(item.id, item.suggestedLabel);
    updateLabels();
  });
  queueButtons.set(item.id, button);
  row.append(canvas, details, button);
  get('queue').append(row);
}

write('queue-count', `${queue.length} candidates`);
get('toggle-split').addEventListener('click', () => {
  grouped = !grouped;
  updateSplit();
});
get('toggle-background').addEventListener('click', () => {
  swapped = !swapped;
  updateBackground();
});
get('object').addEventListener('change', updateBackground);
get('reset-labels').addEventListener('click', () => {
  corrections.clear();
  queueButtons.values().next().value?.focus();
  updateLabels();
});

updateSplit();
updateBackground();
updateLabels();
