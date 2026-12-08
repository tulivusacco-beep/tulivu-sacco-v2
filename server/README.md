# Tulivu SACCO — Backend API (Phase scaffold)

Node.js + Express REST API for the Tulivu Share Ownership & Credit SACCO.

## Current status
Phase 3/4 scaffold: auth, members, KYC, shares, M-Pesa routes registered.

## Run
```bash
npm install
npm start
```

## API base
`http://localhost:4000/api/v1`

## Key endpoints
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/mfa/verify`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `POST /api/v1/auth/password/forgot`
- `POST /api/v1/auth/password/reset`
- `GET  /api/v1/members/me`
- `GET  /api/v1/members/me/status`
- `POST /api/v1/members/admin/:id/approve`
- `POST /api/v1/members/admin/:id/reject`
- `POST /api/v1/members/admin/:id/suspend`
- `POST /api/v1/kyc/verification`
- `POST /api/v1/kyc/admin/:id/verify`
- `POST /api/v1/kyc/admin/:id/reject`
- `GET  /api/v1/shares/me`
- `POST /api/v1/shares/subscribe`
- `GET  /api/v1/shares/me/transactions`
- `GET  /api/v1/shares/me/statements/:type`
- `POST /api/v1/payments/mpesa/stk-push`
- `POST /api/v1/payments/mpesa/callback`
- `GET  /api/v1/payments/:ref/status`

## Database
Schema: `src/db/schema.sql` (PostgreSQL). Connection: `src/db.js`, config in `src/config.js`.

## Auth
JWT (HS256) access + refresh tokens via `src/middleware/auth.js`.
Role-based access: `admin`, `compliance_officer` (extend: finance_officer, credit_officer).
