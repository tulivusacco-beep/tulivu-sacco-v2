-- Tulivu SACCO — Core database schema (PostgreSQL)
-- Phase 3+ foundation. Monetary integrity rules are enforced at service layer.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  uuid UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(20) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  mfa_secret VARCHAR(64),
  status VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending | active | suspended | rejected
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS members (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  membership_number VARCHAR(40) NOT NULL UNIQUE,
  status VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending | approved | rejected | suspended | active
  kyc_status VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending | verified | rejected
  rejection_reason TEXT,
  terms_version VARCHAR(20) NOT NULL DEFAULT '1.0',
  approved_at TIMESTAMPTZ,
  activated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS kyc_records (
  id BIGSERIAL PRIMARY KEY,
  member_id BIGINT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  document_type VARCHAR(40),
  document_key VARCHAR(255),
  status VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending | verified | rejected
  reviewed_by VARCHAR(255),
  reviewed_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS share_accounts (
  id BIGSERIAL PRIMARY KEY,
  member_id BIGINT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  share_price_cents INT NOT NULL DEFAULT 50,
  total_shares BIGINT NOT NULL DEFAULT 0,
  share_capital_value NUMERIC(18,2) NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS share_transactions (
  id BIGSERIAL PRIMARY KEY,
  member_id BIGINT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  shares BIGINT NOT NULL CHECK (shares > 0),
  amount_cents INT NOT NULL CHECK (amount_cents > 0),
  payment_reference VARCHAR(120) UNIQUE,
  status VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending | confirmed | failed | reversed
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS savings_accounts (
  id BIGSERIAL PRIMARY KEY,
  member_id BIGINT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  balance NUMERIC(18,2) NOT NULL DEFAULT 0,
  currency CHAR(3) NOT NULL DEFAULT 'KES',
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS savings_transactions (
  id BIGSERIAL PRIMARY KEY,
  savings_account_id BIGINT NOT NULL REFERENCES savings_accounts(id) ON DELETE CASCADE,
  transaction_type VARCHAR(20) NOT NULL, -- deposit | withdrawal | interest
  amount NUMERIC(18,2) NOT NULL,
  balance_after NUMERIC(18,2) NOT NULL,
  reference VARCHAR(120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS payment_transactions (
  id BIGSERIAL PRIMARY KEY,
  member_id BIGINT REFERENCES members(id) ON DELETE SET NULL,
  phone VARCHAR(20) NOT NULL,
  amount_cents INT NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'KES',
  provider VARCHAR(30) NOT NULL DEFAULT 'daraja',
  reference VARCHAR(120) NOT NULL UNIQUE,
  provider_ref VARCHAR(120),
  status VARCHAR(20) NOT NULL DEFAULT 'initiated', -- initiated | pending | confirmed | failed | reversed
  type VARCHAR(30) NOT NULL, -- share_purchase | deposit | loan_disbursement | loan_repayment
  payload JSONB,
  callback_payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS loan_products (
  id BIGSERIAL PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  max_loan_cents INT NOT NULL,
  interest_rate NUMERIC(8,4) NOT NULL,
  tenure_months INT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS loan_applications (
  id BIGSERIAL PRIMARY KEY,
  member_id BIGINT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  product_id BIGINT REFERENCES loan_products(id) ON DELETE SET NULL,
  requested_amount_cents INT NOT NULL,
  purpose TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'submitted', -- submitted | under_review | approved | rejected | disbursed | rejected
  assessment JSONB,
  decision_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS loans (
  id BIGSERIAL PRIMARY KEY,
  application_id BIGINT NOT NULL UNIQUE REFERENCES loan_applications(id) ON DELETE CASCADE,
  disbursed_amount_cents INT NOT NULL,
  outstanding_balance_cents INT NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL DEFAULT 'disbursed', -- disbursed | repaying | completed | arrears | closed
  disbursed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS loan_repayments (
  id BIGSERIAL PRIMARY KEY,
  loan_id BIGINT NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
  period INT NOT NULL,
  amount_cents INT NOT NULL,
  due_date DATE NOT NULL,
  paid_at TIMESTAMPTZ,
  status VARCHAR(20) NOT NULL DEFAULT 'due', -- due | paid | overdue | waived
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS accounting_entries (
  id BIGSERIAL PRIMARY KEY,
  business_reference VARCHAR(120) NOT NULL UNIQUE,
  entry_type VARCHAR(40) NOT NULL, -- share_capital_credit | deposit_credit | loan_disbursement_debit | loan_repayment_credit | ...
  debit_account VARCHAR(40) NOT NULL,
  credit_account VARCHAR(40) NOT NULL,
  amount_cents INT NOT NULL,
  entity_id BIGINT,
  entity_type VARCHAR(40),
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS marketing_leads (
  id BIGSERIAL PRIMARY KEY,
  source VARCHAR(80),
  fb_campaign_id VARCHAR(120),
  fb_event_id VARCHAR(120),
  visitor_id VARCHAR(120),
  member_id BIGINT REFERENCES members(id) ON DELETE SET NULL,
  event_type VARCHAR(40),
  payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_id BIGINT,
  actor_type VARCHAR(30),
  action VARCHAR(60) NOT NULL,
  entity_type VARCHAR(40),
  entity_id BIGINT,
  before JSONB,
  after JSONB,
  ip VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS support_tickets (
  id BIGSERIAL PRIMARY KEY,
  member_id BIGINT REFERENCES members(id) ON DELETE SET NULL,
  subject VARCHAR(255) NOT NULL,
  category VARCHAR(40),
  status VARCHAR(20) NOT NULL DEFAULT 'open', -- open | in_progress | resolved | closed
  priority VARCHAR(20) NOT NULL DEFAULT 'medium',
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for common lookups
CREATE INDEX IF NOT EXISTS idx_members_user_id ON members(user_id);
CREATE INDEX IF NOT EXISTS idx_members_status ON members(status);
CREATE INDEX IF NOT EXISTS idx_kyc_member_id ON kyc_records(member_id);
CREATE INDEX IF NOT EXISTS idx_share_accounts_member_id ON share_accounts(member_id);
CREATE INDEX IF NOT EXISTS idx_share_transactions_member_id ON share_transactions(member_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_member_id ON payment_transactions(member_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_status ON payment_transactions(status);
CREATE INDEX IF NOT EXISTS idx_loan_applications_member_id ON loan_applications(member_id);
CREATE INDEX IF NOT EXISTS idx_loan_applications_status ON loan_applications(status);
CREATE INDEX IF NOT EXISTS idx_loan_repayments_loan_id ON loan_repayments(loan_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
