import { HttpError } from './httpError.js';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function requireObject(value, label = 'Request body') {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, `${label} must be a JSON object`);
  }

  return value;
}

export function assertAllowedFields(value, allowedFields) {
  const unexpected = Object.keys(value).find((field) => !allowedFields.includes(field));
  if (unexpected) {
    throw new HttpError(400, `Unexpected field: ${unexpected}`);
  }
}

export function requireText(value, field) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new HttpError(400, `${field} must be a non-empty string`);
  }

  return value.trim();
}

export function requireUuid(value, field) {
  if (typeof value !== 'string' || !uuidPattern.test(value)) {
    throw new HttpError(400, `${field} must be a valid UUID`);
  }

  return value.toLowerCase();
}

export function optionalUuid(value, field) {
  return value === null ? null : requireUuid(value, field);
}

export function requireEnum(value, field, choices) {
  if (!choices.includes(value)) {
    throw new HttpError(400, `${field} must be one of: ${choices.join(', ')}`);
  }

  return value;
}

export function requireLanguageCode(value, field = 'lang') {
  if (
    typeof value !== 'string'
    || value.length > 32
    || !/^[A-Za-z]{2,3}(?:[_-][A-Za-z0-9]{2,8})*$/.test(value)
  ) {
    throw new HttpError(400, `${field} must be a valid language code`);
  }

  return value;
}
