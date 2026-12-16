-- Money is whole dong; a price never goes negative and a window never ends before it starts.
ALTER TABLE "fee_plans" ADD CONSTRAINT "fee_plans_amount_check" CHECK (amount >= 0);
ALTER TABLE "fee_plans" ADD CONSTRAINT "fee_plans_window_check" CHECK (valid_to IS NULL OR valid_to >= valid_from);

ALTER TABLE "discounts" ADD CONSTRAINT "discounts_value_check"
  CHECK (value >= 0 AND (type <> 'PERCENT' OR value <= 100));
ALTER TABLE "discounts" ADD CONSTRAINT "discounts_window_check" CHECK (valid_to IS NULL OR valid_to >= valid_from);

-- A contract adds up, and a confirmed or cancelled one says who and why.
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_amounts_check" CHECK (
  quantity >= 1 AND unit_amount >= 0
  AND list_amount = unit_amount * quantity
  AND discount_amount >= 0 AND discount_amount <= list_amount
  AND total = list_amount - discount_amount
);
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_status_check" CHECK (
  (status <> 'CONFIRMED' OR (confirmed_at IS NOT NULL AND confirmed_by IS NOT NULL))
  AND (status <> 'CANCELLED' OR (cancelled_at IS NOT NULL AND cancel_reason IS NOT NULL))
);
-- One live contract per enrolment; a cancelled one does not block a new one.
CREATE UNIQUE INDEX "contracts_one_live_per_enrollment" ON "contracts" ("enrollment_id") WHERE status <> 'CANCELLED';

ALTER TABLE "receivables" ADD CONSTRAINT "receivables_amount_check" CHECK (amount > 0 AND seq >= 1);

ALTER TABLE "payments" ADD CONSTRAINT "payments_amount_check" CHECK (amount > 0);
ALTER TABLE "payments" ADD CONSTRAINT "payments_refund_reason_check" CHECK (kind <> 'REFUND' OR (reason IS NOT NULL AND length(trim(reason)) > 0));

-- The ledger is append-only, even for the application's own database user.
CREATE FUNCTION payments_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'payments is append-only';
END;
$$;

CREATE TRIGGER payments_no_change
  BEFORE UPDATE OR DELETE ON "payments"
  FOR EACH ROW EXECUTE FUNCTION payments_append_only();
