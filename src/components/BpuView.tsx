import { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  PackagePlus,
  Search,
} from 'lucide-react';
import { formatCurrency, formatNumber } from '../lib/format';
import type { BpuArticle } from '../types/business';

interface BpuViewProps {
  articles: BpuArticle[];
  loading: boolean;
  error: string | null;
  onInvoiceArticles: (selected: BpuArticle[]) => void;
  onImportToStock: (article: BpuArticle) => Promise<void>;
}

type BpuTypeFilter = 'all' | 'standard' | 'percent';

const PAGE_SIZE = 40;

export function BpuView({
  articles,
  loading,
  error,
  onInvoiceArticles,
  onImportToStock,
}: BpuViewProps) {
  const [search, setSearch] = useState('');
  const [familleFilter, setFamilleFilter] = useState<string>('all');
  const [chapitreFilter, setChapitreFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<BpuTypeFilter>('all');
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [importingCode, setImportingCode] = useState<string | null>(null);
  const [importedCodes, setImportedCodes] = useState<Record<string, boolean>>({});

  const familles = useMemo(() => {
    const set = new Set<string>();
    articles.forEach((a) => {
      if (a.famille) set.add(a.famille);
    });
    return Array.from(set);
  }, [articles]);

  const chapitres = useMemo(() => {
    const set = new Set<string>();
    articles.forEach((a) => {
      if (familleFilter === 'all' || a.famille === familleFilter) {
        if (a.chapitre) set.add(a.chapitre);
      }
    });
    return Array.from(set);
  }, [articles, familleFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((a) => {
      if (familleFilter !== 'all' && a.famille !== familleFilter) return false;
      if (chapitreFilter !== 'all' && a.chapitre !== chapitreFilter) return false;
      if (typeFilter === 'standard' && a.estPourcentage) return false;
      if (typeFilter === 'percent' && !a.estPourcentage) return false;
      if (!q) return true;
      return (
        a.code.toLowerCase().includes(q) ||
        a.designation.toLowerCase().includes(q) ||
        a.famille.toLowerCase().includes(q) ||
        a.chapitre.toLowerCase().includes(q)
      );
    });
  }, [articles, search, familleFilter, chapitreFilter, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visibleRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, currentPage]);

  const selectedArticles = useMemo(() => {
    if (selectedCodes.length === 0) return [];
    const codeSet = new Set(selectedCodes);
    return articles.filter((a) => codeSet.has(a.code));
  }, [articles, selectedCodes]);

  function toggleSelection(code: string) {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  async function handleImport(article: BpuArticle) {
    setImportingCode(article.code);
    try {
      await onImportToStock(article);
      setImportedCodes((prev) => ({ ...prev, [article.code]: true }));
    } finally {
      setImportingCode(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Search & Filters */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Rechercher code (101a, RA501) ou libellé..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>

            <select
              value={familleFilter}
              onChange={(e) => {
                setFamilleFilter(e.target.value);
                setChapitreFilter('all');
                setPage(1);
              }}
              aria-label="Filtrer par famille"
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-600 max-w-xs"
            >
              <option value="all">Toutes les familles ({familles.length})</option>
              {familles.map((fam) => (
                <option key={fam} value={fam}>
                  {fam}
                </option>
              ))}
            </select>

            <select
              value={chapitreFilter}
              onChange={(e) => {
                setChapitreFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filtrer par chapitre"
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-600 max-w-xs"
            >
              <option value="all">Tous les chapitres ({chapitres.length})</option>
              {chapitres.map((chap) => (
                <option key={chap} value={chap}>
                  {chap}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start lg:self-auto">
            {(
              [
                ['all', 'Tous'],
                ['standard', 'Prix fixes'],
                ['percent', 'Plus-values (%)'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTypeFilter(key);
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  typeFilter === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Selection Bar & Counter */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <div>
            <strong className="font-mono tabular-nums text-slate-900">
              {filtered.length}
            </strong>{' '}
            article(s) BPU affiché(s) sur{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {articles.length}
            </strong>
          </div>

          {selectedArticles.length > 0 && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSelectedCodes([])}
                className="text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Tout désélectionner ({selectedArticles.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  onInvoiceArticles(selectedArticles);
                  setSelectedCodes([]);
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>Facturer la sélection ({selectedArticles.length})</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* BPU Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="divide-y divide-slate-100">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div key={idx} className="h-12 px-5 flex items-center gap-4 animate-pulse">
                <div className="h-3.5 bg-slate-100 rounded w-16" />
                <div className="h-3.5 bg-slate-100 rounded w-72" />
                <div className="h-3.5 bg-slate-100 rounded w-24 ml-auto" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-10 text-center text-sm text-red-700">{error}</div>
        ) : visibleRows.length === 0 ? (
          <div className="p-12 text-center">
            <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-900">
              Aucun article BPU trouvé
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              Essayez un autre code article ou réinitialisez vos filtres.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 w-10">
                    <span className="sr-only">Sélectionner</span>
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">Code</th>
                  <th className="py-3 px-4">Désignation & Chapitre</th>
                  <th className="py-3 px-3 whitespace-nowrap">Unité</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Prix Unitaire</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {visibleRows.map((article) => {
                  const isSelected = selectedCodes.includes(article.code);
                  const isImporting = importingCode === article.code;
                  const wasImported = Boolean(importedCodes[article.code]);
                  return (
                    <tr
                      key={`${article.code}-${article.famille}-${article.chapitre}-${article.designation.slice(0, 16)}`}
                      className={`transition-colors ${
                        isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-2.5 px-4 align-top pt-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelection(article.code)}
                          aria-label={`Sélectionner ${article.code}`}
                          className="rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap align-top pt-3">
                        {article.code}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">
                          {article.designation}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          <span>{article.famille}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{article.chapitre}</span>
                          <span aria-hidden="true"> · </span>
                          <span
                            className={
                              article.estPourcentage
                                ? 'text-amber-700 font-medium'
                                : 'text-slate-500'
                            }
                          >
                            {article.typePrestation}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {article.unite}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {article.estPourcentage ? (
                          <span className="text-amber-700">
                            +{formatNumber(article.prixUnitaire * 100)} %
                          </span>
                        ) : (
                          formatCurrency(article.prixUnitaire, 'DZD')
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onInvoiceArticles([article])}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors cursor-pointer"
                          >
                            <FilePlus2 className="w-3.5 h-3.5" />
                            <span>Facturer</span>
                          </button>
                          <button
                            type="button"
                            disabled={isImporting}
                            onClick={() => handleImport(article)}
                            title="Ajouter aux articles de stock"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-md transition-colors cursor-pointer"
                          >
                            {wasImported ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-700" />
                                <span className="text-emerald-700">Ajouté</span>
                              </>
                            ) : (
                              <>
                                <PackagePlus className="w-3.5 h-3.5" />
                                <span>Stock</span>
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between text-xs text-slate-600">
            <span className="font-mono tabular-nums">
              Page {currentPage} / {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Précédent</span>
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <span>Suivant</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
