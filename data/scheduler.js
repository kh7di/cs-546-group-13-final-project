import { users } from "../config/mongoCollections.js";
import { getGroups } from "./groups.js";
import { friend, objectId } from "./planning.js";
import { getCalendarEvents } from "./events.js";
import { date } from "../public/js/planChecks.js";
import { findOpenings, statusBlock } from "./availability.js";

export const getAudience = async (userId, target) => {
  const audience = {name: "My calendar", ids: [userId], members: [], minimums: []};
  if (target === "me") {
    return audience;
  }

  if (target.startsWith("friend-")) {
    const id = target.slice(7);
    const person = await friend(userId, id);
    audience.friendId = id;
    audience.name = "You and @" + person.username;
    audience.ids.push(id);
    return audience;
  }

  const groups = await getGroups(userId);
  for (let group of groups) {
    if (target === "group-" + group._id) {
      audience.groupId = group.databaseId;
      audience.name = group.name;
      const people = await users();
      const members = await people.find({ _id: { $in: group.memberIds } })
        .project({username: 1}).sort({username: 1}).toArray();
      if (members.length !== group.memberIds.length) {
        throw "Some member calendars could not be loaded.";
      }
      for (let member of members) {
        const id = member._id.toString();
        if (id !== userId) {
          audience.ids.push(id);
          audience.members.push({id: id, username: member.username, selected: true});
        }
      }
      for (let i = 0; i < members.length; i++) {
        audience.minimums.push({number: members.length - i});
      }
      return audience;
    }
  }
  throw "Group not found.";
};

export const selectedIds = (audience, value) => {
  if (!audience.groupId) {
    return audience.ids;
  }

  let selected = [];
  if (typeof value === "string") {
    selected.push(value);
  } else if (Array.isArray(value)) {
    selected = value;
  } else if (value !== undefined) {
    throw "Choose members of this group.";
  }

  const ids = [audience.ids[0]];
  for (let id of selected) {
    if (!audience.ids.includes(id) || ids.includes(id)) {
      throw "Choose each group member only once.";
    }
    ids.push(id);
  }
  for (let member of audience.members) {
    member.selected = ids.includes(member.id);
  }
  return ids;
};

export const openingsFor = async (ids, range, duration) => {
  const accountIds = [];
  for (let id of ids) {
    accountIds.push(objectId(id));
  }
  const people = await users();
  const accounts = await people.find({_id: {$in: accountIds}})
    .project({status: 1, statusUpdatedAt: 1, statusFromCalendar: 1}).toArray();
  if (accounts.length !== ids.length) {
    throw "A participant's calendar could not be loaded.";
  }

  const busy = [];
  for (let account of accounts) {
    const block = statusBlock(account);
    if (block) {
      busy.push(block);
    }
    const events = await getCalendarEvents(account._id.toString(), range.from, range.to);
    for (let event of events) {
      if (!event.declined) {
        busy.push({start: date(event.start) - 0, end: date(event.end) - 0});
      }
    }
  }

  return findOpenings(range.from - 0, range.to - 0, duration, busy);
};
