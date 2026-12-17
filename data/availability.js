const minute = 60000;

export const statusBlock = (person) => {
  if (person.status !== "busy" && person.status !== "away") {
    return null;
  }
  if (!person.statusUpdatedAt || person.statusFromCalendar) {
    return null;
  }

  const start = person.statusUpdatedAt - 0;
  return {start: start, end: start + 60 * minute};
};

export const findOpenings = (from, to, duration, busy) => {
  const openings = [];
  busy.sort((first, second) => {
    return first.start - second.start;
  });

  let start = from;
  for (let block of busy) {
    if (block.start < to && block.end > start) {
      if (start + duration <= block.start) {
        openings.push({start: start, end: block.start});
      }
      while (start < block.end && start < to) {
        start = start + minute;
      }
    }
  }
  if (start + duration <= to) {
    openings.push({start: start, end: to});
  }
  return openings;
};
