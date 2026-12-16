// EDIT / REMOVE DIALOGS
// opens the dialogs from views/partials/eventDialogs.handlebars. used by the calendar page (calendar.js imports it)
// and the "this week" card on the profile. public/js/planning.js does the actual sending for both forms.

// datetime-local inputs want YYYY-MM-DDTHH:MM as the clock reads in the user's zone
const toLocalInput = (date, timeZone) => {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23'
  });
  const parts = {};
  for (const part of formatter.formatToParts(date)) {
    parts[part.type] = part.value.padStart(2, '0');
  }
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
};

// fills the edit form with the whole series, since saving changes every occurrence
export const openEditDialog = (occurrence, timeZone) => {
  const dialog = document.getElementById('edit-dialog');
  const form = dialog.querySelector('.planner');
  const series = occurrence.series;
  form.reset();
  form.dataset.id = occurrence.id;
  form.elements.name.value = occurrence.name;
  form.elements.location.value = occurrence.location;
  form.elements.description.value = occurrence.description;
  form.elements.start.value = toLocalInput(new Date(series.start), timeZone);
  form.elements.end.value = toLocalInput(new Date(series.end), timeZone);
  form.elements.unit.value = series.unit;
  form.elements.frequency.value = String(series.frequency);
  // planning.js sends the exact saved time back if this date isn't changed
  form.dataset.until = series.until;
  form.dataset.untilDay = series.until ? toLocalInput(new Date(series.until), timeZone).slice(0, 10) : '';
  form.elements.until.value = form.dataset.untilDay;
  // the change listener in planning.js shows or hides the repeat settings
  form.elements.unit.dispatchEvent(new Event('change'));
  form.querySelector('.series-note').hidden = !occurrence.isRecurring;
  form.querySelector('[role=alert]').textContent = '';
  form.querySelectorAll('button').forEach((button) => (button.disabled = false));
  dialog.showModal();
};

// occurrence.start can be a Date (calendar page) or an iso string (profile), new Date() handles both
export const openRemoveDialog = (occurrence, timeZone) => {
  const dialog = document.getElementById('remove-dialog');
  const form = dialog.querySelector('.planner');
  const start = new Date(occurrence.start);
  form.dataset.id = occurrence.id;
  form.dataset.start = start.toISOString();
  form.elements.scope.value = 'one';
  form.elements.scope.parentElement.hidden = !occurrence.isRecurring;
  form.querySelector('.summary').textContent = occurrence.name + ' · ' + start.toLocaleString([], { timeZone: timeZone });
  form.querySelector('[role=alert]').textContent = '';
  form.querySelectorAll('button').forEach((button) => (button.disabled = false));
  dialog.showModal();
};

// the profile's week card is drawn by the server, so each button carries its event as json in data-event
const weekButtons = document.querySelectorAll('.week-event [data-event]');
if (weekButtons.length > 0) {
  // same zone choice as planning.js: the profile's zone if it's real, otherwise the browser's
  let timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  try {
    if (document.body.dataset.zone) {
      new Intl.DateTimeFormat('en-US', { timeZone: document.body.dataset.zone });
      timeZone = document.body.dataset.zone;
    }
  } catch (e) {}

  for (const button of weekButtons) {
    button.addEventListener('click', () => {
      let occurrence = undefined;
      try {
        occurrence = JSON.parse(button.dataset.event);
      } catch (e) {
        return;
      }
      if (button.classList.contains('edit-event')) openEditDialog(occurrence, timeZone);
      else openRemoveDialog(occurrence, timeZone);
    });
  }
}
