import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../public/_worker.js';

const origin = 'https://pop-player.nanachi.moe';
const paths = ['/', '/bilibili-popup-player-nano.user.js', '/bilibili-popup-player-nano.meta.js', '/assets/screenshots/popup-player-modal.webp', '/LICENSE'];

test('Anthropic and Claude clients cannot retrieve site pages, releases or assets', async () => {
  const userAgents = [
    'ClaudeBot/1.0', 'Claude-SearchBot/1.0', 'Claude-User/1.0', 'Claude-Agent/1.0',
    'anthropic-ai', 'Claude-Web', 'claude-code/2.1', 'claude-cli', 'claude-desktop',
    'claude-mcp', 'anthropicbot', 'Mozilla/5.0 (compatible; cLaUdEbOt/1.0)', 'ANTHROPIC/1.0',
  ];
  const env = { ASSETS: { fetch() { assert.fail('Blocked clients must not reach static assets'); } } };

  for (const userAgent of userAgents) {
    for (const path of paths) {
      for (const method of ['GET', 'HEAD']) {
        const response = await worker.fetch(new Request(`${origin}${path}`, {
          method, headers: { 'User-Agent': userAgent },
        }), env);
        assert.equal(response.status, 403, `${method} ${path}: ${userAgent}`);
        assert.equal(response.headers.get('cache-control'), 'no-store');
        assert.equal(response.headers.get('vary'), 'User-Agent');
        assert.equal(await response.text(), method === 'HEAD' ? '' : 'Anthropic / Claude automated access is not allowed.\n');
      }
    }
  }
});

test('browsers, script managers and unrelated crawlers retain the original asset response', async () => {
  for (const userAgent of [
    '', 'Mozilla/5.0 Chrome/145.0.0.0 Safari/537.36', 'Mozilla/5.0 Firefox/145.0',
    'Tampermonkey/5.4', 'ScriptCat/1.1', 'Googlebot/2.1', 'curl/8.0',
  ]) {
    for (const path of paths) {
      const request = new Request(`${origin}${path}?version=4.0.65`, {
        headers: { 'User-Agent': userAgent, Range: 'bytes=0-9' },
      });
      const assetResponse = new Response('0123456789', {
        status: 206,
        headers: { 'Content-Type': 'application/javascript', 'Cache-Control': 'no-store', 'Content-Range': 'bytes 0-9/100' },
      });
      let calls = 0;
      const response = await worker.fetch(request, { ASSETS: { fetch(forwardedRequest) {
        calls++;
        assert.equal(forwardedRequest, request);
        return assetResponse;
      } } });
      assert.equal(calls, 1);
      assert.equal(response, assetResponse);
    }
  }
});

test('Claude crawlers can read robots.txt, including query strings and HEAD requests', async () => {
  for (const path of ['/robots.txt', '/robots.txt?policy=1']) {
    for (const method of ['GET', 'HEAD']) {
      const request = new Request(`${origin}${path}`, { method, headers: { 'User-Agent': 'ClaudeBot/1.0' } });
      const assetResponse = new Response(method === 'HEAD' ? null : 'User-agent: ClaudeBot\nDisallow: /\n');
      const response = await worker.fetch(request, { ASSETS: { fetch(forwardedRequest) {
        assert.equal(forwardedRequest, request);
        return assetResponse;
      } } });
      assert.equal(response, assetResponse);
    }
  }
});
