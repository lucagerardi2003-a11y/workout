const STORAGE_KEY = 'luca-workout-tracker-v1';

const defaultData = {
  settings: {
    upperIncrement: 2.5,
    lowerIncrement: 5,
    isolationIncrement: 1,
  },
  bodyweightHistory: [],
  workouts: [
    {
      id: crypto.randomUUID(),
      name: 'Giorno 1 – Petto e Tricipiti',
      exercises: [
        createExercise('Panca piana bilanciere', 5, 5, 150, 'upper'),
        createExercise('Panca inclinata manubri', 3, 8, 120, 'upper'),
        createExercise('Chest press', 3, 10, 90, 'upper'),
        createExercise('Croci ai cavi', 3, 12, 75, 'isolation'),
        createExercise('Dip parallele', 3, 8, 90, 'upper'),
        createExercise('Pushdown tricipiti', 3, 12, 75, 'isolation'),
        createExercise('French press', 3, 10, 90, 'isolation'),
      ],
    },
    {
      id: crypto.randomUUID(),
      name: 'Giorno 2 – Schiena e Bicipiti',
      exercises: [
        createExercise('Trazioni zavorrate', 5, 5, 150, 'upper'),
        createExercise('Rematore bilanciere', 4, 6, 150, 'upper'),
        createExercise('Lat machine', 3, 10, 90, 'upper'),
        createExercise('Pulley basso', 3, 10, 90, 'upper'),
        createExercise('Curl bilanciere', 3, 10, 75, 'isolation'),
        createExercise('Curl manubri', 3, 12, 75, 'isolation'),
      ],
    },
    {
      id: crypto.randomUUID(),
      name: 'Giorno 3 – Gambe e Spalle',
      exercises: [
        createExercise('Squat bilanciere', 5, 5, 180, 'lower'),
        createExercise('Stacco rumeno', 4, 8, 150, 'lower'),
        createExercise('Leg extension', 3, 12, 75, 'isolation'),
        createExercise('Polpacci', 4, 15, 60, 'isolation'),
        createExercise('Military press bilanciere', 4, 6, 120, 'upper'),
        createExercise('Alzate laterali', 3, 12, 60, 'isolation'),
        createExercise('Alzate posteriori', 3, 12, 60, 'isolation'),
      ],
    },
  ],
  history: [],
};

function createExercise(name, sets, reps, restSeconds, category) {
  return {
    id: crypto.randomUUID(),
    name,
    sets,
    reps,
    restSeconds,
    category,
    notes: '',
  };
}

let data = loadData();
let selectedView = 'dashboard';
let selectedWorkoutId = data.workouts[0]?.id;
let editingExercise = null;
let calendarCursor = new Date();
let selectedCalendarDate = null;
const timers = new Map();

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultData);
    const parsed = JSON.parse(raw);
    return mergeData(parsed);
  } catch {
    return structuredClone(defaultData);
  }
}

function mergeData(parsed) {
  const merged = structuredClone(defaultData);
  return {
    ...merged,
    ...parsed,
    settings: { ...merged.settings, ...(parsed.settings || {}) },
    workouts: parsed.workouts?.length ? parsed.workouts : merged.workouts,
    history: Array.isArray(parsed.history) ? parsed.history : [],
    bodyweightHistory: Array.isArray(parsed.bodyweightHistory) ? parsed.bodyweightHistory : [],
  };
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function init() {
  bindNav();
  bindGeneralActions();
  renderAll();
}

function bindNav() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedView = btn.dataset.view;
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === selectedView));
      if (selectedView === 'calendar') renderCalendar();
      if (selectedView === 'history') renderHistory();
    });
  });
}

function bindGeneralActions() {
  document.getElementById('daySelector').addEventListener('change', e => {
    selectedWorkoutId = e.target.value;
    renderWorkoutEditor();
  });

  document.getElementById('addExerciseBtn').addEventListener('click', () => openExerciseDialog());
  document.getElementById('cancelDialogBtn').addEventListener('click', () => document.getElementById('exerciseDialog').close());
  document.getElementById('exerciseForm').addEventListener('submit', handleExerciseSubmit);
  document.getElementById('saveSessionBtn').addEventListener('click', saveCurrentSession);
  document.getElementById('saveBodyweightBtn').addEventListener('click', saveBodyweight);
  document.getElementById('saveSettingsBtn').addEventListener('click', saveSettings);
  document.getElementById('historySearch').addEventListener('input', renderHistory);
  document.getElementById('prevMonthBtn').addEventListener('click', () => {
    calendarCursor.setMonth(calendarCursor.getMonth() - 1);
    renderCalendar();
  });
  document.getElementById('nextMonthBtn').addEventListener('click', () => {
    calendarCursor.setMonth(calendarCursor.getMonth() + 1);
    renderCalendar();
  });

  document.getElementById('exportBtn').addEventListener('click', exportData);
  document.getElementById('importFile').addEventListener('change', importData);

  document.getElementById('upperIncrement').value = data.settings.upperIncrement;
  document.getElementById('lowerIncrement').value = data.settings.lowerIncrement;
  document.getElementById('isolationIncrement').value = data.settings.isolationIncrement;
}

