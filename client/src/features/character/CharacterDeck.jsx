import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../../utils/api.js';
import {
  getAbilityModifier,
  getProficiencyBonus,
  resolveCardMechanics,
} from '../../utils/card_math.js';

const languages = [
  ['en', 'English'],
  ['pt_BR', 'Português'],
  ['es', 'Español'],
];

const abilities = [
  ['str', 'STR'],
  ['dex', 'DEX'],
  ['con', 'CON'],
  ['int', 'INT'],
  ['wis', 'WIS'],
  ['cha', 'CHA'],
];

const mechanicLabels = {
  toHit: 'To hit',
  damage: 'Damage',
  range: 'Range',
  weaponMastery: 'Weapon mastery',
  saveDc: 'Save DC',
  uses: 'Uses',
  castingTime: 'Casting time',
  level: 'Spell level',
};

function signed(value) {
  if (!Number.isFinite(value)) return '—';
  return value >= 0 ? `+${value}` : String(value);
}

function traitTitle(trait) {
  return trait.title || trait.slug || trait.trait_type;
}

function cardAccent(cardType) {
  if (cardType === 'spell') return 'border-t-violet-400';
  if (cardType === 'weapon' || cardType === 'attack') return 'border-t-amber-400';
  if (cardType === 'feature') return 'border-t-blue-400';
  return 'border-t-[#4c938b]';
}

