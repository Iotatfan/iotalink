# Iotalink

A Vite + React URL shortener frontend, hosted as a Cloudflare static SPA. React Router handles frontend navigation; the existing API creates links and resolves destinations.

## Development

Use Node.js 24 LTS and npm. Install dependencies with `npm ci`, then copy `.env.example` to `.env.local`:

```env
VITE_API_BASE_URL=
```

Run `npm run dev` for the normal Vite development server with hot reload. Cloudflare's runtime is loaded only for production builds; local development does not start Wrangler or workerd. The API base URL is required at development startup and production build time. It must be an absolute HTTP(S) URL without credentials, query parameters, or a fragment. A base path is supported and trailing slashes are normalized. The old `NEXT_PUBLIC_API_BASE_URL` variable is not used.

Vite embeds `VITE_*` settings into the public JavaScript bundle. Do not put secrets in them. Changing the API URL requires a rebuild. The API must allow CORS POST requests and the `Content-Type` header from the frontend origin, including your local development origin.

## Shortening and custom codes

Enter an absolute HTTP(S) URL and choose 10, 15, or 30 days. **Advanced Options** reveals the optional **Custom URL** input. Codes allow up to 10 ASCII letters or digits and preserve case. Blank values are omitted from the request. `shortlink` and `notfound` are reserved frontend paths (case-insensitive); the backend should also reserve these names for other API clients.

Collapsing Advanced Options preserves the entered custom code and includes it when submitting. Invalid codes reopen the section with an error.

The frontend sends `POST /shortlink`:

```json
{
  "original_url": "https://example.com/",
  "custom_url": "MyLink123",
  "expiry_days": 10
}
```

The API accepts expiry values from 1 to 365 days. Success responses may be JSON with a nonempty string `short_code` and optional `expired_at`, or a plain-text absolute HTTP(S) shortened URL. JSON results use the returned code, encoded as one path segment on the frontend origin. Valid expiration dates are shown; invalid ones are omitted. API error strings in JSON `error`/`message` fields or text responses are displayed.

Opening `/:short_code` loads the SPA and navigates the browser to the API's `/shortlink/:short_code` endpoint. JavaScript is required. The API owns uniqueness checks, destination redirects, and missing/expired-link responses; navigation failures after leaving the SPA cannot be caught by the frontend. `/notfound` and unmatched nested frontend routes show the error page. Static hosting still returns the SPA HTTP response for fallback routes.

## Verification

```sh
npm test
npm run lint
npm run typecheck
npm run build
npm run preview
```

Tests mock API calls and browser navigation, without creating real links. After `npm run build`, `npm run preview` serves the built assets using Vite. For browser checks, run `npm run preview -- --host 127.0.0.1 --port 8787` and then `npm run test:e2e`. Screenshots are saved in ignored `test-results/`. These checks use installed Microsoft Edge; install Edge or change the Playwright channel to an available Chromium browser. API calls are intercepted and create no real links.

Use `npm run preview:cloudflare` only when you need to check the local Cloudflare runtime. It builds the site and starts Wrangler with state outside the watched build directory; it requires a functioning workerd installation.

## Cloudflare deployment

Set `VITE_API_BASE_URL` in the Cloudflare **build environment**, then build and deploy with `npm run deploy`. A runtime Worker secret or variable cannot change an already-built frontend. The Cloudflare Vite plugin generates the asset deployment configuration; `wrangler.jsonc` retains single-page-application fallback hosting with no custom Worker.

Deployment is separate from local verification. After deployment, create both generated and custom links, verify their destination and expired-link behavior, and inspect Cloudflare resource-error metrics. These frontend changes alone do not establish the cause of historical resource failures.
