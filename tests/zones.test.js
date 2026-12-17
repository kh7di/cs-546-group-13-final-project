import test from 'node:test';
import assert from 'node:assert/strict';
import {DateTime} from 'luxon';
import {checkZone, instants, midnight} from '../public/js/zones.js';
import {expandOccurrences} from '../data/events.js';

const ny = 'America/New_York';
const times = (value, zone = ny) => instants(DateTime, value, zone).map(t => t.toUTC().toISO());
test('one meeting spans three cities and the next local day', () => {
  const meeting = times('2027-01-04T17:00');
  assert.deepEqual(meeting, times('2027-01-04T14:00', 'America/Los_Angeles'));
  assert.deepEqual(meeting, times('2027-01-05T03:30', 'Asia/Kolkata'));
});
test('clock gaps are rejected and both fall offsets are selectable', () => {
  assert.throws(() => times('2027-03-14T02:30'));
  assert.deepEqual(times('2027-11-07T01:30'), ['2027-11-07T05:30:00.000Z','2027-11-07T06:30:00.000Z']);
  assert.throws(() => times('2027-10-03T02:15', 'Australia/Lord_Howe'));
});
test('local days can contain 23 or 25 hours', () => {
  const day = date => midnight(DateTime,new Date(date),ny);
  assert.equal(day('2027-03-15') - day('2027-03-14'), 23*3600000);
  assert.equal(day('2027-11-08') - day('2027-11-07'), 25*3600000);
});
test('weekly series advances through the missing hour and returns to its normal time', () => {
  const start = new Date('2027-03-07T07:30Z');
  const event = {start,end:new Date(+start+3600000),recurring:{zone:ny,unit:'week',frequency:1}};
  const dates = expandOccurrences(event,start,new Date('2027-03-22'));
  assert.deepEqual(dates.map(d => d.start.getUTCHours()), [7,7,6]);
});
test('reject non-zone values', () => {
  for (const z of [null,{},'Mars/Phobos','UTC+03','', 'local']) assert.throws(() => checkZone(z));
});