function CharacterDeck() {
  const { id } = useParams();
  const [language, setLanguage] = useState('en');
  const [mode, setMode] = useState('calculated');
  const [deck, setDeck] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [updatingCards, setUpdatingCards] = useState(() => new Set());
  const [cardError, setCardError] = useState('');
  const [printMessage, setPrintMessage] = useState('');
  const languageManuallyChanged = useRef(false);

  useEffect(() => {
    let active = true;

    async function loadDeck() {
      setLoading(true);
      setError('');

      try {
        const response = await apiRequest(
          `/api/characters/${encodeURIComponent(id)}/deck?lang=${encodeURIComponent(language)}`,
        );
        if (
          !response?.character
          || !Array.isArray(response.traits)
          || !Array.isArray(response.cards)
        ) {
          throw new Error('The server returned an invalid character deck');
        }

        if (active) {
          setDeck(response);
          const preferredLanguage = response.character.preferred_language;
          if (
            !languageManuallyChanged.current
            && languages.some(([code]) => code === preferredLanguage)
            && preferredLanguage !== language
          ) {
            setLanguage(preferredLanguage);
          }
        }
      } catch (requestError) {
        if (active) setError(requestError.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDeck();
    return () => {
      active = false;
    };
  }, [id, language, reloadKey]);

  const cards = deck?.cards || [];
  const selectedCount = cards.filter((card) => card.include_in_print).length;
  const proficiencyBonus = deck?.character
    ? getProficiencyBonus(deck.character.level)
    : null;

  const traitSummary = useMemo(
    () => (deck?.traits || []).map((trait) => traitTitle(trait)),
    [deck?.traits],
  );

  async function toggleCard(card, includeInPrint) {
    setCardError('');
    setUpdatingCards((current) => new Set(current).add(card.card_id));

    try {
      const response = await apiRequest(
        `/api/characters/${encodeURIComponent(id)}/cards/${encodeURIComponent(card.card_id)}`,
        {
          method: 'PATCH',
          body: { include_in_print: includeInPrint },
        },
      );

      if (!response?.card || response.card.card_id !== card.card_id) {
        throw new Error('The server returned an invalid card update');
      }

      setDeck((current) => ({
        ...current,
        cards: current.cards.map((currentCard) => (
          currentCard.card_id === response.card.card_id
            ? {
              ...currentCard,
              include_in_print: response.card.include_in_print,
              custom_overrides: response.card.custom_overrides,
            }
            : currentCard
        )),
      }));
    } catch (requestError) {
      setCardError(requestError.message);
    } finally {
      setUpdatingCards((current) => {
        const next = new Set(current);
        next.delete(card.card_id);
        return next;
      });
    }
  }

  function handlePrint() {
    setPrintMessage('Printing will be available in the next step.');
  }

  if (loading && !deck) {
    return (
      <main className="mx-auto max-w-7xl px-5 py-16 text-center sm:px-8">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-slate-200 border-t-[#28736d]" />
        <p className="mt-4 text-sm font-medium text-slate-500">Gathering your character’s cards…</p>
      </main>
    );
  }

  if (error && !deck) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-20 text-center sm:px-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-rose-600">Could not load deck</p>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">{error}</h1>
        <div className="mt-6 flex justify-center gap-3">
          <button
            className="rounded-xl bg-[#1f6b66] px-4 py-2.5 text-sm font-bold text-white"
            onClick={() => setReloadKey((current) => current + 1)}
            type="button"
          >
            Try again
          </button>
          <Link className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600" to="/">
            Back to builder
          </Link>
        </div>
      </main>
    );
  }

  if (!deck) return null;

  return (
    <main className="mx-auto max-w-7xl px-5 pb-16 pt-8 sm:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link className="text-xs font-semibold text-slate-400 transition hover:text-[#216661]" to="/">
          ← Create another character
        </Link>
        <Link
          className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-400 transition hover:bg-white hover:text-[#216661]"
          to="/admin/cards"
        >
          Admin access
          <span aria-hidden="true" className="ml-1">↗</span>
        </Link>
      </div>

      <section className="overflow-hidden rounded-[26px] border border-slate-200/80 bg-white shadow-[0_12px_42px_-30px_rgba(24,44,55,0.38)]">
        <div className="relative overflow-hidden bg-[#1d5e5a] px-5 py-7 text-white sm:px-8 sm:py-9">
          <div className="absolute -right-10 -top-32 h-72 w-72 rounded-full border border-white/10" />
          <div className="absolute right-16 -top-20 h-52 w-52 rounded-full border border-white/10" />
          <div className="relative flex flex-wrap items-start justify-between gap-6">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-teal-100/70">Character deck</p>
              <h1 className="mt-2 text-3xl font-bold tracking-[-0.04em] sm:text-4xl">{deck.character.name}</h1>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-teal-50/80">
                <span className="rounded-full bg-white/10 px-2.5 py-1">Level {deck.character.level}</span>
                {traitSummary.map((trait, index) => (
                  <span className="rounded-full border border-white/15 px-2.5 py-1" key={`${trait}-${index}`}>{trait}</span>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur">
              <p className="text-[10px] font-bold uppercase tracking-wider text-teal-50/65">Proficiency bonus</p>
              <p className="mt-1 text-2xl font-bold">{signed(proficiencyBonus)}</p>
            </div>
          </div>
          <div className="relative mt-7 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {abilities.map(([ability, label]) => {
              const score = deck.character.ability_scores?.[ability];
              const modifier = Number.isFinite(score) ? getAbilityModifier(score) : null;
              return (
                <div className="rounded-xl border border-white/10 bg-white/[0.07] px-3 py-2.5" key={ability}>
                  <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-teal-50/65">
                    <span>{label}</span>
                    <span>{score ?? '—'}</span>
                  </div>
                  <p className="mt-1 text-lg font-bold">{signed(modifier)}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-4 border-b border-slate-100 bg-[#fbfcfd] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              Language
              <select
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#65a49f]"
                onChange={(event) => {
                  languageManuallyChanged.current = true;
                  setLanguage(event.target.value);
                }}
                value={language}
              >
                {languages.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
              </select>
            </label>

            <div aria-label="Calculation mode" className="inline-flex rounded-lg border border-slate-200 bg-white p-1" role="group">
              <button
                aria-pressed={mode === 'calculated'}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                  mode === 'calculated' ? 'bg-[#eaf4f1] text-[#216661]' : 'text-slate-500 hover:text-slate-800'
                }`}
                onClick={() => setMode('calculated')}
                type="button"
              >
                Calculated Values
              </button>
              <button
                aria-pressed={mode === 'blank'}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                  mode === 'blank' ? 'bg-[#eaf4f1] text-[#216661]' : 'text-slate-500 hover:text-slate-800'
                }`}
                onClick={() => setMode('blank')}
                type="button"
              >
                Blank Boxes for Pencil
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
            <span className="text-xs font-semibold text-slate-500">
              <span className="text-slate-800">{selectedCount}</span> of {cards.length} selected for print
            </span>
            <button
              className="rounded-xl bg-[#1f6b66] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#185a56] disabled:cursor-not-allowed disabled:opacity-50"
              disabled={selectedCount === 0}
              onClick={handlePrint}
              type="button"
            >
              Print Selected Cards
            </button>
          </div>
        </div>

        {(error || cardError || printMessage) && (
          <div className="mx-5 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-xs text-amber-800 sm:mx-8">
            <span role={cardError || error ? 'alert' : 'status'}>{cardError || error || printMessage}</span>
            {printMessage && (
              <button className="font-bold underline" onClick={() => setPrintMessage('')} type="button">Dismiss</button>
            )}
          </div>
        )}

        {loading && (
          <p className="mx-5 mt-4 text-xs font-medium text-slate-400 sm:mx-8">Updating card language…</p>
        )}

        {cards.length === 0 ? (
          <div className="px-5 py-16 text-center sm:px-8">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-xl text-slate-400">◇</span>
            <h2 className="mt-4 text-base font-bold text-slate-800">No cards in this deck yet</h2>
            <p className="mt-1 text-sm text-slate-400">Try another class or trait combination in the builder.</p>
            <Link className="mt-4 inline-flex text-sm font-bold text-[#216661] hover:underline" to="/">Back to builder</Link>
          </div>
        ) : (
          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-8 lg:grid-cols-3">
            {cards.map((card) => {
              const mechanics = resolveCardMechanics(card, deck.character, mode);
              const resolvedFields = Object.entries(mechanics)
                .filter(([, value]) => value !== null && value !== undefined && value !== '');

              return (
                <article
                  className={`flex min-h-[300px] flex-col overflow-hidden rounded-2xl border border-slate-200 border-t-[3px] bg-white shadow-[0_8px_24px_-22px_rgba(24,44,55,0.35)] ${cardAccent(card.card_type)}`}
                  key={card.card_id}
                >
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-slate-100 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-slate-500">
                            {card.card_type}
                          </span>
                          <span className="rounded-full bg-[#edf6f4] px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-[#28736d]">
                            {String(card.action_economy || '').replaceAll('_', ' ')}
                          </span>
                        </div>
                        <h2 className="mt-3 text-xl font-bold tracking-[-0.025em] text-slate-900">
                          {card.title || card.slug}
                        </h2>
                      </div>
                      <label className="flex shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-2 text-[10px] font-semibold text-slate-500">
                        <input
                          aria-label={`Include ${card.title || card.slug} in print`}
                          checked={Boolean(card.include_in_print)}
                          className="h-4 w-4 accent-[#28736d]"
                          disabled={updatingCards.has(card.card_id)}
                          onChange={(event) => toggleCard(card, event.target.checked)}
                          type="checkbox"
                        />
                        Print
                      </label>
                    </div>

                    {card.short_summary && (
                      <p className="mt-3 text-sm leading-6 text-slate-500">{card.short_summary}</p>
                    )}

                    {resolvedFields.length > 0 && (
                      <dl className="mt-5 grid grid-cols-2 gap-x-3 gap-y-3 rounded-xl bg-[#f7f9fa] p-3.5">
                        {resolvedFields.map(([key, value]) => (
                          <div className={key === 'damage' || key === 'range' ? 'col-span-2' : ''} key={key}>
                            <dt className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">
                              {mechanicLabels[key] || key}
                            </dt>
                            <dd className="mt-0.5 break-words text-xs font-semibold text-slate-700">{value}</dd>
                          </div>
                        ))}
                      </dl>
                    )}

                    {card.full_rules && (
                      <details className="mt-4 border-t border-slate-100 pt-3">
                        <summary className="cursor-pointer text-xs font-bold text-[#28736d]">Full rules</summary>
                        <p className="mt-2 whitespace-pre-line text-xs leading-5 text-slate-500">{card.full_rules}</p>
                      </details>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3">
                    <span className="font-mono text-[10px] text-slate-400">{card.slug}</span>
                    {updatingCards.has(card.card_id) && <span className="text-[10px] font-semibold text-[#28736d]">Saving…</span>}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

export default CharacterDeck;
