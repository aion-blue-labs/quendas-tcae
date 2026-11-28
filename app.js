const STORAGE_KEY = 'quendas_tcae_v1';
const LEGACY_STORAGE_KEY = 'quendas_cris_v1';

const SHIFTS = {
  M:  { label: 'Mañá',    code: 'M', color: '#e7a1c3', ink: '#542038', hours: 7 },
  T:  { label: 'Tarde',   code: 'T', color: '#a6cf55', ink: '#2d4708', hours: 7 },
  N:  { label: 'Noite',   code: 'N', color: '#80cbed', ink: '#163f60', hours: 10 },
  S:  { label: 'Saínte',  code: '/', color: '#fff39d', ink: '#746400', hours: 0 },
  L:  { label: 'Libre',   code: 'L', color: '#f2b17f', ink: '#71401f', hours: 0 },
  LD: { label: 'Libre disp.', code: 'LD', color: '#b8b0df', ink: '#453d75', hours: 7 },
  OPE:{ label: 'OPE',     code: 'OPE', color: '#ef6f9c', ink: '#4f0d25', hours: 7 },
  B:  { label: 'Baixa',   code: 'B', color: '#82cdb7', ink: '#174f40', hours: 0 }
};

const $ = (selector) => document.querySelector(selector);
const calendarEl = $('#calendar');
const paletteEl = $('#shiftPalette');
const summaryEl = $('#summaryGrid');
const monthNameEl = $('#monthName');
const yearNameEl = $('#yearName');
const summaryMonthEl = $('#summaryMonth');
const totalHoursEl = $('#totalHours');
const toastEl = $('#toast');

let data = loadData();
let view = new Date();
view.setDate(1);
let selectedShift = null;

const months = ['xaneiro','febreiro','marzo','abril','maio','xuño','xullo','agosto','setembro','outubro','novembro','decembro'];

function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved) || {};

    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!legacy) return {};

    const migrated = JSON.parse(legacy) || {};
    localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
    return migrated;
  }
  catch { return {}; }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function dateKey(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function renderPalette() {
  paletteEl.innerHTML = '';
  Object.entries(SHIFTS).forEach(([key, shift]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `shift-option${selectedShift === key ? ' selected' : ''}`;
    button.style.background = shift.color;
    button.style.color = shift.ink;
    button.innerHTML = `<strong>${shift.code}</strong><span>${shift.label}</span>`;
    button.addEventListener('click', () => {
      selectedShift = selectedShift === key ? null : key;
      renderPalette();
      showToast(selectedShift ? `Seleccionado: ${shift.label}` : 'Selección cancelada');
    });
    paletteEl.appendChild(button);
  });
}

function renderCalendar() {
  const year = view.getFullYear();
  const month = view.getMonth();
  monthNameEl.textContent = months[month];
  yearNameEl.textContent = year;
  $('#monthPicker').setAttribute('aria-label', `Escoller mes. ${months[month]} ${year}`);
  summaryMonthEl.textContent = `${months[month][0].toUpperCase()}${months[month].slice(1)} ${year}`;
  calendarEl.innerHTML = '';

  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevDays = new Date(year, month, 0).getDate();
  const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  const now = new Date();

  for (let i = 0; i < totalCells; i++) {
    const dayNumber = i - firstWeekday + 1;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'day';

    if (dayNumber < 1 || dayNumber > daysInMonth) {
      const display = dayNumber < 1 ? prevDays + dayNumber : dayNumber - daysInMonth;
      button.classList.add('outside');
      button.innerHTML = `<span class="day-number">${display}</span>`;
    } else {
      const key = dateKey(year, month, dayNumber);
      const shiftKey = data[key];
      const shift = SHIFTS[shiftKey];
      if (year === now.getFullYear() && month === now.getMonth() && dayNumber === now.getDate()) button.classList.add('today');
      if (shift) {
        button.style.background = shift.color;
        button.style.color = shift.ink;
      }
      button.setAttribute('aria-label', `${dayNumber}${shift ? ` ${shift.code} ${shift.label}` : ''}, ${months[month]} ${year}`);
      button.innerHTML = `<span class="day-number">${dayNumber}</span>${shift ? `<strong class="shift-code">${shift.code}</strong><span class="shift-label">${shift.label}</span>` : '<span></span><span></span>'}`;
      button.addEventListener('click', () => markDay(key, shiftKey));
    }
    calendarEl.appendChild(button);
  }
  renderSummary();
}

function markDay(key, existing) {
  if (selectedShift) {
    if (existing === selectedShift) delete data[key];
    else data[key] = selectedShift;
  } else if (existing) {
    delete data[key];
  } else {
    showToast('Escolle primeiro unha quenda');
    return;
  }
  saveData();
  renderCalendar();
}

function monthEntries() {
  const prefix = `${view.getFullYear()}-${String(view.getMonth() + 1).padStart(2, '0')}-`;
  return Object.entries(data).filter(([date]) => date.startsWith(prefix));
}

function renderSummary() {
  const counts = {};
  let hours = 0;
  monthEntries().forEach(([, key]) => {
    counts[key] = (counts[key] || 0) + 1;
    hours += SHIFTS[key]?.hours || 0;
  });
  totalHoursEl.textContent = hours;
  summaryEl.innerHTML = '';
  Object.entries(SHIFTS).forEach(([key, shift]) => {
    const item = document.createElement('div');
    item.className = 'summary-item';
    item.innerHTML = `<span class="dot" style="background:${shift.color}"></span><span class="name">${shift.label}</span><strong>${counts[key] || 0}</strong>`;
    summaryEl.appendChild(item);
  });
}

function changeMonth(amount) {
  view.setMonth(view.getMonth() + amount);
  renderCalendar();
}

function showToast(text) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toastEl.classList.remove('show'), 1800);
}