function renderAll() {
  renderDaySelector();
  renderWorkoutEditor();
  renderDashboard();
  renderHistory();
  renderCalendar();
}

function renderDaySelector() {
  const selector = document.getElementById('daySelector');
  selector.innerHTML = data.workouts.map(w => `<option value="${w.id}" ${w.id === selectedWorkoutId ? 'selected' : ''}>${w.name}</option>`).join('');
}

function renderWorkoutEditor() {
  const workout = data.workouts.find(w => w.id === selectedWorkoutId);
  if (!workout) return;
  const container = document.getElementById('workoutEditor');
  container.innerHTML = '';

  workout.exercises.forEach(exercise => {
    const recommendation = getRecommendedWeight(exercise.name, exercise.category, exercise.reps);
    const card = document.createElement('div');
    card.className = 'exercise-card';
    card.innerHTML = `
      <div class="exercise-top">
        <div>
          <h3>${exercise.name}</h3>
          <div class="exercise-meta">
            <span class="badge">${exercise.sets} serie</span>
            <span class="badge">${exercise.reps} reps</span>
            <span class="badge">rest ${exercise.restSeconds}s</span>
            <span class="badge">consigliato: ${recommendation ?? '-'} kg</span>
          </div>
        </div>
        <div class="exercise-actions">
          <button data-edit-id="${exercise.id}" class="secondary">Modifica</button>
          <button data-remove-id="${exercise.id}" class="secondary">Rimuovi</button>
        </div>
      </div>
      <div class="sets-grid">
        <div class="set-head">Set</div>
        <div class="set-head">Peso (kg)</div>
        <div class="set-head">Reps fatte</div>
        <div class="set-head">Note</div>
        ${Array.from({length: exercise.sets}).map((_, i) => `
          <div class="set-row">
            <div>${i + 1}</div>
            <input type="number" step="0.5" data-type="weight" data-exercise-id="${exercise.id}" data-set-index="${i}" value="${recommendation ?? ''}" />
            <input type="number" step="1" data-type="reps" data-exercise-id="${exercise.id}" data-set-index="${i}" value="${exercise.reps}" />
            <input type="text" data-type="note" data-exercise-id="${exercise.id}" data-set-index="${i}" placeholder="facile, duro..." />
          </div>
        `).join('')}
      </div>
      <div class="exercise-actions">
        <button data-start-timer="${exercise.id}" class="primary">Avvia timer rest</button>
        <div class="timer" id="timer-${exercise.id}">${formatTime(exercise.restSeconds)}</div>
      </div>
    `;
    container.appendChild(card);
  });

  container.querySelectorAll('[data-edit-id]').forEach(btn => btn.addEventListener('click', () => openExerciseDialog(btn.dataset.editId)));
  container.querySelectorAll('[data-remove-id]').forEach(btn => btn.addEventListener('click', () => removeExercise(btn.dataset.removeId)));
  container.querySelectorAll('[data-start-timer]').forEach(btn => btn.addEventListener('click', () => startTimer(btn.dataset.startTimer)));
}

function handleExerciseSubmit(e) {
  e.preventDefault();
  const workout = data.workouts.find(w => w.id === selectedWorkoutId);
  if (!workout) return;
  const payload = {
    id: editingExercise?.id || crypto.randomUUID(),
    name: document.getElementById('exerciseName').value.trim(),
    sets: Number(document.getElementById('exerciseSets').value),
    reps: Number(document.getElementById('exerciseReps').value),
    restSeconds: Number(document.getElementById('exerciseRest').value),
    category: document.getElementById('exerciseCategory').value,
    notes: editingExercise?.notes || '',
  };

  if (editingExercise) {
    const idx = workout.exercises.findIndex(ex => ex.id === editingExercise.id);
    workout.exercises[idx] = payload;
  } else {
    workout.exercises.push(payload);
  }
  saveData();
  document.getElementById('exerciseDialog').close();
  editingExercise = null;
  renderWorkoutEditor();
  renderDashboard();
  toast('Esercizio salvato.');
}

