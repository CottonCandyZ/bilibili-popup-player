const anthropicUserAgent = /claude|anthropic/i;

export default {
  fetch(request, env) {
    // Keep the crawler policy readable even when this worker runs without _routes.json.
    if (new URL(request.url).pathname !== '/robots.txt'
      && anthropicUserAgent.test(request.headers.get('user-agent') || '')) {
      return new Response(request.method === 'HEAD' ? null : 'Anthropic / Claude automated access is not allowed.\n', {
        status: 403,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
          'Vary': 'User-Agent',
        },
      });
    }
    return env.ASSETS.fetch(request);
  },
};
