import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getAbilityModifier,
  getProficiencyBonus,
  resolveCardMechanics,
} from './card_math.js';

test('calculates proficiency tiers and signed ability modifiers', () => {
  assert.equal(getProficiencyBonus(1), 2);
  assert.equal(getProficiencyBonus(5), 3);
  assert.equal(getProficiencyBonus(17), 6);
  assert.equal(getAbilityModifier(15), 2);
  assert.equal(getAbilityModifier(10), 0);
  assert.equal(getAbilityModifier(8), -1);
});

test('uses the higher Strength or Dexterity modifier for finesse weapons', () => {
  const result = resolveCardMechanics(
    {
      card_type: 'weapon',
      mechanics_payload: {
        ability: 'str',
        finesse: true,
        damage_dice: '1d4',
        damage_type: 'piercing',
        range: '5 ft',
        weapon_mastery: 'Nick',
      },
    },
    { level: 5, ability_scores: { str: 12, dex: 18 } },
    'calculated',
  );

  assert.deepEqual(result, {
    toHit: '+7',
    damage: '1d4 + 4 piercing',
    range: '5 ft',
    weaponMastery: 'Nick',
  });
});

test('renders weapon placeholders in blank mode', () => {
  const result = resolveCardMechanics(
    {
      card_type: 'weapon',
      mechanics_payload: {
        damage_dice: '1d8',
        damage_type: 'slashing',
        range: '5 ft',
      },
    },
    { level: 1, ability_scores: { str: 16 } },
    'blank',
  );

  assert.equal(result.toHit, '[  ]');
  assert.equal(result.damage, '1d8 + [  ] slashing');
});

test('uses spellcasting ability for spell attacks and saves, with safe blanks if absent', () => {
  const spell = {
    card_type: 'spell',
    mechanics_payload: {
      attack_type: 'ranged_spell',
      save_ability: 'dex',
      damage_dice: '1d10',
      damage_type: 'fire',
      range: '60 ft',
      casting_time: '1 action',
      level: 1,
    },
  };

  assert.deepEqual(
    resolveCardMechanics(spell, {
      level: 1,
      spellcasting_ability: 'int',
      ability_scores: { int: 15 },
    }, 'calculated'),
    {
      range: '60 ft',
      castingTime: '1 action',
      level: 1,
      toHit: '+4',
      saveDc: 'DC 12',
      damage: '1d10 fire',
    },
  );

  const withoutSpellAbility = resolveCardMechanics(
    spell,
    { level: 1, spellcasting_ability: null, ability_scores: {} },
    'calculated',
  );
  assert.equal(withoutSpellAbility.toHit, '[  ]');
  assert.equal(withoutSpellAbility.saveDc, 'DC [  ]');
});

test('formats uses and feature saving throws', () => {
  const result = resolveCardMechanics(
    {
      card_type: 'feature',
      mechanics_payload: {
        range: 'Self',
        uses: { max: 2, recharge: 'short_rest' },
        save_ability: 'dex',
      },
    },
    { level: 1, ability_scores: { dex: 8 } },
    'calculated',
  );

  assert.deepEqual(result, {
    range: 'Self',
    uses: '2 / short rest',
    saveDc: 'DC 9',
  });
});
