import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { useNavigate } from 'react-router-dom';
import CardEditorDrawer from './CardEditorDrawer.jsx';
import { apiRequest } from '../../utils/api.js';

const cardTypes = [
  ['action', 'Action'],
  ['attack', 'Attack'],
  ['weapon', 'Weapon'],
  ['spell', 'Spell'],
  ['feature', 'Feature'],
];

const actionEconomies = [
  ['action', 'Action'],
  ['bonus_action', 'Bonus action'],
  ['reaction', 'Reaction'],
  ['movement', 'Movement'],
  ['passive', 'Passive'],
];

function cardTitle(card) {
  return card.translations?.en?.title
    || Object.values(card.translations || {}).find((fields) => fields.title)?.title
    || card.slug
    || 'Untitled card';
}

function globalCardFilter(row, columnId, filterValue) {
  const search = String(filterValue || '').trim().toLowerCase();
  if (!search) return true;

  const card = row.original;
  const translationText = Object.values(card.translations || {})
    .flatMap((fields) => Object.values(fields || {}))
    .join(' ');
  const haystack = [
    cardTitle(card),
    card.slug,
    card.card_type,
    card.action_economy,
    card.source,
    translationText,
    JSON.stringify(card.mechanics_payload || {}),
  ].join(' ').toLowerCase();

  return haystack.includes(search);
}

function exactFilter(row, columnId, filterValue) {
  return !filterValue || row.getValue(columnId) === filterValue;
}

function SortIndicator({ direction }) {
  return (
    <span className="ml-1.5 inline-flex w-3 justify-center text-[10px] text-[#27746e]">
      {direction === 'asc' ? '↑' : direction === 'desc' ? '↓' : '↕'}
    </span>
  );
}

