<!-- RUN LOCALLY -->
``` bash
wrangler dev src/index.cloudflare.ts
```

Authenticate with Cloudflare:

``` sh
wrangler login
```

## Testing

### Local Testing
```bash
# Start local dev server
wrangler dev src/index.cloudflare.ts

# In another terminal, run tests
node test-proxy.mjs
```

### Production Testing
```bash
# Test against deployed worker
node test-worker.js
```

## Deployment
```bash
wrangler deploy src/index.cloudflare.ts
```


# browser rendering TOKEN TEST





``` bash


curl "https://api.cloudflare.com/client/v4/accounts/<CLOUDFLARE_ACCOUNT_ID>/tokens/verify" \


     -H "Authorization: Bearer <CLOUDFLARE_BROWSER_RENDERING_TOKEN>"


```





# try the /browser-rendering/screenshot endpoint 


``` bash


curl -X POST "http://localhost:8787/browser-rendering/screenshot"   -H "Content-Type: application/json"   -d '{"url": "https://example.com"}'





```





## Production Usage





### Get Markdown from example.com


```bash


curl -X POST "https://your-worker.your-subdomain.workers.dev/browser-rendering/markdown" \


  -H "Content-Type: application/json" \


  -d '{"url": "https://example.com"}'


```





### Get Screenshot from example.com


```bash


curl -X POST "https://your-worker.your-subdomain.workers.dev/browser-rendering/screenshot" \


  -H "Content-Type: application/json" \


  -d '{"url": "https://example.com"}' \


  --output example-screenshot.png


```





### Get PDF from example.com


```bash


curl -X POST "https://your-worker.your-subdomain.workers.dev/browser-rendering/pdf" \


  -H "Content-Type: application/json" \


  -d '{"url": "https://example.com"}' \


  --output example.pdf


```





### Get HTML Content from example.com


```bash


curl -X POST "https://your-worker.your-subdomain.workers.dev/browser-rendering/content" \


  -H "Content-Type: application/json" \


  -d '{"url": "https://example.com"}'


```

