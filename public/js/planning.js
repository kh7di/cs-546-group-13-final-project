import { checkPoll, checkComment, checkMinimum } from "./pollChecks.js";
import { DateTime } from './luxon.mjs';
import { checkPlan } from './planChecks.js';

import {localTime, zone, format} from './localInputs.js';

for (const label of document.querySelectorAll('.zone')) label.textContent = zone;
for (const range of document.querySelectorAll('[data-start][data-end]')) {
  range.textContent =
    format(range.dataset.start) + ' – ' + format(range.dataset.end) + ' (' + zone + ')';
}

document.querySelector('#add-event')?.addEventListener('click', () => {
  document.querySelector('#event-dialog').showModal();
});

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
        data.zone = form.dataset.zone || zone;
        data.unit = data.unit || '';
        data.start = localTime(form.elements.start);
        data.end = localTime(form.elements.end);
        if (data.until && data.until === form.dataset.untilDay) data.until = form.dataset.until;
        else data.until = data.until ? DateTime.fromISO(data.until, {zone:data.zone}).endOf('day').toUTC().toISO() : '';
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
        location.assign('/calendar?day=' + DateTime.fromISO(data.start, {zone}).toISODate());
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
          start = localTime(document.getElementById("start-" + i));
        }
        if (end !== "") {
          end = localTime(document.getElementById("end-" + i));
        }
        input.start.push(start);
        input.end.push(end);
        document.getElementById("utc-start-" + i).value = start;
        document.getElementById("utc-end-" + i).value = end;
      }
      checkPoll(input);
    } catch (e) {
      event.preventDefault();
      message.textContent = typeof e === "string" ? e : "Check your poll details and times.";
    }
  });
}

for (let form of document.querySelectorAll(".comment-form")) {
  form.addEventListener("submit", (event) => {
    try {
      checkComment(form.querySelector("textarea").value);
    } catch (e) {
      event.preventDefault();
      form.querySelector("p").textContent = "Enter a comment between 1 and 500 characters.";
    }
  });
}

export { localTime, zone, format };

// The creator picks one option and a threshold before a poll becomes an event.
for (const form of document.querySelectorAll('form.poll-close')) {
  form.addEventListener('submit', event => {
    try {
      const data = new FormData(form);
      const choices = [...form.querySelectorAll('input[name="choice"]')];
      if (!choices.some((option, i) => option.checked && String(i) === data.get('choice')))
        throw 'Select a time from this poll.';
      checkMinimum(data.get('minimum'), form.elements.minimum.options.length);
    } catch (error) {
      event.preventDefault();
      form.querySelector('[role="alert"]').textContent = String(error);
    }
  });
}
