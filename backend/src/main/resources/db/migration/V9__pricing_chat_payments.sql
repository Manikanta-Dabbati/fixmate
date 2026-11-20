-- Fixmate Phase 4: Booking-Based Chat, Inspection Fees, Itemized Quotations, Cash & Company UPI Payments, and Receipts

-- 1. Extend booking with inspection fee accounting and payment audit columns.
ALTER TABLE booking ADD COLUMN IF NOT EXISTS inspection_fee integer;
ALTER TABLE booking ADD COLUMN IF NOT EXISTS inspection_fee_waived boolean NOT NULL DEFAULT false;
ALTER TABLE booking ADD COLUMN IF NOT EXISTS inspection_fee_credit integer NOT NULL DEFAULT 0;
ALTER TABLE booking ADD COLUMN IF NOT EXISTS payment_method text;
ALTER TABLE booking ADD COLUMN IF NOT EXISTS payment_ref text;
ALTER TABLE booking ADD COLUMN IF NOT EXISTS paid_at timestamptz;

-- 2. Versioned quotations table for transparent pricing and revisions.
CREATE TABLE IF NOT EXISTS booking_quote (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    booking uuid NOT NULL REFERENCES booking(id) ON DELETE CASCADE,
    version integer NOT NULL DEFAULT 1,
    status text NOT NULL DEFAULT 'PENDING_APPROVAL', -- 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'SUPERSEDED'
    total_amount integer NOT NULL,
    notes text,
    created_by bigint NOT NULL REFERENCES member(id),
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    resolved_at timestamptz,
    resolved_by bigint REFERENCES member(id)
);

CREATE INDEX IF NOT EXISTS idx_booking_quote_booking_version
    ON booking_quote(booking, version DESC);

-- 3. Itemized quotation line items (parts, labor, diagnostics).
CREATE TABLE IF NOT EXISTS booking_quote_item (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    quote_id bigint NOT NULL REFERENCES booking_quote(id) ON DELETE CASCADE,
    booking uuid NOT NULL REFERENCES booking(id) ON DELETE CASCADE,
    item_type text NOT NULL DEFAULT 'PART', -- 'PART', 'LABOR', 'DIAGNOSTIC', 'OTHER'
    description text NOT NULL,
    quantity integer NOT NULL DEFAULT 1,
    unit_price integer NOT NULL,
    total_price integer NOT NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS idx_booking_quote_item_quote
    ON booking_quote_item(quote_id);

-- 4. Secure booking attachment storage for participant communication.
CREATE TABLE IF NOT EXISTS booking_attachment (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    booking uuid NOT NULL REFERENCES booking(id) ON DELETE CASCADE,
    uploader bigint NOT NULL REFERENCES member(id),
    filename text NOT NULL,
    content_type text NOT NULL,
    size_bytes integer NOT NULL,
    bytes bytea NOT NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS idx_booking_attachment_booking
    ON booking_attachment(booking);

-- 5. Booking-based customer-technician-admin communication chat.
CREATE TABLE IF NOT EXISTS booking_message (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    booking uuid NOT NULL REFERENCES booking(id) ON DELETE CASCADE,
    sender bigint NOT NULL REFERENCES member(id),
    sender_name text NOT NULL,
    sender_role text NOT NULL,
    message text NOT NULL,
    attachment_id bigint REFERENCES booking_attachment(id) ON DELETE SET NULL,
    attachment_url text,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS idx_booking_message_booking_time
    ON booking_message(booking, created_at ASC);

-- 6. Cash and Company UPI payment recording & reconciliation.
CREATE TABLE IF NOT EXISTS booking_payment (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    booking uuid NOT NULL REFERENCES booking(id) ON DELETE CASCADE,
    amount integer NOT NULL,
    method text NOT NULL, -- 'CASH', 'COMPANY_UPI'
    payment_type text NOT NULL, -- 'FULL_QUOTE', 'INSPECTION_FEE', 'STANDARD_REPAIR'
    status text NOT NULL DEFAULT 'PENDING_VERIFICATION', -- 'PENDING_VERIFICATION', 'COLLECTED_BY_TECHNICIAN', 'VERIFIED', 'REJECTED', 'REFUNDED'
    collected_by bigint NOT NULL REFERENCES member(id),
    transaction_ref text,
    notes text,
    rejection_reason text,
    recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    verified_by bigint REFERENCES member(id),
    verified_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_booking_payment_booking
    ON booking_payment(booking);
CREATE INDEX IF NOT EXISTS idx_booking_payment_status
    ON booking_payment(status);

-- 7. Operational configuration for inspection fees and company UPI payment verification defaults.
INSERT INTO fixmate_operation_config (config_key, config_value, description) VALUES
    ('inspection_fee_approved', 'false', 'Founder approval flag for charging diagnostic inspection fees (disabled until approved)'),
    ('inspection_fee_default', '0', 'Standard baseline inspection charge (INR) - disabled until approved'),
    ('inspection_fee_ac', '0', 'AC inspection fee (INR) - disabled until approved'),
    ('inspection_fee_tv', '0', 'TV inspection fee (INR) - disabled until approved'),
    ('inspection_fee_washing_machine', '0', 'Washing machine inspection fee (INR) - disabled until approved'),
    ('inspection_fee_vehicle', '0', 'Vehicle repair inspection fee (INR) - disabled until approved'),
    ('inspection_fee_puncture', '0', 'Puncture assistance inspection fee (INR) - standard fixed pricing applies'),
    ('company_upi_verified', 'false', 'Founder verification flag for company UPI receiving account (disabled by default)'),
    ('company_upi_vpa', '', 'Company receiving UPI VPA - must be configured and verified by founder before enabling'),
    ('company_upi_name', 'Fixmate Services', 'Payee display name for company UPI payments')
ON CONFLICT (config_key) DO UPDATE SET config_value = excluded.config_value;
