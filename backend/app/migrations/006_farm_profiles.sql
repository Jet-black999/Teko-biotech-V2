CREATE TABLE farm_profiles (
    area_id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
    crop TEXT NOT NULL CHECK (length(trim(crop)) BETWEEN 1 AND 80),
    soil TEXT NOT NULL CHECK (soil IN ('Argiloso', 'Arenoso', 'Misto', 'Não sei informar')),
    irrigation TEXT NOT NULL CHECK (irrigation IN ('Sim', 'Não', 'Não sei')),
    revision INTEGER NOT NULL CHECK (revision >= 1),
    updated_at TEXT NOT NULL
);