function openExerciseDialog(exerciseId = null) {
  const workout = data.workouts.find(w => w.id === selectedWorkoutId);
  editingExercise = exerciseId ? workout.exercises.find(ex => ex.id === exerciseId) : null;
  document.getElementById('exerciseDialogTitle').textContent = editingExercise ? 'Modifica esercizio' : 'Nuovo esercizio';
  document.getElementById('exerciseName').value = editingExercise?.name || '';
  document.getElementById('exerciseSets').value = editingExercise?.sets || 3;
  document.getElementById('exerciseReps').value = editingExercise?.reps || 10;
  document.getElementById('exerciseRest').value = editingExercise?.restSeconds || 90;
  document.getElementById('exerciseCategory').value = editingExercise?.category || 'upper';
  document.getElementById('exerciseDialog').showModal();
}

function removeExercise(exerciseId) {
  const workout = data.workouts.find(w => w.id === selectedWorkoutId);
  workout.exercises = workout.exercises.filter(ex => ex.id !== exerciseId);
  saveData();
  renderWorkoutEditor();
  toast('Esercizio rimosso.');
}

function saveCurrentSession() {
  const workout = data.workouts.find(w => w.id === selectedWorkoutId);
  const date = todayString();
  const entries = workout.exercises.map(exercise => {
    const sets = Array.from({length: exercise.sets}).map((_, i) => ({
      weight: Number(document.querySelector(`[data-type="weight"][data-exercise-id="${exercise.id}"][data-set-index="${i}"]`)?.value || 0),
      reps: Number(document.querySelector(`[data-type="reps"][data-exercise-id="${exercise.id}"][data-set-index="${i}"]`)?.value || 0),
      note: document.querySelector(`[data-type="note"][data-exercise-id="${exercise.id}"][data-set-index="${i}"]`)?.value || '',
    }));
    return {
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      targetSets: exercise.sets,
      targetReps: exercise.reps,
      category: exercise.category,
      restSeconds: exercise.restSeconds,
      sets,
    };
  });

  data.history.push({
    id: crypto.randomUUID(),
    date,
    workoutId: workout.id,
    workoutName: workout.name,
    entries,
  });
  saveData();
  renderAll();
  toast('Sessione salvata.');
}

function saveBodyweight() {
  const value = Number(document.getElementById('bodyweightInput').value);
  if (!value) return;
  data.bodyweightHistory.push({ date: todayString(), value });
  data.bodyweightHistory.sort((a, b) => a.date.localeCompare(b.date));
  saveData();
  renderDashboard();
  document.getElementById('bodyweightInput').value = '';
  toast('Peso corporeo salvato.');
}

function saveSettings() {
  data.settings.upperIncrement = Number(document.getElementById('upperIncrement').value);
  data.settings.lowerIncrement = Number(document.getElementById('lowerIncrement').value);
  data.settings.isolationIncrement = Number(document.getElementById('isolationIncrement').value);
  saveData();
  renderDashboard();
  renderWorkoutEditor();
  toast('Impostazioni salvate.');
}

function renderDashboard() {
  const weekly = getCurrentWeekSessions();
  document.getElementById('weeklySummary').innerHTML = [
    statCard('Sessioni', weekly.length),
    statCard('Esercizi loggati', weekly.reduce((sum, s) => sum + s.entries.length, 0)),
    statCard('Set totali', weekly.reduce((sum, s) => sum + s.entries.reduce((a, e) => a + e.sets.length, 0), 0)),
  ].join('');

  const suggestions = getAllSuggestions();
  const suggestionsList = document.getElementById('suggestionsList');
  suggestionsList.innerHTML = suggestions.length
    ? suggestions.map(s => `<div class="week-block"><strong>${s.name}</strong><div class="muted">Prossimo peso: ${s.recommended} kg · ultimo: ${s.lastWeight} kg</div></div>`).join('')
    : '<div class="muted">Salva almeno una sessione per ricevere i carichi consigliati.</div>';

  const bw = document.getElementById('bodyweightHistory');
  bw.innerHTML = data.bodyweightHistory.length
    ? data.bodyweightHistory.slice().reverse().slice(0, 8).map(item => `<div class="week-block"><strong>${item.value} kg</strong><div class="muted">${formatDate(item.date)}</div></div>`).join('')
    : '<div class="muted">Nessun peso corporeo salvato.</div>';
}

