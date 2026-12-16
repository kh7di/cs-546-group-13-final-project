// CALENDAR PAGE
// draws the month/week grid in the user's time zone and fills it with events from GET /api/events.
// days in the grid are "plain dates": a Date at utc midnight that only stands for a calendar day,
// so adding days never trips over daylight saving. real instants only come in when talking to the server.

import { openEditDialog, openRemoveDialog, respondToInvite } from './eventActions.js';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
// month cells get cramped, the rest goes behind a "+N more" link to the week view
const MAX_CHIPS_PER_MONTH_CELL = 3;

// ---- time zone helpers ----

const isValidTimeZone = (timeZone) => {
  if (typeof timeZone !== 'string' || timeZone.trim() === '') return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timeZone });
    return true;
  } catch (e) {
    return false;
  }
};

// the year/month/day/hour/minute/second an instant shows up as in that time zone
const getZonedParts = (date, timeZone) => {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hourCycle: 'h23'
  });
  const parts = {};
  for (const part of formatter.formatToParts(date)) {
    parts[part.type] = Number(part.value);
  }
  return parts;
};

// how far ahead of utc the time zone is at that instant, in ms (new york in winter is -5 hours)
const getOffsetMs = (date, timeZone) => {
  const parts = getZonedParts(date, timeZone);
  const asIfUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  // the formatter drops milliseconds, so drop them here too before comparing
  return asIfUtc - Math.floor(date.getTime() / 1000) * 1000;
};

// the real instant when a plain date starts (midnight) in the time zone
const startOfDayIn = (plainDate, timeZone) => {
  const guess = plainDate.getTime();
  const firstOffset = getOffsetMs(new Date(guess), timeZone);
  let result = guess - firstOffset;
  // if daylight saving changes between the guess and the answer, the second offset is the right one
  const secondOffset = getOffsetMs(new Date(result), timeZone);
  if (secondOffset !== firstOffset) result = guess - secondOffset;
  return new Date(result);
};

// ---- plain date helpers ----

const makePlainDate = (year, month, day) => new Date(Date.UTC(year, month - 1, day));

const addDays = (plainDate, days) => {
  const result = new Date(plainDate.getTime());
  result.setUTCDate(result.getUTCDate() + days);
  return result;
};

// day 1 first, so jan 31 + 1 month doesn't roll over into march
const addMonths = (plainDate, months) => makePlainDate(plainDate.getUTCFullYear(), plainDate.getUTCMonth() + 1 + months, 1);

const todayIn = (timeZone) => {
  const parts = getZonedParts(new Date(), timeZone);
  return makePlainDate(parts.year, parts.month, parts.day);
};

const sameDay = (a, b) => a.getTime() === b.getTime();

// YYYY-MM-DD for <time datetime="...">
const toDateString = (plainDate) => plainDate.toISOString().slice(0, 10);

// weeks start on sunday, same as the "this week" card on the profile
const getGridDays = (view, anchor) => {
  let first = undefined;
  let count = undefined;
  if (view === 'month') {
    const firstOfMonth = makePlainDate(anchor.getUTCFullYear(), anchor.getUTCMonth() + 1, 1);
    first = addDays(firstOfMonth, -firstOfMonth.getUTCDay());
    count = 42;
  } else {
    first = addDays(anchor, -anchor.getUTCDay());
    count = 7;
  }
  const days = [];
  for (let i = 0; i < count; i++) days.push(addDays(first, i));
  return days;
};

// ---- formatting ----

// plain dates are utc midnights, so they get formatted in utc to keep the same day
const formatPlain = (plainDate, options) => new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(plainDate);

const getTitle = (view, anchor, days) => {
  if (view === 'month') return formatPlain(anchor, { month: 'long', year: 'numeric' });
  const formatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  return formatter.formatRange(days[0], days[days.length - 1]);
};

const formatTime = (date, timeZone) => new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: timeZone }).format(date);

