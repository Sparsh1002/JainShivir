-- Up Migration

-- A small picture of each PDF's first page. It is made in the browser of the person who adds the book,
-- so nobody ever downloads a whole book just to see its cover.
CREATE TABLE library_covers (
    document_id uuid PRIMARY KEY REFERENCES library_documents (id) ON DELETE CASCADE,
    version uuid NOT NULL DEFAULT gen_random_uuid(),
    content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 122880),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Down Migration

DROP TABLE library_covers;
