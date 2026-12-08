# Tulivu SACCO — Vercel deployment configuration

1. In Vercel → Project → Settings → Build & Deployment, set **Root Directory** to `.` (repository root), not `digital-sacco`, if the GitHub repository shows `public/`, `server/`, `api/`, `package.json`, and `vercel.json` directly at its top level.
2. Set **Framework Preset** to **Other**. Leave the Build Command empty. The checked-in `vercel.json` sets `public` as the static output and routes `/api/*` to the catch-all Express function in `api/[...path].js`.
3. Ensure production environment variables are set in Vercel → Settings → Environment Variables. Required: `NODE_ENV=production`, `JWT_SECRET` (generate a unique random value), and PostgreSQL connection settings (`DATABASE_URL` or `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`). Set `DB_SSL=true` if required by the database provider.
4. Add M-Pesa credentials only after confirming the Daraja environment and callback URL. Never expose secrets in frontend JavaScript or commit `.env` files.
5. Redeploy, then check `/api/v1/health`. A successful health response confirms the API function starts, not that database, authentication, or M-Pesa workflows are production-ready.

## Local checks
- `npm run test:services`
- `node server/src/app.js`
- Open `http://localhost:4000/api/v1/health`
