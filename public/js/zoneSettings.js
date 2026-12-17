import {checkZone, zoneOrUTC} from './zones.js';

const detected = zoneOrUTC(Intl.DateTimeFormat().resolvedOptions().timeZone);
const loginZone = document.querySelector('#login-zone');
if (loginZone) loginZone.value = detected;

const select = document.querySelector('#account-zone');
if (select) {
  const current = select.dataset.saved ? zoneOrUTC(select.dataset.saved) : detected;
  const zones = new Set(['UTC', detected, current, ...(Intl.supportedValuesOf?.('timeZone') || [])]);
  select.replaceChildren();
  for (const name of [...zones].sort()) {
    select.add(new Option(name.replaceAll('_',' '), name, name === current, name === current));
  }
  select.form.addEventListener('submit', async (event) => {
    const update = select.form.id === 'zone-form';
    if (update) event.preventDefault();
    try {
      const timeZone = checkZone(select.value);
      if (!update) return;
      const response = await fetch('/api/users/me/time-zone', {
        method:'PATCH', headers:{'Content-Type':'application/json'}, body:JSON.stringify({timeZone})
      });
      const result = await response.json();
      if (!response.ok) throw result.error;
      location.reload();
    } catch (error) {
      event.preventDefault();
      document.querySelector('#zone-error').textContent = typeof error === 'string'
        ? error : 'Could not save your time zone. Please try again.';
    }
  });
}
