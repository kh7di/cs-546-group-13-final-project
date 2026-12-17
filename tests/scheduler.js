import { findOpenings, statusBlock } from "../data/availability.js";
import { checkDuration, checkRange } from "../public/js/scheduleChecks.js";

const minute = 60000;
const range = checkRange("2028-03-12T06:30:00.000Z", "2028-03-12T07:30:00.000Z");
const hour = checkDuration("60", range);
if (hour !== range.to - range.from) {
  throw "Expected an hour of elapsed time across the daylight saving change.";
}

const busy = [
  {start: 40 * minute, end: 50 * minute},
  {start: -minute, end: 10 * minute},
  {start: 5 * minute, end: 20 * minute},
  {start: 6 * minute, end: 7 * minute},
  {start: 50 * minute, end: 60 * minute}
];
const openings = findOpenings(0, hour, 20 * minute, busy);
if (openings.length !== 1 || openings[0].start !== 20 * minute || openings[0].end !== 40 * minute) {
  throw "Expected one exact fit between overlapping commitments.";
}
if (findOpenings(0, hour, 21 * minute, busy).length !== 0) {
  throw "An opening one minute too short should be excluded.";
}
if (findOpenings(0, hour, hour, []).length !== 1) {
  throw "An empty calendar should allow the whole range.";
}

for (let status of ["busy", "away"]) {
  const person = {status: status, statusUpdatedAt: range.from};
  const block = statusBlock(person);
  if (block.start !== range.from - 0 || block.end !== range.to - 0) {
    throw "Expected one hour blocked by the manual status.";
  }
  person.statusFromCalendar = true;
  if (statusBlock(person)) {
    throw "Resetting to the calendar should remove the manual block.";
  }
}
if (statusBlock({status: "free", statusUpdatedAt: range.from})) {
  throw "Free should not add a block.";
}

for (let value of ["", "0", "61", "-1", "3.5", "1e1", "abc"]) {
  let rejected = false;
  try {
    checkDuration(value, range);
  } catch (e) {
    rejected = true;
  }
  if (!rejected) {
    throw "Invalid duration accepted.";
  }
}
for (let end of ["invalid", "2028-01-01T00:00:00.000Z", "2028-04-01T00:00:00.000Z"]) {
  let rejected = false;
  try {
    checkRange("2028-01-01T00:00:00.000Z", end);
  } catch (e) {
    rejected = true;
  }
  if (!rejected) {
    throw "Invalid search range accepted.";
  }
}