// "10:00 – 11:15 AM". formatRange puts dates on both sides when the end is midnight (the next day),
// so those get joined by hand instead
const formatTimeRange = (start, end, dayEnd, timeZone) => {
  if (end < dayEnd) {
    return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: timeZone }).formatRange(start, end);
  }
  return `${formatTime(start, timeZone)} – ${formatTime(end, timeZone)}`;
};

// what time to show on a chip for that day. multi day events show how they cover the day instead
const getTimeLabel = (occurrence, dayStart, dayEnd, timeZone) => {
  const startsToday = occurrence.start >= dayStart;
  const endsToday = occurrence.end <= dayEnd;
  if (!startsToday && !endsToday) return 'All day';
  if (!startsToday) return `Until ${formatTime(occurrence.end, timeZone)}`;
  if (!endsToday) return `${formatTime(occurrence.start, timeZone)} onward`;
  return formatTimeRange(occurrence.start, occurrence.end, dayEnd, timeZone);
};

const TYPE_LABELS = { personal: 'Personal', group: 'Group', quick_planning: 'Quick plan' };

// ---- dom stuff ----

const page = document.getElementById('calendar-page');

if (page) {
  const titleHeading = document.getElementById('calendar-title');
  const zoneNote = document.getElementById('calendar-zone');
  const errorBox = document.getElementById('calendar-error');
  const gridWrapper = document.getElementById('calendar-grid');
  const prevButton = document.getElementById('calendar-prev');
  const nextButton = document.getElementById('calendar-next');
  const todayButton = document.getElementById('calendar-today');
  const monthButton = document.getElementById('view-month');
  const weekButton = document.getElementById('view-week');

  // the profile's zone wins. if it's missing or not a real zone, use the browser's and say so
  const savedZone = page.dataset.timeZone;
  const timeZone = isValidTimeZone(savedZone) ? savedZone : Intl.DateTimeFormat().resolvedOptions().timeZone;
  zoneNote.textContent = isValidTimeZone(savedZone)
    ? `Times are shown in ${timeZone}.`
    : `Your profile has no valid time zone, so times are shown in this browser's zone (${timeZone}).`;

  // remembers month vs week between visits
  const savedView = window.localStorage.getItem('calendarView');
  let view = savedView === 'week' ? 'week' : 'month';
  let anchor = todayIn(timeZone);
  const day = new URLSearchParams(location.search).get("day");
  if (day && /^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(day) && !isNaN(Date.parse(day))) anchor = new Date(day);
  // clicking next quickly can send two requests, only the newest one is allowed to draw
  let latestRequest = 0;

  const showError = (message) => {
    errorBox.textContent = message;
    errorBox.hidden = false;
  };

  const clearError = () => {
    errorBox.textContent = '';
    errorBox.hidden = true;
  };

  const makeElement = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };

  // one event inside a day cell. everything from the server goes in with textContent so nothing can inject html
  const makeChip = (occurrence, dayStart, dayEnd) => {
    const chip = makeElement('li', `event-chip event-${occurrence.type} event-status-${occurrence.status}`);
    chip.appendChild(makeElement('span', 'event-time', getTimeLabel(occurrence, dayStart, dayEnd, timeZone)));
    // quick plans say who they're with, like the profile's invitations list. the edit form still gets the plain name
    const shownName = occurrence.withUsername ? `${occurrence.name} with @${occurrence.withUsername}` : occurrence.name;
    chip.appendChild(makeElement('span', 'event-name', shownName));

    // color alone shouldn't be the only way to tell a tentative event apart
    if (occurrence.status === 'tentative') chip.appendChild(makeElement('span', 'event-tag', 'Tentative'));

    if (view === 'week') {
      const details = [TYPE_LABELS[occurrence.type] || 'Event'];
      if (occurrence.groupName) details.push(occurrence.groupName);
      if (occurrence.isRecurring) details.push('Repeats');
      chip.appendChild(makeElement('span', 'event-meta', details.join(' · ')));
      if (occurrence.location) chip.appendChild(makeElement('span', 'event-meta', occurrence.location));
    }
    // the invited friend gets accept/decline on a pending quick plan, styled like edit/remove.
    // once accepted, accept turns into "tentative" so they can take it back
    if (occurrence.inviteAnswer) {
      const actions = makeElement('div', 'event-actions');
      const accepted = occurrence.inviteAnswer === 'accepted';
      const accept = makeElement('button', accepted ? 'maybe-event' : 'accept-event', accepted ? 'Tentative' : 'Accept');
      accept.type = 'button';
      accept.dataset.respond = accepted ? 'maybe' : 'join';
      accept.dataset.id = occurrence.id;
      accept.setAttribute('aria-label', accepted ? `Mark ${shownName} as tentative` : 'Accept ' + shownName);
      const decline = makeElement('button', 'decline-event', 'Decline');
      decline.type = 'button';
      decline.dataset.respond = 'pass';
      decline.dataset.id = occurrence.id;
      decline.setAttribute('aria-label', 'Decline ' + shownName);
      for (const button of [accept, decline]) {
        button.addEventListener('click', () => respondToInvite(button, loadCalendar));
        actions.appendChild(button);
      }
      chip.appendChild(actions);
    }
    // the server only sets canEdit for the creator (personal events and tentative plans)
    if (occurrence.canEdit) {
      // edit and remove sit on one row, each taking half of it (see planning.css)
      const actions = makeElement('div', 'event-actions');
      const edit = makeElement('button', 'edit-event', 'Edit');
      edit.type = 'button';
      edit.setAttribute('aria-label', 'Edit ' + shownName);
      edit.addEventListener('click', () => openEditDialog(occurrence, timeZone));
      actions.appendChild(edit);

      const remove = makeElement('button','remove-event','Remove');
      remove.type = 'button';
      remove.setAttribute('aria-label','Remove ' + shownName);
      remove.addEventListener('click', () => openRemoveDialog(occurrence, timeZone));
      actions.appendChild(remove);
      chip.appendChild(actions);
    }
    return chip;
  };

  const goToWeekOf = (plainDate) => {
    view = 'week';
    anchor = plainDate;
    window.localStorage.setItem('calendarView', view);
    loadCalendar();
  };

  const drawGrid = (days, occurrences) => {
    const today = todayIn(timeZone);
    const table = makeElement('table', `calendar-grid calendar-${view}`);

    const headRow = document.createElement('tr');
    for (const dayName of DAY_NAMES) {
      const th = makeElement('th', '', dayName);
      th.scope = 'col';
      headRow.appendChild(th);
    }
    const thead = document.createElement('thead');
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    let row = undefined;
    days.forEach((day, index) => {
      if (index % 7 === 0) {
        row = document.createElement('tr');
        tbody.appendChild(row);
      }

      const cell = document.createElement('td');
      if (view === 'month' && day.getUTCMonth() !== anchor.getUTCMonth()) cell.classList.add('other-month');
      if (sameDay(day, today)) {
        cell.classList.add('today');
        cell.setAttribute('aria-current', 'date');
      }

      // clicking a date in month view opens that week
      const dateLabel = view === 'month' ? makeElement('button', 'cell-date') : makeElement('span', 'cell-date');
      if (view === 'month') {
        dateLabel.type = 'button';
        dateLabel.setAttribute('aria-label', `Show the week of ${formatPlain(day, { month: 'long', day: 'numeric' })}`);
        dateLabel.addEventListener('click', () => goToWeekOf(day));
      }
      const time = makeElement('time', '', String(day.getUTCDate()));
      time.dateTime = toDateString(day);
      dateLabel.appendChild(time);
      cell.appendChild(dateLabel);

      // an event lands on every day it overlaps, so a 3 day trip shows on all 3
      const dayStart = startOfDayIn(day, timeZone);
      const dayEnd = startOfDayIn(addDays(day, 1), timeZone);
      const dayEvents = occurrences.filter((occurrence) => occurrence.start < dayEnd && occurrence.end > dayStart);

      if (dayEvents.length > 0) {
        const list = makeElement('ul', 'cell-events');
        const shown = view === 'month' ? dayEvents.slice(0, MAX_CHIPS_PER_MONTH_CELL) : dayEvents;
        for (const occurrence of shown) list.appendChild(makeChip(occurrence, dayStart, dayEnd));
        cell.appendChild(list);

        if (shown.length < dayEvents.length) {
          const more = makeElement('button', 'more-events', `+${dayEvents.length - shown.length} more`);
          more.type = 'button';
          more.addEventListener('click', () => goToWeekOf(day));
          cell.appendChild(more);
        }
      } else if (view === 'week') {
        cell.appendChild(makeElement('p', 'no-events', 'No events'));
      }

      row.appendChild(cell);
    });
    table.appendChild(tbody);
    gridWrapper.replaceChildren(table);
  };

  const updateControls = () => {
    monthButton.setAttribute('aria-pressed', String(view === 'month'));
    weekButton.setAttribute('aria-pressed', String(view === 'week'));
    prevButton.setAttribute('aria-label', view === 'month' ? 'Previous month' : 'Previous week');
    nextButton.setAttribute('aria-label', view === 'month' ? 'Next month' : 'Next week');
  };

  const loadCalendar = async () => {
    clearError();
    updateControls();

    const days = getGridDays(view, anchor);
    titleHeading.textContent = getTitle(view, anchor, days);
    document.title = `Overlap | ${titleHeading.textContent}`;

    const from = startOfDayIn(days[0], timeZone);
    const to = startOfDayIn(addDays(days[days.length - 1], 1), timeZone);
    const requestNumber = ++latestRequest;

    let data = {};
    try {
      const response = await fetch(`/api/events?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`);
      // a crashed server might not send json back, so don't let parsing blow up
      try {
        data = await response.json();
      } catch (e) {
        data = {};
      }
      if (requestNumber !== latestRequest) return;
      if (!response.ok) {
        showError(data.error || 'Could not load your events. Please try again.');
        drawGrid(days, []);
        return;
      }
    } catch (e) {
      if (requestNumber !== latestRequest) return;
      // fetch only throws when there was no response at all (server down, no internet)
      showError('Could not reach the server. Please try again.');
      drawGrid(days, []);
      return;
    }

    const occurrences = (Array.isArray(data.events) ? data.events : []).map((event) => ({
      ...event,
      start: new Date(event.start),
      end: new Date(event.end)
    }));
    drawGrid(days, occurrences);
  };

  prevButton.addEventListener('click', () => {
    anchor = view === 'month' ? addMonths(anchor, -1) : addDays(anchor, -7);
    loadCalendar();
  });

  nextButton.addEventListener('click', () => {
    anchor = view === 'month' ? addMonths(anchor, 1) : addDays(anchor, 7);
    loadCalendar();
  });

  todayButton.addEventListener('click', () => {
    anchor = todayIn(timeZone);
    loadCalendar();
  });

  const switchView = (newView) => {
    if (view === newView) return;
    view = newView;
    window.localStorage.setItem('calendarView', view);
    // going from month to week lands on the week with today in it if today is in that month, otherwise the 1st
    const today = todayIn(timeZone);
    if (view === 'week' && today.getUTCMonth() === anchor.getUTCMonth() && today.getUTCFullYear() === anchor.getUTCFullYear()) {
      anchor = today;
    }
    loadCalendar();
  };

  monthButton.addEventListener('click', () => switchView('month'));
  weekButton.addEventListener('click', () => switchView('week'));

  loadCalendar();
}
