-- A lead is reachable by phone or email, and a lost lead says why.
ALTER TABLE "leads" ADD CONSTRAINT "leads_contact_check"
  CHECK ("phone" IS NOT NULL OR "email" IS NOT NULL);
ALTER TABLE "leads" ADD CONSTRAINT "leads_lost_reason_check"
  CHECK ("stage" <> 'LOST' OR "lost_reason" IS NOT NULL);

-- The timeline is a record, not a draft.
CREATE FUNCTION lead_events_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'lead_events is append-only';
END;
$$;

CREATE TRIGGER lead_events_no_change
  BEFORE UPDATE OR DELETE ON "lead_events"
  FOR EACH ROW EXECUTE FUNCTION lead_events_append_only();
