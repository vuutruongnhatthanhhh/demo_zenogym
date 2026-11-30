-- Default NOTE for future contracts, shared by all administrators.
ALTER TABLE public.pricing_settings ADD COLUMN IF NOT EXISTS contract_note_template TEXT;
