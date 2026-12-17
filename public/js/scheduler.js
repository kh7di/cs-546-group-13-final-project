import { localTime, zone, format, refreshChoice } from "./localInputs.js";
import { toLocalInput } from "./eventActions.js";
import { checkRange, checkDuration } from "./scheduleChecks.js";

const search = document.getElementById("search-times");
const save = document.getElementById("save-time");
const start = document.getElementById("start");
const end = document.getElementById("end");
const localStart = document.getElementById("local-start");
const localEnd = document.getElementById("local-end");
search.addEventListener("submit", (event) => {
  try {
    const from = localTime(document.getElementById("local-from"));
    const to = localTime(document.getElementById("local-to"));
    const range = checkRange(from, to);
    checkDuration(document.getElementById("minutes").value, range);
    document.getElementById("from").value = from;
    document.getElementById("to").value = to;
  } catch (e) {
    event.preventDefault();
    document.getElementById("search-error").innerHTML = "Check the dates and duration. Choose up to 62 days and a duration that fits.";
  }
});

for (let opening of document.querySelectorAll(".opening")) {
  const begin = opening.querySelector(".begin").value * 1;
  const finish = opening.querySelector(".finish").value * 1;
  const until = opening.querySelector(".until").value * 1;
  const first = new Date(begin).toISOString();
  const last = new Date(finish).toISOString();
  const limit = new Date(until).toISOString();
  opening.querySelector(".available").innerHTML = "Free from " + format(first) + " to " + format(limit);
  const button = opening.querySelector("button");
  button.innerHTML = "Use " + format(first) + " to " + format(last);
  button.addEventListener("click", () => {
    localStart.value = toLocalInput(begin, zone);
    localEnd.value = toLocalInput(finish, zone);
    refreshChoice(localStart, first);
    refreshChoice(localEnd, last);
    start.value = first;
    end.value = last;
    document.getElementById("event-name").focus();
  });
}

save.addEventListener("submit", (event) => {
  try {
    const from = localTime(localStart);
    const to = localTime(localEnd);
    checkRange(from, to);
    if (!document.getElementById("event-name").value.trim()) {
      throw "Enter an event name.";
    }
    start.value = from;
    end.value = to;
  } catch (e) {
    event.preventDefault();
    document.getElementById("save-error").innerHTML = "Enter a name and valid start and end times.";
  }
});