function summaryText() {
  const counts = {};
  let hours = 0;
  monthEntries().forEach(([, key]) => {
    counts[key] = (counts[key] || 0) + 1;
    hours += SHIFTS[key]?.hours || 0;
  });
  const lines = Object.entries(SHIFTS).filter(([key]) => counts[key]).map(([key, shift]) => `${shift.label}: ${counts[key]}`);
  return `Quendas de ${months[view.getMonth()]} ${view.getFullYear()}\n${lines.join('\n')}\nHoras previstas: ${hours}`;
}

$('#prevMonth').addEventListener('click', () => changeMonth(-1));
$('#nextMonth').addEventListener('click', () => changeMonth(1));
$('#todayBtn').addEventListener('click', () => { view = new Date(); view.setDate(1); renderCalendar(); });
$('#clearSelection').addEventListener('click', () => { selectedShift = null; renderPalette(); });

const dialog = $('#dateDialog');
months.forEach((name, index) => $('#dialogMonth').add(new Option(name[0].toUpperCase() + name.slice(1), index)));
$('#monthPicker').addEventListener('click', () => {
  $('#dialogMonth').value = view.getMonth();
  $('#dialogYear').value = view.getFullYear();
  dialog.showModal();
});
$('#goToDate').addEventListener('click', (event) => {
  event.preventDefault();
  view = new Date(Number($('#dialogYear').value), Number($('#dialogMonth').value), 1);
  dialog.close();
  renderCalendar();
});

$('#shareSummary').addEventListener('click', async () => {
  const text = summaryText();
  try {
    if (navigator.share) await navigator.share({ title: 'As miñas quendas', text });
    else { await navigator.clipboard.writeText(text); showToast('Resumo copiado'); }
  } catch (error) { if (error.name !== 'AbortError') showToast('Non se puido compartir'); }
});

$('#exportBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), shifts: data }, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `copia-quendas-${new Date().toISOString().slice(0,10)}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
});

$('#importInput').addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    data = parsed.shifts || parsed;
    saveData();
    renderCalendar();
    showToast('Copia restaurada');
  } catch { showToast('A copia non é válida'); }
  event.target.value = '';
});

if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js'));

renderPalette();
renderCalendar();
