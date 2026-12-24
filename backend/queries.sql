-- 1. Insert owners
INSERT INTO owners (name)
VALUES ('Gladys'), ('Deepika'), ('Yoga')
ON CONFLICT (name) DO NOTHING;

-- 2. Insert a record
INSERT INTO records (title, description, owner_id, category)
SELECT
    'Laptop Tracker',
    'Track laptop-related requests',
    id,
    'hardware'
FROM owners
WHERE name = 'Gladys';

-- 3. Select all records
SELECT * FROM records;

-- 4. Filter records by status
SELECT * FROM records
WHERE status = 'new';

-- 5. Sort records
SELECT * FROM records
ORDER BY created_at DESC;

-- 6. JOIN records with owners
SELECT
    records.title,
    owners.name AS owner,
    records.category,
    records.status
FROM records
INNER JOIN owners
ON records.owner_id = owners.id;

-- 7. Update a record
UPDATE records
SET status = 'in_review',
    updated_at = CURRENT_TIMESTAMP
WHERE id = 1;

-- 8. Delete a record
DELETE FROM records
WHERE id = 1;

-- 9. Transaction example
BEGIN;

UPDATE records
SET status = 'approved'
WHERE id = 2;

ROLLBACK;