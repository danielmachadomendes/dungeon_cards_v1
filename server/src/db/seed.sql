BEGIN;

INSERT INTO traits (slug, trait_type, metadata)
VALUES
    ('human', 'species', '{"ruleset":"D&D 5e (2024 revision / SRD 5.2)"}'::jsonb),
    ('elf', 'species', '{"ruleset":"D&D 5e (2024 revision / SRD 5.2)"}'::jsonb),
    ('fighter', 'class', '{"ruleset":"D&D 5e (2024 revision / SRD 5.2)"}'::jsonb),
    ('wizard', 'class', '{"ruleset":"D&D 5e (2024 revision / SRD 5.2)"}'::jsonb),
    ('soldier', 'background', '{"ruleset":"D&D 5e (2024 revision / SRD 5.2)"}'::jsonb)
ON CONFLICT (slug) DO UPDATE
SET trait_type = EXCLUDED.trait_type,
    metadata = EXCLUDED.metadata;

INSERT INTO cards (slug, card_type, action_economy, mechanics_payload, source)
VALUES
    ('dash', 'action', 'action',
        '{"range":"Self","trigger":null,"uses":null}'::jsonb,
        'D&D 5e (2024 revision / SRD 5.2)'),
    ('dodge', 'action', 'action',
        '{"range":"Self","trigger":null,"uses":null}'::jsonb,
        'D&D 5e (2024 revision / SRD 5.2)'),
    ('longsword', 'weapon', 'action',
        '{"category":"martial_melee","damage_dice":"1d8","damage_type":"slashing","ability":"str","finesse":false,"properties":["Versatile (1d10)"],"weapon_mastery":"Sap","range":"5 ft"}'::jsonb,
        'D&D 5e (2024 revision / SRD 5.2)'),
    ('dagger', 'weapon', 'action',
        '{"category":"simple_melee","damage_dice":"1d4","damage_type":"piercing","ability":"str","finesse":true,"properties":["Finesse","Light","Thrown (Range 20/60)"],"weapon_mastery":"Nick","range":"5 ft or 20/60 ft"}'::jsonb,
        'D&D 5e (2024 revision / SRD 5.2)'),
    ('magic-missile', 'spell', 'action',
        '{"level":1,"school":"evocation","casting_time":"1 action","range":"120 ft","components":["V","S"],"concentration":false,"ritual":false,"duration":"Instantaneous","attack_type":"none","save_ability":null,"damage_dice":"3d4+3","damage_type":"force"}'::jsonb,
        'D&D 5e (2024 revision / SRD 5.2)'),
    ('shield', 'spell', 'reaction',
        '{"level":1,"school":"abjuration","casting_time":"1 reaction, taken when hit by an attack or targeted by Magic Missile","range":"Self","components":["V","S"],"concentration":false,"ritual":false,"duration":"1 round","attack_type":"none","save_ability":null,"damage_dice":null,"damage_type":null}'::jsonb,
        'D&D 5e (2024 revision / SRD 5.2)'),
    ('second-wind', 'feature', 'bonus_action',
        '{"range":"Self","save_ability":null,"uses":{"max":2,"recharge":"short_rest"}}'::jsonb,
        'D&D 5e (2024 revision / SRD 5.2)'),
    ('arcane-recovery', 'feature', 'passive',
        '{"range":"Self","save_ability":null,"uses":{"max":1,"recharge":"long_rest"}}'::jsonb,
        'D&D 5e (2024 revision / SRD 5.2)')
ON CONFLICT (slug) DO UPDATE
SET card_type = EXCLUDED.card_type,
    action_economy = EXCLUDED.action_economy,
    mechanics_payload = EXCLUDED.mechanics_payload,
    source = EXCLUDED.source;

INSERT INTO trait_card_links (trait_id, card_id, unlock_level, grant_type)
SELECT t.id, c.id, 1, link.grant_type
FROM (VALUES
    ('fighter', 'dash', 'automatic'),
    ('wizard', 'dash', 'automatic'),
    ('fighter', 'dodge', 'automatic'),
    ('wizard', 'dodge', 'automatic'),
    ('fighter', 'longsword', 'optional_pool'),
    ('fighter', 'dagger', 'optional_pool'),
    ('wizard', 'dagger', 'optional_pool'),
    ('wizard', 'magic-missile', 'optional_pool'),
    ('wizard', 'shield', 'optional_pool'),
    ('fighter', 'second-wind', 'automatic'),
    ('wizard', 'arcane-recovery', 'automatic')
) AS link(trait_slug, card_slug, grant_type)
JOIN traits t ON t.slug = link.trait_slug
JOIN cards c ON c.slug = link.card_slug
ON CONFLICT (trait_id, card_id) DO UPDATE
SET unlock_level = EXCLUDED.unlock_level,
    grant_type = EXCLUDED.grant_type;

