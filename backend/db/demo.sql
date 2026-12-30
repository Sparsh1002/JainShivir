-- Extra sample content for a local demo database. Run it after db:migrate and db:seed. Never run it on real data.
-- The religious content is a placeholder until a knowledgeable person approves it.
BEGIN;

DO $$ BEGIN
    IF current_database() NOT LIKE 'shivir_demo%' THEN RAISE EXCEPTION 'demo.sql only runs on a shivir_demo database'; END IF;
END $$;

INSERT INTO platform_super_admins (account_id) VALUES ('20000000-0000-4000-8000-000000000001') ON CONFLICT DO NOTHING;
INSERT INTO memberships (shivir_id, account_id, role)
SELECT '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', role
FROM unnest(ARRAY['shivir_admin', 'quiz_admin', 'live_host']) AS role ON CONFLICT DO NOTHING;

INSERT INTO quizzes (id, shivir_id, mode, title, description, audience, status, opens_at, closes_at, seconds_per_question, join_code, created_by) VALUES
    ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'scheduled', 'Jain basics', 'A short warm-up for everyone.',
        'everyone', 'published', now() - interval '1 hour', now() + interval '14 days', 20, 'JAPA22', '20000000-0000-4000-8000-000000000001'),
    ('40000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'live', 'Live: Jain basics', 'Play together with the host.',
        'everyone', 'published', now() - interval '1 hour', NULL, 15, 'KAMA22', '20000000-0000-4000-8000-000000000001')
ON CONFLICT (id) DO NOTHING;

-- Hindi is the main text. English and Hinglish are translations.
UPDATE quizzes SET title = t.title, description = t.description, language = 'hi', translations = t.translations
FROM (VALUES
    ('40000000-0000-4000-8000-000000000001'::uuid, 'जैन धर्म: पहली सीढ़ी', 'सबके लिए पाँच छोटे प्रश्न।', '{"en":{"title":"Jain basics","description":"A short warm-up for everyone."},"hinglish":{"title":"Jain dharm: pehli seedhi","description":"Sabke liye paanch chhote sawaal."}}'::jsonb),
    ('40000000-0000-4000-8000-000000000002'::uuid, 'लाइव: साथ में खेलें', 'संचालक के साथ सब एक समय पर खेलें।', '{"en":{"title":"Live: play together","description":"Play together with the host."},"hinglish":{"title":"Live: saath mein khelein","description":"Host ke saath sab ek samay par khelein."}}'::jsonb)
) AS t (id, title, description, translations) WHERE quizzes.id = t.id;

