# DungeonCards

A web application designed to simplify tabletop RPG onboarding for Dungeons and Dragons (2024 revision). DungeonCards turns actions, weapons, spells, and class features into single card printable decks tailored to a character's choices and preferred language.

## Core Design Principles
* Onboarding first: every entry must fit on a single physical card using a concise `short_summary` (strictly under 180 characters). Full rules stay in `full_rules` for digital reference only.
* Modular relational model: mechanics are stored separately from text so new languages or rulesets require zero schema changes.
* Dual print modes: players can print cards with calculated bonuses based on their stats or with clean blank boxes to fill in with pencil.

## MVP Scope
* Ruleset: D&D 5e (2024 revision / SRD 5.2).
* Languages: English (`en`, default and automatic fallback), Portuguese (`pt_BR`), and Spanish (`es`).
* Access: Public character builder and deck view accessible via direct character link. Admin area protected by simple password login via environment variable and JWT.
* Physical output: Standard playing card size (63mm by 88mm), arranged in a 3x3 grid on A4 paper using native browser print CSS.

## Tech Stack
* Frontend: React, Vite, React Router, Tailwind CSS, TanStack Table (deployed on Cloudflare Pages).
* Backend: Node.js, Express, `pg`, `jsonwebtoken`, `cors`, `dotenv` (deployed on Railway).
* Database: PostgreSQL on Neon.

## Project Structure
```text
dungeoncards/
  README.md
  .gitignore
  server/
    src/
      db/
        schema.sql
        seed.sql
      middleware/
        auth.js
      routes/
      controllers/
      services/
  client/
    src/
      components/
      features/
        admin/
        character/
        cards/
      utils/
        card_math.js
```

## Database Domain Model
* `cards`: Unified catalog (`id`, `slug`, `card_type`, `action_economy`, `mechanics_payload` JSONB, `source`, `is_active`, `created_at`).
  * `card_type`: `action`, `attack`, `weapon`, `spell`, `feature`
  * `action_economy`: `action`, `bonus_action`, `reaction`, `movement`, `passive`
* `traits`: Character building blocks (`id`, `slug`, `trait_type`, `parent_trait_id`, `metadata` JSONB).
  * `trait_type`: `species`, `class`, `subclass`, `background`
* `trait_card_links`: Many to many join (`id`, `trait_id`, `card_id`, `unlock_level`, `grant_type`).
  * `grant_type`: `automatic`, `optional_pool`
* `translations`: EAV translation table inspired by ServiceNow `sys_translated_text` (`id`, `entity_table`, `entity_id`, `field_name`, `language_code`, `translated_value`).
  * Unique constraint on `(entity_table, entity_id, field_name, language_code)`.
  * `field_name` values: `title`, `short_summary`, `full_rules`, `flavor_text`.
* `characters`: Simplified player sheet (`id`, `name`, `level`, `preferred_language`, `spellcasting_ability`, `ability_scores` JSONB, `created_at`).
  * `ability_scores` format: `{ "str": 16, "dex": 12, "con": 14, "int": 10, "wis": 10, "cha": 8 }`
* `character_traits`: Selected species, class, subclass, and background for a character.
* `character_cards`: Final player deck (`id`, `character_id`, `card_id`, `include_in_print`, `custom_overrides` JSONB).

## JSON Contract for `mechanics_payload`

All cards share optional fields `range` (string) and `uses` (`{ "max": number, "recharge": "short_rest" | "long_rest" | "turn" | "none" } | null`).

### Weapon (`card_type: "weapon"`)
```json
{
  "category": "martial_melee",
  "damage_dice": "1d8",
  "damage_type": "slashing",
  "ability": "str",
  "finesse": false,
  "properties": ["Versatile (1d10)"],
  "weapon_mastery": "Sap",
  "range": "5 ft"
}
```

### Spell (`card_type: "spell"`)
```json
{
  "level": 1,
  "school": "evocation",
  "casting_time": "1 action",
  "range": "120 ft",
  "components": ["V", "S"],
  "concentration": false,
  "ritual": false,
  "duration": "Instantaneous",
  "attack_type": "ranged_spell",
  "save_ability": null,
  "damage_dice": "3d4",
  "damage_type": "force"
}
```

### Action (`card_type: "action"`)
```json
{
  "range": "Self",
  "trigger": null,
  "uses": null
}
```

### Feature (`card_type: "feature"`)
```json
{
  "range": "Self",
  "save_ability": null,
  "uses": {
    "max": 2,
    "recharge": "short_rest"
  }
}
```