WITH translation_source (entity_table, entity_slug, field_name, en, pt_br, es) AS (
    VALUES
        ('traits', 'human', 'title', 'Human', 'Humano', 'Humano'),
        ('traits', 'human', 'short_summary', 'Resourceful, skilled, and versatile.', 'Criativo, habilidoso e versátil.', 'Ingenioso, hábil y versátil.'),
        ('traits', 'elf', 'title', 'Elf', 'Elfo', 'Elfo'),
        ('traits', 'elf', 'short_summary', 'Keen senses, Fey Ancestry, Darkvision, and Trance.', 'Sentidos aguçados, Ancestralidade Feérica, Visão no Escuro e Transe.', 'Sentidos agudos, Ascendencia Feérica, Visión en la Oscuridad y Trance.'),
        ('traits', 'fighter', 'title', 'Fighter', 'Guerreiro', 'Guerrero'),
        ('traits', 'fighter', 'short_summary', 'A durable weapon expert trained for combat.', 'Especialista em armas, resistente e treinado para o combate.', 'Experto en armas, resistente y entrenado para el combate.'),
        ('traits', 'wizard', 'title', 'Wizard', 'Mago', 'Mago'),
        ('traits', 'wizard', 'short_summary', 'A scholarly spellcaster who commands arcane magic.', 'Conjurador estudioso que domina a magia arcana.', 'Lanzador de conjuros erudito que domina la magia arcana.'),
        ('traits', 'soldier', 'title', 'Soldier', 'Soldado', 'Soldado'),
        ('traits', 'soldier', 'short_summary', 'A disciplined background shaped by military service.', 'Uma origem disciplinada, moldada pelo serviço militar.', 'Un trasfondo disciplinado, forjado por el servicio militar.'),
        ('cards', 'dash', 'title', 'Dash', 'Disparada', 'Correr'),
        ('cards', 'dash', 'short_summary', 'Gain extra movement equal to your Speed for this turn.', 'Receba movimento extra igual ao seu Deslocamento neste turno.', 'Obtienes movimiento adicional igual a tu Velocidad durante este turno.'),
        ('cards', 'dodge', 'title', 'Dodge', 'Esquivar', 'Esquivar'),
        ('cards', 'dodge', 'short_summary', 'Until your next turn, attacks against you have Disadvantage and you make Dexterity saves with Advantage.', 'Até seu próximo turno, ataques contra você têm Desvantagem e você faz salvaguardas de Destreza com Vantagem.', 'Hasta tu próximo turno, los ataques contra ti tienen Desventaja y haces salvaciones de Destreza con Ventaja.'),
        ('cards', 'longsword', 'title', 'Longsword', 'Espada Longa', 'Espada larga'),
        ('cards', 'longsword', 'short_summary', 'Martial melee weapon; 1d8 slashing damage, Versatile (1d10), Sap mastery.', 'Arma corpo a corpo marcial; 1d8 de dano cortante, Versátil (1d10), maestria Sap.', 'Arma marcial cuerpo a cuerpo; 1d8 de daño cortante, Versátil (1d10), maestría Sap.'),
        ('cards', 'dagger', 'title', 'Dagger', 'Adaga', 'Daga'),
        ('cards', 'dagger', 'short_summary', 'Simple melee weapon; 1d4 piercing damage, Finesse, Light, Thrown, Nick mastery.', 'Arma corpo a corpo simples; 1d4 de dano perfurante, Acuidade, Leve, Arremesso, maestria Nick.', 'Arma simple cuerpo a cuerpo; 1d4 de daño perforante, Sutil, Ligera, Arrojadiza, maestría Nick.'),
        ('cards', 'magic-missile', 'title', 'Magic Missile', 'Mísseis Mágicos', 'Proyectil mágico'),
        ('cards', 'magic-missile', 'short_summary', 'Create three darts of force; each deals 1d4 + 1 damage to a target.', 'Crie três dardos de força; cada um causa 1d4 + 1 de dano a um alvo.', 'Creas tres dardos de fuerza; cada uno inflige 1d4 + 1 de daño a un objetivo.'),
        ('cards', 'shield', 'title', 'Shield', 'Escudo', 'Escudo'),
        ('cards', 'shield', 'short_summary', 'Reaction: gain +5 AC until your next turn and take no damage from Magic Missile.', 'Reação: receba +5 na CA até seu próximo turno e não sofra dano de Mísseis Mágicos.', 'Reacción: obtienes +5 a la CA hasta tu próximo turno y no recibes daño de Proyectil mágico.'),
        ('cards', 'second-wind', 'title', 'Second Wind', 'Segundo Fôlego', 'Segundo aliento'),
        ('cards', 'second-wind', 'short_summary', 'Bonus action: regain 1d10 + your Fighter level hit points; two uses.', 'Ação bônus: recupere 1d10 + seu nível de Guerreiro pontos de vida; dois usos.', 'Acción adicional: recuperas 1d10 + tu nivel de Guerrero puntos de golpe; dos usos.'),
        ('cards', 'arcane-recovery', 'title', 'Arcane Recovery', 'Recuperação Arcana', 'Recuperación arcana'),
        ('cards', 'arcane-recovery', 'short_summary', 'After a Short Rest, recover spell slots with a combined level up to 1.', 'Após um Descanso Curto, recupere espaços de magia cujo nível total seja até 1.', 'Tras un Descanso Corto, recuperas espacios de conjuro cuyos niveles sumen hasta 1.')
),
entities AS (
    SELECT 'cards' AS entity_table, id, slug FROM cards
    UNION ALL
    SELECT 'traits' AS entity_table, id, slug FROM traits
)
INSERT INTO translations (entity_table, entity_id, field_name, language_code, translated_value)
SELECT source.entity_table,
       entity.id,
       source.field_name,
       localized.language_code,
       localized.translated_value
FROM translation_source source
JOIN entities entity
  ON entity.entity_table = source.entity_table
 AND entity.slug = source.entity_slug
CROSS JOIN LATERAL (VALUES
    ('en', source.en),
    ('pt_BR', source.pt_br),
    ('es', source.es)
) AS localized(language_code, translated_value)
WHERE NOT (
    source.entity_table = 'cards'
    AND source.entity_slug = 'arcane-recovery'
    AND source.field_name = 'short_summary'
    AND localized.language_code = 'es'
)
ON CONFLICT (entity_table, entity_id, field_name, language_code) DO UPDATE
SET translated_value = EXCLUDED.translated_value;

COMMIT;