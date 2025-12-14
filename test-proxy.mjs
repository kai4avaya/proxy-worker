// test-proxy.mjs

// This script tests the Cloudflare proxy by sending requests to Groq and Gemini.

const TOKEN = "YOUR_SECURE_TOKEN"; // Set this to match your worker's TOKEN env var
const PROXY_URL = "http://127.0.0.1:8787/ai";

async function testGroq() {
  console.log("--- Testing Groq ---");
  const groqApiUrl = "https://api.groq.com/openai/v1/chat/completions";
  const requestBody = {
    messages: [
      {
        role: "user",
        content: "Explain the importance of low-latency LLMs",
      },
    ],
    model: "llama3-8b-8192",
    temperature: 1,
    max_tokens: 1024,
    top_p: 1,
    stream: false,
    stop: null,
  };

  try {
    const response = await fetch(`${PROXY_URL}?provider=groq&url=${encodeURIComponent(groqApiUrl)}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${TOKEN}`,
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Request failed with status ${response.status}: ${errorText}`);
    }

    const data = await response.json();
    console.log("Groq Response:", JSON.stringify(data, null, 2));
  } catch (error) {
    console.error("Error testing Groq:", error.message);
  }
}

async function testGemini() {
  console.log("\n--- Testing Gemini (Streaming) ---");
  const modelId = "gemini-2.5-flash-preview-05-20";
  const geminiApiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:streamGenerateContent`;
  const requestBody = {
    contents: [
      {
        role: "user",
        parts: [
          {
            text: "Write a story about a programmer who discovers a secret API.",
          },
        ],
      },
    ],
    generationConfig: {
      thinkingConfig: {
        thinkingBudget: -1,
      },
      responseMimeType: "text/plain",
    },
  };

  try {
    const response = await fetch(`${PROXY_URL}?provider=gemini&url=${encodeURIComponent(geminiApiUrl)}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${TOKEN}`,
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Request failed with status ${response.status}: ${errorText}`);
    }

    // Stream and log the response as it arrives
    const reader = response.body.getReader();
    let decoder = new TextDecoder();
    let done = false;
    let fullText = '';
    console.log("Gemini Streamed Response:");
    while (!done) {
      const { value, done: doneReading } = await reader.read();
      if (value) {
        const chunk = decoder.decode(value, { stream: true });
        fullText += chunk;
        process.stdout.write(chunk);
      }
      done = doneReading;
    }
    console.log("\n--- End of Gemini Stream ---");
  } catch (error) {
    console.error("Error testing Gemini:", error.message);
  }
}


async function main() {
  await testGroq();
  await testGemini();
}

main();

