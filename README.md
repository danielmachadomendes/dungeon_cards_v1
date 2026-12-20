# DungeonCards

DungeonCards is a web application for building character-specific, multilingual card decks for D&D 5e (2024 revision / SRD 5.2). Players can create a character, review its linked cards, calculate or leave values blank for pencil, and print selected cards at standard playing-card dimensions.

The project is an MVP. The local app and print stylesheet exist, but production deployment, browser print-preview QA, and physical print testing have not been completed.

## What the application does

### Player flow

1. Load species, class, and background options in the selected language.
2. Create a character with a name, level, language, optional spellcasting ability, six ability scores, and selected traits.
3. Build the character's deck from cards linked to those traits and available at the character's level.
4. Open the returned character URL, switch languages, and choose calculated values or blank boxes.
5. Toggle which cards are included in printing. The choice is saved on the character's deck.
6. Use the browser's native print dialog to print selected cards.

### Admin flow

The admin area uses a shared password configured on the server. It provides a searchable, sortable, filterable card table and a card editor for:

- Card mechanics and catalog fields, including a live JSON validity check.
- English, Brazilian Portuguese, and Spanish titles, short summaries, and full rules.
- Trait-card links, their unlock levels, and grant types.

The translation editor enforces the short-summary limit of fewer than 180 characters. Blank translation fields are skipped when saving; there is currently no UI for deleting an existing translation.

## Technology

- **Client:** JavaScript ES modules, React, Vite, React Router, Tailwind CSS, and TanStack Table.
- **Server:** JavaScript ES modules, Node.js 20+, Express, `pg`, `cors`, `dotenv`, and `jsonwebtoken`.
- **Client runtime:** Vite 8 requires Node.js 20.19+ or 22.12+.
- **Database:** PostgreSQL, intended to run on Neon.
- **Planned hosting:** Cloudflare Pages for the client and Railway for the API. Deployment configuration is not included yet.

No TypeScript, ORM, Neon Functions, or managed authentication service is used.

## Repository layout

```text
.
├── README.md
├── server/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── controllers/     # Request validation and response handling
│       ├── db/              # Neon pool, schema, and sample seed
│       ├── middleware/      # JWT auth, async handling, and API errors
│       ├── routes/          # Admin and player API routes
│       ├── services/        # PostgreSQL queries and transactions
│       └── utils/           # Validation and HTTP error helpers
└── client/
    ├── .env.example
    ├── package.json
    └── src/
        ├── features/
        │   ├── admin/       # Login, card library, and card editor
        │   ├── cards/       # Physical card view
        │   └── character/   # Builder and character deck
        ├── utils/           # API client and card math
        ├── App.jsx
        ├── index.css        # Tailwind and print styles
        └── main.jsx
```

## Database model

`server/src/db/schema.sql` creates seven tables. UUID primary keys default to `gen_random_uuid()`.

| Table | Purpose |
| --- | --- |
| `cards` | Shared card catalog, mechanics JSONB, source, and active flag. |
| `traits` | Species, classes, subclasses, and backgrounds; supports parent traits and metadata. |
| `trait_card_links` | Connects traits to cards with an unlock level and grant type. |
| `translations` | Localized text for cards and traits, keyed by entity, field, and language. |
| `characters` | Character profile, level, preferred language, spellcasting ability, and ability scores. |
| `character_traits` | Traits selected for a character. |
| `character_cards` | Cards in a character's deck, print selection, and custom overrides. |

Foreign keys cascade when referenced cards, traits, or characters are removed. Translations use a composite unique constraint on `(entity_table, entity_id, field_name, language_code)` and have an index for entity/language lookups. `trait_card_links.trait_id` is also indexed.

`translations.entity_id` is intentionally polymorphic and does not have a database foreign key. The admin translation service verifies card/trait IDs before upserting and runs a batch in one transaction.

### Mechanics payload contract

`mechanics_payload` is a JSON object stored as JSONB. Common fields include `range` and `uses`; a use count has the form `{ "max": 2, "recharge": "short_rest" }`. The card calculator and renderer currently use these fields:

- **Weapon:** `damage_dice`, `damage_type`, optional `ability` (defaults to `str`), `finesse`, `weapon_mastery`, and `range`.
- **Spell:** `level`, `casting_time`, `range`, `attack_type`, `save_ability`, `damage_dice`, and `damage_type`.
- **Action:** `range` and `uses`.
- **Feature:** `range`, `save_ability`, and `uses`.

Additional JSON properties such as weapon category/properties and spell school/components/duration can be stored, even when the current card face does not render them.

