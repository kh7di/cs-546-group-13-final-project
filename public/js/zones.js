// Accept named zones and their IANA aliases, including names used by older browsers.
export function checkZone(value) {
  if (typeof value === 'string' && value.length <= 80 &&
      /^(UTC|GMT|[A-Za-z_]+(?:\/[A-Za-z0-9_+.-]+)+)$/.test(value)) {
    try {
      new Intl.DateTimeFormat('en', { timeZone: value });
      return value;
    } catch {}
  }
  throw 'Choose a valid time zone.';
}

export function zoneOrUTC(value) {
  try { return checkZone(value); } catch { return 'UTC'; }
}

// A local time can identify zero, one, or two instants when the clocks change.
export function instants(DateTime, value, zone) {
  const local = DateTime.fromISO(value, { zone: checkZone(zone) });
  if (!local.isValid || local.toFormat("yyyy-MM-dd'T'HH:mm") !== value)
    throw 'That local time does not exist. Check the date and daylight saving change.';
  return local.getPossibleOffsets().sort((a, b) => +a - +b);
}

export function midnight(DateTime, day, zone) {
  return DateTime.fromJSDate(day, {zone:'utc'}).setZone(zone, {keepLocalTime:true})
    .startOf('day').getPossibleOffsets().sort((a,b) => +a - +b)[0].toJSDate();
}
