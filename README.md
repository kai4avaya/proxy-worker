# Cloudflare Worker Proxy & AI Gateway

This is a lightweight proxy server designed to run on Cloudflare Workers (with a Node.js fallback). I built this to act as a centralized gateway for two main things: securely proxying requests to AI providers like Gemini and Anthropic, and interfacing with Cloudflare's Browser Rendering API.

## Architecture

The project is structured to support multiple environments:

- **Cloudflare Worker (`src/index.cloudflare.ts`):** This is the main deployment target. It uses Cloudflare's edge network to handle requests with low latency. It manages authentication and injects API keys from environment variables so I don't have to expose them on the client.
- **Node.js Server (`src/index.ts`):** A compatible server implementation. I use this for local development and testing, but it can also be deployed in a container if needed.
- **Browser Rendering (`src/browser/browserRendering.ts`):** A module that talks to Cloudflare's Puppeteer-based Browser Rendering API. It handles things like taking screenshots, generating PDFs, and scraping content.

## Features

### Secure AI API Proxy
Directly exposing API keys in client-side code is a bad idea. This worker acts as middleware that:
- Accepts requests from the client application.
- Authenticates the request (optional, via Bearer token).
- Injects the appropriate API key (stored securely in server-side environment variables) for providers like Gemini and Anthropic.
- Proxies the request to the upstream AI provider and streams the response back.

### Browser Rendering Service
This provides a REST interface to control a headless browser instance running on Cloudflare's edge.
- **Endpoints:** `/browser-rendering/screenshot`, `/browser-rendering/pdf`, `/browser-rendering/scrape`
- **Usage:** Send a JSON payload (e.g., `{ "url": "https://example.com" }`) to generate screenshots or PDFs on demand.

## Setup & Configuration

### Prerequisites
- Node.js (v18+)
- Cloudflare Account (if deploying to Workers)

### Installation
```bash
npm install
```

### Environment Variables
Create a `.env` file for local development or set these secrets in your Cloudflare Worker dashboard.

- `TOKEN`: (Optional) Bearer token to secure your proxy endpoints.
- `GEMINI_API_KEY`: API key for Google Gemini.
- `ANTHROPIC_API_KEY`: API key for Anthropic Claude.
- `CLOUDFLARE_ACCOUNT_ID`: Your Cloudflare Account ID (for Browser Rendering).
- `CLOUDFLARE_BROWSER_RENDERING`: API Token with Browser Rendering permissions.

## Running the Project

### Local Development (Node.js)
To start the server locally using the Node.js runtime:
```bash
npm run dev
```
The server will start (defaulting to port 3000).

### Cloudflare Worker Development
To test the worker locally using Wrangler:
```bash
npx wrangler dev
```
This emulates the Cloudflare Worker environment.

### Deployment
To deploy the worker to the Cloudflare global network:
```bash
npx wrangler deploy
```

## API Usage Examples

### AI Proxy
**Endpoint:** `POST /ai?provider=gemini&url=...`

```bash
curl -X POST "http://localhost:8787/ai?provider=gemini&url=https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "contents": [{ "parts": [{ "text": "Hello world" }] }] }'
```

### Browser Rendering (Screenshot)
**Endpoint:** `POST /browser-rendering/screenshot`

```bash
curl -X POST "http://localhost:8787/browser-rendering/screenshot" \
  -H "Content-Type: application/json" \
  --output screenshot.png \
  -d '{ "url": "https://example.com" }'
```
