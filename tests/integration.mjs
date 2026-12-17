if (!process.argv.includes('--disposable-seed'))
  throw new Error(
    'Run only against a freshly seeded disposable local server with --disposable-seed'
  );
import assert from 'node:assert/strict';
const url = 'http://127.0.0.1:' + Number(process.env.PORT || 3000);
async function call(cookie, path, data, status = 200) {
  const r = await fetch(url + path, {
    redirect: 'manual',
    headers: { cookie, 'Content-Type': 'application/json' },
    method: data ? 'POST' : 'GET',
    body: JSON.stringify(data)
  });
  const s = await r.text();
  assert.equal(r.status, status, path + ' ' + s.slice(-450));
  if (status === 302 && path === '/login') return r.headers.get('set-cookie').split(';')[0];
  return path.startsWith('/api') ? JSON.parse(s) : s;
}
const login = (username) => call('', '/login', { username, password: 'Abcd1234!' }, 302);
const post = (c, d, s) => call(c, '/api/planning', d, s);
await post('', {}, 401);
const a = await login('DHEERESHA'),
  b = await login('jjane'),
  c = await login('kazii');
const profile = (x) => call(x, '/profile');
assert.match(await call(a, '/calendar'), /Save event/);
assert.match(await call(a, '/js/luxon.mjs'), /DateTime/);
const send = { action: 'send', username: 'JJANE' };
await post(a, send);
await post(a, send, 400);
await post(a, { ...send, username: 'dheeresha' }, 400);
const id = (await profile(b)).match(/data-id="(\w+)">\s*<div class="friend-request-row">\s*<strong>@dheeresha/)[1];
await call(b, '/friends/' + id, undefined, 403);
await post(b, { action: 'decline', id });
await post(a, send);
await post(b, { action: 'accept', id });
await post(b, { action: 'accept', id }, 400);
console.log('Requests passed');
const personal = {
  action: 'personal',
  name: 'Private class',
  start: '2027-03-08T15:00:00.000Z',
  end: '2027-03-08T16:00:00.000Z',
  unit: 'week',
  frequency: '1',
  zone: 'America/New_York',
  until: '',
  description: '',
  location: ''
};
await post(a, { ...personal, end: personal.start }, 400);
await post(a, { ...personal, name: '<test>' }, 400);
await post(a, personal);
const list = async (x) =>
  (await call(x, '/api/events?from=2027-03-01&to=2027-04-01')).events.filter(
    (e) => e.name === personal.name
  );
const all = await list(a);
assert.equal(all.length, 4);
assert.equal(all[1].start, '2027-03-15T14:00:00.000Z');
const remove = (i, scope) => ({ action: 'remove', id: all[i].id, start: all[i].start, scope });
await post(c, remove(0, 'all'), 400);
await post(a, remove(1, 'one'));
assert.equal((await list(a)).length, 3);
await post(a, remove(2, 'future'));
assert.equal((await list(a)).length, 1);
await post(a, remove(0, 'all'));
assert.equal((await list(a)).length, 0);
console.log('Series passed');
const start = new Date(Date.now() + 86400000).toISOString(),
  end = new Date(Date.now() + 90000000).toISOString();
