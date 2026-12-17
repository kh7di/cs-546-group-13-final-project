import { checkMinimum, checkComment } from "../public/js/pollChecks.js";
import { createPoll, changePoll, pollTime, pollResponse } from "../data/polls.js";

const owner = {_id: "alex", username: "alex"};
const form = {
  name: "Study session",
  location: "Library",
  description: "Study for the exam",
  start: ["2028-02-29T14:00:00.000Z", "2028-03-01T14:00:00.000Z", ""],
  end: ["2028-02-29T15:00:00.000Z", "2028-03-01T15:00:00.000Z", ""]
};

const poll = createPoll(form, owner);
if (poll.options.length !== 2 || poll.closed) {
  throw "Expected an open poll with two options.";
}

changePoll(poll, "0", "vote", "alex");
changePoll(poll, "0", "vote", "sam");
changePoll(poll, "1", "vote", "sam");
changePoll(poll, "0", "remove", "sam");

if (poll.options[0].votes.length !== 1 || poll.options[0].votes[0] !== "alex") {
  throw "Removing Sam's vote should leave Alex's vote.";
}
if (poll.options[1].votes[0] !== "sam") {
  throw "Removing a vote should not affect another option.";
}

const expectError = (test, expected) => {
  try {
    test();
  } catch (e) {
    if (e === expected) {
      return;
    }
    throw e;
  }
  throw "Expected an error: " + expected;
};

expectError(() => {
  changePoll(poll, "0", "vote", "alex");
}, "You already voted for this time.");

expectError(() => {
  changePoll(poll, "1", "close", "sam");
}, "Only the creator can choose the final time.");

changePoll(poll, "1", "close", "alex");
if (!poll.closed || poll.start !== form.start[1] || poll.end !== form.end[1]) {
  throw "Closing the poll should keep the selected time.";
}

expectError(() => {
  changePoll(poll, "0", "remove", "alex");
}, "Voting has already ended.");

expectError(() => {
  changePoll(poll, "0", "close", "alex");
}, "Voting has already ended.");

form.start[0] = "2027-02-29T14:00:00.000Z";
expectError(() => {
  createPoll(form, owner);
}, "Enter a valid date between 2000 and 2099.");

form.start[0] = form.start[1];
form.end[0] = form.end[1];
expectError(() => {
  createPoll(form, owner);
}, "Each time option must be different.");

if (pollTime("2028-03-01T14:00") !== "2028-03-01T14:00:00.000Z") {
  throw "Older polls should keep their UTC times.";
}

expectError(() => {
  checkMinimum("4", 3);
}, "Choose a minimum within the current group size.");

expectError(() => {
  checkComment("   ");
}, "Enter a comment.");

expectError(() => {
  checkComment("x".repeat(501));
}, "Comments can contain up to 500 characters.");

if (checkComment("  Meet in the lobby  ") !== "Meet in the lobby") {
  throw "Comments should be trimmed.";
}

const event = {
  type: "group",
  pollId: "study",
  status: "tentative",
  minAccept: checkMinimum("2", 3),
  accepted: ["alex"],
  declined: []
};
expectError(() => {
  pollResponse(event, "alex", "accept", 3);
}, "You already responded to this event.");

const yes = pollResponse(event, "sam", "accept", 3);
if (yes.status !== "confirmed" || yes.numAccept !== 2) {
  throw "The second acceptance should confirm the event.";
}

const no = pollResponse(event, "sam", "decline", 3);
if (no.status !== "tentative") {
  throw "One more member could still accept.";
}
event.declined = no.declined;
const last = pollResponse(event, "pat", "decline", 3);
if (last.status !== "cancelled") {
  throw "The minimum can no longer be reached.";
}

console.log("Poll tests passed.");
