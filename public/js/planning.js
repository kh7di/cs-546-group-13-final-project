import { checkPoll, checkComment } from "./pollChecks.js";
import { DateTime } from './luxon.mjs';
import { checkPlan } from './planChecks.js';

const saved = document.body.dataset.zone;
const zone = saved && DateTime.now().setZone(saved).isValid ? saved : DateTime.local().zoneName;
const format = (iso) => DateTime.fromISO(iso, { zone }).toLocaleString(DateTime.DATETIME_MED);

for (const label of document.querySelectorAll('.zone')) label.textContent = zone;
for (const range of document.querySelectorAll('[data-start][data-end]')) {
  range.textContent =
    format(range.dataset.start) + ' – ' + format(range.dataset.end) + ' (' + zone + ')';
}

document.querySelector('#add-event')?.addEventListener('click', () => {
  document.querySelector('#event-dialog').showModal();
});

function localTime(value) {
  const time = DateTime.fromISO(value, { zone });
  if (!time.isValid || time.toFormat("yyyy-MM-dd'T'HH:mm") !== value)
    throw 'Choose a valid local time. Check the daylight saving change.';
  return time.toJSDate().toISOString();
}

for (const form of document.querySelectorAll('.planner')) {
  const unit = form.elements.unit;
  if (unit) {
    const settings = form.querySelector('fieldset');
    unit.addEventListener('change', () => {
      settings.hidden = settings.disabled = !unit.value;
    });
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const message = form.querySelector('[role=alert]');
    const buttons = form.querySelectorAll('button');
    try {
      const data = Object.fromEntries(new FormData(form));
      data.action = form.dataset.action || event.submitter?.value;
      data.id = form.dataset.id;
      if (data.action === 'remove') data.start = form.dataset.start;
      if (['personal', 'invite', 'edit'].includes(data.action)) {
        data.zone = zone;
        data.unit = data.unit || '';
        data.start = localTime(data.start);
        data.end = localTime(data.end);
        // An untouched last date keeps its exact time, so occurrences removed later that day stay removed.
        if (data.until && data.until === form.dataset.untilDay) data.until = form.dataset.until;
        else data.until = data.until ? localTime(data.until + 'T23:59') : '';
      }
      checkPlan(data);
      buttons.forEach((button) => (button.disabled = true));
      message.textContent = 'Saving…';
      const response = await fetch('/api/planning', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      const result = await response.json();
      if (!response.ok) throw result.error;
      if (data.action === 'invite') location.assign('/profile');
      else if (data.action === 'personal' || (data.action === 'edit' && location.pathname === '/calendar'))
        location.assign('/calendar?day=' + form.elements.start.value.slice(0, 10));
      else location.reload();
    } catch (error) {
      buttons.forEach((button) => (button.disabled = false));
      message.textContent =
        typeof error === 'string' ? error : 'Could not save. Check your connection.';
    }
  });
}

const pollForm = document.getElementById("new-poll");
if (pollForm) {
  pollForm.addEventListener("submit", (event) => {
    const message = document.getElementById("poll-error");
    const input = {
      name: document.getElementById("poll-name").value,
      location: document.getElementById("poll-location").value,
      description: document.getElementById("poll-description").value,
      start: [],
      end: []
    };

    try {
      for (let i = 1; i <= 5; i++) {
        let start = document.getElementById("start-" + i).value;
        let end = document.getElementById("end-" + i).value;
        if (start !== "") {
          start = localTime(start);
        }
        if (end !== "") {
          end = localTime(end);
        }
        input.start.push(start);
        input.end.push(end);
        document.getElementById("utc-start-" + i).value = start;
        document.getElementById("utc-end-" + i).value = end;
      }
      checkPoll(input);
    } catch (e) {
      event.preventDefault();
      message.innerHTML = "Check your poll details and times.";
    }
  });
}

for (let form of document.querySelectorAll(".comment-form")) {
  form.addEventListener("submit", (event) => {
    try {
      checkComment(form.querySelector("textarea").value);
    } catch (e) {
      event.preventDefault();
      form.querySelector("p").innerHTML = "Enter a comment between 1 and 500 characters.";
    }
  });
}

export { localTime, zone, format };
