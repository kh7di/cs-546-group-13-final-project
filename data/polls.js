const groupPolls = {};

export const getPolls = (groupId) => {
  if (!groupPolls[groupId]) {
    groupPolls[groupId] = [];
  }
  return groupPolls[groupId];
};

const checkTime = (time) => {
  if (typeof time !== "string" || time.length !== 16) {
    throw "Enter both a date and time for each option.";
  }

  if (time[4] !== "-" || time[7] !== "-" || time[10] !== "T" || time[13] !== ":") {
    throw "Enter a valid date and time.";
  }

  const year = time.slice(0, 4);
  const month = time.slice(5, 7);
  const day = time.slice(8, 10);
  const hour = time.slice(11, 13);
  const minute = time.slice(14);
  for (let digit of year + month + day + hour + minute) {
    if (!"0123456789".includes(digit)) {
      throw "Enter a valid date and time.";
    }
  }

  if (year === "0000" || month < "01" || month > "12" || hour > "23" || minute > "59") {
    throw "Enter a valid date and time.";
  }

  let lastDay = "31";
  if (["04", "06", "09", "11"].includes(month)) {
    lastDay = "30";
  }
  if (month === "02") {
    lastDay = "28";
    let divisor = 4;
    if (year.endsWith("00")) {
      divisor = 400;
    }
    const quotient = year / divisor;
    if (!quotient.toString().includes(".")) {
      lastDay = "29";
    }
  }
  if (day < "01" || day > lastDay) {
    throw "That day does not exist in the selected month.";
  }
};

export const createPoll = (body, user) => {
  if (typeof body.name !== "string" || !body.name.trim() || body.name.trim().length > 100) {
    throw "Enter an event name between 1 and 100 characters.";
  }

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
      checkTime(start);
      checkTime(end);
      if (start >= end) {
        throw "Each option must end after it starts.";
      }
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

  return {
    name: body.name.trim(),
    creatorId: user._id,
    creatorName: user.username,
    options: options,
    closed: false
  };
};

export const changePoll = (poll, choice, action, userId) => {
  if (poll.closed) {
    throw "Voting has already ended.";
  }

  let selected;
  for (let i = 0; i < poll.options.length; i++) {
    if (choice === i.toString()) {
      selected = poll.options[i];
    }
  }
  if (!selected) {
    throw "Choose a time from this poll.";
  }

  const votes = selected.votes;
  if (action === "vote") {
    if (votes.includes(userId)) {
      throw "You already voted for this time.";
    }
    votes.push(userId);
  } else if (action === "remove") {
    const index = votes.indexOf(userId);
    if (index === -1) {
      throw "You have not voted for this time.";
    }
    votes.splice(index, 1);
  } else if (action === "close") {
    if (userId !== poll.creatorId) {
      throw "Only the creator can choose the final time.";
    }
    poll.closed = true;
    poll.start = selected.start;
    poll.end = selected.end;
  } else {
    throw "Invalid poll action.";
  }
};
