import { pool } from '../db/pool.js';
import { HttpError } from '../utils/httpError.js';
import { withTransaction } from './withTransaction.js';

const cardSelection = `
  SELECT c.*,
         COALESCE((
           SELECT jsonb_object_agg(localized.language_code, localized.fields)
           FROM (
             SELECT tr.language_code,
                    jsonb_object_agg(tr.field_name, tr.translated_value) AS fields
             FROM translations tr
             WHERE tr.entity_table = 'cards'
               AND tr.entity_id = c.id
             GROUP BY tr.language_code
           ) localized
         ), '{}'::jsonb) AS translations,
         COALESCE((
           SELECT jsonb_agg(link.trait_id ORDER BY link.trait_id)
           FROM trait_card_links link
           WHERE link.card_id = c.id
         ), '[]'::jsonb) AS trait_ids
  FROM cards c
`;

const traitSelection = `
  SELECT t.*,
         COALESCE((
           SELECT jsonb_object_agg(localized.language_code, localized.fields)
           FROM (
             SELECT tr.language_code,
                    jsonb_object_agg(tr.field_name, tr.translated_value) AS fields
             FROM translations tr
             WHERE tr.entity_table = 'traits'
               AND tr.entity_id = t.id
             GROUP BY tr.language_code
           ) localized
         ), '{}'::jsonb) AS translations
  FROM traits t
`;

export async function listCards() {
  const result = await pool.query(`${cardSelection} ORDER BY c.slug`);
  return result.rows;
}

export async function getCard(id) {
  const result = await pool.query(`${cardSelection} WHERE c.id = $1`, [id]);
  if (!result.rows[0]) {
    throw new HttpError(404, 'Card not found');
  }

  return result.rows[0];
}

export async function createCard(fields) {
  const result = await pool.query(
    `INSERT INTO cards (slug, card_type, action_economy, mechanics_payload, source, is_active)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [
      fields.slug,
      fields.card_type,
      fields.action_economy,
      fields.mechanics_payload,
      fields.source,
      fields.is_active,
    ],
  );

  return getCard(result.rows[0].id);
}

export async function updateCard(id, fields) {
  const entries = Object.entries(fields);
  const assignments = entries.map(([field], index) => `${field} = $${index + 1}`);
  const values = entries.map(([, value]) => value);
  values.push(id);

  const result = await pool.query(
    `UPDATE cards SET ${assignments.join(', ')}
     WHERE id = $${values.length}
     RETURNING id`,
    values,
  );

  if (!result.rows[0]) {
    throw new HttpError(404, 'Card not found');
  }

  return getCard(result.rows[0].id);
}

export async function deleteCard(id) {
  return withTransaction(async (client) => {
    const result = await client.query(
      `DELETE FROM cards
       WHERE id = $1
       RETURNING id`,
      [id],
    );

    if (!result.rows[0]) {
      throw new HttpError(404, 'Card not found');
    }

    await client.query(
      `DELETE FROM translations
       WHERE entity_table = 'cards' AND entity_id = $1`,
      [id],
    );

    return { deleted: true };
  });
}

export async function listTraits() {
  const result = await pool.query(`${traitSelection} ORDER BY t.trait_type, t.slug`);
  return result.rows;
}

export async function createTrait(fields) {
  const result = await pool.query(
    `INSERT INTO traits (slug, trait_type, parent_trait_id, metadata)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [fields.slug, fields.trait_type, fields.parent_trait_id, fields.metadata],
  );

  return getTrait(result.rows[0].id);
}

export async function getTrait(id) {
  const result = await pool.query(`${traitSelection} WHERE t.id = $1`, [id]);
  if (!result.rows[0]) {
    throw new HttpError(404, 'Trait not found');
  }

  return result.rows[0];
}

export async function updateTrait(id, fields) {
  const entries = Object.entries(fields);
  const assignments = entries.map(([field], index) => `${field} = $${index + 1}`);
  const values = entries.map(([, value]) => value);
  values.push(id);

  const result = await pool.query(
    `UPDATE traits SET ${assignments.join(', ')}
     WHERE id = $${values.length}
     RETURNING id`,
    values,
  );

  if (!result.rows[0]) {
    throw new HttpError(404, 'Trait not found');
  }

  return getTrait(result.rows[0].id);
}

export async function deleteTrait(id) {
  return withTransaction(async (client) => {
    await client.query(
      `WITH RECURSIVE trait_tree(id) AS (
         SELECT id FROM traits WHERE id = $1
         UNION
         SELECT child.id
         FROM traits child
         JOIN trait_tree parent ON child.parent_trait_id = parent.id
       )
       DELETE FROM translations
       WHERE entity_table = 'traits'
         AND entity_id IN (SELECT id FROM trait_tree)`,
      [id],
    );

    const result = await client.query(
      `DELETE FROM traits
       WHERE id = $1
       RETURNING id`,
      [id],
    );

    if (!result.rows[0]) {
      throw new HttpError(404, 'Trait not found');
    }

    return { deleted: true };
  });
}

export async function listLinks(cardId, traitId) {
  const result = await pool.query(
    `SELECT id, trait_id, card_id, unlock_level, grant_type
     FROM trait_card_links
     WHERE ($1::uuid IS NULL OR card_id = $1)
       AND ($2::uuid IS NULL OR trait_id = $2)
     ORDER BY trait_id, card_id`,
    [cardId, traitId],
  );

  return result.rows;
}

export async function createLink(link) {
  const result = await pool.query(
    `INSERT INTO trait_card_links (trait_id, card_id, unlock_level, grant_type)
     VALUES ($1, $2, $3, $4)
     RETURNING id, trait_id, card_id, unlock_level, grant_type`,
    [link.trait_id, link.card_id, link.unlock_level, link.grant_type],
  );

  return result.rows[0];
}

export async function deleteLink(id) {
  const result = await pool.query(
    `DELETE FROM trait_card_links
     WHERE id = $1
     RETURNING id`,
    [id],
  );

  if (!result.rows[0]) {
    throw new HttpError(404, 'Trait-card link not found');
  }

  return { deleted: true };
}

export async function upsertTranslations(translations) {
  return withTransaction(async (client) => {
    for (const entityTable of ['cards', 'traits']) {
      const ids = [...new Set(
        translations
          .filter((translation) => translation.entity_table === entityTable)
          .map((translation) => translation.entity_id),
      )];

      if (ids.length === 0) {
        continue;
      }

      const result = await client.query(
        `SELECT id FROM ${entityTable}
         WHERE id = ANY($1::uuid[])
         FOR KEY SHARE`,
        [ids],
      );

      if (result.rows.length !== ids.length) {
        throw new HttpError(400, `One or more ${entityTable} entity IDs do not exist`);
      }
    }

    const upserted = [];
    for (const translation of translations) {
      const result = await client.query(
        `INSERT INTO translations
           (entity_table, entity_id, field_name, language_code, translated_value)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (entity_table, entity_id, field_name, language_code)
         DO UPDATE SET translated_value = EXCLUDED.translated_value
         RETURNING id, entity_table, entity_id, field_name, language_code, translated_value`,
        [
          translation.entity_table,
          translation.entity_id,
          translation.field_name,
          translation.language_code,
          translation.translated_value,
        ],
      );
      upserted.push(result.rows[0]);
    }

    return upserted;
  });
}
