import { Router } from "express";
import { requireAuthentication } from "../middleware.js";
import { getFriendStatuses } from "../data/users.js";
import { getGroups } from "../data/groups.js";
import { savePlan } from "../data/planning.js";
import { getAudience, selectedIds, openingsFor } from "../data/scheduler.js";
import { checkRange, checkDuration } from "../public/js/scheduleChecks.js";
import { checkPlan, date } from "../public/js/planChecks.js";
import { checkMinimum } from "../public/js/pollChecks.js";

const router = Router();

router.get("/", requireAuthentication, async (req, res) => {
  try {
    const id = req.session.user._id;
    return res.render("scheduleWith", {
      title: "Overlap | Scheduler",
      style: "profile.css",
      friends: await getFriendStatuses(id),
      groups: await getGroups(id)
    });
  } catch (e) {
    return res.status(500).render("error", {message: "Could not load your scheduling options."});
  }
});

const loadAudience = async (req, res, next) => {
  try {
    const audience = await getAudience(req.session.user._id, req.params.target);
    req.schedule = {
      title: "Overlap | Scheduler",
      style: "profile.css",
      audience: audience,
      url: "/scheduler/" + req.params.target,
      minutes: "60"
    };
    return next();
  } catch (e) {
    if (typeof e === "string") {
      return res.status(404).render("error", {message: "Calendar unavailable."});
    }
    return res.status(500).render("error", {message: "Could not load the calendars."});
  }
};

const showError = (res, page, error) => {
  if (typeof error === "string") {
    page.error = error;
    return res.status(400).render("scheduler", page);
  }
  return res.status(500).render("error", {message: "Could not process your request. Please try again."});
};

router.get("/:target", requireAuthentication, loadAudience, (req, res) => {
  return res.render("scheduler", req.schedule);
});

router.post("/:target/search", requireAuthentication, loadAudience, async (req, res) => {
  const page = req.schedule;
  try {
    const body = req.body;
    if (!body) {
      throw "Enter a search range and duration.";
    }
    page.from = body.localFrom;
    page.to = body.localTo;
    page.minutes = body.minutes;
    const ids = selectedIds(page.audience, body.member);
    const range = checkRange(body.from, body.to);
    const duration = checkDuration(body.minutes, range);
    page.openings = await openingsFor(ids, range, duration);
    page.searched = true;
    for (let opening of page.openings) {
      opening.finish = opening.start + duration;
    }
    return res.render("scheduler", page);
  } catch (e) {
    return showError(res, page, e);
  }
});

router.post("/:target/save", requireAuthentication, loadAudience, async (req, res) => {
  const page = req.schedule;
  const audience = page.audience;
  try {
    const body = req.body;
    if (!body) {
      throw "Enter the event details.";
    }
    page.form = body;
    const range = checkRange(body.start, body.end);
    const input = {
      action: "personal",
      name: body.name,
      location: body.location,
      description: body.description,
      start: body.start,
      end: body.end,
      unit: ""
    };
    let groupPlan;
    let destination = "/calendar";
    if (typeof body.localStart === "string" && body.localStart.length === 16) {
      date(body.localStart + ":00.000Z");
      destination = "/calendar?day=" + body.localStart.slice(0, 10);
    }
    if (audience.friendId) {
      input.action = "invite";
      input.id = audience.friendId;
      destination = "/profile";
    }
    if (audience.groupId) {
      const minimum = checkMinimum(body.minimum, audience.ids.length);
      groupPlan = {groupId: audience.groupId, minimum: minimum};
      destination = "/groups/" + audience.groupId.toString();
      for (let option of audience.minimums) {
        option.selected = option.number === minimum;
      }
    }

    checkPlan(input);
    const openings = await openingsFor(audience.ids, range, range.to - range.from);
    if (openings.length === 0 && body.override !== "yes") {
      page.conflict = true;
      return res.status(409).render("scheduler", page);
    }
    await savePlan(req.session.user._id, input, groupPlan);
    return res.redirect(destination);
  } catch (e) {
    return showError(res, page, e);
  }
});

export default router;