function CardsPage({ onLogout }) {
  const navigate = useNavigate();
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [globalFilter, setGlobalFilter] = useState('');
  const [columnFilters, setColumnFilters] = useState([]);
  const [sorting, setSorting] = useState([{ id: 'title', desc: false }]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [selectedCard, setSelectedCard] = useState(null);

  const loadCards = useCallback(async () => {
    setLoading(true);
    setLoadError('');

    try {
      const response = await apiRequest('/api/admin/cards');
      if (!Array.isArray(response?.cards)) {
        throw new Error('The server returned an invalid card list');
      }
      setCards(response.cards);
    } catch (error) {
      setLoadError(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCards();
  }, [loadCards]);

  const columns = useMemo(() => [
    {
      id: 'title',
      accessorFn: (card) => cardTitle(card),
      header: 'Card',
      filterFn: exactFilter,
      cell: ({ row }) => (
        <div className="flex min-w-48 items-center gap-3">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
            row.original.card_type === 'spell'
              ? 'bg-violet-50 text-violet-700'
              : row.original.card_type === 'weapon'
                ? 'bg-amber-50 text-amber-700'
                : row.original.card_type === 'feature'
                  ? 'bg-blue-50 text-blue-700'
                  : 'bg-[#edf6f4] text-[#216661]'
          }`}>
            {row.original.card_type === 'spell' ? '✦' : row.original.card_type === 'weapon' ? '⚔' : '◈'}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-bold text-slate-800">{cardTitle(row.original)}</span>
            <span className="mt-0.5 block truncate font-mono text-[11px] text-slate-400">{row.original.slug}</span>
          </span>
        </div>
      ),
    },
    {
      accessorKey: 'card_type',
      header: 'Type',
      filterFn: exactFilter,
      cell: ({ getValue }) => (
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-slate-600">
          {getValue()}
        </span>
      ),
    },
    {
      accessorKey: 'action_economy',
      header: 'Action economy',
      filterFn: exactFilter,
      cell: ({ getValue }) => (
        <span className="text-sm font-medium text-slate-600">
          {String(getValue()).replaceAll('_', ' ')}
        </span>
      ),
    },
    {
      id: 'traits',
      accessorFn: (card) => card.trait_ids?.length || 0,
      header: 'Linked traits',
      cell: ({ getValue }) => (
        <span className="inline-flex min-w-8 justify-center rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold text-slate-600">
          {getValue()}
        </span>
      ),
    },
    {
      accessorKey: 'is_active',
      header: 'Status',
      cell: ({ getValue }) => (
        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${getValue() ? 'text-emerald-700' : 'text-slate-400'}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${getValue() ? 'bg-emerald-500' : 'bg-slate-300'}`} />
          {getValue() ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      id: 'updated',
      accessorFn: (card) => card.created_at,
      header: 'Added',
      cell: ({ getValue }) => (
        <span className="text-xs text-slate-400">
          {getValue() ? new Date(getValue()).toLocaleDateString() : '—'}
        </span>
      ),
    },
  ], []);

  const table = useReactTable({
    data: cards,
    columns,
    state: { globalFilter, columnFilters, sorting },
    onGlobalFilterChange: setGlobalFilter,
    onColumnFiltersChange: setColumnFilters,
    onSortingChange: setSorting,
    globalFilterFn: globalCardFilter,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  });

  const activeCount = cards.filter((card) => card.is_active).length;
  const translatedCount = cards.filter((card) => Object.keys(card.translations || {}).length > 1).length;

  function openNewCard() {
    setSelectedCard(null);
    setEditorOpen(true);
  }

  function openCard(card) {
    setSelectedCard(card);
    setEditorOpen(true);
  }

  function handleSaved(card) {
    setCards((current) => {
      const exists = current.some((item) => item.id === card.id);
      return exists
        ? current.map((item) => (item.id === card.id ? card : item))
        : [card, ...current];
    });
    setSelectedCard(card);
  }

  function closeEditor() {
    setEditorOpen(false);
    setSelectedCard(null);
    loadCards();
  }

  function handleLogout() {
    onLogout();
    navigate('/admin/login', { replace: true });
  }

  return (
    <main className="mx-auto max-w-7xl px-5 pb-16 pt-9 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.17em] text-slate-400">
            <span>Admin</span>
            <span className="text-slate-300">/</span>
            <span className="text-[#28736d]">Cards</span>
          </div>
          <h1 className="text-3xl font-bold tracking-[-0.04em] text-slate-900 sm:text-[38px]">Card library</h1>
          <p className="mt-2 text-sm text-slate-500">Build and maintain the cards available to every character deck.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
            onClick={handleLogout}
            type="button"
          >
            Sign out
          </button>
          <button
            className="inline-flex items-center gap-2 rounded-xl bg-[#1f6b66] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#185a56]"
            onClick={openNewCard}
            type="button"
          >
            <span className="text-lg leading-none">+</span>
            New Card
          </button>
        </div>
      </div>

      <section className="mt-8 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Total cards</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{cards.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Active</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#28736d]">{activeCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Multi-language</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{translatedCount}</p>
        </div>
      </section>

      <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_32px_-24px_rgba(24,44,55,0.3)]">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <label className="relative block w-full sm:max-w-xs">
            <svg className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <circle cx="10.8" cy="10.8" r="6.8" />
              <path d="m16 16 4.5 4.5" strokeLinecap="round" />
            </svg>
            <input
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#65a49f] focus:bg-white focus:ring-4 focus:ring-[#2f817b]/10"
              onChange={(event) => table.setGlobalFilter(event.target.value)}
              placeholder="Search cards, rules, translations…"
              value={globalFilter}
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by card type"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-600 outline-none focus:border-[#65a49f]"
              onChange={(event) => table.getColumn('card_type')?.setFilterValue(event.target.value || undefined)}
              value={table.getColumn('card_type')?.getFilterValue() || ''}
            >
              <option value="">All types</option>
              {cardTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <select
              aria-label="Filter by action economy"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-600 outline-none focus:border-[#65a49f]"
              onChange={(event) => table.getColumn('action_economy')?.setFilterValue(event.target.value || undefined)}
              value={table.getColumn('action_economy')?.getFilterValue() || ''}
            >
              <option value="">All action economies</option>
              {actionEconomies.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <button
              aria-label="Refresh cards"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-800 disabled:opacity-50"
              disabled={loading}
              onClick={loadCards}
              type="button"
            >
              <span className={loading ? 'animate-spin' : ''}>↻</span>
            </button>
          </div>
        </div>

        {loadError && (
          <div role="alert" className="m-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <span>{loadError}</span>
            <button className="font-bold underline" onClick={loadCards} type="button">Try again</button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[790px] border-collapse text-left">
            <thead className="bg-slate-50/80">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th
                      className="px-5 py-3.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400"
                      key={header.id}
                      scope="col"
                    >
                      {header.isPlaceholder ? null : (
                        <button
                          className={`inline-flex items-center ${header.column.getCanSort() ? 'cursor-pointer transition hover:text-slate-700' : ''}`}
                          onClick={header.column.getToggleSortingHandler()}
                          type="button"
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {header.column.getCanSort() && <SortIndicator direction={header.column.getIsSorted()} />}
                        </button>
                      )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td className="px-5 py-16 text-center text-sm text-slate-400" colSpan={columns.length}>Loading card library…</td></tr>
              ) : table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td className="px-5 py-16 text-center" colSpan={columns.length}>
                    <p className="font-semibold text-slate-700">{cards.length ? 'No cards match those filters' : 'Your card library is empty'}</p>
                    <p className="mt-1 text-sm text-slate-400">Try another search or add your first card.</p>
                    {!cards.length && (
                      <button className="mt-4 text-sm font-bold text-[#216661] hover:underline" onClick={openNewCard} type="button">
                        Create a card
                      </button>
                    )}
                  </td>
                </tr>
              ) : table.getRowModel().rows.map((row) => (
                <tr
                  aria-label={`Edit ${cardTitle(row.original)}`}
                  className="cursor-pointer transition hover:bg-[#f8fbfa]"
                  key={row.id}
                  onClick={() => openCard(row.original)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      openCard(row.original);
                    }
                  }}
                  tabIndex={0}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td className="px-5 py-4" key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-400">
            Showing <span className="font-semibold text-slate-600">{table.getFilteredRowModel().rows.length}</span> of {cards.length} cards
          </p>
          <div className="flex items-center justify-between gap-3 sm:justify-end">
            <label className="flex items-center gap-2 text-xs text-slate-400">
              Rows
              <select
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-600"
                onChange={(event) => table.setPageSize(Number(event.target.value))}
                value={table.getState().pagination.pageSize}
              >
                {[10, 20, 50].map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
            <span className="text-xs font-medium text-slate-500">
              Page {table.getState().pagination.pageIndex + 1} of {Math.max(table.getPageCount(), 1)}
            </span>
            <div className="flex gap-1">
              <button
                aria-label="Previous page"
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
                disabled={!table.getCanPreviousPage()}
                onClick={() => table.previousPage()}
                type="button"
              >
                ←
              </button>
              <button
                aria-label="Next page"
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
                disabled={!table.getCanNextPage()}
                onClick={() => table.nextPage()}
                type="button"
              >
                →
              </button>
            </div>
          </div>
        </div>
      </section>

      {editorOpen && (
        <CardEditorDrawer
          card={selectedCard}
          onClose={closeEditor}
          onSaved={handleSaved}
        />
      )}
    </main>
  );
}

export default CardsPage;
