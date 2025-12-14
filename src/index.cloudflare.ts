import { Hono } from 'hono';
// import { bearerAuth } from 'hono/bearer-auth';
import { cors } from 'hono/cors';
import { browserRender } from './browser/browserRendering';

const ignoreHeadersRe = /^content-(?:encoding|length|range)$/i;

function getProviderInfo(provider: string, env: any) {
  const envKey = `${provider.toUpperCase().replace(/-/g, "_")}_API_KEY`;
  const key = env[envKey];
  if (!key || !key.length) {
    return "not-found";
  }
  return {
    key,
    header: provider === "anthropic" ? "x-api-key" : "Authorization",
  };
}

const app = new Hono();

/**
 * POST /browser-rendering/:endpoint
 * Calls Cloudflare Browser Rendering REST API endpoint with request body as payload.
 * Example: POST /browser-rendering/screenshot { url: "https://example.com" }
 */
app.post('/browser-rendering/:endpoint', cors(), async (c) => {
  const { endpoint } = c.req.param();
  const env = c.env as { CLOUDFLARE_ACCOUNT_ID: string; CLOUDFLARE_BROWSER_RENDERING: string };
  let payload;
  try {
    payload = await c.req.json();
  } catch (err) {
    return c.json({ error: 'Invalid JSON body', details: String(err) }, 400);
  }
  try {
    const result = await browserRender(env, endpoint, payload);
    // If result is a Response (binary), stream it back with headers
    if (result instanceof Response) {
      // Copy headers except for transfer-encoding
      const headers = new Headers(result.headers);
      headers.delete('transfer-encoding');
      return new Response(result.body, {
        status: result.status,
        statusText: result.statusText,
        headers,
      });
    } else {
      // Otherwise, treat as JSON
      return c.json(result as any);
    }
  } catch (err) {
    let details: string = 'Unknown error';
    if (err instanceof Error) {
      details = err.message;
    } else if (typeof err === 'string') {
      details = err;
    }
    return c.json({ error: 'Cloudflare Browser Rendering error', details }, 502);
  }
});

// Global error handler
app.onError((err, c) => {
  console.error('[Global Error Handler]', err);
  return c.json({ error: 'Internal error', details: String(err) }, 500);
});

// Top-level logger to inspect all incoming requests
app.use('*', async (c, next) => {
  console.log(`[Request Logger] Method: ${c.req.method}, URL: ${c.req.url}`);
  await next();
});

app.use('/health', async (c) => c.json({ status: 'ok' }));

// Re-enable bearer auth middleware
app.use('/ai', async (c, next) => {
  const env = c.env as Record<string, string>;
  const token = env.TOKEN;
  const incomingAuth = c.req.header('authorization');
  console.log('[Auth Debug] Incoming Authorization header:', incomingAuth);
  console.log('[Auth Debug] Expected token:', token);
  if (token && token.length) {
    // Manual Bearer Auth check for debugging
    if (incomingAuth === `Bearer ${token}`) {
      console.log('[Auth Debug] Bearer token matches, proceeding.');
      await next();
      return;
    } else {
      console.log('[Auth Debug] Bearer token does NOT match!');
      return c.json({ error: 'Unauthorized', details: { incomingAuth, expected: `Bearer ${token}` } }, 401);
    }
  }
  // If no token is set in env, or if it's empty, allow request to proceed without auth.
  await next();
});

app.post('/ai', cors(), async (c) => {
  // Log incoming request
  console.log('--- Incoming /ai request ---');
  // Log all query params
  const allQuery = Object.fromEntries(new URL(c.req.url).searchParams.entries());
  console.log('All query params:', allQuery);
  // Log all headers
  const allHeaders = Object.fromEntries([...c.req.raw.headers.entries()]);
  console.log('All headers:', allHeaders);
  // Log environment
  const env = c.env as Record<string, string>;
  console.log('Environment:', env);
  // (Body logging temporarily disabled to isolate bug)
  // Continue with old logic
  const url = c.req.query('url');
  const provider = c.req.query('provider');

  if (!url) {
    console.log('Missing url parameter');
    return c.json({ error: 'url parameter is required' }, 400);
  }
  if (!provider) {
    console.log('Missing provider parameter');
    return c.json({ error: 'provider parameter is required' }, 400);
  }
  const providerInfo = getProviderInfo(provider, env);
  if (providerInfo === 'not-found') {
    console.log(`Provider info not found for provider: ${provider}`);
    return c.json(
      {
        error: `provider / key not found for provider ${provider}. Make sure to load correct env variables.`,
      },
      404,
    );
  }
  // Proxy request
  let proxiedUrl = url;
  let request;
  if (provider === 'gemini') {
    // Inject Gemini API key as query parameter
    const u = new URL(url);
    u.searchParams.set('key', providerInfo.key);
    proxiedUrl = u.toString();
    console.log('[Proxy Debug] Gemini URL with key:', proxiedUrl);
    // Clone and sanitize headers
    const sanitizedHeaders = new Headers(c.req.raw.headers);
    sanitizedHeaders.delete('authorization');
    sanitizedHeaders.delete('cookie');
    sanitizedHeaders.delete('host');
    sanitizedHeaders.delete('accept-encoding');
    sanitizedHeaders.delete('origin');
    request = new Request(proxiedUrl, {
      method: c.req.method,
      headers: sanitizedHeaders,
      body: c.req.raw.body,
      redirect: c.req.raw.redirect,
      // Add any other needed options from c.req.raw
    });
  } else {
    request = new Request(proxiedUrl, c.req.raw);
    if (providerInfo.header === 'Authorization') {
      request.headers.set('Authorization', `Bearer ${providerInfo.key}`);
    } else {
      request.headers.set(providerInfo.header, `${providerInfo.key}`);
    }
    request.headers.set('x-api-key', `${providerInfo.key}`);
    // Remove headers not allowed by Cloudflare
    request.headers.delete('accept-encoding');
    request.headers.delete('Origin');
  }
  try {
    console.log('Proxying request to:', url);
    const res = await fetch(request);
    const headers: HeadersInit = [...res.headers.entries()].filter(
      ([k]) => !ignoreHeadersRe.test(k) && k !== 'strict-transport-security',
    );
    console.log('Received response from upstream:', {
      status: res.status,
      statusText: res.statusText,
      headers: Object.fromEntries(res.headers.entries())
    });
    return new Response(res.body, {
      status: res.status,
      statusText: res.statusText,
      headers,
    });
  } catch (err) {
    console.error('Error during proxy fetch:', err);
    return c.json({ error: 'Proxy fetch failed', details: String(err) }, 502);
  }
});

export default {
  fetch: app.fetch,
};
