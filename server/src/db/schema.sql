CREATE TABLE cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    card_type TEXT NOT NULL CHECK (card_type IN ('action', 'attack', 'weapon', 'spell', 'feature')),
    action_economy TEXT NOT NULL CHECK (action_economy IN ('action', 'bonus_action', 'reaction', 'movement', 'passive')),
    mechanics_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    source TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE traits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    trait_type TEXT NOT NULL CHECK (trait_type IN ('species', 'class', 'subclass', 'background')),
    parent_trait_id UUID REFERENCES traits(id) ON DELETE CASCADE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE trait_card_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trait_id UUID NOT NULL REFERENCES traits(id) ON DELETE CASCADE,
    card_id UUID NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    unlock_level SMALLINT NOT NULL DEFAULT 1 CHECK (unlock_level > 0),
    grant_type TEXT NOT NULL CHECK (grant_type IN ('automatic', 'optional_pool')),
    UNIQUE (trait_id, card_id)
);

CREATE TABLE translations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_table TEXT NOT NULL,
    entity_id UUID NOT NULL,
    field_name TEXT NOT NULL CHECK (field_name IN ('title', 'short_summary', 'full_rules', 'flavor_text')),
    language_code TEXT NOT NULL,
    translated_value TEXT NOT NULL,
    UNIQUE (entity_table, entity_id, field_name, language_code)
);

CREATE TABLE characters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    level SMALLINT NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 20),
    preferred_language TEXT NOT NULL DEFAULT 'en',
    spellcasting_ability TEXT CHECK (spellcasting_ability IN ('str', 'dex', 'con', 'int', 'wis', 'cha')),
    ability_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE character_traits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    trait_id UUID NOT NULL REFERENCES traits(id) ON DELETE CASCADE,
    UNIQUE (character_id, trait_id)
);

CREATE TABLE character_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    card_id UUID NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    include_in_print BOOLEAN NOT NULL DEFAULT TRUE,
    custom_overrides JSONB NOT NULL DEFAULT '{}'::jsonb,
    UNIQUE (character_id, card_id)
);

CREATE INDEX idx_translations_entity_language
    ON translations (entity_table, entity_id, language_code);

CREATE INDEX idx_trait_card_links_trait_id
    ON trait_card_links (trait_id);