INSERT INTO quiz_questions (quiz_id, position, prompt, options, correct_option, explanation, translations)
SELECT quiz.id, q.position, q.prompt, q.options, q.correct_option, q.explanation, q.translations
FROM (VALUES ('40000000-0000-4000-8000-000000000001'::uuid), ('40000000-0000-4000-8000-000000000002'::uuid)) AS quiz (id)
CROSS JOIN (VALUES
    (0, 'इस काल में कितने तीर्थंकर हुए?', ARRAY['12', '24', '63', '108'], 1, 'ऋषभदेव से महावीर स्वामी तक 24 तीर्थंकर हुए।',
        '{"en":{"prompt":"How many Tirthankars are there in this time cycle?","options":["12","24","63","108"],"explanation":"There are 24 Tirthankars, from Rishabhdev to Mahavir Swami."},"hinglish":{"prompt":"Is kaal mein kitne Tirthankar hue?","options":["12","24","63","108"],"explanation":"Rishabhdev se Mahavir Swami tak 24 Tirthankar hue."}}'::jsonb),
    (1, 'पहले तीर्थंकर कौन थे?', ARRAY['ऋषभदेव', 'पार्श्वनाथ', 'नेमिनाथ', 'महावीर स्वामी'], 0, 'ऋषभदेव पहले तीर्थंकर थे। उन्हें आदिनाथ भी कहते हैं।',
        '{"en":{"prompt":"Who was the first Tirthankar?","options":["Rishabhdev","Parshvanath","Neminath","Mahavir Swami"],"explanation":"Rishabhdev, also called Adinath, was the first Tirthankar."},"hinglish":{"prompt":"Pehle Tirthankar kaun the?","options":["Rishabhdev","Parshvanath","Neminath","Mahavir Swami"],"explanation":"Rishabhdev pehle Tirthankar the. Unhe Adinath bhi kehte hain."}}'::jsonb),
    (2, 'एक सामायिक कितने समय की होती है?', ARRAY['24 मिनट', '36 मिनट', '48 मिनट', '60 मिनट'], 2, 'एक सामायिक 48 मिनट की होती है।',
        '{"en":{"prompt":"How long is one Samayik?","options":["24 minutes","36 minutes","48 minutes","60 minutes"],"explanation":"One Samayik lasts 48 minutes."},"hinglish":{"prompt":"Ek Samayik kitne samay ki hoti hai?","options":["24 minute","36 minute","48 minute","60 minute"],"explanation":"Ek Samayik 48 minute ki hoti hai."}}'::jsonb),
    (3, 'ज़रूरत से ज़्यादा संग्रह न करना कौन-सा व्रत है?', ARRAY['सत्य', 'अचौर्य', 'अहिंसा', 'अपरिग्रह'], 3, 'अपरिग्रह का अर्थ है वस्तुओं का मोह और संग्रह कम करना।',
        '{"en":{"prompt":"Which vow means not holding on to possessions?","options":["Satya","Achaurya","Ahimsa","Aparigraha"],"explanation":"Aparigraha is the vow of non-possessiveness."},"hinglish":{"prompt":"Zaroorat se zyada sangrah na karna kaunsa vrat hai?","options":["Satya","Achaurya","Ahimsa","Aparigraha"],"explanation":"Aparigraha ka arth hai vastuon ka moh aur sangrah kam karna."}}'::jsonb),
    (4, '“परस्परोपग्रहो जीवानाम्” हमें क्या सिखाता है?', ARRAY['एक-दूसरे से होड़ करना', 'एक-दूसरे का सहारा बनना', 'अकेले रहना', 'मौन रहना'], 1, 'इसका अर्थ है कि जीव एक-दूसरे के उपकार के लिए हैं। यही पंक्ति इस ऐप के प्रतीक पर लिखी है।',
        '{"en":{"prompt":"What does “Parasparopagraho Jivanam” teach us?","options":["Compete","Support one another","Live apart","Stay silent"],"explanation":"It means that souls exist to help one another. The line is written on the emblem of this app."},"hinglish":{"prompt":"“Parasparopagraho Jivanam” humein kya sikhata hai?","options":["Ek-doosre se hod karna","Ek-doosre ka sahara banna","Akele rehna","Maun rehna"],"explanation":"Iska arth hai ki jeev ek-doosre ke upkaar ke liye hain. Yahi line is app ke prateek par likhi hai."}}'::jsonb)
) AS q (position, prompt, options, correct_option, explanation, translations)
ON CONFLICT (quiz_id, position) DO UPDATE SET prompt = EXCLUDED.prompt, options = EXCLUDED.options, explanation = EXCLUDED.explanation, translations = EXCLUDED.translations;

-- More sample people, so the leaderboard has names on it. Nobody can sign in as them.
INSERT INTO accounts (id, display_name)
SELECT ('20000000-0000-4000-8000-0000000001' || lpad(n::text, 2, '0'))::uuid, name
FROM unnest(ARRAY['ऋद्धि शाह', 'नमन कोठारी', 'काव्या मेहता', 'देव डोशी', 'इशिता सेठी', 'आरव जैन', 'दर्शन बोथरा', 'खुशी लोढ़ा', 'मोक्ष सुराणा', 'प्राची बाफना', 'संयम चोरड़िया', 'तनिष्क गांधी']) WITH ORDINALITY AS p (name, n)
ON CONFLICT (id) DO UPDATE SET display_name = EXCLUDED.display_name;

INSERT INTO account_profiles (account_id, avatar)
SELECT ('20000000-0000-4000-8000-0000000001' || lpad(n::text, 2, '0'))::uuid, avatar
FROM unnest(ARRAY['girl-family-2-edge-plain', 'man-home-3-white-plain', 'woman-quizzes-1-white-plain', 'boy-library-2-white-plain', 'girl-shivir-3-white-glasses', 'boy-home-1-edge-plain',
    'man-library-2-white-glasses', 'woman-family-3-edge-plain', 'boy-staff-4-white-plain', 'granny-quizzes-2-white-glasses', 'elder-shivir-2-white-plain', 'man-staff-1-white-plain']) WITH ORDINALITY AS p (avatar, n)
ON CONFLICT (account_id) DO UPDATE SET avatar = EXCLUDED.avatar;

-- Two finished quizzes with results.
INSERT INTO quizzes (id, shivir_id, mode, title, description, audience, status, opens_at, closes_at, seconds_per_question, pass_percent, created_by) VALUES
    ('40000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'scheduled', 'Morning revision', 'Yesterday''s lesson in five questions.',
        'everyone', 'published', now() - interval '1 day', now() - interval '2 hours', 20, 60, '20000000-0000-4000-8000-000000000001'),
    ('40000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 'scheduled', 'Opening day quiz', 'The first quiz of the camp.',
        'everyone', 'published', now() - interval '10 days', now() - interval '9 days', 20, 80, '20000000-0000-4000-8000-000000000001')
