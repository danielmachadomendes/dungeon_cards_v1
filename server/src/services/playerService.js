import { pool } from '../db/pool.js';
import { HttpError } from '../utils/httpError.js';
import { withTransaction } from './withTransaction.js';

export async function listTraits(languageCode, traitType) {
  const result = await pool.query(
    `SELECT t.id,
            t.slug,
            t.trait_type,
            t.parent_trait_id,
            t.metadata,
            COALESCE(
              MAX(tr.translated_value) FILTER (
                WHERE tr.language_code = $1 AND tr.field_name = 'title'
              ),
              MAX(tr.translated_value) FILTER (
                WHERE tr.language_code = 'en' AND tr.field_name = 'title'
              )
            ) AS title,
            COALESCE(
              MAX(tr.translated_value) FILTER (
                WHERE tr.language_code = $1 AND tr.field_name = 'short_summary'
              ),
              MAX(tr.translated_value) FILTER (
                WHERE tr.language_code = 'en' AND tr.field_name = 'short_summary'
              )
            ) AS short_summary
     FROM traits t
     LEFT JOIN translations tr
       ON tr.entity_table = 'traits'
      AND tr.entity_id = t.id
      AND tr.field_name IN ('title', 'short_summary')
      AND tr.language_code IN ($1, 'en')
     WHERE ($2::text IS NULL OR t.trait_type = $2)
     GROUP BY t.id
     ORDER BY t.trait_type, t.slug`,
    [languageCode, traitType],
  );

  return result.rows;
}

export async function createCharacter(characterInput) {
  return withTransaction(async (client) => {
    const traitResult = await client.query(
      'SELECT id FROM traits WHERE id = ANY($1::uuid[])',
      [characterInput.trait_ids],
    );

    if (traitResult.rows.length !== characterInput.trait_ids.length) {
      throw new HttpError(400, 'One or more trait_ids do not exist');
    }

    const characterResult = await client.query(
      `INSERT INTO characters
         (name, level, preferred_language, spellcasting_ability, ability_scores)
       VALUES ($1, $2, $3, $4, $5::jsonb)
       RETURNING id, name, level, preferred_language, spellcasting_ability, ability_scores, created_at`,
      [
        characterInput.name,
        characterInput.level,
        characterInput.preferred_language,
        characterInput.spellcasting_ability,
        JSON.stringify(characterInput.ability_scores),
      ],
    );
    const character = characterResult.rows[0];

    await client.query(
      `INSERT INTO character_traits (character_id, trait_id)
       SELECT $1::uuid, selected_trait_id
       FROM UNNEST($2::uuid[]) AS selected(selected_trait_id)`,
      [character.id, characterInput.trait_ids],
    );

    await client.query(
      `INSERT INTO character_cards (character_id, card_id)
       SELECT DISTINCT $1::uuid, link.card_id
       FROM trait_card_links link
       WHERE link.trait_id = ANY($2::uuid[])
         AND link.unlock_level <= $3
       ON CONFLICT (character_id, card_id) DO NOTHING`,
      [character.id, characterInput.trait_ids, character.level],
    );

    return character;
  });
}

export async function getCharacterDeck(characterId, languageCode) {
  const characterResult = await pool.query(
    `SELECT id, name, level, preferred_language, spellcasting_ability, ability_scores, created_at
     FROM characters
     WHERE id = $1`,
    [characterId],
  );

  if (!characterResult.rows[0]) {
    throw new HttpError(404, 'Character not found');
  }

  const traitsResult = await pool.query(
    `SELECT t.id,
            t.slug,
            t.trait_type,
            t.parent_trait_id,
            t.metadata,
            COALESCE(
              MAX(tr.translated_value) FILTER (
                WHERE tr.language_code = $2 AND tr.field_name = 'title'
              ),
              MAX(tr.translated_value) FILTER (
                WHERE tr.language_code = 'en' AND tr.field_name = 'title'
              )
            ) AS title,
            COALESCE(
              MAX(tr.translated_value) FILTER (
                WHERE tr.language_code = $2 AND tr.field_name = 'short_summary'
              ),
              MAX(tr.translated_value) FILTER (
                WHERE tr.language_code = 'en' AND tr.field_name = 'short_summary'
              )
            ) AS short_summary
     FROM character_traits selected
     JOIN traits t ON t.id = selected.trait_id
     LEFT JOIN translations tr
       ON tr.entity_table = 'traits'
      AND tr.entity_id = t.id
      AND tr.field_name IN ('title', 'short_summary')
      AND tr.language_code IN ($2, 'en')
     WHERE selected.character_id = $1
     GROUP BY t.id
     ORDER BY t.trait_type, t.slug`,
    [characterId, languageCode],
  );

  const cardsResult = await pool.query(
    `SELECT cc.id AS character_card_id,
            cc.card_id,
            cc.include_in_print,
            cc.custom_overrides,
            c.slug,
            c.card_type,
            c.action_economy,
            c.mechanics_payload,
            c.source,
            c.is_active,
            c.created_at,
            localized.title,
            localized.short_summary,
            localized.full_rules,
            localized.flavor_text
     FROM character_cards cc
     JOIN cards c ON c.id = cc.card_id
     LEFT JOIN LATERAL (
       SELECT COALESCE(
                MAX(tr.translated_value) FILTER (
                  WHERE tr.language_code = $2 AND tr.field_name = 'title'
                ),
                MAX(tr.translated_value) FILTER (
                  WHERE tr.language_code = 'en' AND tr.field_name = 'title'
                )
              ) AS title,
              COALESCE(
                MAX(tr.translated_value) FILTER (
                  WHERE tr.language_code = $2 AND tr.field_name = 'short_summary'
                ),
                MAX(tr.translated_value) FILTER (
                  WHERE tr.language_code = 'en' AND tr.field_name = 'short_summary'
                )
              ) AS short_summary,
              COALESCE(
                MAX(tr.translated_value) FILTER (
                  WHERE tr.language_code = $2 AND tr.field_name = 'full_rules'
                ),
                MAX(tr.translated_value) FILTER (
                  WHERE tr.language_code = 'en' AND tr.field_name = 'full_rules'
                )
              ) AS full_rules,
              COALESCE(
                MAX(tr.translated_value) FILTER (
                  WHERE tr.language_code = $2 AND tr.field_name = 'flavor_text'
                ),
                MAX(tr.translated_value) FILTER (
                  WHERE tr.language_code = 'en' AND tr.field_name = 'flavor_text'
                )
              ) AS flavor_text
       FROM translations tr
       WHERE tr.entity_table = 'cards'
         AND tr.entity_id = c.id
         AND tr.language_code IN ($2, 'en')
     ) localized ON TRUE
     WHERE cc.character_id = $1
     ORDER BY c.slug`,
    [characterId, languageCode],
  );

  return {
    character: characterResult.rows[0],
    traits: traitsResult.rows,
    cards: cardsResult.rows,
  };
}

export async function updateCharacterCard(characterId, cardId, includeInPrint) {
  const result = await pool.query(
    `UPDATE character_cards
     SET include_in_print = $3
     WHERE character_id = $1 AND card_id = $2
     RETURNING id, character_id, card_id, include_in_print, custom_overrides`,
    [characterId, cardId, includeInPrint],
  );

  if (!result.rows[0]) {
    throw new HttpError(404, 'Character card not found');
  }

  return result.rows[0];
}
