// test-worker.mjs
// Tests the deployed Cloudflare Worker (production) via its /ai endpoint.
// The worker expects:
//   POST <WORKER_URL>/ai?provider=<provider>&url=<upstream-api-url>
// With the same bearer token that you configured in wrangler.toml.

const WORKER_URL = "https://your-worker.your-subdomain.workers.dev/ai"; // production worker
const TOKEN = "YOUR_SECURE_TOKEN";

/*
 Utility that performs a POST through the worker.
 provider – "groq" | "gemini"
 upstreamUrl – full URL of the provider's endpoint
 body – the JSON body to forward
*/
async function proxyRequest({ provider, upstreamUrl, body }) {
  const url = `${WORKER_URL}?provider=${provider}&url=${encodeURIComponent(upstreamUrl)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${TOKEN}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Worker returned ${res.status}: ${text}`);
  }
  return res;
}

async function testGroq() {
  console.log("\n--- Testing Groq ---");
  const upstream = "https://api.groq.com/openai/v1/chat/completions";
  const body = {
    messages: [
      { role: "user", content: "Explain the importance of low-latency LLMs" },
    ],
    model: "llama3-8b-8192",
    temperature: 1,
    max_tokens: 256,
  };
  const res = await proxyRequest({ provider: "groq", upstreamUrl: upstream, body });
  const data = await res.json();
  console.log("Groq Response:", JSON.stringify(data, null, 2));
}

async function testGemini() {
  console.log("\n--- Testing Gemini (stream) ---");
  const modelId = "gemini-2.5-flash-preview-05-20";
  const upstream = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:streamGenerateContent`;
  const body = {
    contents: [
      {
        role: "user",
        parts: [{ text: "Write a story about a programmer who discovers a secret API." }],
      },
    ],
    generationConfig: {
      responseMimeType: "text/plain",
    },
  };
  const res = await proxyRequest({ provider: "gemini", upstreamUrl: upstream, body });
  // Stream the response so we can see partials
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let done = false;
  while (!done) {
    const { value, done: doneReading } = await reader.read();
    if (value) process.stdout.write(decoder.decode(value));
    done = doneReading;
  }
  console.log("\n--- End of Gemini Stream ---");
}

async function runTests() {
  console.log("🚀 Testing Deployed Cloudflare Worker Endpoints\n");
  await testGemini();
  await testGroq();
  console.log("\n✅ Tests completed!");
}

runTests();