ON CONFLICT (id) DO UPDATE SET opens_at = EXCLUDED.opens_at, closes_at = EXCLUDED.closes_at;

UPDATE quizzes SET title = t.title, description = t.description, language = 'hi', translations = t.translations
FROM (VALUES
    ('40000000-0000-4000-8000-000000000003'::uuid, 'सुबह का स्वाध्याय', 'कल के पाठ के पाँच प्रश्न।', '{"en":{"title":"Morning revision","description":"Yesterday''s lesson in five questions."},"hinglish":{"title":"Subah ka swadhyay","description":"Kal ke paath ke paanch sawaal."}}'::jsonb),
    ('40000000-0000-4000-8000-000000000004'::uuid, 'पहले दिन की प्रश्नोत्तरी', 'शिविर की पहली प्रश्नोत्तरी।', '{"en":{"title":"Opening day quiz","description":"The first quiz of the camp."},"hinglish":{"title":"Pehle din ka quiz","description":"Shivir ka pehla quiz."}}'::jsonb)
) AS t (id, title, description, translations) WHERE quizzes.id = t.id;

INSERT INTO quiz_questions (quiz_id, position, prompt, options, correct_option, explanation, translations)
SELECT quiz.id, q.position, q.prompt, q.options, q.correct_option, q.explanation, q.translations
FROM (VALUES ('40000000-0000-4000-8000-000000000003'::uuid), ('40000000-0000-4000-8000-000000000004'::uuid)) AS quiz (id)
CROSS JOIN quiz_questions q WHERE q.quiz_id = '40000000-0000-4000-8000-000000000001'
ON CONFLICT (quiz_id, position) DO UPDATE SET prompt = EXCLUDED.prompt, options = EXCLUDED.options, explanation = EXCLUDED.explanation, translations = EXCLUDED.translations;

INSERT INTO quiz_attempts (quiz_id, account_id, position, started_at, question_started_at, finished_at)
SELECT q.id, a.id, 5, q.closes_at - interval '3 hours', q.closes_at - interval '178 minutes', q.closes_at - interval '178 minutes'
FROM quizzes q CROSS JOIN accounts a
WHERE q.id IN ('40000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000004') AND a.id::text LIKE '20000000-0000-4000-8000-%'
ON CONFLICT DO NOTHING;

-- Made-up answers that stay the same each time this file runs.
INSERT INTO quiz_answers (quiz_id, account_id, question_id, option, correct, points, answer_ms)
SELECT quiz_id, account_id, question_id, CASE WHEN good THEN correct_option ELSE (correct_option + 1) % 4 END, good, CASE WHEN good THEN 100 + pick % 50 ELSE 0 END, 3000 + pick * 90
FROM (
    SELECT t.quiz_id, t.account_id, q.id AS question_id, q.correct_option, pick, pick % 10 < 7 AS good
    FROM quiz_attempts t JOIN quiz_questions q ON q.quiz_id = t.quiz_id
    CROSS JOIN LATERAL (SELECT ('x' || substr(md5(t.account_id::text || t.quiz_id::text || q.position), 1, 6))::bit(24)::int % 100 AS pick) AS chance
    WHERE t.quiz_id IN ('40000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000004')
) AS made ON CONFLICT DO NOTHING;

-- A small, valid one-page PDF made from plain lines of text.
CREATE FUNCTION pg_temp.sample_pdf(heading text, lines text[]) RETURNS bytea LANGUAGE plpgsql AS $$
DECLARE
    page text := format('BT /F1 26 Tf 60 760 Td (%s) Tj /F1 14 Tf 0 -20 Td', heading);
    parts text[];
    made text := E'%PDF-1.4\n';
    offsets text := '';
    line text;
