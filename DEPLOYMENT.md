# Deployment Guide

Ultimate Web Tools is a static Vite application. File processing happens in the browser; the server only delivers the application assets and service worker.

## Pre-release validation

```bash
npm ci
npm run lint
npm test
npm run build
npm run test:e2e
```

The Playwright browser must be installed once on a new machine:

```bash
npx playwright install chromium
```

## Docker

Build and run the production image:

```bash
docker build -t ultimate-web-tools:0.1.0 .
docker run --rm -p 8080:8080 ultimate-web-tools:0.1.0
```

Open `http://localhost:8080`. The health endpoint is `http://localhost:8080/health`.

The image uses a Node 20 Alpine build stage and an unprivileged Nginx Alpine runtime. Nginx serves the SPA fallback, immutable hashed assets, security headers, gzip compression, and the health endpoint.

## Netlify

`netlify.toml` holds the full configuration; no dashboard settings are required beyond linking the repository.

- Build command `npm run build`, publish directory `dist`, Node 22.
- SPA fallback to `index.html`; missing files under `/assets/` return 404 instead of HTML.
- Hashed `/assets/*` are cached for one year as immutable; `index.html`, `sw.js`, and the manifest are revalidated on every load so new deploys and service-worker updates are picked up.
- Security headers match the Nginx image, with a CSP that additionally allows `https:` connections (direct video downloads of user-supplied links), the YouTube oEmbed endpoint, and `i.ytimg.com` thumbnails.

## Vercel

- Build command: `npm run build`
- Output directory: `dist`
- Node version: 20 or later

Configure SPA fallback rewrites if the provider does not automatically serve `index.html` for client routes.

## AWS ECS or another container platform

1. Build and push the image to a private registry.
2. Expose container port `8080`.
3. Configure the platform health check as `GET /health`.
4. Terminate TLS at the load balancer or ingress.
5. Set a deployment rollback policy for failed health checks.

Example tagging:

```bash
docker tag ultimate-web-tools:0.1.0 registry.example.com/ultimate-web-tools:0.1.0
docker push registry.example.com/ultimate-web-tools:0.1.0
```

## Environment variables

The initial application has no required secrets or backend environment variables. Public Vite variables may be supplied at build time using `VITE_` names. Never put private API keys in a Vite variable because they are embedded into client assets.

## Monitoring

- Use `/health` for uptime and container health checks.
- Monitor HTTP 5xx rates and asset-load failures at the hosting layer.
- The client error hook in `src/utils/monitoring.ts` can be connected to an approved error provider without uploading user files.
- Do not add analytics that captures filenames, file content, or document metadata without an explicit privacy decision.

## Security notes

- Serve production traffic over HTTPS.
- The Nginx HSTS header assumes HTTPS is enforced by the deployment ingress.
- Review the Content Security Policy if a future feature adds external fonts, APIs, or analytics.
- Keep dependencies updated and review `npm audit` output before releases.
