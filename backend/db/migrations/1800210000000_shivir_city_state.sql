-- Up Migration
-- Where a Shivir is held. "place" stays for the venue itself.
ALTER TABLE shivirs
    ADD COLUMN state_code text CHECK (state_code ~ '^[A-Z]{2}$'),
    ADD COLUMN city text CHECK (btrim(city) <> ''),
    ADD CONSTRAINT shivirs_location_check CHECK ((state_code IS NULL) = (city IS NULL));

-- Down Migration
ALTER TABLE shivirs DROP CONSTRAINT shivirs_location_check, DROP COLUMN city, DROP COLUMN state_code;
