# Tulivu SACCO — Testing Strategy & Report

Status: Phase 9 · In progress

## Levels
1. **Unit**: share math (KSh 0.50/share; 200 shares = KSh 100), eligibility engine inputs, ledger invariants.
2. **Integration/API**: auth flows, membership workflow, M-Pesa callback idempotency, validation errors.
3. **E2E**: critical journeys — register → KYC → approve → buy shares; loan apply → decision → disburse → repay.
4. **Security**: OWASP checks, RBAC authorization tests, rate-limit, XSS/CSRF/SQLi, audit completeness.
5. **Financial integrity**: double-entry balance, reconciliation, reversal, no-overwrite tests.

## Completed in current build
- Public site: all routes 200 ✓, no console errors ✓, share calculator (KSh 100 → 200 shares) ✓, loan calculator (indicative) ✓, mobile nav ✓.
- Backend scaffolds: auth, members, KYC, shares, payments, loans, admin, accounting, reporting routes registered.

## Remaining before UAT sign-off
- API integration tests against staging DB
- E2E test suite execution
- Penetration test report
- UAT acceptance sign-off (member & admin)

## Sign-off criteria
- Zero critical/high findings
- Financial integrity tests green
- UAT participant acceptance
