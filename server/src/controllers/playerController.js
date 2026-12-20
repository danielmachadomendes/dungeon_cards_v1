import * as playerService from '../services/playerService.js';
import { HttpError } from '../utils/httpError.js';
import {
  assertAllowedFields,
  requireEnum,
  requireLanguageCode,
  requireObject,
  requireText,
  requireUuid,
} from '../utils/validation.js';

const traitTypes = ['species', 'class', 'subclass', 'background'];
const abilityNames = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const characterFields = [
  'name',
  'level',
  'preferred_language',
  'spellcasting_ability',
  'ability_scores',
  'trait_ids',
];

function parseCharacter(value) {
  const body = requireObject(value);
  assertAllowedFields(body, characterFields);

  const name = requireText(body.name, 'name');
  const level = body.level === undefined ? 1 : body.level;
  if (!Number.isInteger(level) || level < 1 || level > 20) {
    throw new HttpError(400, 'level must be an integer between 1 and 20');
  }

  const preferredLanguage = body.preferred_language === undefined
    ? 'en'
    : requireLanguageCode(body.preferred_language, 'preferred_language');
  const spellcastingAbility = body.spellcasting_ability === undefined
    ? null
    : body.spellcasting_ability === null
      ? null
      : requireEnum(body.spellcasting_ability, 'spellcasting_ability', abilityNames);

  const abilityScores = body.ability_scores === undefined
    ? {}
    : requireObject(body.ability_scores, 'ability_scores');
  assertAllowedFields(abilityScores, abilityNames);
  for (const [ability, score] of Object.entries(abilityScores)) {
    if (!Number.isInteger(score) || score < 1 || score > 30) {
      throw new HttpError(400, `ability_scores.${ability} must be an integer between 1 and 30`);
    }
  }

  if (!Array.isArray(body.trait_ids)) {
    throw new HttpError(400, 'trait_ids must be an array of UUIDs');
  }

  const traitIds = body.trait_ids.map((id, index) => requireUuid(id, `trait_ids[${index}]`));
  if (new Set(traitIds).size !== traitIds.length) {
    throw new HttpError(400, 'trait_ids must not contain duplicates');
  }

  return {
    name,
    level,
    preferred_language: preferredLanguage,
    spellcasting_ability: spellcastingAbility,
    ability_scores: abilityScores,
    trait_ids: traitIds,
  };
}

export async function listTraits(req, res) {
  const languageCode = requireLanguageCode(req.query.lang ?? 'en');
  const traitType = req.query.trait_type === undefined
    ? null
    : requireEnum(req.query.trait_type, 'trait_type', traitTypes);

  return res.json({
    traits: await playerService.listTraits(languageCode, traitType),
  });
}

export async function createCharacter(req, res) {
  const character = parseCharacter(req.body);
  return res.status(201).json({
    character: await playerService.createCharacter(character),
  });
}

export async function getCharacterDeck(req, res) {
  const characterId = requireUuid(req.params.id, 'id');
  const languageCode = requireLanguageCode(req.query.lang ?? 'en');
  return res.json(await playerService.getCharacterDeck(characterId, languageCode));
}

export async function updateCharacterCard(req, res) {
  const characterId = requireUuid(req.params.id, 'id');
  const cardId = requireUuid(req.params.cardId, 'cardId');
  const body = requireObject(req.body);
  assertAllowedFields(body, ['include_in_print']);

  if (typeof body.include_in_print !== 'boolean') {
    throw new HttpError(400, 'include_in_print must be a boolean');
  }

  const card = await playerService.updateCharacterCard(
    characterId,
    cardId,
    body.include_in_print,
  );
  return res.json({ card });
}
