# Tulivu SACCO — API Documentation

Base URL: `http://localhost:4000/api/v1` (production: HTTPS domain)

## Health
- `GET /health` → `{ status: 'ok', service: 'tulivu-sacco-api', env }`

## Auth (`/auth`)
| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/register` | Submit membership application (personal details) |
| POST | `/auth/login` | Login (identifier + password) |
| POST | `/auth/mfa/verify` | MFA verification |
| POST | `/auth/refresh` | Refresh access token |
| POST | `/auth/logout` | Logout (auth required) |
| POST | `/auth/password/forgot` | Forgot password |
| POST | `/auth/password/reset` | Reset password |

## Members & KYC (`/members`, `/kyc`)
| Method | Path | Purpose |
|---|---|---|
| GET | `/members/me` | Current member profile |
| GET | `/members/me/status` | Member + KYC status |
| POST | `/members/admin/:id/approve` | Approve membership (admin/compliance) |
| POST | `/members/admin/:id/reject` | Reject membership (admin/compliance) |
| POST | `/members/admin/:id/suspend` | Suspend member (admin/compliance) |
| POST | `/kyc/verification` | Submit KYC (auth) |
| POST | `/kyc/admin/:id/verify` | Verify KYC (admin/compliance) |
| POST | `/kyc/admin/:id/reject` | Reject KYC (admin/compliance) |

## Shares & Payments (`/shares`, `/payments`)
| Method | Path | Purpose |
|---|---|---|
| GET | `/shares/me` | Share account |
| POST | `/shares/subscribe` | Initiate share subscription |
| GET | `/shares/me/transactions` | Share transactions |
| GET | `/shares/me/statements/:type` | Share statements |
| POST | `/payments/mpesa/stk-push` | Initiate M-Pesa STK Push |
| POST | `/payments/mpesa/callback` | M-Pesa callback |
| GET | `/payments/:ref/status` | Payment status |

## Loans (`/loans`)
| Method | Path | Purpose |
|---|---|---|
| GET | `/loans/calculator` | Indicative loan calculator |
| GET | `/loans/eligibility` | Indicative eligibility (auth) |
| POST | `/loans/applications` | Submit loan application |
| POST | `/loans/applications/:id/approve` | Approve (admin/credit) |
| POST | `/loans/applications/:id/reject` | Reject (admin/credit) |
| POST | `/loans/applications/:id/disbursed` | Disburse (admin/credit) |

## Admin (`/admin`)
| Method | Path | Purpose |
|---|---|---|
| GET | `/admin/overview` | KPIs |
| GET | `/admin/members`, `/admin/members/:id` | Member management |
| GET | `/admin/kyc` | KYC queue |
| GET | `/admin/shares` | Share management |
| GET | `/admin/loans` | Loan queue |
| GET | `/admin/finance/reports` | Financial reports |
| GET | `/admin/marketing/leads` | Marketing analytics |
| GET | `/admin/support/tickets` | Support tickets |
| GET | `/admin/audit-logs` | Audit logs |

## Accounting & Reporting (`/accounting`, `/reports`)
| Method | Path | Purpose |
|---|---|---|
| POST | `/accounting/entries` | Post double-entry |
| POST | `/accounting/loan-disbursement` | Post disbursement |
| POST | `/accounting/loan-repayment` | Post repayment |
| GET | `/accounting/entries` | Entries |
| GET | `/reports/financial` | Financial report |
| GET | `/reports/loan-portfolio` | Loan portfolio |
| GET | `/reports/payments` | Payment report |
| GET | `/reports/share-capital` | Share capital |

## Auth model
- JWT (HS256) access + refresh tokens
- RBAC: `admin`, `finance_officer`, `credit_officer`, `compliance_officer`
