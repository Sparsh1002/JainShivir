-- Up Migration

ALTER TABLE children ADD COLUMN registration_request_id uuid;
ALTER TABLE children ADD CONSTRAINT children_registration_request_unique
    UNIQUE (shivir_id, registration_request_id);

-- Down Migration

ALTER TABLE children DROP COLUMN registration_request_id;
