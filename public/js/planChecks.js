export function checkId(id) {
  if (typeof id !== 'string' || !/^[a-f0-9]{24}$/.test(id)) throw 'Invalid ID.';
  return id;
}

function date(value) {
  if (
    typeof value !== 'string' ||
    !/^20\d\d-/.test(value) ||
    isNaN(Date.parse(value)) ||
    new Date(value).toISOString() !== value
  )
    throw 'Enter a valid date between 2000 and 2099.';
  return new Date(value);
}

export function checkPlan(input) {
  if (!input || typeof input !== 'object') throw 'Missing form.';
  const { action, id, username, scope, start, end, unit, frequency, until, zone } = input;
  if (action === 'send') {
    if (typeof username !== 'string' || !/^[a-z0-9]{5,15}$/i.test(username.trim()))
      throw 'Use a username with 5–15 letters or digits.';
    return { action, username: username.trim().toLowerCase() };
  }
  if (action !== 'personal') checkId(id);
  if (['accept', 'decline', 'join', 'pass', 'maybe'].includes(action)) return { action, id };
  if (action === 'remove') {
    if (!['one', 'future', 'all'].includes(scope)) throw 'Choose what to remove.';
    return { action, id, scope, start: date(start) };
  }
  if (!['personal', 'invite', 'edit'].includes(action)) throw 'Invalid action.';
  const event = { start: date(start), end: date(end), recurring: null };
  if (event.end <= event.start) throw 'End must be after start.';
  for (const key of ['name', 'location', 'description']) {
    const value = input[key];
    const limit = key === 'description' ? 500 : 100;
    if (typeof value !== 'string' || value.trim().length > limit || /[<>]/.test(value))
      throw 'Check ' + key + ' length and remove angle brackets.';
    event[key] = value.trim();
  }
  if (!event.name) throw 'Enter an event name.';
  if (action === 'invite' && event.start <= new Date()) throw 'Choose a future time.';
  if (unit !== '') {
    if (action === 'invite' || !['day', 'week', 'month', 'year'].includes(unit))
      throw 'Invalid repeat option.';
    if (typeof frequency !== 'string' || !/^([1-9]|[1-9]\d)$/.test(frequency))
      throw 'Repeat every 1 to 99 units.';
    if (typeof zone !== 'string' || !zone || zone.length > 80) throw 'Invalid time zone.';
    try {
      new Intl.DateTimeFormat('en', { timeZone: zone });
    } catch {
      throw 'Invalid time zone.';
    }
    const last = until === '' ? null : date(until);
    if (last && last < event.start) throw 'Series ends before it starts.';
    event.recurring = { unit, frequency: Number(frequency), until: last, zone, exceptions: [] };
  }
  return { action, id, event };
}

export { date };
