import {refreshChoice, zone} from './localInputs.js';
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
  // Editing a series uses its original zone, even when the viewer has moved.
  timeZone = series.zone || timeZone;
  form.dataset.zone = timeZone;
  form.querySelector('.zone').textContent = timeZone;
  form.dataset.id = occurrence.id;
  form.elements.name.value = occurrence.name;
  form.elements.location.value = occurrence.location;
  form.elements.description.value = occurrence.description;
  form.elements.start.value = toLocalInput(new Date(series.start), timeZone);
  form.elements.end.value = toLocalInput(new Date(series.end), timeZone);
  refreshChoice(form.elements.start, series.start);
  refreshChoice(form.elements.end, series.end);
  form.elements.unit.value = series.unit;
  // quick plans can't repeat, so the repeat choice is hidden for them
  form.elements.unit.parentElement.hidden = occurrence.type === 'quick_planning';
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
  form.querySelector('.summary').textContent = occurrence.name + ' · ' + start.toLocaleString([], { timeZone, timeZoneName: 'shortOffset' });
  form.querySelector('[role=alert]').textContent = '';
  form.querySelectorAll('button').forEach((button) => (button.disabled = false));
  dialog.showModal();
};

// accept ("join"), decline ("pass") or go back to tentative ("maybe") on a quick plan invitation,
// same request the profile's invitations list sends.
// errors show up under the buttons, so they work the same on both pages
export const respondToInvite = async (button, onDone) => {
  const row = button.closest('.event-actions');
  const buttons = row.querySelectorAll('button');
  let message = row.nextElementSibling;
  if (!message || !message.classList.contains('event-action-error')) {
    message = document.createElement('p');
    message.className = 'event-action-error';
    message.setAttribute('role', 'alert');
    row.after(message);
  }
  message.textContent = '';
  buttons.forEach((b) => (b.disabled = true));

  let error = undefined;
  try {
    const response = await fetch('/api/planning', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: button.dataset.respond, id: button.dataset.id })
    });
    // a crashed server might not send json back
    let data = {};
    try {
      data = await response.json();
    } catch (e) {}
    if (!response.ok) error = data.error || 'Could not save your answer. Please try again.';
  } catch (e) {
    error = 'Could not reach the server. Please try again.';
  }

  if (error) {
    message.textContent = error;
    buttons.forEach((b) => (b.disabled = false));
    return;
  }
  onDone();
};

// the profile's week card is drawn by the server, so each button carries its event as json in data-event
// accepting or declining changes the invitations list on the profile too, so the whole page reloads
for (const button of document.querySelectorAll('.week-event [data-respond]')) {
  button.addEventListener('click', () => respondToInvite(button, () => location.reload()));
}

const weekButtons = document.querySelectorAll('.week-event [data-event]');
if (weekButtons.length > 0) {
  const timeZone = zone;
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

export { toLocalInput };