function renderHistory() {
  const query = document.getElementById('historySearch').value.trim().toLowerCase();
  const content = document.getElementById('historyContent');
  if (!data.history.length) {
    content.innerHTML = '<div class="muted">Nessuna sessione salvata.</div>';
    return;
  }

  const grouped = groupByWeek(data.history);
  content.innerHTML = Object.entries(grouped).sort((a,b) => b[0].localeCompare(a[0])).map(([weekKey, sessions]) => {
    const filteredSessions = sessions.map(session => ({
      ...session,
      entries: session.entries.filter(entry => !query || entry.exerciseName.toLowerCase().includes(query)),
    })).filter(session => session.entries.length);

    if (!filteredSessions.length) return '';

    return `
      <div class="week-block">
        <h3>Settimana ${weekKey}</h3>
        ${filteredSessions.map(session => `
          <div class="card">
            <strong>${session.workoutName}</strong>
            <div class="muted">${formatDate(session.date)}</div>
            <table class="history-table">
              <thead>
                <tr><th>Esercizio</th><th>Set registrati</th><th>Carico consigliato prox.</th></tr>
              </thead>
              <tbody>
                ${session.entries.map(entry => `
                  <tr>
                    <td>${entry.exerciseName}</td>
                    <td>${entry.sets.map((s, i) => `S${i+1}: ${s.weight}kg x ${s.reps}`).join('<br>')}</td>
                    <td>${getRecommendedWeight(entry.exerciseName, entry.category, entry.targetReps) ?? '-' } kg</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `).join('')}
      </div>
    `;
  }).join('') || '<div class="muted">Nessun risultato per la ricerca.</div>';
}

function renderCalendar() {
  const grid = document.getElementById('calendarGrid');
  grid.innerHTML = '';
  const first = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth(), 1);
  const last = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth() + 1, 0);
  document.getElementById('calendarTitle').textContent = first.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });

  ['Lun','Mar','Mer','Gio','Ven','Sab','Dom'].forEach(day => {
    const head = document.createElement('div');
    head.className = 'calendar-cell';
    head.innerHTML = `<strong>${day}</strong>`;
    grid.appendChild(head);
  });

  const startOffset = (first.getDay() + 6) % 7;
  for (let i = 0; i < startOffset; i++) {
    const blank = document.createElement('div');
    blank.className = 'calendar-cell muted-cell';
    grid.appendChild(blank);
  }

  for (let day = 1; day <= last.getDate(); day++) {
    const date = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth(), day);
    const dateStr = isoDate(date);
    const sessions = data.history.filter(s => s.date === dateStr);
    const cell = document.createElement('div');
    cell.className = `calendar-cell ${sessions.length ? 'has-workout' : ''} ${selectedCalendarDate === dateStr ? 'selected' : ''}`;
    cell.innerHTML = `<div>${day}</div>${sessions.length ? `<div class="calendar-dot"></div><div class="muted">${sessions.length} sessione/i</div>` : ''}`;
    cell.addEventListener('click', () => {
      selectedCalendarDate = dateStr;
      renderCalendar();
      renderCalendarDetails(dateStr);
    });
    grid.appendChild(cell);
  }
}

function renderCalendarDetails(dateStr) {
  const box = document.getElementById('calendarDayDetails');
  const sessions = data.history.filter(s => s.date === dateStr);
  box.innerHTML = sessions.length
    ? sessions.map(session => `<div class="week-block"><strong>${session.workoutName}</strong><div class="muted">${formatDate(session.date)}</div><div>${session.entries.map(e => e.exerciseName).join(', ')}</div></div>`).join('')
    : '<div class="muted">Nessun allenamento salvato in questo giorno.</div>';
}

function getAllSuggestions() {
  const seen = new Set();
  const out = [];
  [...data.history].reverse().forEach(session => {
    session.entries.forEach(entry => {
      if (seen.has(entry.exerciseName)) return;
      seen.add(entry.exerciseName);
      const recommended = getRecommendedWeight(entry.exerciseName, entry.category, entry.targetReps);
      const lastWeight = getLastAverageWeight(entry.exerciseName);
      if (recommended != null && lastWeight != null) {
        out.push({ name: entry.exerciseName, recommended, lastWeight });
      }
    });
  });
  return out.slice(0, 12);
}

function getRecommendedWeight(exerciseName, category = 'upper', targetReps = 8) {
  const lastEntry = getLastEntry(exerciseName);
  if (!lastEntry) return null;
  const weights = lastEntry.sets.map(s => s.weight).filter(Boolean);
  if (!weights.length) return null;
  const lastWeight = roundToHalf(weights.reduce((a, b) => a + b, 0) / weights.length);
  const allHitTarget = lastEntry.sets.every(s => s.reps >= targetReps);
  const averageReps = lastEntry.sets.reduce((a, b) => a + b.reps, 0) / lastEntry.sets.length;
  const increment = getIncrement(category);
  if (allHitTarget) return roundToHalf(lastWeight + increment);
  if (averageReps <= targetReps - 2) return Math.max(0, roundToHalf(lastWeight - increment));
  return lastWeight;
}

function getIncrement(category) {
  if (category === 'lower') return data.settings.lowerIncrement;
  if (category === 'isolation') return data.settings.isolationIncrement;
  return data.settings.upperIncrement;
}

function getLastAverageWeight(exerciseName) {
  const entry = getLastEntry(exerciseName);
  if (!entry) return null;
  const weights = entry.sets.map(s => s.weight).filter(Boolean);
  if (!weights.length) return null;
  return roundToHalf(weights.reduce((a, b) => a + b, 0) / weights.length);
}

function getLastEntry(exerciseName) {
  const sessions = [...data.history].reverse();
  for (const session of sessions) {
    const found = session.entries.find(e => e.exerciseName === exerciseName);
    if (found) return found;
  }
  return null;
}

function startTimer(exerciseId) {
  const workout = data.workouts.find(w => w.id === selectedWorkoutId);
  const exercise = workout.exercises.find(ex => ex.id === exerciseId);
  let remaining = exercise.restSeconds;
  const timerBox = document.getElementById(`timer-${exerciseId}`);

  if (timers.has(exerciseId)) clearInterval(timers.get(exerciseId));

  timerBox.textContent = formatTime(remaining);
  const interval = setInterval(() => {
    remaining -= 1;
    timerBox.textContent = formatTime(remaining);
    if (remaining <= 0) {
      clearInterval(interval);
      timers.delete(exerciseId);
      timerBox.textContent = 'GO';
      toast(`Recupero finito: ${exercise.name}`);
    }
  }, 1000);
  timers.set(exerciseId, interval);
}

function exportData() {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `workout-backup-${todayString()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function importData(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = event => {
    try {
      const parsed = JSON.parse(event.target.result);
      data = mergeData(parsed);
      saveData();
      selectedWorkoutId = data.workouts[0]?.id;
      renderAll();
      toast('Backup importato.');
    } catch {
      toast('File non valido.');
    }
  };
  reader.readAsText(file);
}

function getCurrentWeekSessions() {
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  monday.setHours(0,0,0,0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return data.history.filter(s => {
    const date = new Date(`${s.date}T00:00:00`);
    return date >= monday && date <= sunday;
  });
}

function groupByWeek(history) {
  return history.reduce((acc, session) => {
    const key = getWeekKey(session.date);
    acc[key] ||= [];
    acc[key].push(session);
    return acc;
  }, {});
}

function getWeekKey(dateStr) {
  const date = new Date(`${dateStr}T00:00:00`);
  const temp = new Date(date.valueOf());
  const dayNum = (date.getDay() + 6) % 7;
  temp.setDate(temp.getDate() - dayNum + 3);
  const firstThursday = new Date(temp.getFullYear(), 0, 4);
  const diff = temp - firstThursday;
  const week = 1 + Math.round(diff / (7 * 24 * 3600 * 1000));
  return `${temp.getFullYear()} - ${week}`;
}

function statCard(label, value) {
  return `<div class="stat"><div class="muted">${label}</div><div class="value">${value}</div></div>`;
}

function todayString() {
  return isoDate(new Date());
}
function isoDate(date) {
  return date.toISOString().slice(0, 10);
}
function formatDate(dateStr) {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
function formatTime(seconds) {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0');
  const s = String(Math.max(0, seconds % 60)).padStart(2, '0');
  return `${m}:${s}`;
}
function roundToHalf(num) {
  return Math.round(num * 2) / 2;
}

function toast(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2400);
}

init();
