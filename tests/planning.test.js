import test from 'node:test';
import assert from 'node:assert/strict';
import { checkPlan } from '../public/js/planChecks.js';
import { expandOccurrences } from '../data/events.js';

const input = {
  action: 'personal',
  name: 'Study',
  description: '',
  location: '',
  start: '2027-03-08T15:00:00.000Z',
  end: '2027-03-08T16:00:00.000Z',
  unit: 'week',
  frequency: '1',
  zone: 'America/New_York',
  until: ''
};
function starts(event, end) {
  return expandOccurrences(event, event.start, new Date(end)).map((o) => o.start.toISOString());
}
test('weekly class stays at 10 AM in New York after spring forward', () => {
  const { event } = checkPlan(input);
  assert.deepEqual(starts(event, '2027-03-16'), [input.start, '2027-03-15T14:00:00.000Z']);
});
test('skipped dates and inclusive series end', () => {
  const { event } = checkPlan({ ...input, until: '2027-03-22T14:00:00.000Z' });
  event.recurring.exceptions.push(new Date('2027-03-15T14:00:00Z'));
  assert.deepEqual(starts(event, '2027-04-15'), [input.start, '2027-03-22T14:00:00.000Z']);
});
test('January 31 skips February', () => {
  const { event } = checkPlan({
    ...input,
    unit: 'month',
    start: '2027-01-31T15:00:00.000Z',
    end: '2027-01-31T16:00:00.000Z'
  });
  assert.deepEqual(starts(event, '2027-04-01'), [
    '2027-01-31T15:00:00.000Z',
    '2027-03-31T14:00:00.000Z'
  ]);
});
test('invalid input is rejected', () => {
  for (const changes of [
    { end: input.start },
    { frequency: '0' },
    { name: '  ' },
    { name: '<b>' },
    { zone: 'unknown' },
    { action: 'invite', id: {} }
  ])
    assert.throws(() => checkPlan({ ...input, ...changes }));
});
