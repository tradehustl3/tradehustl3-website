import assert from 'node:assert/strict';
import test from 'node:test';

const ctx = { waitUntil() {}, passThroughOnException() {} };
const queuedSql = [];
const DB = {
  prepare(sql) {
    if (/lead_delivery_jobs/i.test(sql)) queuedSql.push(sql);
    return { bind() { return {
      async first() { return /RETURNING count/i.test(sql) ? { count: 1 } : null; },
      async run() { return { success: true }; },
    }; } };
  },
};

for (const mode of [undefined, 'live']) {
  test(`homepage resource-only requests bypass the mailing list with Zoho Campaigns ${mode ?? 'off'}`, async () => {
    const worker = (await import('../dist/server/index.js')).default;
    const calls = [];
    const previousFetch = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      calls.push({ url: String(input), body: typeof init.body === 'string' ? init.body : String(init.body) });
      return new Response(null, { status: 201 });
    };
    queuedSql.length = 0;
    try {
      for (const [interest, route] of [['Book 7-Page Sample', '/book/sample/read'], ['Top 10 Trades', '/api/free-sample']]) {
        const env = { DB, ZOHO_SEND_MAIL_TOKEN: 'test-key', ZOHO_CAMPAIGNS_MODE: mode, ZOHO_CAMPAIGNS_CLIENT_ID: 'id',
          ZOHO_CAMPAIGNS_CLIENT_SECRET: 'secret', ZOHO_CAMPAIGNS_REFRESH_TOKEN: 'refresh', ZOHO_CAMPAIGNS_LIST_KEY: 'list',
          SAMPLE_TOKEN_SECRET: 'test-guide-secret' };
        const response = await worker.fetch(new Request('https://tradehustl3.com/api/subscribe', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'resource@example.test', interest, marketingConsent: false }),
        }), env, ctx);
        assert.equal(response.status, 200);
        const result = await response.json();
        assert.equal(result.sampleUrl, route);
        assert.doesNotMatch(result.message, /confirm|join.*updates/i);
        if (interest === 'Book 7-Page Sample') {
          assert.equal(response.headers.get('set-cookie'), null);
          continue;
        }
        const cookie = response.headers.get('set-cookie').split(';')[0];
        const pdf = await worker.fetch(new Request(`https://tradehustl3.com${route}`, { headers: { Cookie: cookie } }), env, ctx);
        assert.equal(pdf.status, 200);
        assert.match(pdf.headers.get('content-type'), /application\/pdf/);
        const blocked = await worker.fetch(new Request(`https://tradehustl3.com${route}`), env, ctx);
        assert.equal(blocked.status, 302);
      }
      assert.equal(calls.length, 2, 'one transactional resource email per request');
      assert.ok(calls.every(call => call.url === 'https://cpaas.zoho.com/v1.1/email'));
      assert.equal(queuedSql.length, 0, 'no mailing-list job is held or queued');
    } finally {
      globalThis.fetch = previousFetch;
    }
  });
}

test('subscribe validation errors name the real problem', async () => {
  const worker = (await import('../dist/server/index.js')).default;
  const env = { DB };
  const post = (body) => worker.fetch(new Request('https://tradehustl3.com/api/subscribe', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }), env, ctx);

  for (const email of ['a@b', 'not-an-email', '']) {
    const response = await post({ email, interest: 'Book 7-Page Sample' });
    assert.equal(response.status, 400);
    const { message } = await response.json();
    assert.match(message, /valid email address/i);
    assert.doesNotMatch(message, /interest/i, 'visitors never see an interest field');
  }

  const stale = await post({ email: 'resource@example.test', interest: 'Not A Real Interest' });
  assert.equal(stale.status, 400);
  const { message } = await stale.json();
  assert.match(message, /refresh the page/i);
  assert.doesNotMatch(message, /interest/i);
});
