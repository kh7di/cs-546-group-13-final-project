import { checkPoll } from "../public/js/pollChecks.js";

export const createPoll = (body, user) => {
  const options = checkPoll(body);
  return {
    name: body.name.trim(),
    location: body.location.trim(),
    description: body.description.trim(),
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

export const pollTime = (value) => {
  if (value.length === 16) {
    return value + ":00.000Z";
  }
  return value;
};

export const hasAnswered = (event, userId) => {
  for (let id of event.accepted) {
    if (id.toString() === userId) {
      return true;
    }
  }
  for (let id of event.declined) {
    if (id.toString() === userId) {
      return true;
    }
  }
  return false;
};

export const pollResponse = (event, userId, answer, memberCount) => {
  if (event.type !== "group" || event.status !== "tentative") {
    throw "This event is no longer waiting for responses.";
  }
  if (hasAnswered(event, userId)) {
    throw "You already responded to this event.";
  }

  const accepted = event.accepted.slice();
  const declined = event.declined.slice();
  if (answer === "accept") {
    accepted.push(userId);
  } else if (answer === "decline") {
    declined.push(userId);
  } else {
    throw "Choose accept or decline.";
  }

  let status = "tentative";
  if (accepted.length >= event.minAccept) {
    status = "confirmed";
  } else if (memberCount - declined.length < event.minAccept) {
    status = "cancelled";
  }

  return {
    accepted: accepted,
    declined: declined,
    numAccept: accepted.length,
    status: status
  };
};
