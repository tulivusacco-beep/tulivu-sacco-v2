# Tulivu SACCO — Deployment & Launch Documentation

Status: Phase 10 · Pending (launch after regulatory clearance)

## Target architecture
- Public site: CDN/static hosting (HTTPS)
- API: Node.js + Express (`/api/v1`)
- Database: PostgreSQL (relational)
- Payments: Safaricom M-Pesa Daraja (STK Push, C2M, callbacks, reconciliation)
- Notifications: SMS (Africa's Talking) + email
- Storage: encrypted object storage for KYC docs
- Monitoring, backups, disaster recovery

## Pre-launch gates
1. Cooperative bylaws & regulatory approvals obtained.
2. M-Pesa Daraja production credentials configured.
3. Financial settings confirmed (KSh 0.50/share, KSh 100 min, 200 shares min).
4. Security & penetration tests passed.
5. UAT sign-off obtained.
6. Controlled production launch.

## Launch phases
- Controlled pilot (limited members) → full launch.

## Rollback / incident
- Audit logs, controlled reversals, member comms playbook.


## Vercel deployment (repository root)
- Set Vercel Root Directory to `.` (the Git repository root, where `public/`, `server/`, `api/`, `package.json`, and `vercel.json` live).
- Framework Preset: Other. Leave the Build Command empty; `vercel.json` serves `public/` as the static output and deploys `api/[...path].js` as the Express API function.
- Add production environment variables in Vercel: `NODE_ENV=production`, a strong random `JWT_SECRET`, `DATABASE_URL` (or the `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` set), and `DB_SSL=true` when required by the PostgreSQL provider. Add the M-Pesa variables only when Daraja is configured.
- Do not upload `.env` files or credentials to Git.
- Verify `https://YOUR-DOMAIN/api/v1/health` after deployment. This endpoint checks API startup only; it does not prove database or payment readiness.
