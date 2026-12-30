import { useMemo, useState, type FormEvent } from 'react';
import { Minus, Package, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  adjustInventoryQuantity,
  createInventoryItem,
  deleteInventoryItem,
  updateInventoryItem,
  type InventoryInput,
} from '../lib/firestoreService';
import {
  formatCurrency,
  formatNumber,
  getStockHealth,
  STOCK_UNITS,
  TVA_RATES,
} from '../lib/format';
import { FIELD_LIMITS, type InventoryItem } from '../types/business';

interface InventoryViewProps {
  uid: string;
  items: InventoryItem[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  externalCreateSignal: number;
}

type StockFilter = 'all' | 'ok' | 'low' | 'out';

const EMPTY_FORM: InventoryInput = {
  name: '',
  sku: '',
  category: 'Général',
  quantity: 0,
  minThreshold: 5,
  unit: 'unité',
  purchasePriceHt: 0,
  salePriceHt: 0,
  tvaRate: 20,
  supplier: '',
  notes: '',
};

export function InventoryView({
  uid,
  items,
  loading,
  onRefresh,
  externalCreateSignal,
}: InventoryViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StockFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [form, setForm] = useState<InventoryInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Sync top-bar "Nouvel article" trigger
  const [lastSignal, setLastSignal] = useState(externalCreateSignal);
  if (externalCreateSignal !== lastSignal) {
    setLastSignal(externalCreateSignal);
    setEditingItem(null);
    setForm(EMPTY_FORM);
    setErrorText(null);
    setModalOpen(true);
  }

  const categories = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => {
      if (i.category) set.add(i.category);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      const health = getStockHealth(item.quantity, item.minThreshold);
      if (statusFilter !== 'all' && health.level !== statusFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.supplier.toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter, categoryFilter]);

  const stockValuationHt = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity * item.purchasePriceHt, 0),
    [items]
  );

  function openCreateModal() {
    setEditingItem(null);
    setForm(EMPTY_FORM);
    setErrorText(null);
    setModalOpen(true);
  }

  function openEditModal(item: InventoryItem) {
    setEditingItem(item);
    setForm({
      name: item.name,
      sku: item.sku,
      category: item.category,
      quantity: item.quantity,
      minThreshold: item.minThreshold,
      unit: item.unit,
      purchasePriceHt: item.purchasePriceHt,
      salePriceHt: item.salePriceHt,
      tvaRate: item.tvaRate,
      supplier: item.supplier,
      notes: item.notes,
    });
    setErrorText(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.sku.trim()) {
      setErrorText('Le nom et la référence (SKU) sont obligatoires.');
      return;
    }
    setSaving(true);
    setErrorText(null);
    try {
      if (editingItem) {
        await updateInventoryItem(editingItem.id, form);
      } else {
        await createInventoryItem(uid, form);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (error) {
      setErrorText(
        error instanceof Error ? error.message : 'Impossible d’enregistrer cet article.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleStepQuantity(item: InventoryItem, delta: number) {
    const nextQty = Math.max(0, Math.round((item.quantity + delta) * 100) / 100);
    if (nextQty === item.quantity) return;
    setBusyId(item.id);
    try {
      await adjustInventoryQuantity(item.id, nextQty);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(itemId: string) {
    setBusyId(itemId);
    try {
      await deleteInventoryItem(itemId);
      setConfirmDeleteId(null);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Toolbar & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher nom, SKU, fournisseur..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(
              [
                ['all', 'Tous'],
                ['ok', 'En stock'],
                ['low', 'Stock faible'],
                ['out', 'Rupture'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  statusFilter === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {categories.length > 0 && (
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filtrer par catégorie"
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-600"
            >
              <option value="all">Toutes les catégories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="text-xs text-slate-500 flex items-center gap-3 shrink-0">
          <span>
            <strong className="font-mono tabular-nums text-slate-900">{items.length}</strong>{' '}
            référence(s)
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Valeur d’achat HT :{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {formatCurrency(stockValuationHt)}
            </strong>
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="divide-y divide-slate-100">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div key={idx} className="h-12 px-5 flex items-center gap-4 animate-pulse">
                <div className="h-3.5 bg-slate-100 rounded w-24" />
                <div className="h-3.5 bg-slate-100 rounded w-48" />
                <div className="h-3.5 bg-slate-100 rounded w-20 ml-auto" />
              </div>
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-12 text-center">
            <Package className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-900">
              {items.length === 0
                ? 'Votre catalogue de stock est vide'
                : 'Aucun article ne correspond à ces critères'}
            </h3>
            <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
              {items.length === 0
                ? 'Ajoutez vos produits, matériaux ou fournitures pour suivre les quantités et recevoir des alertes avant la rupture.'
                : 'Essayez de modifier votre recherche ou vos filtres.'}
            </p>
            {items.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Ajouter un article</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">Référence</th>
                  <th className="py-3 px-4">Article</th>
                  <th className="py-3 px-4 whitespace-nowrap">Quantité</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Prix vente HT</th>
                  <th className="py-3 px-4 whitespace-nowrap">État</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredItems.map((item) => {
                  const health = getStockHealth(item.quantity, item.minThreshold);
                  const isBusy = busyId === item.id;
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {item.sku}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">{item.name}</div>
                        <div className="text-xs text-slate-500">
                          <span>{item.category}</span>
                          {item.supplier && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>{item.supplier}</span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy || item.quantity <= 0}
                            onClick={() => handleStepQuantity(item, -1)}
                            aria-label={`Retirer 1 ${item.unit}`}
                            className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="min-w-[4.5rem] text-center font-mono tabular-nums font-semibold text-slate-900">
                            {formatNumber(item.quantity)}{' '}
                            <span className="text-xs font-sans font-normal text-slate-500">
                              {item.unit}
                            </span>
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStepQuantity(item, 1)}
                            aria-label={`Ajouter 1 ${item.unit}`}
                            className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {formatCurrency(item.salePriceHt)}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span className={`text-xs font-medium ${health.colorClass}`}>
                          {health.label}
                        </span>
                        <span className="text-xs text-slate-400 ml-1.5 font-mono tabular-nums">
                          (min {formatNumber(item.minThreshold)})
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {confirmDeleteId === item.id ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDelete(item.id)}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              aria-label={`Modifier ${item.name}`}
                              className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              aria-label={`Supprimer ${item.name}`}
                              className="p-2 text-slate-400 hover:text-red-700 rounded-lg hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inventory-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 id="inventory-modal-title" className="text-base font-semibold text-slate-900">
                {editingItem ? 'Modifier l’article' : 'Nouvel article en stock'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Fermer"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {errorText && (
                <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
                  {errorText}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nom de l’article *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.itemNameMax}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ex: Panneau chêne massif"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Référence (SKU) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.skuMax}
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="Ex: BOIS-01"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Catégorie
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.categoryMax}
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    placeholder="Ex: Matériaux"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Fournisseur
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.supplierMax}
                    value={form.supplier}
                    onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                    placeholder="Optionnel"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Quantité actuelle
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000000}
                    step="any"
                    value={form.quantity}
                    onChange={(e) =>
                      setForm({ ...form, quantity: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Seuil d’alerte
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000000}
                    step="any"
                    value={form.minThreshold}
                    onChange={(e) =>
                      setForm({ ...form, minThreshold: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Unité
                  </label>
                  <select
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-600"
                  >
                    {STOCK_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Prix achat HT
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.purchasePriceHt}
                    onChange={(e) =>
                      setForm({ ...form, purchasePriceHt: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Prix vente HT
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.salePriceHt}
                    onChange={(e) =>
                      setForm({ ...form, salePriceHt: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    TVA (%)
                  </label>
                  <select
                    value={form.tvaRate}
                    onChange={(e) =>
                      setForm({ ...form, tvaRate: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-600"
                  >
                    {TVA_RATES.map((rate) => (
                      <option key={rate} value={rate}>
                        {rate} %
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.itemNotesMax}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Emplacement, conditionnement, référence fournisseur..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  {saving ? 'Enregistrement...' : editingItem ? 'Mettre à jour' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
