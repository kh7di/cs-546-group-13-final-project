import { createPoll, changePoll } from "../data/polls.js";

const owner = {_id: "alex", username: "alex"};
const form = {
  name: "Study session",
  start: ["2028-02-29T14:00", "2028-03-01T14:00", ""],
  end: ["2028-02-29T15:00", "2028-03-01T15:00", ""]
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

form.start[0] = "2027-02-29T14:00";
expectError(() => {
  createPoll(form, owner);
}, "That day does not exist in the selected month.");

form.start[0] = form.start[1];
form.end[0] = form.end[1];
expectError(() => {
  createPoll(form, owner);
}, "Each time option must be different.");

console.log("Poll tests passed.");
