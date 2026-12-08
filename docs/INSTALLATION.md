# Tulivu SACCO — Installation Instructions

## Prerequisites
- Node.js 18+
- PostgreSQL 14+
- M-Pesa Daraja credentials (dev/sandbox, prod)

## Backend
```bash
cd digital-sacco/server
npm install
cp .env.example .env   # create with DB/JWT/MPESA vars
npm start
```

## Frontend (static)
```bash
cd digital-sacco/public
node server.js        # or any static file server
```

## Database
- Apply schema: `server/src/db/schema.sql`
- Env vars: DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, JWT_SECRET, MPESA_*, SHARE_PRICE_KES, etc.

## Tests
```bash
cd digital-sacco/server
node scripts/integration-test.js
```
