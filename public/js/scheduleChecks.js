import { date } from "./planChecks.js";

export const checkRange = (start, end) => {
  const from = date(start);
  const to = date(end);
  if (to <= from) {
    throw "The end must be after the start.";
  }
  if (to - from > 62 * 24 * 60 * 60000) {
    throw "Choose a range of 62 days or less.";
  }
  return {from: from, to: to};
};

export const checkDuration = (value, range) => {
  if (typeof value !== "string" || !value || value.length > 5) {
    throw "Enter a duration in whole minutes.";
  }
  for (let digit of value) {
    if (!"0123456789".includes(digit)) {
      throw "Enter a duration in whole minutes.";
    }
  }
  const duration = value * 60000;
  if (duration < 60000 || duration > range.to - range.from) {
    throw "The duration must be at least one minute and fit in your search range.";
  }
  return duration;
};
