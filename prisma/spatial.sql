CREATE EXTENSION IF NOT EXISTS postgis;
CREATE TABLE IF NOT EXISTS "Complaint" (id text primary key, data jsonb NOT NULL, version int NOT NULL DEFAULT 0, location geometry(Point,4326) GENERATED ALWAYS AS (ST_SetSRID(ST_MakePoint((data->>'lng')::float,(data->>'lat')::float),4326)) STORED);
CREATE INDEX IF NOT EXISTS "Complaint_location_idx" ON "Complaint" USING gist(location);