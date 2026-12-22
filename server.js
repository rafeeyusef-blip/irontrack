const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.post('/api/calculate', (req, res) => {
  const entries = req.body;

  if (!Array.isArray(entries)) {
    return res.status(400).json({ error: 'Request body must be a JSON array of workout entries.' });
  }
  if (entries.length === 0) {
    return res.status(400).json({ error: 'Workout log cannot be empty. Add at least one entry.' });
  }
  if (entries.length > 200) {
    return res.status(400).json({ error: 'Too many entries. Maximum allowed is 200 entries.' });
  }

  let totalSets = 0;
  let totalReps = 0;
  let totalVolume = 0;
  const personalRecords = {};

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];

    if (!entry || typeof entry !== 'object') {
      return res.status(400).json({ error: `Entry #${i + 1} is malformed.` });
    }

    const exercise = typeof entry.exercise === 'string' ? entry.exercise.trim() : '';
    const sets = Number(entry.sets);
    const reps = Number(entry.reps);
    const weight = Number(entry.weight);

    if (!exercise) {
      return res.status(400).json({ error: `Entry #${i + 1} is missing an exercise name.` });
    }
    if (exercise.length > 50) {
      return res.status(400).json({ error: `Entry #${i + 1} exercise name exceeds 50 characters.` });
    }
    if (!Number.isFinite(sets) || !Number.isInteger(sets) || sets <= 0) {
      return res.status(400).json({ error: `Entry #${i + 1} sets must be a positive whole number.` });
    }
    if (!Number.isFinite(reps) || !Number.isInteger(reps) || reps <= 0) {
      return res.status(400).json({ error: `Entry #${i + 1} reps must be a positive whole number.` });
    }
    if (!Number.isFinite(weight) || weight < 0 || weight > 2000) {
      return res.status(400).json({ error: `Entry #${i + 1} weight must be a number between 0 and 2000 lbs.` });
    }

    totalSets += sets;
    totalReps += sets * reps;
    totalVolume += sets * reps * weight;

    const prKey = exercise.toLowerCase();
    if (!personalRecords[prKey] || weight > personalRecords[prKey].weight) {
      personalRecords[prKey] = { name: exercise, weight };
    }
  }

  const formattedPRs = {};
  Object.values(personalRecords).forEach((pr) => {
    formattedPRs[pr.name] = pr.weight;
  });

  res.json({
    totalSets,
    totalReps,
    totalVolume: Math.round(totalVolume * 100) / 100,
    personalRecords: formattedPRs
  });
});

app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON payload.' });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request payload is too large.' });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error.' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`IronTrack server running on http://localhost:${PORT}`);
  });
}

module.exports = app;
