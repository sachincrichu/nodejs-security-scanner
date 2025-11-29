CREATE TABLE IF NOT EXISTS scans (
  id UUID PRIMARY KEY,
  target_url TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  status TEXT NOT NULL,
  meta JSONB
);

CREATE TABLE IF NOT EXISTS findings (
  id SERIAL PRIMARY KEY,
  scan_id UUID REFERENCES scans(id) ON DELETE CASCADE,
  tool TEXT,
  severity TEXT,
  title TEXT,
  description TEXT,
  evidence TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