BEGIN
    FOREACH line IN ARRAY lines LOOP page := page || format(' 0 -26 Td (%s) Tj', line); END LOOP;
    page := page || ' ET';
    parts := ARRAY['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 5 0 R /Resources << /Font << /F1 4 0 R >> >> >>',
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', format(E'<< /Length %s >>\nstream\n%s\nendstream', length(page), page)];
    FOR n IN 1..5 LOOP
        offsets := offsets || lpad(length(made)::text, 10, '0') || E' 00000 n \n';
        made := made || format(E'%s 0 obj\n%s\nendobj\n', n, parts[n]);
    END LOOP;
    RETURN convert_to(made || format(E'xref\n0 6\n0000000000 65535 f \n%strailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n%s\n%%%%EOF\n', offsets, length(made)), 'SQL_ASCII');
END $$;

CREATE TEMP TABLE sample_pdfs ON COMMIT DROP AS
SELECT ('50000000-0000-4000-8000-00000000000' || n)::uuid AS id, title, description, category, pg_temp.sample_pdf(heading, lines) AS content
FROM (VALUES
    (1, 'नवकार मंत्र', 'साथ में पढ़ने के लिए, एक-एक पंक्ति।', 'sutra', 'Navkar Mantra', ARRAY['Namo Arihantanam', 'Namo Siddhanam', 'Namo Ayariyanam', 'Namo Uvajjhayanam', 'Namo Loe Savva Sahunam', '', 'Sample document. The text needs approval before real use.']),
    (2, 'पाँच व्रत', 'पहले दिन का एक पेज का पाठ।', 'lesson', 'The five vows', ARRAY['Ahimsa: not hurting any living being', 'Satya: speaking the truth', 'Asteya: not taking what is not given', 'Brahmacharya: self-restraint', 'Aparigraha: not holding on to possessions', '', 'Sample document. The text needs approval before real use.'])
) AS d (n, title, description, category, heading, lines);
INSERT INTO library_documents (id, shivir_id, title, description, language, category, file_size, published_at, published_by, uploaded_by)
SELECT id, '10000000-0000-4000-8000-000000000001', title, description, 'en', category, octet_length(content), now(), '20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001'
FROM sample_pdfs ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description;
INSERT INTO library_files (document_id, content) SELECT id, content FROM sample_pdfs ON CONFLICT DO NOTHING;

-- A 40-page Hindi book, built by books/build.mjs. psql reads the file from this computer, so run it from the project's folder.
\lo_import books/samta-ki-or.pdf
\set book :LASTOID
INSERT INTO library_documents (id, shivir_id, title, description, language, category, file_size, published_at, published_by, uploaded_by)
SELECT '50000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 'समता की ओर', 'जैन जीवन की सरल पाठमाला। चित्रों, गाथाओं और प्रश्नों वाली नमूना पुस्तक।', 'hi', 'lesson',
    octet_length(lo_get(:book)), now(), '20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001'
ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description, file_size = EXCLUDED.file_size;
INSERT INTO library_files (document_id, content) VALUES ('50000000-0000-4000-8000-000000000004', lo_get(:book))
ON CONFLICT (document_id) DO UPDATE SET content = EXCLUDED.content;
\lo_unlink :book
-- Its first page as a small picture, drawn by "node db/covers.mjs ../books/samta-ki-or.pdf ../books/samta-ki-or.jpg" in backend.
\lo_import books/samta-ki-or.jpg
\set cover :LASTOID
INSERT INTO library_covers (document_id, content) VALUES ('50000000-0000-4000-8000-000000000004', lo_get(:cover))
ON CONFLICT (document_id) DO UPDATE SET content = EXCLUDED.content, version = gen_random_uuid(), updated_at = now();
\lo_unlink :cover

-- A public video. It stays on YouTube, and only the link is kept here.
INSERT INTO library_documents (id, shivir_id, title, description, language, category, file_size, kind, content_type, video_id, published_at, published_by, uploaded_by) VALUES
    ('50000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'नवकार मंत्र, शब्दों के साथ', 'सुनें और स्क्रीन पर शब्द पढ़ें।', 'pra', 'stavan', 0, 'youtube', '',
        'Hl7ViCoA-qU', now(), '20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001')
ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description;

INSERT INTO notices (id, shivir_id, kind, title, body, event_at, created_by) VALUES
    ('60000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'event', 'शाम का प्रतिक्रमण', 'मुख्य हॉल में। अपना आसन और मुहपत्ती साथ लाएँ।', now() + interval '1 day', '20000000-0000-4000-8000-000000000001'),
    ('60000000-0000-4000-8000-000000000002', NULL, 'info', 'जय जिनेन्द्र, शिविर में आपका स्वागत है', 'पुस्तकालय में PDF और वीडियो देखें। नीचे से अपने रोज़ के रिमाइंडर भी लगा सकते हैं।', NULL, '20000000-0000-4000-8000-000000000001')
ON CONFLICT (id) DO UPDATE SET event_at = EXCLUDED.event_at, title = EXCLUDED.title, body = EXCLUDED.body;

COMMIT;

-- Children, attendance, Tap, and a programme for the parent's page, in a Shivir of its own.
\ir demo-parents.sql
