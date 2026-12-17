import { checkPlan } from "./planChecks.js";

export const checkPoll = (body) => {
  if (!Array.isArray(body.start) || !Array.isArray(body.end)) {
    throw "Enter at least two times.";
  }
  if (body.start.length !== body.end.length || body.start.length > 5) {
    throw "Enter a start and end for up to five options.";
  }

  let options = [];
  for (let i = 0; i < body.start.length; i++) {
    const start = body.start[i];
    const end = body.end[i];
    if (start !== "" || end !== "") {
      if (!start || !end) {
        throw "Enter both a start and an end for each option.";
      }
      checkPlan({
        action: "personal",
        name: body.name,
        location: body.location,
        description: body.description,
        start: start,
        end: end,
        unit: ""
      });
      if (Date.parse(end) - Date.parse(start) > 62 * 86400000)
        throw "Poll options cannot exceed 62 days.";
      for (let option of options) {
        if (option.start === start && option.end === end) {
          throw "Each time option must be different.";
        }
      }
      options.push({start: start, end: end, votes: []});
    }
  }

  if (options.length < 2) {
    throw "Add at least two different times.";
  }
  return options;
};

export const checkComment = (text) => {
  if (typeof text !== "string" || !text.trim()) {
    throw "Enter a comment.";
  }
  if (text.trim().length > 500) {
    throw "Comments can contain up to 500 characters.";
  }
  return text.trim();
};

export const checkMinimum = (value, memberCount) => {
  for (let i = 1; i <= memberCount; i++) {
    if (value === i.toString()) {
      return i;
    }
  }
  throw "Choose a minimum within the current group size.";
};
