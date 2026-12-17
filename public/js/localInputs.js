import {DateTime} from './luxon.mjs';
import {instants, zoneOrUTC} from './zones.js';

export const zone = zoneOrUTC(document.body.dataset.zone);
export const format = iso => DateTime.fromISO(iso, {zone}).toLocaleString({
  ...DateTime.DATETIME_MED, timeZoneName:'shortOffset'
});

const choices = new WeakMap();
function options(field) {
  return instants(DateTime, field.value, field.form.dataset.zone || zone);
}

// Only show the offset picker for a wall time that happens twice.
export function refreshChoice(field, saved) {
  choices.get(field)?.parentElement.remove();
  choices.delete(field);
  field.setCustomValidity('');
  if (!field.value) return;
  let times;
  try { times = options(field); }
  catch (error) {
    field.setCustomValidity(String(error));
    return;
  }
  if (times.length < 2) return;
  const label = document.createElement('label');
  label.className = 'offset-choice';
  label.textContent = 'This time occurs twice. Choose which one ';
  const select = document.createElement('select');
  select.required = true;
  select.add(new Option('Choose an offset', ''));
  times.forEach((time, i) => {
    const name = (i ? 'Second' : 'First') + ' (UTC' + time.toFormat('ZZ') + ')';
    select.add(new Option(name, time.toUTC().toISO(), false, +time === Date.parse(saved)));
  });
  label.append(select);
  field.closest('label').after(label);
  choices.set(field, select);
}

export function localTime(field) {
  const times = options(field);
  if (times.length === 1) return times[0].toUTC().toISO();
  const selected = choices.get(field)?.value;
  if (!times.some(t => t.toUTC().toISO() === selected)) throw 'Choose the first or second time.';
  return selected;
}

for (const field of document.querySelectorAll('input[type=datetime-local]')) {
  const saved = field.form.querySelector('input[type=hidden][name="'+field.name.replace(/^local(.)/, (_,c)=>c.toLowerCase())+'"]');
  refreshChoice(field, saved?.value);
  field.addEventListener('input', () => refreshChoice(field));
}
