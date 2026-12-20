import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../../utils/api.js';

const languages = [
  ['en', 'English'],
  ['pt_BR', 'Português (Brasil)'],
  ['es', 'Español'],
];

const abilityDefinitions = [
  ['str', 'Strength', 15],
  ['dex', 'Dexterity', 14],
  ['con', 'Constitution', 13],
  ['int', 'Intelligence', 12],
  ['wis', 'Wisdom', 10],
  ['cha', 'Charisma', 8],
];

function TraitSelect({ label, value, traits, loading, onChange }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-slate-700">{label}</span>
      <select
        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition focus:border-[#65a49f] focus:ring-4 focus:ring-[#2f817b]/10"
        disabled={loading}
        onChange={(event) => onChange(event.target.value)}
        required
        value={value}
      >
        <option value="">{loading ? 'Loading options…' : `Choose ${label.toLowerCase()}`}</option>
        {traits.map((trait) => (
          <option key={trait.id} value={trait.id}>
            {trait.title || trait.slug}
          </option>
        ))}
      </select>
    </label>
  );
}

function CharacterBuilder() {
  const navigate = useNavigate();
  const [preferredLanguage, setPreferredLanguage] = useState('en');
  const [traits, setTraits] = useState([]);
  const [loadingTraits, setLoadingTraits] = useState(true);
  const [traitsError, setTraitsError] = useState('');
  const [traitReloadKey, setTraitReloadKey] = useState(0);
  const [name, setName] = useState('');
  const [level, setLevel] = useState(1);
  const [speciesId, setSpeciesId] = useState('');
  const [classId, setClassId] = useState('');
  const [backgroundId, setBackgroundId] = useState('');
  const [spellcastingAbility, setSpellcastingAbility] = useState('');
  const [abilityScores, setAbilityScores] = useState(() => Object.fromEntries(
    abilityDefinitions.map(([ability, , score]) => [ability, score]),
  ));
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadTraits() {
      setLoadingTraits(true);
      setTraitsError('');
      try {
        const response = await apiRequest(
          `/api/traits?lang=${encodeURIComponent(preferredLanguage)}`,
        );
        if (!Array.isArray(response?.traits)) {
          throw new Error('The server returned an invalid trait list');
        }
        if (active) setTraits(response.traits);
      } catch (error) {
        if (active) setTraitsError(error.message);
      } finally {
        if (active) setLoadingTraits(false);
      }
    }

    loadTraits();
    return () => {
      active = false;
    };
  }, [preferredLanguage, traitReloadKey]);

  const traitsByType = useMemo(() => ({
    species: traits.filter((trait) => trait.trait_type === 'species'),
    class: traits.filter((trait) => trait.trait_type === 'class'),
    background: traits.filter((trait) => trait.trait_type === 'background'),
  }), [traits]);

  function updateAbilityScore(ability, value) {
    setAbilityScores((current) => ({
      ...current,
      [ability]: value === '' ? '' : Number(value),
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setSubmitError('');

    try {
      const response = await apiRequest('/api/characters', {
        method: 'POST',
        body: {
          name,
          level: Number(level),
          preferred_language: preferredLanguage,
          spellcasting_ability: spellcastingAbility || null,
          ability_scores: abilityScores,
          trait_ids: [speciesId, classId, backgroundId],
        },
      });

      if (!response?.character?.id) {
        throw new Error('The server did not return the created character ID');
      }

      navigate(`/character/${response.character.id}`);
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-5 pb-16 pt-8 sm:px-8">
      <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-semibold text-slate-400">
          CHARACTER BUILDER <span className="mx-1.5 text-slate-300">/</span> STEP 1 OF 1
        </div>
      </div>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_330px]">
        <section>
          <div className="mb-7">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#28736d]">Start your adventure</p>
            <h1 className="mt-2 text-4xl font-bold tracking-[-0.045em] text-slate-900 sm:text-5xl">
              Build your character
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500">
              Choose your foundations and set your ability scores. Your starting card deck will be assembled automatically.
            </p>
          </div>

          {traitsError && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
              <span>{traitsError}</span>
              <button
                className="font-bold underline"
                onClick={() => setTraitReloadKey((current) => current + 1)}
                type="button"
              >
                Try again
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_32px_-24px_rgba(24,44,55,0.3)] sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Character details</h2>
                  <p className="mt-1 text-xs text-slate-400">Choose the language used for your card text.</p>
                </div>
                <span className="rounded-lg bg-[#edf6f4] px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#28736d]">Required</span>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-slate-700">Character name</span>
                  <input
                    autoComplete="off"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#65a49f] focus:ring-4 focus:ring-[#2f817b]/10"
                    maxLength={80}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="e.g. Rowan Ashford"
                    required
                    value={name}
                  />
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-slate-700">Preferred language</span>
                  <select
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none transition focus:border-[#65a49f] focus:ring-4 focus:ring-[#2f817b]/10"
                    onChange={(event) => setPreferredLanguage(event.target.value)}
                    value={preferredLanguage}
                  >
                    {languages.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-2 block text-sm font-semibold text-slate-700">Level</span>
                  <div className="flex items-center gap-3">
                    <input
                      className="w-24 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none transition focus:border-[#65a49f] focus:ring-4 focus:ring-[#2f817b]/10"
                      max="20"
                      min="1"
                      onChange={(event) => setLevel(event.target.value === '' ? '' : Number(event.target.value))}
                      required
                      type="number"
                      value={level}
                    />
                    <span className="text-xs text-slate-400">Level 1–20</span>
                  </div>
                </label>
              </div>
            </section>

            <section className="mt-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_32px_-24px_rgba(24,44,55,0.3)] sm:p-7">
              <div>
                <h2 className="text-base font-bold text-slate-900">Choose your traits</h2>
                <p className="mt-1 text-xs text-slate-400">Species, class, and background determine your starting cards.</p>
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                <TraitSelect
                  label="Species"
                  loading={loadingTraits}
                  onChange={setSpeciesId}
                  traits={traitsByType.species}
                  value={speciesId}
                />
                <TraitSelect
                  label="Class"
                  loading={loadingTraits}
                  onChange={setClassId}
                  traits={traitsByType.class}
                  value={classId}
                />
                <TraitSelect
                  label="Background"
                  loading={loadingTraits}
                  onChange={setBackgroundId}
                  traits={traitsByType.background}
                  value={backgroundId}
                />
              </div>
            </section>

            <section className="mt-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_32px_-24px_rgba(24,44,55,0.3)] sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Ability scores</h2>
                  <p className="mt-1 text-xs text-slate-400">A standard array is ready for quick testing. You can adjust every score.</p>
                </div>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">Standard array</span>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {abilityDefinitions.map(([ability, label]) => (
                  <label className="rounded-xl border border-slate-200 bg-slate-50/70 p-3" key={ability}>
                    <span className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      {ability}
                      <span className="text-[9px] font-semibold text-slate-400">{label}</span>
                    </span>
                    <input
                      aria-label={label}
                      className="mt-2 w-full bg-transparent text-2xl font-bold tracking-tight text-slate-900 outline-none"
                      max="30"
                      min="1"
                      onChange={(event) => updateAbilityScore(ability, event.target.value)}
                      required
                      type="number"
                      value={abilityScores[ability]}
                    />
                  </label>
                ))}
              </div>

              <label className="mt-5 block max-w-sm">
                <span className="mb-2 block text-sm font-semibold text-slate-700">Spellcasting ability <span className="font-normal text-slate-400">(optional)</span></span>
                <select
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none transition focus:border-[#65a49f] focus:ring-4 focus:ring-[#2f817b]/10"
                  onChange={(event) => setSpellcastingAbility(event.target.value)}
                  value={spellcastingAbility}
                >
                  <option value="">None</option>
                  <option value="int">Intelligence</option>
                  <option value="wis">Wisdom</option>
                  <option value="cha">Charisma</option>
                </select>
              </label>
            </section>

            {submitError && (
              <div className="mt-5 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
                {submitError}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
              <p className="max-w-sm text-xs leading-5 text-slate-400">
                Your character and starting deck are saved together. You can adjust the cards afterward.
              </p>
              <button
                className="inline-flex items-center gap-2 rounded-xl bg-[#1f6b66] px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#185a56] disabled:cursor-not-allowed disabled:opacity-50"
                disabled={submitting || loadingTraits || Boolean(traitsError)}
                type="submit"
              >
                {submitting ? 'Creating character…' : 'Create character'}
                {!submitting && <span aria-hidden="true">→</span>}
              </button>
            </div>
          </form>
        </section>

        <aside className="h-fit rounded-2xl border border-[#d6e8e5] bg-[#edf6f4] p-5 sm:p-6 xl:sticky xl:top-8">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#28736d] shadow-sm">✦</span>
          <h2 className="mt-4 text-sm font-bold text-slate-800">Your deck, ready to go</h2>
          <p className="mt-2 text-xs leading-5 text-slate-500">
            Cards for your chosen traits are assembled automatically and displayed in your preferred language.
          </p>
          <div className="mt-5 space-y-3 border-t border-[#d3e6e2] pt-4">
            {[
              ['01', 'Choose your foundations'],
              ['02', 'Set your ability scores'],
              ['03', 'Review your starting deck'],
            ].map(([step, label]) => (
              <div className="flex items-center gap-3" key={step}>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[10px] font-bold text-[#28736d]">{step}</span>
                <span className="text-xs font-medium text-slate-600">{label}</span>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </main>
  );
}

export default CharacterBuilder;
