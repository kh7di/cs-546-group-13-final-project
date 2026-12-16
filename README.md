#  CS 546-WS Group 13 Final Project (F26)
## Group Members
- Khadijatu Dabo
- Aarnav Hariramani
- Dheeresha Parmar
- Kazi Tishan

## Local setup

[Team repository](https://github.com/kh7di/cs-546-group-13-final-project)

Use Node.js 24, npm and a running MongoDB server. The default connection is
mongodb://localhost:27017/ and the database is Group_13_DB. To use a separate
MongoDB server, set CALENDAR_MONGO in the terminal before seeding and starting.

**The seed task drops Group_13_DB on the selected server. Use a disposable development database.**

From the directory containing package.json run

```sh
npm ci
npm test
npm run seed
npm start
```

Open http://localhost:3000/login in your browser. Seed usernames include
dheeresha, kazii, jjane, thejohn, khadi and aarnav. All use the demo password
`Abcd1234!`. Use separate browser profiles for two simultaneous accounts.

## Personal events, friends and quick planning

1. Log in as dheeresha. Expand the calendar from the profile. Add a personal event.
   Try a weekly class, set an interval of 1 and choose an optional final date.
   The calendar opens on the selected date. Switch to Week for crowded days.
2. Remove a middle occurrence. Only that date should disappear. Choosing this and
   future occurrences ends the series just before that date. All removes the series.
3. Return to Profile. Decline the incoming request from thejohn. Send a request to
   jjane by username. In the other browser, log in as jjane and accept it.
   Refresh the first profile to see the new friendship.
4. Open jjane’s name. The profile shows status and busy intervals for 14 days.
   Send a future invitation. Both calendars show it as tentative. Refresh jjane’s
   profile and accept to confirm on both calendars or decline to remove it.
   A separate pending lunch for kazii is seeded for tomorrow.

## Implementation notes

Express handles routing, express-session identifies the signed-in user, bcrypt
checks passwords, Handlebars renders pages and the MongoDB driver stores data.
The planning forms use fetch and share input checks with the routes and data layer.
[Luxon](https://moment.github.io/luxon/) converts local inputs to UTC and keeps
new recurring events at the chosen wall time across daylight saving changes.
The account zone takes precedence over the browser zone. Older series without
a zone still repeat in UTC. Months lacking the selected day are skipped.

New personal and quick events use arrays of participant IDs. Quick plans record
the creator’s acceptance and permit one response from the invited friend.
Personal events stay on the owner's calendar. Group scheduling code can call
getCalendarEvents for each member and use only start and end for availability.
Never return another member's full event documents to the browser.

## Integration checks

With a freshly seeded disposable server on port 3000, run
`node tests/integration.mjs --disposable-seed` in a second terminal.
This changes demo friendships, events, status and group membership. Seed again
before repeating. Add `--groups` when the group list and member pages from
the aarnav branch are included. This also checks member visibility and
denies group access to a nonmember.
