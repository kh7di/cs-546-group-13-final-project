// seed file

import {dbConnection, closeConnection} from './config/mongoConnection.js';
import {users, groups, events} from './config/mongoCollections.js';
import {ObjectId} from 'mongodb';

const main = async () => {
  const db = await dbConnection();
  await db.dropDatabase();

  const usersCollection = await users();
  const groupCollection = await groups();
  const eventCollection = await events();

  // hashing passwords with https://bcrypt-generator.com/ 12 rounds
  // time zones from IANA time zone database https://en.wikipedia.org/wiki/List_of_tz_database_time_zones

  const khadiId = new ObjectId(), aarnavId = new ObjectId(), dheereshaId = new ObjectId(), kaziId = new ObjectId();
  const johnId = new ObjectId(), janeId = new ObjectId();    // im unoriginal sorry

  const groupOne = new ObjectId(), groupTwo = new ObjectId();

  // every password is Abcd1234!, 12 rounds
  const userData = [
    {
      _id: khadiId,
      firstName: "Khadi",
      lastName: "Dabo",
      username: "khadi",
      email: "khadi@gmail.com",
      hashedPassword: "$2a$12$CBSMgc3q/mujuaGqJNOuyu33TZ6PyJgpbit2zLdAtjptZRLDvk9l.",
      timeZone: "America/New_York",
      status: "free",
      statusUpdatedAt: new Date("2026-12-14T15:00:00.000Z"),
      friends: [aarnavId, dheereshaId, kaziId],
      friendRequests: [
        {
          _id: new ObjectId(),
          userId: janeId,
          direction: "outgoing"
        },
        {
          _id: new ObjectId(),
          userId: johnId,
          direction: "outgoing"
        }
      ],
      groups: [groupOne]
    },
    {
      _id: aarnavId,
      firstName: "Aarnav",
      lastName: "Hariramani",
      username: "aarnav",
      email: "aarnav@gmail.com",
      hashedPassword: "$2a$12$CBSMgc3q/mujuaGqJNOuyu33TZ6PyJgpbit2zLdAtjptZRLDvk9l.",
      timeZone: "Asia/Kolkata",
      status: "busy",
      statusUpdatedAt: new Date("2026-12-14T15:00:00.000Z"),
      friends: [khadiId, dheereshaId, kaziId],
      friendRequests: [
        {
          _id: new ObjectId(),
          userId: johnId,
          direction: "incoming"
        }
      ],
      groups: [groupOne]
    },
    {
      _id: dheereshaId,
      firstName: "Dheeresha",
      lastName: "Parmar",
      username: "dheeresha",
      email: "dheeresha@gmail.com",
      hashedPassword: "$2a$12$CBSMgc3q/mujuaGqJNOuyu33TZ6PyJgpbit2zLdAtjptZRLDvk9l.",
      timeZone: "America/New_York",
      status: "free",
      statusUpdatedAt: new Date("2026-12-14T15:00:00.000Z"),
      friends: [khadiId, aarnavId, kaziId],
      friendRequests: [
        {
          _id: new ObjectId(),
          userId: johnId,
          direction: "incoming"
        }
      ],
      groups: [groupOne]
    },
    {
      _id: kaziId,
      firstName: "Kazi",
      lastName: "Tishan",
      username: "kazii",
      email: "kazi@gmail.com",
      hashedPassword: "$2a$12$CBSMgc3q/mujuaGqJNOuyu33TZ6PyJgpbit2zLdAtjptZRLDvk9l.",
      timeZone: "America/Los_Angeles",
      status: "away",
      statusUpdatedAt: new Date("2026-12-14T15:00:00.000Z"),
      friends: [khadiId, aarnavId, dheereshaId],
      friendRequests: [
        {
          _id: new ObjectId(),
          userId: janeId,
          direction: "incoming"
        }
      ],
      groups: [groupOne]
    },
    {
      _id: johnId,
      firstName: "John",
      lastName: "Doe",
      username: "thejohn",
      email: "john@gmail.com",
      hashedPassword: "$2a$12$CBSMgc3q/mujuaGqJNOuyu33TZ6PyJgpbit2zLdAtjptZRLDvk9l.",
      timeZone: "Asia/Tokyo",
      status: "away",
      statusUpdatedAt: new Date("2026-12-14T15:00:00.000Z"),
      friends: [janeId],
      friendRequests: [
        {
          _id: new ObjectId(),
          userId: aarnavId,
          direction: "outgoing"
        },
        {
          _id: new ObjectId(),
          userId: dheereshaId,
          direction: "outgoing"
        },
        {
          _id: new ObjectId(),
          userId: khadiId,
          direction: "incoming"
        }
      ],
      groups: [groupTwo]
    },
    {
      _id: janeId,
      firstName: "Jane",
      lastName: "Doe",
      username: "jjane",
      email: "jane@gmail.com",
      hashedPassword: "$2a$12$CBSMgc3q/mujuaGqJNOuyu33TZ6PyJgpbit2zLdAtjptZRLDvk9l.",
      timeZone: "Europe/London",
      status: "busy",
      statusUpdatedAt: new Date("2026-12-14T15:00:00.000Z"),
      friends: [johnId],
      friendRequests: [
        {
          _id: new ObjectId(),
          userId: khadiId,
          direction: "incoming"
        },
        {
          _id: new ObjectId(),
          userId: kaziId,
          direction: "outgoing"
        }
      ],
      groups: [groupTwo]
    }
  ];

  const groupData = [
    {
      _id: groupOne,
      name: "CS546 Group 13",
      description: "F26 Final Project Group",
      ownerId: kaziId, // this feels like choosing a group leader and that made me laugh so i used an rng and kazi was chosen. congratulations!
      members: [
        {
          _id: new ObjectId(),
          userId: kaziId,
          role: "owner",
          joinedAt: new Date("2026-10-01T19:40:00.000Z")
        },
        {
          _id: new ObjectId(),
          userId: khadiId,
          role: "member",
          joinedAt: new Date("2026-10-02T16:22:15.000Z")
        },
        {
          _id: new ObjectId(),
          userId: aarnavId,
          role: "member",
          joinedAt: new Date("2026-10-02T11:55:02.000Z")
        },
        {
          _id: new ObjectId(),
          userId: dheereshaId,
          role: "member",
          joinedAt: new Date("2026-10-02T09:22:55.000Z")
        }
      ],
      invites: [],
      createdAt: new Date("2026-10-01T19:40:00.000Z")
    },
    {
      _id: groupTwo,
      name: "meet once a month and do nothing group",
      description: "a group where we meet once a month and do nothing for an hour",
      ownerId: janeId,
      members: [
        {
          _id: new ObjectId(),
          userId: janeId,
          role: "owner",
          joinedAt: new Date("2026-05-20T10:01:35.000Z")
        },
        {
          _id: new ObjectId(),
          userId: johnId,
          role: "member",
          joinedAt: new Date("2026-07-08T14:09:35.000Z")    // the group had one member for 1.5 months what was the point jane.
        }
      ],
      invites: [],
      createdAt: new Date("2026-05-20T10:01:35.000Z")
    }
  ];

  // ok one monthly recurring event for group 2, then like two events for group 1.
  // i dont want to make individual user events by hand rn ill do that another time sorry.
  const eventData = [
    {
      _id: new ObjectId(),
      groupId: groupOne,
      name: "locking in",
      description: "work on project in library",
      creatorId: kaziId,
      type: "group",
      participants: groupOne,
      start: new Date("2026-12-15T14:00:00.000Z"),
      end: new Date("2026-12-15T17:00:00.000Z"),
      location: "stevens library",
      recurring: null,
      minAccept: 2,
      numAccept: 2,
      status: "confirmed"
    },
    {
      _id: new ObjectId(),
      groupId: groupTwo,
      name: "do nothing!",
      description: "do nothing, part 100",
      creatorId: johnId,
      type: "group",
      participants: groupTwo,
      start: new Date("2026-09-09T16:00:00.000Z"),
      end: new Date("2026-09-09T17:00:00.000Z"),
      location: "wherever the wind takes us (discuss it beforehand)",
      recurring: {
        frequency: 1,
        unit: "week",
        days: [3],
        until: new Date("2026-12-17T00:00:00.000Z")
      },
      minAccept: 2,
      numAccept: 2,
      status: "confirmed"
    },
    {
      _id: new ObjectId(),
      type: "personal",
      name: "CS 546 lecture",
      description: "web programming",
      creatorId: kaziId,
      participants: kaziId,
      start: new Date("2026-11-02T15:00:00.000Z"),
      end: new Date("2026-11-02T16:15:00.000Z"),
      location: "Babbio 122",
      recurring: {
        frequency: 1,
        unit: "week",
        days: [1, 3],
        until: new Date("2027-03-08T00:00:00.000Z")
      },
      minAccept: 1,
      numAccept: 1,
      status: "confirmed"
    },
    {
      _id: new ObjectId(),
      type: "personal",
      name: "gym",
      description: "",
      creatorId: kaziId,
      participants: kaziId,
      start: new Date("2026-11-03T23:00:00.000Z"),
      end: new Date("2026-11-04T00:00:00.000Z"),
      location: "Schaefer Athletic Center",
      recurring: {
        frequency: 1,
        unit: "week",
        days: [2, 4, 6],
        until: new Date("2027-03-08T00:00:00.000Z")
      },
      minAccept: 1,
      numAccept: 1,
      status: "confirmed"
    },
    {
      _id: new ObjectId(),
      type: "personal",
      name: "dentist",
      description: "cleaning",
      creatorId: kaziId,
      participants: kaziId,
      start: new Date("2026-12-18T19:30:00.000Z"),
      end: new Date("2026-12-18T20:30:00.000Z"),
      location: "Hoboken Dental",
      recurring: null,
      minAccept: 1,
      numAccept: 1,
      status: "confirmed"
    },
    {
      _id: new ObjectId(),
      type: "personal",
      name: "winter break trip",
      description: "multi day event, shows up on every day it covers",
      creatorId: kaziId,
      participants: kaziId,
      start: new Date("2026-12-26T14:00:00.000Z"),
      end: new Date("2026-12-30T22:00:00.000Z"),
      location: "Montreal",
      recurring: null,
      minAccept: 1,
      numAccept: 1,
      status: "confirmed"
    },
    {
      _id: new ObjectId(),
      type: "quick_planning",
      name: "lunch",
      description: "quick plan with khadi",
      creatorId: khadiId,
      participants: [khadiId, kaziId],
      start: new Date("2026-12-17T17:00:00.000Z"),
      end: new Date("2026-12-17T18:00:00.000Z"),
      location: "Pier C Park",
      recurring: null,
      minAccept: 2,
      numAccept: 1,
      status: "tentative"
    }
  ];
  const tomorrow = new Date();
  tomorrow.setUTCDate(tomorrow.getUTCDate()+1);
  tomorrow.setUTCHours(17,0,0,0);
  const lunch = eventData.find(event => event.type === 'quick_planning');
  lunch.start = tomorrow;
  lunch.end = new Date(+tomorrow+3600000);
  lunch.accepted = [khadiId];
  lunch.declined = [];
  // Relative dates keep the walkthrough useful even after the semester ends.
  const hours = n => new Date(+tomorrow + n * 3600000);
  const options = [48,72].map(n => ({
    start:hours(n).toISOString(), end:hours(n+1).toISOString(), votes:[String(khadiId)]
  }));
  groupData[0].polls = [{
    _id:String(groupOne)+'-0', name:'Study session', creatorId:String(dheereshaId),
    creatorName:'dheeresha', closed:false, description:'Review the practice problems',
    location:'Library', options
  }];
  groupData[0].pollVersion = 1;
  groupData.push({
    _id:new ObjectId(), name:'StudyBuddies', description:'Weekly study group',
    ownerId:kaziId, members:[{_id:new ObjectId(),userId:kaziId,role:'owner',joinedAt:new Date()}],
    invites:[{_id:new ObjectId(),invitedUserId:dheereshaId,invitedBy:kaziId,createdAt:new Date()}],
    createdAt:new Date()
  });
  userData.find(person => person._id.equals(kaziId)).groups.push(groupData.at(-1)._id);
  eventData.push({
    _id:new ObjectId(), name:'Project check-in', type:'group', groupId:groupOne,
    creatorId:khadiId, participants:[khadiId,kaziId,dheereshaId,aarnavId],
    accepted:[khadiId], declined:[], minAccept:2,numAccept:1,status:'tentative',
    comments:[{userId:khadiId,username:'khadi',text:'Please bring your demo notes.'}],
    start:hours(24),end:hours(25),recurring:null,location:'Library'
  },{
    _id:new ObjectId(), name:'Office hours', type:'personal',creatorId:dheereshaId,
    participants:[dheereshaId],start:hours(2),end:hours(3),status:'confirmed',
    recurring:{frequency:1,unit:'week',zone:'America/New_York',until:hours(24*28),exceptions:[]}
  });
  await usersCollection.createIndex({username:1},{unique:true});
  await usersCollection.createIndex({email:1},{unique:true});
  const insertUsers = await usersCollection.insertMany(userData);
  if (!insertUsers.acknowledged || insertUsers.insertedCount !== userData.length) throw 'Could not seed users';
  console.log(`Done seeding database with ${userData.length} users`);

  const insertGroups = await groupCollection.insertMany(groupData);
  if (!insertGroups.acknowledged || insertGroups.insertedCount !== groupData.length) throw 'Could not seed groups';
  console.log(`Done seeding database with ${groupData.length} groups`);

  const insertEvents = await eventCollection.insertMany(eventData);
  if (!insertEvents.acknowledged || insertEvents.insertedCount !== eventData.length) throw 'Could not seed events';
  console.log(`Done seeding database with ${eventData.length} events`);
  await closeConnection();
};

main().catch(async (e) => {
  process.exitCode = 1;
  console.log(e);
  try { await closeConnection(); } catch (err) {}
});
