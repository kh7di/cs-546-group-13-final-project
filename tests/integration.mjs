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

if (checkGroups) {
  const owner = await login('kazii');
  const member = await login('khadi');
  const groupId = groupPath.split('/').pop();
  const scheduler = '/scheduler/group-' + groupId;
  const polls = groupPath + '/polls';
  const poll = polls + '/' + groupId + '-1';
  const vote = {action:'vote',choice:'1'};
  await call(c, poll, vote, 302);
  await call(c, poll, vote, 400);
  await call(c, poll, {...vote,action:'remove'}, 302);
  await call(c, poll, vote, 302);
  const close = {action:'close',choice:'1',minimum:'2'};
  await call(c, poll, close, 403);
  // The demo account is outside this group. Its event must not affect group results.
  await post(a, {...personal,unit:''});
  const warning = await call(a, poll, close, 409);
  assert.match(warning, /Schedule anyway/);
  await call(a, poll, {...close,override:'yes'}, 302);
  const group = await call(c,groupPath);
  const responsePath = group.split('<h3>Zone test</h3>')[1].match(/action="([^"]+\/events\/\w+)"/)[1];
  await call(b,responsePath,{action:'accept'},404);
  await call(c,responsePath,{action:'decline'},302);
  await call(c,responsePath,{action:'accept'},400);
  await call(member,responsePath,{action:'accept'},302);
  await call(member,responsePath,{action:'comment',comment:'Bring notes & slides'},302);
  const confirmed = await call(a,groupPath);
  assert.match(confirmed,/Zone test[\s\S]*?confirmed/);
  assert.ok(confirmed.includes('Bring notes &amp; slides'));
  assert.ok(!confirmed.includes('Private class'));
  const save = {name:'Review session',description:'',location:'',start:personal.start,end:personal.end,minimum:'4'};
  await call(a,scheduler+'/save',save,409);
  await call(a,scheduler+'/save',{...save,override:'yes'},302);
  const eventPath = (await call(c,groupPath)).split('<h3>Review session</h3>')[1].match(/action="([^"]+\/events\/\w+)"/)[1];
  await call(c,eventPath,{action:'decline'},302);
  assert.ok(!(await call(a,groupPath)).includes('<h3>Review session</h3>'));
  const invitePath = (await profile(a)).match(/action="(\/groups\/\w+\/invite\/respond)"/)[1];
  await call(a,invitePath,{response:'decline'},302);
  const club = invitePath.split('/invite')[0];
  await call(owner,club+'/invite',{invitees:id},302);
  await call(a,invitePath,{response:'accept'},302);
  assert.ok((await call(a,club)).includes('@dheeresha'));
  await call(a,club+'/invite',undefined,403);
  console.log('Poll voting, conflict override, thresholds, comments and group membership passed');
}

await call('', '/signup', {...signup, username:'ZONECHECK', email:'another@example.com'}, 400);
await call('', '/signup', {...signup, username:'othername', email:'ZONECHECK@EXAMPLE.COM'}, 400);
await call('', '/api/events', undefined, 401);
await call(a,'/api/events?from=2027-02-30&to=2027-03-10',undefined,400);
await call(a,'/api/events?from=2027-01-01&to=2027-06-01',undefined,400);
const status = await fetch(url+'/api/users/me/status',{
  method:'PATCH',headers:{cookie:a,'Content-Type':'application/json'},
  body:JSON.stringify({status:'away'})
});
assert.equal(status.status,200);
const now = new Date();
const blocked = await call(a,'/scheduler/me/search',{
  from:now.toISOString(),to:new Date(+now+1800000).toISOString(),minutes:'20'
});
assert.ok(blocked.includes('No shared opening fits'));
await call(a,'/signout');
await call(a,'/api/events',undefined,401);
console.log('Duplicate accounts, protected routes, invalid ranges, manual status and logout passed');