The current card math uses `Math.ceil(level / 4) + 1` for proficiency bonus and `Math.floor((score - 10) / 2)` for ability modifiers. Finesse weapons use the higher Strength or Dexterity modifier. Spell attack and save values use the character's selected spellcasting ability. Blank mode substitutes writable boxes for calculated attack and save values.

### Languages and fallback

The supported language codes are `en`, `pt_BR`, and `es`. `en` is the default. Card and trait title/summary fields, and card full-rules/flavor fields, resolve in the requested language with a per-field fallback to English.

The seed contains Human and Elf species, Fighter and Wizard classes, Soldier background, and eight cards: Dash, Dodge, Longsword, Dagger, Magic Missile, Shield, Second Wind, and Arcane Recovery. It deliberately omits the Spanish short summary for Arcane Recovery to exercise the English fallback. The admin UI currently edits `title`, `short_summary`, and `full_rules`; `flavor_text` is supported by the schema and deck API but is not yet edited or displayed by the UI.

## Local development

### Requirements

- Node.js 20.19+ or 22.12+ and npm (the client uses Vite 8).
- A PostgreSQL database. The application is configured for a Neon connection.
- `psql` for command-line schema/seed setup, or access to the Neon SQL editor.

### 1. Configure and initialize the server

In a PowerShell terminal:

```powershell
cd .\server
Copy-Item .env.example .env
```

Set these values in `server/.env`:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon/PostgreSQL connection string. |
| `ADMIN_PASSWORD` | Shared admin login password. |
| `JWT_SECRET` | Long, random secret used to sign admin JWTs. |
| `PORT` | API port; the example uses `3001`. |

Install dependencies:

```powershell
npm install
```

Apply `src/db/schema.sql` once, followed by `src/db/seed.sql`. For example, from the `server/` directory in PowerShell, with `DATABASE_URL` set in the shell:

```powershell
psql "$env:DATABASE_URL" -f .\src\db\schema.sql
psql "$env:DATABASE_URL" -f .\src\db\seed.sql
```

Alternatively, run each SQL file in the Neon SQL editor. The schema uses plain `CREATE TABLE` statements and is not idempotent; do not apply it repeatedly to an existing schema. The seed uses upserts and is intended to be repeatable.

Start the API:

```powershell
npm run dev
```

The API listens on `http://localhost:3001` by default. `GET /api/health` checks the database with `SELECT 1`.

### 2. Configure and run the client

In a second terminal:

```powershell
cd .\client
Copy-Item .env.example .env
npm install
npm run dev
```

The Vite client defaults to `http://localhost:3001` for the API. Set `VITE_API_URL` in `client/.env` if the API uses a different address. Open the local URL printed by Vite (normally `http://localhost:5173`).

### 3. Tests and production build

From `client/`:

```powershell
npm test
npm run build
```

The current automated tests cover the pure card-math utilities. There are no server integration tests or database/browser end-to-end tests in the repository yet.

## API overview

All errors use JSON, normally `{ "error": "..." }`. Request validation errors return `400`; missing resources return `404`; authentication failures return `401`; unexpected server failures return `500`.

### Authentication and health

| Method and path | Access | Behavior |
| --- | --- | --- |
| `GET /api/health` | Public | Checks PostgreSQL connectivity. |
| `POST /api/auth/login` | Public | Accepts `{ "password": "..." }`; returns `{ "token": "..." }` on success. |

The admin token is a seven-day JWT sent as `Authorization: Bearer <token>` for `/api/admin/*` routes.

### Admin routes

All `/api/admin/*` routes require a valid Bearer JWT.

| Method and path | Behavior |
| --- | --- |
| `GET /api/admin/cards` | Lists cards with translations grouped by language/field and linked trait IDs. |
| `GET /api/admin/cards/:id` | Gets one card with translations and links. |
| `POST /api/admin/cards` | Creates a card. |
| `PUT /api/admin/cards/:id` | Updates supplied card fields. |
| `DELETE /api/admin/cards/:id` | Deletes a card and cascades its links and character-deck entries. |
| `GET /api/admin/traits` | Lists traits with grouped translations. |
| `POST /api/admin/traits` | Creates a trait. |
| `PUT /api/admin/traits/:id` | Updates supplied trait fields. |
| `DELETE /api/admin/traits/:id` | Deletes a trait and its dependent links/selections. |
| `GET /api/admin/links?card_id=…&trait_id=…` | Lists links, optionally filtered by card and/or trait. |
| `POST /api/admin/links` | Creates a trait-card link. |
| `DELETE /api/admin/links/:id` | Removes a trait-card link. |
| `PUT /api/admin/translations` | Upserts one or more translations in a transaction. |

