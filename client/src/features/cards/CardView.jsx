import { useEffect, useState } from 'react';
import { resolveCardMechanics } from '../../utils/card_math.js';

const blankValue = '[  ]';

const cardStyles = {
  weapon: { border: 'border-red-800', header: 'bg-red-800' },
  spell: { border: 'border-indigo-700', header: 'bg-indigo-700' },
  action: { border: 'border-slate-700', header: 'bg-slate-700' },
  feature: { border: 'border-emerald-700', header: 'bg-emerald-700' },
  attack: { border: 'border-amber-700', header: 'bg-amber-700' },
};

const actionEconomyLabels = {
  action: 'Action',
  bonus_action: 'Bonus',
  reaction: 'Reaction',
  movement: 'Move',
  passive: 'Passive',
};

const mechanicDefinitions = [
  ['toHit', 'To Hit'],
  ['damage', 'Damage'],
  ['saveDc', 'Save DC'],
  ['range', 'Range'],
  ['uses', 'Uses'],
  ['weaponMastery', 'Weapon Mastery'],
  ['castingTime', 'Casting Time'],
  ['level', 'Spell Level'],
];

function MechanicValue({ value }) {
  const parts = String(value).split(blankValue);

  return parts.map((part, index) => (
    <span key={`${index}-${part}`}>
      {index > 0 && (
        <span
          aria-label="Blank value"
          className="mx-0.5 inline-block h-[4mm] min-w-[8mm] align-middle rounded-[0.5mm] border border-slate-500 bg-white"
        />
      )}
      {part}
    </span>
  ));
}

function CardView({ card, character, mode }) {
  const [rulesOpen, setRulesOpen] = useState(false);
  const colors = cardStyles[card.card_type] || cardStyles.action;
  const mechanics = resolveCardMechanics(card, character, mode);
  const visibleMechanics = mechanicDefinitions
    .map(([key, label]) => ({ key, label, value: mechanics[key] }))
    .filter(({ value }) => value !== null && value !== undefined && value !== '');
  const actionEconomy = actionEconomyLabels[card.action_economy]
    || String(card.action_economy || '').replaceAll('_', ' ');
  const rulesTitleId = `full-rules-${card.card_id || card.id || card.slug}`;

  useEffect(() => {
    if (!rulesOpen) return undefined;

    function closeOnEscape(event) {
      if (event.key === 'Escape') setRulesOpen(false);
    }

    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [rulesOpen]);

  return (
    <>
      <article
        aria-label={card.title || card.slug}
        className={`print-card relative w-[63mm] h-[88mm] box-border flex flex-col justify-between overflow-hidden rounded-[2.5mm] border-2 bg-white ${colors.border}`}
      >
        <header className={`${colors.header} px-[3mm] py-[2.5mm] text-white`}>
          <div className="flex items-start justify-between gap-1.5">
            <h2 className="line-clamp-2 break-words text-[12pt] font-extrabold leading-[1.1] tracking-tight">
              {card.title || card.slug}
            </h2>
            {actionEconomy && (
              <span className="shrink-0 rounded-full border border-white/35 bg-white/10 px-1.5 py-0.5 text-[6.5pt] font-bold leading-tight">
                {actionEconomy}
              </span>
            )}
          </div>
        </header>

        {visibleMechanics.length > 0 && (
          <dl className="mx-[2mm] mt-[2mm] grid shrink-0 grid-cols-2 gap-x-[2mm] gap-y-[1.2mm] rounded-[1.5mm] border border-slate-200 bg-slate-50 px-[2mm] py-[1.5mm]">
            {visibleMechanics.map(({ key, label, value }) => (
              <div
                className={`min-w-0 ${key === 'damage' || key === 'range' ? 'col-span-2' : ''}`}
                key={key}
              >
                <dt className="text-[6pt] font-bold uppercase leading-tight tracking-[0.08em] text-slate-500">
                  {label}
                </dt>
                <dd className="break-words text-[7.5pt] font-semibold leading-tight text-slate-800">
                  <MechanicValue value={value} />
                </dd>
              </div>
            ))}
          </dl>
        )}

        <div className="flex min-h-0 flex-1 flex-col justify-between gap-[1.5mm] px-[3mm] pb-[2mm] pt-[1.5mm]">
          {card.short_summary ? (
            <p className="line-clamp-5 min-h-0 overflow-hidden whitespace-pre-line break-words text-[9.5pt] leading-[1.2] text-slate-700">
              {card.short_summary}
            </p>
          ) : <span />}

          <footer className="shrink-0 border-t border-slate-200 pt-[1.5mm]">
            <div className="flex min-w-0 items-center justify-between gap-2 text-[6.5pt] text-slate-500">
              <span className="truncate font-bold uppercase tracking-wider">{card.card_type}</span>
              <span className="truncate text-right">{card.source || ''}</span>
            </div>
            {card.full_rules && (
              <button
                className="mt-1 text-[7pt] font-bold text-slate-600 underline decoration-slate-300 underline-offset-2 print:hidden"
                onClick={() => setRulesOpen(true)}
                type="button"
              >
                Full rules
              </button>
            )}
          </footer>
        </div>
      </article>

      {rulesOpen && card.full_rules && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4 print:hidden"
          onClick={() => setRulesOpen(false)}
          role="presentation"
        >
          <section
            aria-labelledby={rulesTitleId}
            aria-modal="true"
            className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Full rules</p>
                <h2 className="mt-2 text-xl font-bold text-slate-900" id={rulesTitleId}>
                  {card.title || card.slug}
                </h2>
              </div>
              <button
                aria-label="Close full rules"
                className="rounded-lg px-3 py-2 text-sm font-bold text-slate-500 hover:bg-slate-100"
                onClick={() => setRulesOpen(false)}
                type="button"
              >
                Close
              </button>
            </div>
            <p className="mt-5 whitespace-pre-line text-sm leading-7 text-slate-700">{card.full_rules}</p>
          </section>
        </div>
      )}
    </>
  );
}

export default CardView;
