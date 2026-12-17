#  Overlap - CS546 Group 13 F26
## Group Members
- Khadijatu Dabo
- Aarnav Hariramani
- Dheeresha Parmar
- Kazi Tishan

## Project Description
Overlap is a web application designed for students with busy schedules who want an easier way to coordinate plans with others. Users can manage their personal schedules, connect with friends, create groups, view shared availability, and find times when everyone is free. 

Instead of switching between personal calendars, group chats, and separate scheduling websites, Overlap brings personal scheduling and group planning together in one place. Our goal is to reduce the back-and-forth involved in figuring out when friends or groups are available. 

[GitHub repository](https://github.com/kh7di/cs-546-group-13-final-project)

## Setup
Use Node.js 24, npm, a running MongoDB server and a recent JavaScript-enabled browser.
From the extracted Overlap directory run the commands below. The default database server is
`mongodb://localhost:27017/`. Set `CALENDAR_MONGO` to use another server.

Run `npm install` to download all the application's dependencies.  
Start MongoDB locally. Use `npm run seed` only on a disposable database. It drops Group_13_DB before creating demo data. Existing accounts do not need a reseed.
Run `npm start` to run the application, and visit `http://localhost:3000`!

## Sample Accounts
The database is seeded with several preexisting accounts, listed below. All passwords are `Abcd1234!`.
- khadi
- aarnav
- dheeresha
- kazii
- thejohn
- jjane

## Features
### 1. Homepage
The homepage provides information on Overlap's features and provides several links to sign up or log in.

### 2. Calendar View
Once logged in, users can view their weekly calendar on their profile page, or expand it to the full view. The calendar holds their personal, group, and quick-planned events. Users can add, edit, and remove events from their calendar.

### 3. Add Personal Event
Users can create a one-time or recurring personal event, which will be reflected in their schedules across groups they are a part of.

### 4. Add Friend
Users can add a friend through their profile page by searching for their username.

### 5. Create Group
Users can create a group either from their profile page or from the group listing page. Afterwards, they can invite people to their group.

### 6. Add Group Event
Group members can propose an event for the group, which will be tentative until enough group members accept or decline it. The minimum number of acceptances is set by the person who proposed the event.

### 7. Group Polls
When someone creates a group poll, group members can vote between several proposed dates and times before the event is finalized. The event creator chooses the final date and time based on the votes.

### 8. Quick Planning
Schedule an event directly with one friend through their profile without having to create a group with them beforehand.

### 9. Scheduler
Searches users' schedules to identify dates and times when an individual or group is available.

### 10. Status
Set your status as "busy", "away", or "free" when there is an unexpected change to your schedule.

## Trying the features

1. Log in as dheeresha. Expand This Week and add a recurring class. Edit the
   series or remove one date, this and later dates, or all dates.
2. Use a private browser window for a second account. Send a friend request
   to jjane and accept it there. Reload the first profile and select the
   friend's name to see busy intervals or send a one-on-one invitation.
3. In Groups, open CS546 Group 13 and expand a member for availability.
   Open the poll as kazii to vote. As dheeresha choose a time and set a minimum
   of two including yourself. As kazii comment and accept the event.
4. Open Scheduler from Profile. Pick yourself, a friend or a group, enter a
   range and duration and select a suggestion or enter a manual time.
   Busy and Away block the next hour. Conflicts require explicit confirmation.
5. For invitations, accept the pending StudyBuddies invitation on dheeresha's
   profile or create a new group and invite a friend.

## Technology
Express routes and Handlebars render pages. The MongoDB driver stores accounts,
groups and events. bcrypt hashes passwords and express-session stores signed-in
sessions in memory for the local demo. Luxon and Intl handle local times and
UTC conversions. Client JavaScript uses fetch to submit changes. The CSS
requests Commissioner and Albert Sans from Google Fonts with local fallbacks.

## Collections
Overlap uses 3 MongoDB collections:
|Name|Purpose|
|--|--|
|Users|Holds all users, friends lists, and group memberships|
|Groups|Holds all groups and who belongs to them|
|Events|Holds all personal, group, and quick-planning events|

## Time zones

Signup suggests the browser's time zone. Change it under Profile → Time zone.
Accounts without a saved zone adopt the browser zone on their next login. UTC
is the fallback. Times are saved as UTC instants and shown in your account zone
on the calendar, profile, friend pages, polls and scheduler. Changing the zone
does not move existing meetings. Repeating events are edited in their original
zone. Older series without a zone retain their UTC schedule.

A skipped local hour cannot be entered. For a repeated hour choose the first
or second offset. Later repeats advance by a daylight saving gap or use the
earlier instant of a doubled hour. Durations represent elapsed time.

For a demo, compare the same winter group event as dheeresha (New York),
kazii (Los Angeles) and aarnav (Kolkata). A 9 AM New York meeting in December
appears at 6 AM in Los Angeles and 7:30 PM in Kolkata.

Run `npm test` for time zone, calendar, poll and scheduler tests. With a fresh
disposable seed and a running local server, use
`node tests/integration.mjs --disposable-seed --groups` for the account and
scheduling checks. This changes the test data.