The translation endpoint accepts either one translation object or `{ "translations": [...] }`. Translation keys must be unique within a request; `short_summary` must be shorter than 180 characters.

### Player routes

| Method and path | Behavior |
| --- | --- |
| `GET /api/traits?lang=en&trait_type=class` | Lists localized traits; `trait_type` is optional and titles/summaries fall back to English. |
| `POST /api/characters` | Creates a character and its selected traits/deck in one transaction. |
| `GET /api/characters/:id/deck?lang=en` | Returns `{ character, traits, cards }`; localized fields fall back to English. |
| `PATCH /api/characters/:id/cards/:cardId` | Updates `include_in_print` and returns `{ "card": ... }`. |

Character creation returns `{ "character": { "id": "...", ... } }`. The deck page is addressed by `/character/:id`.

## Print behavior

The physical card face is `63mm × 88mm`. The print stylesheet requests A4 portrait paper with 8mm page margins, a centered three-column grid, and 1mm gaps. Only cards whose `include_in_print` value is true are printed. Navigation, character controls, and checkboxes are hidden for print; card colors are preserved and subtle corner marks are added to guide cutting.

Printing currently opens the browser's native print dialog. There is no in-app print preview. Browser print scaling, page breaks, color reproduction, and the final cut size still need to be checked in a browser and with a physical A4 test.

## Review notes and current limitations

- **Character access is link-only.** Creating a character returns its UUID and opens `/character/:id`, but there is no account, character list, search, or recovery flow. Users need to bookmark or otherwise retain the generated URL.
- **Card deletion is API-only.** The server implements `DELETE /api/admin/cards/:id`, but the card editor has no delete action or confirmation flow. Deleting a card cascades to its trait links and all character-deck rows containing it.
- **Trait administration is API-only.** The server exposes trait CRUD endpoints, but the client has no dedicated trait management screen.
- **`is_active` is not used to filter deck creation.** The admin editor describes inactive cards as remaining available to existing decks, but character creation currently selects linked cards without checking `cards.is_active`. An inactive card with a trait link can therefore still enter a newly created deck.
- **Optional-pool choices are not implemented.** The schema stores `grant_type`, but character creation currently includes both `automatic` and `optional_pool` links; players cannot choose from an optional pool.
- **Print is not yet validated end to end.** The card dimensions and print CSS are implemented, but browser print preview and physical output have not been tested.
- **Production hardening remains.** CORS currently uses the Express default (all origins), admin JWTs are stored in browser local storage, and the Neon pool disables certificate verification with `rejectUnauthorized: false`. Before public deployment, configure an origin allowlist, review the provider's recommended TLS verification, use strong secrets, and consider rate limiting and abuse controls for login and public character creation.
- **Database availability is environment-dependent.** Local unit tests do not exercise Neon or PostgreSQL transactions; run a health check and API smoke test against a configured database before release.

## Suggested next steps

1. **Print preview and physical test:** Inspect cards in the browser's print preview, then print an A4 sheet and verify card size, page breaks, crop marks, text readability, color, and blank-box writing space. Based on that test, either tune typography/print CSS or proceed to deployment.
2. **Deploy the MVP:** Configure the API on Railway, the client on Cloudflare Pages, and Neon for PostgreSQL. Set production environment variables, point `VITE_API_URL` to the Railway API, restrict CORS to the deployed client origin, and verify health/login/player flows.
3. **Add character access:** Provide a safe way to find or recover previously created characters, such as a saved-character list or a deliberate local bookmark/history experience. Decide whether characters need accounts, ownership, retention, or privacy controls before exposing this beyond an MVP.
4. **Add a card-delete action:** Expose the existing delete endpoint in the admin UI with a clear confirmation that deletion removes the card from existing decks as well as its links.
5. **Implement optional card selection and active-state behavior:** Decide whether optional-pool links should be chosen by the player and whether inactive cards should be excluded from new characters, then align the query and UI with that behavior.
6. **Import SRD 5.2 JSON:** Add a validated, repeatable importer with clear field mapping, source/provenance tracking, and safeguards against overwriting hand-edited content.
7. **Complete admin content tools:** Add trait management and translation deletion/editing for fields such as `flavor_text`.
8. **Expand verification:** Add API/database integration tests and a browser flow for character creation, language fallback, print selection persistence, and print layout.