const single = { ...personal, start, end, unit: '' };
await post(a, single);
const page = await call(b, '/friends/' + id);
assert.ok(
  page.includes(start) && !page.includes('Private class') && page.includes('Send invitation')
);
const invite = { ...single, id, action: 'invite', name: 'Brunch' };
for (const action of ['pass', 'join']) {
  await post(b, invite);
  const plan = (await profile(a)).match(/data-id="(\w+)">\s*<strong>Brunch/)[1];
  await post(b, { id: plan, action }, 400);
  await post(a, { id: plan, action });
  await post(a, { id: plan, action }, 400);
  for (const who of [a, b]) {
    const { events } = await call(who, '/api/events?from=' + start + '&to=' + end);
    assert.equal(
      events.some((e) => e.id === plan && e.status === 'confirmed'),
      action === 'join'
    );
  }
}
console.log('Privacy and invitations passed');
const live = {
  ...single,
  name: 'Private office hours',
  start: new Date(Date.now() - 60000).toISOString(),
  end: new Date(Date.now() + 600000).toISOString()
};
await post(a, live);
const reset = () => call(a, '/api/users/me/status/reset', {});
assert.equal((await reset()).status, 'busy');
assert.match(await profile(a), /Private office hours/);
const friendView = await profile(b);
assert.match(friendView, /@dheeresha[\s\S]{0,120}status-busy/);
assert.ok(!friendView.includes(live.name));
const groupPath = (await profile(a)).match(/href="(\/groups\/[a-f0-9]{24})"/)[1];
const checkGroups = process.argv.includes('--groups');
if (checkGroups) {
  assert.match(await call(a, '/groups'), /CS546 Group 13/);
  const groupPage = await call(c, groupPath);
  assert.match(groupPage, /@dheeresha[\s\S]{0,120}status-busy/);
  assert.ok(!groupPage.includes(live.name));
  await call(b, groupPath, undefined, 404);
}
const active = (await call(a, '/api/events?from=' + live.start + '&to=' + live.end)).events.find(
  (e) => e.name === live.name
);
await post(a, { id: active.id, action: 'remove', scope: 'one', start: live.start });
assert.ok(!(await profile(a)).includes(live.name));
await call(
  a,
  '/groups/create',
  { groupName: 'StudyCircle', groupDescription: 'Exam preparation' },
  302
);
const updated = await profile(a);
assert.match(updated, /StudyCircle/);
assert.match(updated, /Groups(?:<\/a>)? <span class="count">2<\/span>/);
if (checkGroups) {
  const newPath = updated.match(/href="(\/groups\/[a-f0-9]{24})"> <span>StudyCircle/)[1];
  assert.match(await call(a, newPath), /@dheeresha/);
}
console.log('Status, weekly profile and groups passed');

// Changing display preferences must never move an event or change another account.
const signup = {
  firstName:'Demo', lastName:'Tester', username:'zonecheck', email:'zonecheck@example.com',
  password:'Abcd1234!', confirmPassword:'Abcd1234!', timeZone:'Asia/Kolkata'
};
await call('', '/signup', {...signup, timeZone:'Bad/Zone'}, 400);
await call('', '/signup', signup, 302);
const demo = await login(signup.username);
assert.match(await profile(demo), /data-zone="Asia\/Kolkata"/);
const changeZone = async (cookie, timeZone, expected) => {
  const response = await fetch(url+'/api/users/me/time-zone', {
    method:'PATCH', headers:{cookie,'Content-Type':'application/json'},
    body:JSON.stringify({timeZone})
  });
  assert.equal(response.status, expected);
};
await changeZone('', 'UTC', 401);
await changeZone(demo, {}, 400);
await changeZone(demo, 'Invalid/City', 400);
await post(demo, personal);
await changeZone(demo, 'America/Los_Angeles', 200);
const again = await login(signup.username);
for (const path of ['/profile','/calendar','/scheduler/me']) {
  assert.match(await call(again,path), /data-zone="America\/Los_Angeles"/);
}
const series = await list(again);
assert.equal(series[0].series.zone, 'America/New_York');
await post(again, {...personal, action:'edit', id:series[0].id, zone:'America/Los_Angeles', location:'Library'});
assert.deepEqual((await list(again)).map(e=>e.start),series.map(e=>e.start));
const from='2027-03-15T13:00:00.000Z', to='2027-03-15T16:00:00.000Z';
const openings = await call(again,'/scheduler/me/search',{from,to,minutes:'60'});
assert.ok(openings.includes('class="begin" value="'+Date.parse('2027-03-15T15:00Z')+'"'));
assert.match(await profile(a),/data-zone="America\/New_York"/);
if(checkGroups){
  const path = groupPath+'/polls';
  await call(a,path,{name:'Zone test',description:'',location:'',
    start:[from,personal.start],end:[to,personal.end]},302);
  for(const who of [a,c]){
    const html = await call(who,path);
    assert.ok(html.includes('data-start="'+from+'"'));
    assert.ok(html.includes(who===a?'America/New_York':'America/Los_Angeles'));
  }
}
console.log('Time zone persistence, edits, availability and shared UTC poll times passed');
