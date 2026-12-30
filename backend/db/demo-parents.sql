-- A sample Shivir with children for the parent's page. For a local demo database only, after db:migrate and db:seed.
-- Run it alone on a demo database that is already in use:  psql -f backend/db/demo-parents.sql
-- demo.sql runs it too. It may run again at any time, and then moves the sample days up to today.
-- It only writes to its own Shivir ("बाल संस्कार शिविर") and its four made-up children. Nothing else is changed.
-- All numbers are from the range that is reserved for fiction (+1 202 555 01xx).
--   +1 202 555 0115  the demo parent from db:seed: two children here, beside Sample Child One from the earlier code link
--   +1 202 555 0116  nobody yet: create an account with it, and one child is there
\set ON_ERROR_STOP on
\encoding UTF8
BEGIN;

DO $$ BEGIN
    IF current_database() NOT LIKE 'shivir_demo%' THEN RAISE EXCEPTION 'demo-parents.sql only runs on a shivir_demo database'; END IF;
    IF to_regclass('refused_child_links') IS NULL THEN RAISE EXCEPTION 'Run the migrations first (npm run db:migrate)'; END IF;
END $$;

CREATE TEMP TABLE sample_day ON COMMIT DROP AS SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date AS today;

INSERT INTO shivirs (id, slug, name, place, starts_on, ends_on, contact_name, contact_phone)
SELECT '10000000-0000-4000-8000-0000000000a1', 'sample-bal-sanskar', 'बाल संस्कार शिविर', 'उज्जैन', today - 16, today + 5, 'राकेश जैन (नमूना)', '+12025550117' FROM sample_day
ON CONFLICT (id) DO UPDATE SET starts_on = EXCLUDED.starts_on, ends_on = EXCLUDED.ends_on;

INSERT INTO memberships (shivir_id, account_id, role)
SELECT '10000000-0000-4000-8000-0000000000a1', '20000000-0000-4000-8000-000000000001', role FROM unnest(ARRAY['organizer', 'shivir_admin']) AS role
ON CONFLICT DO NOTHING;

INSERT INTO child_groups (id, shivir_id, name) VALUES
    ('70000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-0000000000a1', 'बाल'),
    ('70000000-0000-4000-8000-0000000000a2', '10000000-0000-4000-8000-0000000000a1', 'किशोर')
ON CONFLICT DO NOTHING;

INSERT INTO children (id, shivir_id, display_name, group_id) VALUES
    ('30000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-0000000000a1', 'अन्वी जैन (नमूना)', '70000000-0000-4000-8000-0000000000a2'),
    ('30000000-0000-4000-8000-0000000000a2', '10000000-0000-4000-8000-0000000000a1', 'विवान जैन (नमूना)', '70000000-0000-4000-8000-0000000000a1'),
    ('30000000-0000-4000-8000-0000000000a3', '10000000-0000-4000-8000-0000000000a1', 'तारा मेहता (नमूना)', '70000000-0000-4000-8000-0000000000a1'),
    -- Without a number, so staff see the mark "Parent's number missing".
    ('30000000-0000-4000-8000-0000000000a4', '10000000-0000-4000-8000-0000000000a1', 'देव शाह (नमूना)', NULL)
ON CONFLICT DO NOTHING;

INSERT INTO child_parent_phone_access (shivir_id, child_id, phone, recorded_by)
SELECT '10000000-0000-4000-8000-0000000000a1', child_id::uuid, phone, '20000000-0000-4000-8000-000000000001'
FROM (VALUES
    ('30000000-0000-4000-8000-0000000000a1', '+12025550115'),
    ('30000000-0000-4000-8000-0000000000a2', '+12025550115'),
    ('30000000-0000-4000-8000-0000000000a3', '+12025550116')
) AS p (child_id, phone)
ON CONFLICT DO NOTHING;

-- The marks are made up but stay the same each time. Today is left open for the last two children, to show that state.
DELETE FROM attendance_marks WHERE shivir_id = '10000000-0000-4000-8000-0000000000a1';
DELETE FROM tap_marks WHERE shivir_id = '10000000-0000-4000-8000-0000000000a1';

INSERT INTO attendance_marks (shivir_id, event_date, child_id, status, revision, updated_by, updated_at)
SELECT '10000000-0000-4000-8000-0000000000a1', today - back, ('30000000-0000-4000-8000-0000000000a' || child)::uuid,
    CASE WHEN back = ANY (away) THEN 'absent' ELSE 'present' END, 1, '20000000-0000-4000-8000-000000000001', now()
FROM sample_day, generate_series(0, 16) AS back,
    (VALUES (1, ARRAY[4, 9, 12], 0), (2, ARRAY[0, 7, 8], 0), (3, ARRAY[3, 14], 1), (4, ARRAY[5], 1)) AS c (child, away, first)
WHERE back >= first;

INSERT INTO tap_marks (shivir_id, event_date, child_id, status, revision, updated_by, updated_at)
SELECT '10000000-0000-4000-8000-0000000000a1', today - back, ('30000000-0000-4000-8000-0000000000a' || child)::uuid, code, 1, '20000000-0000-4000-8000-000000000001', now()
FROM sample_day, (VALUES (1, 0, 'ekasana'), (1, 5, 'ekasana'), (1, 8, 'ayambil'), (1, 13, 'ekasana'), (2, 3, 'ekasana'), (3, 6, 'ekasana'), (3, 11, 'upvas')) AS t (child, back, code);

INSERT INTO programme_items (shivir_id, event_date, starts_at, ends_at, title, created_by)
SELECT '10000000-0000-4000-8000-0000000000a1', today + ahead, starts_at::time, ends_at::time, title, '20000000-0000-4000-8000-000000000001'
FROM sample_day, generate_series(0, 2) AS ahead,
    (VALUES ('06:30', '07:15', 'नवकार और प्रार्थना'), ('09:00', '10:30', 'चंदनबाला की कथा'), ('11:00', '12:00', 'सामायिक का अभ्यास'),
        ('15:00', '16:30', 'खेल और चित्रकला'), ('18:00', '19:00', 'प्रतिक्रमण'), ('20:00', '21:30', 'भजन संध्या')) AS p (starts_at, ends_at, title)
ON CONFLICT DO NOTHING;

COMMIT;
