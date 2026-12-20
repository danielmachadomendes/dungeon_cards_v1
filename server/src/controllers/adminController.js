import * as adminService from '../services/adminService.js';
import { HttpError } from '../utils/httpError.js';
import {
  assertAllowedFields,
  optionalUuid,
  requireEnum,
  requireLanguageCode,
  requireObject,
  requireText,
  requireUuid,
} from '../utils/validation.js';

const cardTypes = ['action', 'attack', 'weapon', 'spell', 'feature'];
const actionEconomies = ['action', 'bonus_action', 'reaction', 'movement', 'passive'];
const traitTypes = ['species', 'class', 'subclass', 'background'];
const grantTypes = ['automatic', 'optional_pool'];
const fieldNames = ['title', 'short_summary', 'full_rules', 'flavor_text'];

function objectValue(value, field) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, `${field} must be a JSON object`);
  }

  return value;
}

function booleanValue(value, field) {
  if (typeof value !== 'boolean') {
    throw new HttpError(400, `${field} must be a boolean`);
  }

  return value;
}

function positiveInteger(value, field) {
  if (!Number.isInteger(value) || value < 1) {
    throw new HttpError(400, `${field} must be a positive integer`);
  }

  return value;
}

function parseFields(value, validators, { required = [], defaults = {} } = {}) {
  const body = requireObject(value);
  assertAllowedFields(body, Object.keys(validators));

  for (const field of required) {
    if (!Object.hasOwn(body, field)) {
      throw new HttpError(400, `${field} is required`);
    }
  }

  const fields = {};
  for (const [field, fieldValue] of Object.entries(body)) {
    fields[field] = validators[field](fieldValue);
  }

  for (const [field, defaultValue] of Object.entries(defaults)) {
    if (!Object.hasOwn(body, field)) {
      fields[field] = defaultValue;
    }
  }

  if (Object.keys(fields).length === 0) {
    throw new HttpError(400, 'At least one field must be provided');
  }

  return fields;
}

const cardValidators = {
  slug: (value) => requireText(value, 'slug'),
  card_type: (value) => requireEnum(value, 'card_type', cardTypes),
  action_economy: (value) => requireEnum(value, 'action_economy', actionEconomies),
  mechanics_payload: (value) => objectValue(value, 'mechanics_payload'),
  source: (value) => requireText(value, 'source'),
  is_active: (value) => booleanValue(value, 'is_active'),
};

const traitValidators = {
  slug: (value) => requireText(value, 'slug'),
  trait_type: (value) => requireEnum(value, 'trait_type', traitTypes),
  parent_trait_id: (value) => optionalUuid(value, 'parent_trait_id'),
  metadata: (value) => objectValue(value, 'metadata'),
};

export async function listCards(req, res) {
  return res.json({ cards: await adminService.listCards() });
}

export async function getCard(req, res) {
  const id = requireUuid(req.params.id, 'id');
  return res.json({ card: await adminService.getCard(id) });
}

export async function createCard(req, res) {
  const fields = parseFields(req.body, cardValidators, {
    required: ['slug', 'card_type', 'action_economy', 'source'],
    defaults: { mechanics_payload: {}, is_active: true },
  });
  return res.status(201).json({ card: await adminService.createCard(fields) });
}

export async function updateCard(req, res) {
  const id = requireUuid(req.params.id, 'id');
  const fields = parseFields(req.body, cardValidators);
  return res.json({ card: await adminService.updateCard(id, fields) });
}

export async function deleteCard(req, res) {
  const id = requireUuid(req.params.id, 'id');
  return res.json(await adminService.deleteCard(id));
}

export async function listTraits(req, res) {
  return res.json({ traits: await adminService.listTraits() });
}

export async function createTrait(req, res) {
  const fields = parseFields(req.body, traitValidators, {
    required: ['slug', 'trait_type'],
    defaults: { parent_trait_id: null, metadata: {} },
  });
  return res.status(201).json({ trait: await adminService.createTrait(fields) });
}

export async function updateTrait(req, res) {
  const id = requireUuid(req.params.id, 'id');
  const fields = parseFields(req.body, traitValidators);
  return res.json({ trait: await adminService.updateTrait(id, fields) });
}

export async function deleteTrait(req, res) {
  const id = requireUuid(req.params.id, 'id');
  return res.json(await adminService.deleteTrait(id));
}

export async function listLinks(req, res) {
  const cardId = req.query.card_id === undefined
    ? null
    : requireUuid(req.query.card_id, 'card_id');
  const traitId = req.query.trait_id === undefined
    ? null
    : requireUuid(req.query.trait_id, 'trait_id');

  return res.json({ links: await adminService.listLinks(cardId, traitId) });
}

export async function createLink(req, res) {
  const body = requireObject(req.body);
  assertAllowedFields(body, ['trait_id', 'card_id', 'unlock_level', 'grant_type']);

  for (const field of ['trait_id', 'card_id', 'grant_type']) {
    if (!Object.hasOwn(body, field)) {
      throw new HttpError(400, `${field} is required`);
    }
  }

  const link = {
    trait_id: requireUuid(body.trait_id, 'trait_id'),
    card_id: requireUuid(body.card_id, 'card_id'),
    unlock_level: positiveInteger(
      body.unlock_level === undefined ? 1 : body.unlock_level,
      'unlock_level',
    ),
    grant_type: requireEnum(body.grant_type, 'grant_type', grantTypes),
  };

  return res.status(201).json({ link: await adminService.createLink(link) });
}

export async function deleteLink(req, res) {
  const id = requireUuid(req.params.id, 'id');
  return res.json(await adminService.deleteLink(id));
}

function parseTranslation(value) {
  const body = requireObject(value, 'Each translation');
  const allowedFields = [
    'entity_table',
    'entity_id',
    'field_name',
    'language_code',
    'translated_value',
  ];
  assertAllowedFields(body, allowedFields);

  for (const field of allowedFields) {
    if (!Object.hasOwn(body, field)) {
      throw new HttpError(400, `${field} is required for each translation`);
    }
  }

  const entityTable = requireEnum(body.entity_table, 'entity_table', ['cards', 'traits']);
  const fieldName = requireEnum(body.field_name, 'field_name', fieldNames);
  const translatedValue = requireText(body.translated_value, 'translated_value');

  if (fieldName === 'short_summary' && translatedValue.length >= 180) {
    throw new HttpError(400, 'short_summary must be under 180 characters');
  }

  return {
    entity_table: entityTable,
    entity_id: requireUuid(body.entity_id, 'entity_id'),
    field_name: fieldName,
    language_code: requireLanguageCode(body.language_code, 'language_code'),
    translated_value: translatedValue,
  };
}

export async function upsertTranslations(req, res) {
  let entries;
  if (Array.isArray(req.body)) {
    entries = req.body;
  } else if (req.body && typeof req.body === 'object' && Array.isArray(req.body.translations)) {
    assertAllowedFields(req.body, ['translations']);
    entries = req.body.translations;
  } else {
    entries = [req.body];
  }

  if (entries.length === 0) {
    throw new HttpError(400, 'At least one translation is required');
  }

  const translations = entries.map(parseTranslation);
  const keys = translations.map((translation) => [
    translation.entity_table,
    translation.entity_id,
    translation.field_name,
    translation.language_code,
  ].join('\0'));

  if (new Set(keys).size !== keys.length) {
    throw new HttpError(400, 'Translation keys must be unique within a request');
  }

  const saved = await adminService.upsertTranslations(translations);
  return res.json({ translations: saved });
}
