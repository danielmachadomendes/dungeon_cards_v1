import { useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../../utils/api.js';

const languages = [
  ['en', 'English'],
  ['pt_BR', 'Português'],
  ['es', 'Español'],
];

const cardTypes = ['action', 'attack', 'weapon', 'spell', 'feature'];
const actionEconomies = ['action', 'bonus_action', 'reaction', 'movement', 'passive'];
const translationFields = ['title', 'short_summary', 'full_rules'];
const defaultSource = 'D&D 5e (2024 revision / SRD 5.2)';

function cardForm(card) {
  return {
    slug: card?.slug || '',
    card_type: card?.card_type || 'action',
    action_economy: card?.action_economy || 'action',
    source: card?.source || defaultSource,
    is_active: card?.is_active ?? true,
  };
}

function translationForm(card) {
  return Object.fromEntries(languages.map(([languageCode]) => [
    languageCode,
    Object.fromEntries(translationFields.map((field) => [
      field,
      card?.translations?.[languageCode]?.[field] || '',
    ])),
  ]));
}

function traitTitle(trait) {
  return trait.translations?.en?.title
    || Object.values(trait.translations || {}).find((fields) => fields.title)?.title
    || trait.slug;
}

function CardEditorDrawer({ card, onClose, onSaved }) {
  const [record, setRecord] = useState(card);
  const [form, setForm] = useState(() => cardForm(card));
  const [mechanicsText, setMechanicsText] = useState(() => JSON.stringify(
    card?.mechanics_payload || { range: 'Self', trigger: null, uses: null },
    null,
    2,
  ));
  const [translations, setTranslations] = useState(() => translationForm(card));
  const [activeTab, setActiveTab] = useState('mechanics');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [savedMessage, setSavedMessage] = useState('');
  const [traits, setTraits] = useState([]);
  const [links, setLinks] = useState([]);
  const [linkLoading, setLinkLoading] = useState(false);
  const [linkError, setLinkError] = useState('');
  const [selectedTraitId, setSelectedTraitId] = useState('');
  const [unlockLevel, setUnlockLevel] = useState('1');
  const [grantType, setGrantType] = useState('automatic');
  const [linkSaving, setLinkSaving] = useState(false);

  const recordId = record?.id;

  useEffect(() => {
    setRecord(card);
    setForm(cardForm(card));
    setMechanicsText(JSON.stringify(
      card?.mechanics_payload || { range: 'Self', trigger: null, uses: null },
      null,
      2,
    ));
    setTranslations(translationForm(card));
    setActiveTab('mechanics');
    setSaveError('');
    setSavedMessage('');
  }, [card?.id]);

  useEffect(() => {
    let cancelled = false;

    async function loadLinkData() {
      setLinkLoading(true);
      setLinkError('');

      try {
        const [traitResponse, linkResponse] = await Promise.all([
          apiRequest('/api/admin/traits'),
          recordId
            ? apiRequest(`/api/admin/links?card_id=${encodeURIComponent(recordId)}`)
            : Promise.resolve({ links: [] }),
        ]);

        if (!cancelled) {
          setTraits(Array.isArray(traitResponse?.traits) ? traitResponse.traits : []);
          setLinks(Array.isArray(linkResponse?.links) ? linkResponse.links : []);
        }
      } catch (error) {
        if (!cancelled) setLinkError(error.message);
      } finally {
        if (!cancelled) setLinkLoading(false);
      }
    }

    loadLinkData();
    return () => {
      cancelled = true;
    };
  }, [recordId]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const mechanics = useMemo(() => {
    try {
      const parsed = JSON.parse(mechanicsText);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { value: null, error: 'Mechanics payload must be a JSON object.' };
      }
      return { value: parsed, error: '' };
    } catch (error) {
      return { value: null, error: `Invalid JSON: ${error.message}` };
    }
  }, [mechanicsText]);

  const invalidSummaries = languages
    .filter(([languageCode]) => translations[languageCode].short_summary.length >= 180)
    .map(([, label]) => label);

  function updateForm(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setSaveError('');
    setSavedMessage('');
  }

  function updateTranslation(languageCode, field, value) {
    setTranslations((current) => ({
      ...current,
      [languageCode]: { ...current[languageCode], [field]: value },
    }));
    setSaveError('');
    setSavedMessage('');
  }

  function makeTranslationRows(cardId) {
    return languages.flatMap(([languageCode]) => translationFields
      .filter((field) => translations[languageCode][field].trim())
      .map((field) => ({
        entity_table: 'cards',
        entity_id: cardId,
        field_name: field,
        language_code: languageCode,
        translated_value: translations[languageCode][field].trim(),
      })));
  }

  async function handleSave(event) {
    event.preventDefault();
    if (!mechanics.value || invalidSummaries.length > 0) return;
    if (!form.slug.trim() || !form.source.trim()) {
      setActiveTab('mechanics');
      setSaveError('Slug and source are required.');
      return;
    }

    setSaving(true);
    setSaveError('');
    setSavedMessage('');
    let savedCard = record;
    let cardSaved = false;

    try {
      const body = { ...form, mechanics_payload: mechanics.value };
      const response = recordId
        ? await apiRequest(`/api/admin/cards/${encodeURIComponent(recordId)}`, {
          method: 'PUT',
          body,
        })
        : await apiRequest('/api/admin/cards', { method: 'POST', body });
      savedCard = response.card;
      cardSaved = true;
      setRecord(savedCard);

      const translationRows = makeTranslationRows(savedCard.id);
      if (translationRows.length > 0) {
        await apiRequest('/api/admin/translations', {
          method: 'PUT',
          body: { translations: translationRows },
        });
      }

      const freshResponse = await apiRequest(`/api/admin/cards/${encodeURIComponent(savedCard.id)}`);
      savedCard = freshResponse.card;
      setRecord(savedCard);
      onSaved(savedCard);
      setSavedMessage('Card saved successfully.');
    } catch (error) {
      if (cardSaved) {
        setRecord(savedCard);
        setSaveError(`The card was saved, but a follow-up request failed: ${error.message}`);
      } else {
        setSaveError(error.message);
      }
    } finally {
      setSaving(false);
    }
  }

  async function refreshLinks() {
    if (!recordId) return;
    const response = await apiRequest(`/api/admin/links?card_id=${encodeURIComponent(recordId)}`);
    setLinks(Array.isArray(response?.links) ? response.links : []);
  }

  async function handleAddLink() {
    if (!recordId || !selectedTraitId) return;
    const parsedUnlockLevel = Number(unlockLevel);
    if (!Number.isInteger(parsedUnlockLevel) || parsedUnlockLevel < 1) {
      setLinkError('Unlock level must be a positive integer.');
      return;
    }
    setLinkSaving(true);
    setLinkError('');

    try {
      await apiRequest('/api/admin/links', {
        method: 'POST',
        body: {
          trait_id: selectedTraitId,
          card_id: recordId,
          unlock_level: parsedUnlockLevel,
          grant_type: grantType,
        },
      });
      setSelectedTraitId('');
      await refreshLinks();
    } catch (error) {
      setLinkError(error.message);
    } finally {
      setLinkSaving(false);
    }
  }

  async function handleDeleteLink(linkId) {
    setLinkError('');
    try {
      await apiRequest(`/api/admin/links/${encodeURIComponent(linkId)}`, { method: 'DELETE' });
      await refreshLinks();
    } catch (error) {
      setLinkError(error.message);
    }
  }

  const linkedTraitIds = new Set(links.map((link) => link.trait_id));
  const availableTraits = traits.filter((trait) => !linkedTraitIds.has(trait.id));
  const title = record ? `Edit ${record.slug}` : 'Create a card';
  const tabs = [
    ['mechanics', 'Mechanics'],
    ['translations', 'Translations'],
    ['links', 'Links'],
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        aria-label="Close card editor"
        className="absolute inset-0 cursor-default bg-slate-950/35 backdrop-blur-[2px]"
        onClick={onClose}
        type="button"
      />
      <section
        aria-labelledby="card-editor-title"
        aria-modal="true"
        className="drawer-scroll relative flex h-full w-full max-w-[760px] flex-col overflow-y-auto bg-[#fbfcfd] shadow-2xl"
        role="dialog"
      >
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 px-5 py-5 backdrop-blur sm:px-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#28736d]">Card library</p>
              <h2 className="mt-1.5 text-2xl font-bold tracking-[-0.035em] text-slate-900" id="card-editor-title">{title}</h2>
              <p className="mt-1 text-sm text-slate-500">{record ? 'Update mechanics, translations, or trait links.' : 'Add a card to the shared catalog.'}</p>
            </div>
            <button
              aria-label="Close editor"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              onClick={onClose}
              type="button"
            >
              ×
            </button>
          </div>
          <div aria-label="Card editor sections" className="mt-5 flex gap-1 border-b border-slate-100" role="tablist">
            {tabs.map(([id, label]) => (
              <button
                aria-selected={activeTab === id}
                className={`relative px-3 py-2.5 text-sm font-semibold transition ${
                  activeTab === id
                    ? 'text-[#216661] after:absolute after:inset-x-3 after:bottom-[-1px] after:h-0.5 after:rounded-full after:bg-[#2e827b]'
                    : 'text-slate-400 hover:text-slate-700'
                }`}
                key={id}
                onClick={() => setActiveTab(id)}
                role="tab"
                type="button"
              >
                {label}
                {id === 'links' && recordId && (
                  <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">{links.length}</span>
                )}
              </button>
            ))}
          </div>
        </header>

        <form className="flex flex-1 flex-col" onSubmit={handleSave}>
          <div className="flex-1 px-5 py-6 sm:px-8">
            {activeTab === 'mechanics' && (
              <div className="space-y-6">
                <section>
                  <div className="mb-4">
                    <h3 className="text-sm font-bold text-slate-800">Card details</h3>
                    <p className="mt-1 text-xs text-slate-400">The identity and display behavior for this card.</p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block sm:col-span-2">
                      <span className="mb-1.5 block text-xs font-bold text-slate-600">Slug</span>
                      <input
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm outline-none focus:border-[#65a49f] focus:ring-4 focus:ring-[#2f817b]/10"
                        onChange={(event) => updateForm('slug', event.target.value)}
                        placeholder="e.g. magic-missile"
                        required
                        value={form.slug}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-bold text-slate-600">Card type</span>
                      <select
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#65a49f]"
                        onChange={(event) => updateForm('card_type', event.target.value)}
                        value={form.card_type}
                      >
                        {cardTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-bold text-slate-600">Action economy</span>
                      <select
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#65a49f]"
                        onChange={(event) => updateForm('action_economy', event.target.value)}
                        value={form.action_economy}
                      >
                        {actionEconomies.map((economy) => <option key={economy} value={economy}>{economy.replaceAll('_', ' ')}</option>)}
                      </select>
                    </label>
                    <label className="block sm:col-span-2">
                      <span className="mb-1.5 block text-xs font-bold text-slate-600">Source</span>
                      <input
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#65a49f] focus:ring-4 focus:ring-[#2f817b]/10"
                        onChange={(event) => updateForm('source', event.target.value)}
                        required
                        value={form.source}
                      />
                    </label>
                  </div>
                  <label className="mt-4 flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
                    <span>
                      <span className="block text-sm font-semibold text-slate-700">Active in the catalog</span>
                      <span className="mt-0.5 block text-xs text-slate-400">Inactive cards stay available to existing character decks.</span>
                    </span>
                    <input
                      checked={form.is_active}
                      className="h-4 w-4 accent-[#28736d]"
                      onChange={(event) => updateForm('is_active', event.target.checked)}
                      type="checkbox"
                    />
                  </label>
                </section>

                <section>
                  <div className="mb-3 flex items-end justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-800">Mechanics payload</h3>
                      <p className="mt-1 text-xs text-slate-400">Valid JSON object stored as card mechanics.</p>
                    </div>
                    <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[10px] text-slate-500">JSONB</span>
                  </div>
                  <textarea
                    className={`min-h-[255px] w-full resize-y rounded-xl border bg-[#111c25] px-4 py-4 font-mono text-[13px] leading-6 text-[#d7e6df] outline-none transition focus:ring-4 ${
                      mechanics.error
                        ? 'border-rose-400 focus:ring-rose-100'
                        : 'border-slate-700 focus:border-[#4a9690] focus:ring-[#2f817b]/10'
                    }`}
                    onChange={(event) => {
                      setMechanicsText(event.target.value);
                      setSaveError('');
                    }}
                    spellCheck="false"
                    value={mechanicsText}
                  />
                  {mechanics.error ? (
                    <p className="mt-2 text-xs font-medium text-rose-600" role="alert">{mechanics.error}</p>
                  ) : (
                    <p className="mt-2 text-xs font-medium text-emerald-700">Valid JSON object</p>
                  )}
                </section>
              </div>
            )}

            {activeTab === 'translations' && (
              <section>
                <div className="mb-5">
                  <h3 className="text-sm font-bold text-slate-800">Card translations</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-400">
                    Add a title, short summary, and full rules in each language. Blank fields are skipped when saving.
                  </p>
                </div>
                <div className="grid gap-4 xl:grid-cols-3">
                  {languages.map(([languageCode, languageName]) => (
                    <div className="rounded-2xl border border-slate-200 bg-white p-4" key={languageCode}>
                      <div className="mb-4 flex items-center justify-between">
                        <h4 className="text-sm font-bold text-slate-800">{languageName}</h4>
                        <span className="rounded-md bg-slate-100 px-1.5 py-1 font-mono text-[10px] font-bold text-slate-500">{languageCode}</span>
                      </div>

                      <label className="mb-4 block">
                        <span className="mb-1.5 block text-[11px] font-bold text-slate-500">Title</span>
                        <input
                          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#65a49f]"
                          onChange={(event) => updateTranslation(languageCode, 'title', event.target.value)}
                          placeholder="Card title"
                          value={translations[languageCode].title}
                        />
                      </label>

                      <label className="mb-4 block">
                        <span className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-bold text-slate-500">
                          Short summary
                          <span className={`font-mono font-semibold ${
                            translations[languageCode].short_summary.length >= 180 ? 'text-rose-600' : 'text-slate-400'
                          }`}>
                            {translations[languageCode].short_summary.length}/179
                          </span>
                        </span>
                        <textarea
                          className={`min-h-[92px] w-full resize-y rounded-lg border px-3 py-2 text-sm leading-5 outline-none focus:ring-2 ${
                            translations[languageCode].short_summary.length >= 180
                              ? 'border-rose-300 focus:ring-rose-100'
                              : 'border-slate-200 focus:border-[#65a49f] focus:ring-[#2f817b]/10'
                          }`}
                          onChange={(event) => updateTranslation(languageCode, 'short_summary', event.target.value)}
                          placeholder="Concise rules for the printed card"
                          value={translations[languageCode].short_summary}
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1.5 block text-[11px] font-bold text-slate-500">Full rules</span>
                        <textarea
                          className="min-h-[132px] w-full resize-y rounded-lg border border-slate-200 px-3 py-2 text-sm leading-5 outline-none focus:border-[#65a49f]"
                          onChange={(event) => updateTranslation(languageCode, 'full_rules', event.target.value)}
                          placeholder="Full rules for digital reference"
                          value={translations[languageCode].full_rules}
                        />
                      </label>
                    </div>
                  ))}
                </div>
                {invalidSummaries.length > 0 && (
                  <p className="mt-4 text-xs font-medium text-rose-600" role="alert">
                    Short summaries must be under 180 characters: {invalidSummaries.join(', ')}.
                  </p>
                )}
              </section>
            )}

            {activeTab === 'links' && (
              <section>
                <div className="mb-5">
                  <h3 className="text-sm font-bold text-slate-800">Trait links</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-400">
                    Link this card to traits that grant it to a character’s deck.
                  </p>
                </div>

                {!recordId ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
                    <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#edf6f4] text-lg text-[#28736d]">↗</span>
                    <p className="mt-3 text-sm font-bold text-slate-700">Save this card to add links</p>
                    <p className="mt-1 text-xs text-slate-400">The card needs an ID before it can be connected to traits.</p>
                    <button className="mt-4 text-sm font-bold text-[#216661] hover:underline" onClick={() => setActiveTab('mechanics')} type="button">
                      Go to mechanics
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[1.4fr_0.65fr_1fr_auto] sm:items-end">
                      <label>
                        <span className="mb-1.5 block text-[11px] font-bold text-slate-500">Trait</span>
                        <select
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#65a49f]"
                          onChange={(event) => setSelectedTraitId(event.target.value)}
                          required
                          value={selectedTraitId}
                        >
                          <option value="">Select a trait</option>
                          {availableTraits.map((trait) => (
                            <option key={trait.id} value={trait.id}>{traitTitle(trait)} · {trait.trait_type}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        <span className="mb-1.5 block text-[11px] font-bold text-slate-500">Unlock level</span>
                        <input
                          className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#65a49f]"
                          min="1"
                          onChange={(event) => setUnlockLevel(event.target.value)}
                          type="number"
                          value={unlockLevel}
                        />
                      </label>
                      <label>
                        <span className="mb-1.5 block text-[11px] font-bold text-slate-500">Grant type</span>
                        <select
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#65a49f]"
                          onChange={(event) => setGrantType(event.target.value)}
                          value={grantType}
                        >
                          <option value="automatic">Automatic</option>
                          <option value="optional_pool">Optional pool</option>
                        </select>
                      </label>
                      <button
                        className="rounded-lg bg-[#1f6b66] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#185a56] disabled:cursor-not-allowed disabled:opacity-50"
                        disabled={linkSaving || !selectedTraitId || availableTraits.length === 0}
                        onClick={handleAddLink}
                        type="button"
                      >
                        {linkSaving ? 'Adding…' : 'Add link'}
                      </button>
                    </div>

                    {linkError && (
                      <p className="mt-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{linkError}</p>
                    )}

                    <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Linked traits</h4>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500">{links.length}</span>
                      </div>
                      {linkLoading ? (
                        <p className="px-4 py-8 text-center text-sm text-slate-400">Loading links…</p>
                      ) : links.length === 0 ? (
                        <p className="px-4 py-8 text-center text-sm text-slate-400">No traits are linked to this card yet.</p>
                      ) : (
                        <ul className="divide-y divide-slate-100">
                          {links.map((link) => {
                            const trait = traits.find((item) => item.id === link.trait_id);
                            return (
                              <li className="flex items-center justify-between gap-3 px-4 py-3" key={link.id}>
                                <span className="min-w-0">
                                  <span className="block truncate text-sm font-semibold text-slate-700">{trait ? traitTitle(trait) : link.trait_id}</span>
                                  <span className="mt-0.5 block text-xs text-slate-400">
                                    {trait?.trait_type || 'Trait'} · Level {link.unlock_level} · {link.grant_type.replaceAll('_', ' ')}
                                  </span>
                                </span>
                                <button
                                  aria-label={`Remove ${trait ? traitTitle(trait) : 'trait'} link`}
                                  className="shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold text-rose-600 transition hover:bg-rose-50"
                                  onClick={() => handleDeleteLink(link.id)}
                                  type="button"
                                >
                                  Remove
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </>
                )}
              </section>
            )}
          </div>

          <footer className="sticky bottom-0 border-t border-slate-200 bg-white/95 px-5 py-4 backdrop-blur sm:px-8">
            {saveError && (
              <p className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700" role="alert">{saveError}</p>
            )}
            {savedMessage && (
              <p className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700" role="status">{savedMessage}</p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-400">
                {record ? 'Changes are saved to the shared catalog.' : 'Create the card before adding trait links.'}
              </p>
              <div className="flex gap-2">
                <button
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                  onClick={onClose}
                  type="button"
                >
                  Close
                </button>
                <button
                  className="rounded-xl bg-[#1f6b66] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#185a56] disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={saving || Boolean(mechanics.error) || invalidSummaries.length > 0}
                  type="submit"
                >
                  {saving ? 'Saving…' : record ? 'Save changes' : 'Create card'}
                </button>
              </div>
            </div>
          </footer>
        </form>
      </section>
    </div>
  );
}

export default CardEditorDrawer;
