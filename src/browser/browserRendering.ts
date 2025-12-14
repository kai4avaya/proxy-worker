/**
 * Generic Cloudflare Browser Rendering REST API caller for Workers
 * Usage:
 *   await browserRender(env, 'screenshot', { url: 'https://example.com' })
 *
 * @param env Worker environment (must contain CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_BROWSER_RENDERING)
 * @param endpoint One of: content, screenshot, pdf, snapshot, scrape, json, links, markdown
 * @param payload Request body (object)
 */
export async function browserRender<T = unknown>(
  env: { CLOUDFLARE_ACCOUNT_ID: string; CLOUDFLARE_BROWSER_RENDERING: string },
  endpoint: string,
  payload: object
): Promise<T> {
  if (!env.CLOUDFLARE_ACCOUNT_ID) throw new Error('Missing CLOUDFLARE_ACCOUNT_ID in env');
  if (!env.CLOUDFLARE_BROWSER_RENDERING) throw new Error('Missing CLOUDFLARE_BROWSER_RENDERING token in env');
  const BASE_URL = `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/browser-rendering`;
  const res = await fetch(`${BASE_URL}/${endpoint}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.CLOUDFLARE_BROWSER_RENDERING}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Cloudflare API error: ${res.status} ${res.statusText}`);

  // If response is JSON, parse and return it; otherwise, return the raw Response (for binary data like PNG/PDF)
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return res.json();
  } else {
    // Return the raw Response so the caller can handle streaming/binary data
    return res as unknown as T;
  }
}
