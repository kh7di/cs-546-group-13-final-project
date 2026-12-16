// Use the same date and time format for all options so the strings sort in time order.
export const createPoll = (creatorId, options) => {
  if (!Array.isArray(options) || options.length < 2) {
    throw "Add at least two times.";
  }

  let times = [];
  for (let option of options) {
    if (!option || typeof option.start !== "string" || typeof option.end !== "string") {
      throw "Each option needs a start and end time.";
    }

    let start = option.start.trim();
    let end = option.end.trim();
    if (!start || !end || start >= end) {
      throw "Each option must end after it starts.";
    }

    for (let time of times) {
      if (time.start === start && time.end === end) {
        throw "That time is already in the poll.";
      }
    }

    times.push({
      start: start,
      end: end,
      votes: []
    });
  }

  return {
    creatorId: creatorId,
    options: times,
    closed: false
  };
};

const getOption = (poll, choice) => {
  if (poll.closed) {
    throw "Voting has ended.";
  }

  for (let i = 0; i < poll.options.length; i++) {
    if (i === choice) {
      return poll.options[i];
    }
  }

  throw "Choose a time from this poll.";
};

export const vote = (poll, choice, userId) => {
  const option = getOption(poll, choice);
  if (option.votes.includes(userId)) {
    throw "You already voted for this time.";
  }

  option.votes.push(userId);
};

export const removeVote = (poll, choice, userId) => {
  const option = getOption(poll, choice);
  const index = option.votes.indexOf(userId);
  if (index === -1) {
    throw "You have not voted for this time.";
  }

  option.votes.splice(index, 1);
};

export const closePoll = (poll, choice, userId) => {
  if (poll.creatorId !== userId) {
    throw "Only the poll creator can choose the final time.";
  }

  const option = getOption(poll, choice);
  poll.closed = true;
  poll.finalChoice = choice;
  return {start: option.start, end: option.end};
};
