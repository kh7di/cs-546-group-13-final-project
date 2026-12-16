#  Overlap - CS546 Group 13 F26
## Group Members
- Khadijatu Dabo
- Aarnav Hariramani
- Dheeresha Parmar
- Kazi Tishan

## Project Description
Overlap is a web application designed for students with busy schedules who want an easier way to coordinate plans with others. Users can manage their personal schedules, connect with friends, create groups, view shared availability, and find times when everyone is free. 

Instead of switching between personal calendars, group chats, and separate scheduling websites, Overlap brings personal scheduling and group planning together in one place. Our goal is to reduce the back-and-forth involved in figuring out when friends or groups are available. 

## Setup
Run `npm install` to download all the application's dependencies.  
Run `npm start seed` to seed the MongoDB database.  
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

### 3. Add Personal Evenet
Users can create a one-time or recurring personal event, which will be reflected in their schedules across groups they are a part of.

### 4. Add Friend
Users can add a friend through their profile page by searching for their username.

### 5. Create Group
Users can create a group either from their profile page or from from the group listing page. Afterwards, they can invite people to their group.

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

## Collections
Overlap uses 3 MongoDB collections:
|Name|Purpose|
|--|--|
|Users|Holds all users, friends lists, and group memberships|
|Groups|Holds all groups and who belongs to them|
|Events|Holds all personal, group, and quick-planning events|
