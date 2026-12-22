const STORAGE_KEY = 'irontrack_entries_v1';

const form = document.getElementById('workout-form');
const exerciseInput = document.getElementById('exercise');
const setsInput = document.getElementById('sets');
const repsInput = document.getElementById('reps');
const weightInput = document.getElementById('weight');
const errorBox = document.getElementById('error-box');

const totalSetsEl = document.getElementById('total-sets');
const totalRepsEl = document.getElementById('total-reps');
const totalVolumeEl = document.getElementById('total-volume');
const prListEl = document.getElementById('pr-list');
const workoutListEl = document.getElementById('workout-list');
const clearAllBtn = document.getElementById('clear-all-btn');

let entries = loadEntries();

function loadEntries() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function saveEntries() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function showError(message) {
  errorBox.textContent = message;
  errorBox.classList.remove('hidden');
}

function clearError() {
  errorBox.textContent = '';
  errorBox.classList.add('hidden');
}

function resetSummary() {
  totalSetsEl.textContent = '0';
  totalRepsEl.textContent = '0';
  totalVolumeEl.textContent = '0 lbs';
  prListEl.innerHTML = '<li class="muted">No PRs yet. Add a lift above.</li>';
}

function renderList() {
  workoutListEl.innerHTML = '';

  if (entries.length === 0) {
    workoutListEl.innerHTML = '<li class="muted">No entries logged yet.</li>';
    clearAllBtn.classList.add('hidden');
    return;
  }

  clearAllBtn.classList.remove('hidden');

  entries.forEach((entry, index) => {
    const li = document.createElement('li');
    li.className = 'workout-item';

    const meta = document.createElement('div');
    meta.className = 'workout-meta';
    meta.textContent = `${entry.exercise} `;

    const details = document.createElement('span');
    details.textContent = `${entry.sets} x ${entry.reps} @ ${entry.weight} lbs`;
    meta.appendChild(details);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn-delete';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', () => deleteEntry(index));

    li.appendChild(meta);
    li.appendChild(delBtn);
    workoutListEl.appendChild(li);
  });
}

async function syncWithServer() {
  if (entries.length === 0) {
    resetSummary();
    return;
  }

  try {
    const response = await fetch('/api/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entries)
    });

    const data = await response.json();

    if (!response.ok) {
      showError(data.error || 'Server rejected the workout data.');
      return;
    }

    totalSetsEl.textContent = data.totalSets;
    totalRepsEl.textContent = data.totalReps;
    totalVolumeEl.textContent = `${Number(data.totalVolume).toLocaleString()} lbs`;

    prListEl.innerHTML = '';
    const prNames = Object.keys(data.personalRecords);
    if (prNames.length === 0) {
      prListEl.innerHTML = '<li class="muted">No PRs yet.</li>';
    } else {
      prNames.forEach((name) => {
        const li = document.createElement('li');
        const label = document.createElement('strong');
        label.textContent = name;
        const val = document.createElement('span');
        val.textContent = `${data.personalRecords[name]} lbs`;
        li.appendChild(label);
        li.appendChild(val);
        prListEl.appendChild(li);
      });
    }
  } catch (err) {
    showError('Could not reach the server. Please try again.');
  }
}

async function validateAndAdd(candidateEntry) {
  const testPayload = [...entries, candidateEntry];

  try {
    const response = await fetch('/api/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(testPayload)
    });

    const data = await response.json();

    if (!response.ok) {
      showError(data.error || 'Invalid workout entry.');
      return;
    }

    clearError();
    entries = testPayload;
    saveEntries();
    renderList();

    totalSetsEl.textContent = data.totalSets;
    totalRepsEl.textContent = data.totalReps;
    totalVolumeEl.textContent = `${Number(data.totalVolume).toLocaleString()} lbs`;

    prListEl.innerHTML = '';
    Object.keys(data.personalRecords).forEach((name) => {
      const li = document.createElement('li');
      const label = document.createElement('strong');
      label.textContent = name;
      const val = document.createElement('span');
      val.textContent = `${data.personalRecords[name]} lbs`;
      li.appendChild(label);
      li.appendChild(val);
      prListEl.appendChild(li);
    });

    form.reset();
    exerciseInput.focus();
  } catch (err) {
    showError('Network error: could not reach /api/calculate.');
  }
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const candidate = {
    exercise: exerciseInput.value,
    sets: setsInput.value,
    reps: repsInput.value,
    weight: weightInput.value
  };
  validateAndAdd(candidate);
});

document.querySelectorAll('.btn-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    exerciseInput.value = btn.dataset.exercise;
    setsInput.focus();
  });
});

function deleteEntry(index) {
  entries.splice(index, 1);
  saveEntries();
  clearError();
  renderList();
  syncWithServer();
}

clearAllBtn.addEventListener('click', () => {
  entries = [];
  saveEntries();
  clearError();
  renderList();
  resetSummary();
});

renderList();
if (entries.length > 0) {
  syncWithServer();
}
