import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

let server, groupsApi, utils;
const originalFetch = globalThis.fetch;
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

before(async () => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k) => (k === 'uplate_api_environment' ? 'production' : 'admin-key') },
  });
  server = await createServer({ configFile: false, root: process.cwd(), optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, hmr: false, ws: false } });
  ({ groupsApi } = await server.ssrLoadModule('/src/api/groups.ts'));
  utils = await server.ssrLoadModule('/src/utils/groups.ts');
});

after(async () => {
  globalThis.fetch = originalFetch;
  if (originalStorage === undefined) delete globalThis.localStorage;
  else Object.defineProperty(globalThis, 'localStorage', originalStorage);
  await server.close();
});

function capture(response) {
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: new URL(url), init });
    return new Response(JSON.stringify(response), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  return calls;
}

test('group admin calls are school-scoped and use the shared admin key', async () => {
  const calls = capture({ status: true, group: { id: 'g1' } });
  await groupsApi.update('g1', { weeklyEnabled: false });
  const [{ url, init }] = calls;
  assert.equal(url.origin, 'https://boilerbites.com');
  assert.equal(url.pathname, '/purdue/groups/adminUpdate');
  assert.equal(url.searchParams.get('key'), 'admin-key');
  assert.equal(url.searchParams.get('groupID'), 'g1');
  assert.equal(init.method, 'POST');
  assert.deepEqual(JSON.parse(init.body), { weeklyEnabled: false });
});

test('delivery filters and pagination are passed through', async () => {
  const calls = capture({ status: true, deliveries: [] });
  await groupsApi.deliveries('g1', 'failed', 50, 50);
  const { searchParams } = calls[0].url;
  assert.equal(searchParams.get('status'), 'failed');
  assert.equal(searchParams.get('offset'), '50');
  await groupsApi.deliveries('g1');
  assert.equal(calls[1].url.searchParams.has('status'), false);
});

test('responses are grouped initial first, then newest week first', () => {
  const r = (kind, period, id) => ({ inviteId: id, kind, period, submittedAt: 0, member: { id, name: null, email: `${id}@x` }, items: [] });
  const sections = utils.groupResponsesByPeriod([r('weekly', 1, 'a'), r('initial', 0, 'b'), r('weekly', 3, 'c'), r('weekly', 1, 'd')]);
  assert.deepEqual(sections.map((s) => [s.key, s.responses.length]), [['initial', 1], ['week-3', 1], ['week-1', 2]]);
});

test('provider acceptance is labelled Sent, never Delivered', () => {
  assert.equal(utils.DELIVERY_STATUS_LABELS.accepted, 'Sent');
  assert.ok(!Object.values(utils.DELIVERY_STATUS_LABELS).some((label) => /deliver/i.test(label)));
});

test('form validation mirrors backend limits', () => {
  const ok = { name: 'Testers', emailEndDate: '2030-01-01', questions: ['One?'] };
  assert.equal(utils.validateGroupForm(ok, '2029-12-01', false), null);
  assert.match(utils.validateGroupForm({ ...ok, name: ' ' }, '2029-12-01', false), /name/);
  assert.match(utils.validateGroupForm({ ...ok, emailEndDate: '2029-01-01' }, '2029-12-01', false), /today or later/);
  assert.equal(utils.validateGroupForm({ ...ok, emailEndDate: '2029-01-01' }, '2029-12-01', true), null);
  assert.match(utils.validateGroupForm({ ...ok, questions: ['a', ''] }, '2029-12-01', false), /blank/);
  assert.match(utils.validateGroupForm({ ...ok, questions: ['1', '2', '3', '4', '5', '6'] }, '2029-12-01', false), /between 1 and 5/);
});

test('local end dates display without shifting the calendar day', () => {
  assert.match(utils.formatLocalDay('2030-03-01'), /Mar 1, 2030|1 Mar 2030/);
});
