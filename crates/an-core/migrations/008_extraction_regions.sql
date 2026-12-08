ALTER TABLE extraction_job ADD COLUMN region_id INTEGER REFERENCES region(id);
