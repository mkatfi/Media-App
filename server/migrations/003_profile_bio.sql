-- Short biography shown on profiles.
ALTER TABLE users ADD COLUMN IF NOT EXISTS bio VARCHAR(160);
