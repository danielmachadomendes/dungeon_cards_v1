const BLANK_VALUE = '[  ]';

export function getProficiencyBonus(level) {
  return Math.ceil(level / 4) + 1;
}

export function getAbilityModifier(score) {
  return Math.floor((score - 10) / 2);
}

function getCharacterModifier(character, ability) {
  const score = character?.ability_scores?.[ability];
  return Number.isFinite(score) ? getAbilityModifier(score) : null;
}

function formatSignedModifier(modifier) {
  if (!Number.isFinite(modifier)) return BLANK_VALUE;
  return modifier >= 0 ? `+${modifier}` : String(modifier);
}

function formatUses(uses) {
  if (!uses || !Number.isFinite(uses.max)) return null;
  const recharge = String(uses.recharge || 'none').replaceAll('_', ' ');
  return `${uses.max} / ${recharge}`;
}

function formatDamageDice(dice, damageType) {
  return [dice, damageType].filter(Boolean).join(' ');
}

function resolveSaveDc(ability, character, mode) {
  if (!ability) return undefined;
  if (mode === 'blank') return `DC ${BLANK_VALUE}`;

  const modifier = getCharacterModifier(character, ability);
  if (modifier === null) return `DC ${BLANK_VALUE}`;

  return `DC ${8 + getProficiencyBonus(character?.level ?? 1) + modifier}`;
}

function resolveWeapon(payload, character, mode) {
  let modifier;

  if (payload.finesse) {
    const finesseModifiers = ['str', 'dex']
      .map((ability) => getCharacterModifier(character, ability))
      .filter((value) => value !== null);
    modifier = finesseModifiers.length > 0 ? Math.max(...finesseModifiers) : 0;
  } else {
    modifier = getCharacterModifier(character, payload.ability || 'str') ?? 0;
  }

  const damage = mode === 'blank'
    ? formatDamageDice(`${payload.damage_dice || ''} + ${BLANK_VALUE}`, payload.damage_type)
    : formatDamageDice(
      `${payload.damage_dice || ''}${modifier < 0 ? ' - ' : ' + '}${Math.abs(modifier)}`,
      payload.damage_type,
    );

  return {
    toHit: mode === 'blank'
      ? BLANK_VALUE
      : formatSignedModifier(getProficiencyBonus(character?.level ?? 1) + modifier),
    damage,
    range: payload.range ?? null,
    weaponMastery: payload.weapon_mastery ?? null,
  };
}

function resolveSpell(payload, character, mode) {
  const modifier = character?.spellcasting_ability
    ? getCharacterModifier(character, character.spellcasting_ability)
    : null;
  const proficiency = getProficiencyBonus(character?.level ?? 1);
  const result = {
    range: payload.range ?? null,
    castingTime: payload.casting_time ?? null,
    level: payload.level ?? null,
  };

  if (payload.attack_type && payload.attack_type !== 'none') {
    result.toHit = mode === 'blank' || modifier === null
      ? BLANK_VALUE
      : formatSignedModifier(proficiency + modifier);
  }

  if (payload.save_ability) {
    result.saveDc = mode === 'blank' || modifier === null
      ? `DC ${BLANK_VALUE}`
      : `DC ${8 + proficiency + modifier}`;
  }

  if (payload.damage_dice) {
    result.damage = formatDamageDice(payload.damage_dice, payload.damage_type);
  }

  return result;
}

function resolveActionOrFeature(payload, character, mode) {
  const result = {
    range: payload.range ?? null,
    uses: formatUses(payload.uses),
  };

  const saveDc = resolveSaveDc(payload.save_ability, character, mode);
  if (saveDc !== undefined) result.saveDc = saveDc;
  return result;
}

export function resolveCardMechanics(card, character, mode = 'calculated') {
  if (!card || !card.mechanics_payload) return {};

  const payload = card.mechanics_payload;
  if (card.card_type === 'weapon') {
    return resolveWeapon(payload, character, mode);
  }
  if (card.card_type === 'spell') {
    return resolveSpell(payload, character, mode);
  }
  if (card.card_type === 'action' || card.card_type === 'feature') {
    return resolveActionOrFeature(payload, character, mode);
  }

  return {};
}
