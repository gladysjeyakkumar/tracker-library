
CREATE TABLE IF NOT EXISTS owners (
    id SERIAL PRIMARY KEY,
    name VARCHAR(80) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS records (
    id SERIAL PRIMARY KEY,
    title VARCHAR(120) NOT NULL CHECK (LENGTH(TRIM(title)) >= 3),
    description VARCHAR(2000) NOT NULL DEFAULT '',
    owner_id INTEGER REFERENCES owners(id),
    category VARCHAR(20) NOT NULL
        CHECK (category IN ('hardware', 'software', 'access', 'other')),
    status VARCHAR(20) NOT NULL DEFAULT 'new'
        CHECK (status IN ('new', 'in_review', 'approved', 'fulfilled', 'rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_records_status
ON records(status);

CREATE INDEX IF NOT EXISTS idx_records_category
ON records(category);

CREATE INDEX IF NOT EXISTS idx_records_updated_at
ON records(updated_at);
