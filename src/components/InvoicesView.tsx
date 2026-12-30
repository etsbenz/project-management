import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Eye,
  FileText,
  Pencil,
  Plus,
  Printer,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  computeInvoiceTotals,
  createInvoiceWithLines,
  deleteDraftInvoice,
  fetchInvoiceLines,
  updateDraftInvoiceWithLines,
  updateInvoiceStatus,
  type InvoiceLineDraft,
} from '../lib/firestoreService';
import { EXTRACTED_CLIENT_AT } from '../lib/extractedCompanyData';
import { formatBpuLineDescription } from '../lib/bpuCatalog';
import {
  addDaysIso,
  formatAmountInWordsFr,
  formatCurrency,
  formatDateFr,
  formatNumber,
  INVOICE_STATUS_LABELS,
  INVOICE_STATUS_STYLES,
  todayIso,
  TVA_RATES,
} from '../lib/format';
import {
  FIELD_LIMITS,
  type BpuArticle,
  type CompanyProfile,
  type InventoryItem,
  type Invoice,
  type InvoiceLine,
  type InvoiceStatus,
} from '../types/business';

interface InvoicesViewProps {
  uid: string;
  invoices: Invoice[];
  inventory: InventoryItem[];
  bpuArticles: BpuArticle[];
  company: CompanyProfile | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
  externalCreateSignal: number;
  initialOpenInvoice: Invoice | null;
  onClearInitialOpenInvoice: () => void;
  pendingBpuArticles: BpuArticle[];
  onClearPendingBpu: () => void;
}

type InvoiceFilter = 'all' | 'draft' | 'sent' | 'paid' | 'overdue';

function nextInvoiceNumber(prefix: string, invoices: Invoice[]): string {
  const year = new Date().getFullYear();
  const cleanPrefix = (prefix || 'FAC').toUpperCase();
  const count = invoices.length + 1;
  return `${cleanPrefix}-${year}-${String(count).padStart(3, '0')}`;
}

export function InvoicesView({
  uid,
  invoices,
  inventory,
  bpuArticles,
  company,
  loading,
  onRefresh,
  externalCreateSignal,
  initialOpenInvoice,
  onClearInitialOpenInvoice,
  pendingBpuArticles,
  onClearPendingBpu,
}: InvoicesViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<InvoiceFilter>('all');
  const [bpuQuery, setBpuQuery] = useState('');

  // Create / Edit Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [editingPreviousLines, setEditingPreviousLines] = useState<InvoiceLine[]>([]);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [issueDate, setIssueDate] = useState(todayIso());
  const [dueDate, setDueDate] = useState(addDaysIso(30));
  const [notes, setNotes] = useState('');
  const [deductStock, setDeductStock] = useState(true);
  const [lines, setLines] = useState<InvoiceLineDraft[]>([
    { inventoryItemId: '', description: '', quantity: 1, unitPriceHt: 0, tvaRate: 19 },
  ]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Detail / Print Modal
  const [viewingInvoice, setViewingInvoice] = useState<Invoice | null>(null);
  const [viewingLines, setViewingLines] = useState<InvoiceLine[]>([]);
  const [loadingLines, setLoadingLines] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [confirmLockAction, setConfirmLockAction] = useState<'paid' | 'cancelled' | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Top-bar CTA signal
  const lastSignalRef = useRef(0);
  useEffect(() => {
    if (externalCreateSignal > lastSignalRef.current) {
      lastSignalRef.current = externalCreateSignal;
      openCreateEditor();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalCreateSignal]);

  useEffect(() => {
    if (initialOpenInvoice) {
      openDetail(initialOpenInvoice);
      onClearInitialOpenInvoice();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialOpenInvoice]);

  useEffect(() => {
    if (pendingBpuArticles.length > 0) {
      const defaultTva = company?.defaultTvaRate ?? 19;
      setEditingInvoice(null);
      setEditingPreviousLines([]);
      setInvoiceNumber(nextInvoiceNumber(company?.invoicePrefix || 'FAC', invoices));
      setClientName('');
      setClientEmail('');
      setClientAddress('');
      setIssueDate(todayIso());
      setDueDate(addDaysIso(30));
      setNotes(company?.footerNotes || '');
      setDeductStock(false);
      setLines(
        pendingBpuArticles.slice(0, FIELD_LIMITS.maxLinesPerInvoice).map((art) => ({
          inventoryItemId: '',
          description: formatBpuLineDescription(art),
          quantity: 1,
          unitPriceHt: art.estPourcentage ? 0 : art.prixUnitaire,
          tvaRate: defaultTva,
        }))
      );
      setBpuQuery('');
      setFormError(null);
      setEditorOpen(true);
      onClearPendingBpu();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingBpuArticles]);

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.clientName.toLowerCase().includes(q) ||
        inv.clientEmail.toLowerCase().includes(q)
      );
    });
  }, [invoices, search, statusFilter]);

  const draftTotals = useMemo(() => computeInvoiceTotals(lines), [lines]);

  function openCreateEditor() {
    setEditingInvoice(null);
    setEditingPreviousLines([]);
    setInvoiceNumber(nextInvoiceNumber(company?.invoicePrefix || 'FAC', invoices));
    setClientName('');
    setClientEmail('');
    setClientAddress('');
    setIssueDate(todayIso());
    setDueDate(addDaysIso(30));
    setNotes(company?.footerNotes || '');
    setDeductStock(true);
    setLines([
      {
        inventoryItemId: '',
        description: '',
        quantity: 1,
        unitPriceHt: 0,
        tvaRate: company?.defaultTvaRate ?? 20,
      },
    ]);
    setFormError(null);
    setEditorOpen(true);
  }

  async function openEditDraftEditor(inv: Invoice) {
    setEditingInvoice(inv);
    setInvoiceNumber(inv.invoiceNumber);
    setClientName(inv.clientName);
    setClientEmail(inv.clientEmail);
    setClientAddress(inv.clientAddress);
    setIssueDate(inv.issueDate);
    setDueDate(inv.dueDate);
    setNotes(inv.notes);
    setFormError(null);
    setEditorOpen(true);

    const loadedLines = await fetchInvoiceLines(uid, inv.id);
    setEditingPreviousLines(loadedLines);
    if (loadedLines.length > 0) {
      setLines(
        loadedLines.map((l) => ({
          inventoryItemId: l.inventoryItemId,
          description: l.description,
          quantity: l.quantity,
          unitPriceHt: l.unitPriceHt,
          tvaRate: l.tvaRate,
        }))
      );
    }
  }

  async function openDetail(inv: Invoice) {
    setViewingInvoice(inv);
    setConfirmLockAction(null);
    setLoadingLines(true);
    try {
      const fetched = await fetchInvoiceLines(uid, inv.id);
      setViewingLines(fetched);
    } finally {
      setLoadingLines(false);
    }
  }

  function handleLineChange(index: number, patch: Partial<InvoiceLineDraft>) {
    setLines((prev) =>
      prev.map((line, idx) => (idx === index ? { ...line, ...patch } : line))
    );
  }

  function handlePickStockItem(index: number, itemId: string) {
    if (!itemId) {
      handleLineChange(index, { inventoryItemId: '' });
      return;
    }
    const found = inventory.find((i) => i.id === itemId);
    if (!found) return;
    handleLineChange(index, {
      inventoryItemId: found.id,
      description: found.name,
      unitPriceHt: found.salePriceHt,
      tvaRate: found.tvaRate,
    });
  }

  function addLine() {
    if (lines.length >= FIELD_LIMITS.maxLinesPerInvoice) return;
    setLines((prev) => [
      ...prev,
      {
        inventoryItemId: '',
        description: '',
        quantity: 1,
        unitPriceHt: 0,
        tvaRate: company?.defaultTvaRate ?? 20,
      },
    ]);
  }

  const bpuMatches = useMemo(() => {
    const q = bpuQuery.trim().toLowerCase();
    if (!q || bpuArticles.length === 0) return [];
    return bpuArticles
      .filter(
        (a) =>
          a.code.toLowerCase().includes(q) ||
          a.designation.toLowerCase().includes(q) ||
          a.chapitre.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [bpuQuery, bpuArticles]);

  function appendBpuArticle(article: BpuArticle) {
    const defaultTva = company?.defaultTvaRate ?? 19;
    const newLine: InvoiceLineDraft = {
      inventoryItemId: '',
      description: formatBpuLineDescription(article),
      quantity: 1,
      unitPriceHt: article.estPourcentage ? 0 : article.prixUnitaire,
      tvaRate: defaultTva,
    };
    setLines((prev) => {
      if (prev.length === 1 && !prev[0].description.trim() && prev[0].unitPriceHt === 0) {
        return [newLine];
      }
      if (prev.length >= FIELD_LIMITS.maxLinesPerInvoice) return prev;
      return [...prev, newLine];
    });
    setBpuQuery('');
  }

  function removeLine(index: number) {
    if (lines.length <= 1) return;
    setLines((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function saveInvoice(targetStatus: 'draft' | 'sent', e?: FormEvent) {
    if (e) e.preventDefault();
    if (!clientName.trim() || !invoiceNumber.trim()) {
      setFormError('Le numéro de facture et le nom du client sont obligatoires.');
      return;
    }
    const cleanLines = lines.filter((l) => l.description.trim().length > 0);
    if (cleanLines.length === 0) {
      setFormError('Ajoutez au moins une prestation ou un article facturé.');
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      if (editingInvoice) {
        await updateDraftInvoiceWithLines(
          uid,
          editingInvoice.id,
          {
            invoiceNumber,
            clientName,
            clientEmail,
            clientAddress,
            issueDate,
            dueDate,
            notes,
            lines: cleanLines,
          },
          editingPreviousLines
        );
        if (targetStatus === 'sent') {
          await updateInvoiceStatus(editingInvoice.id, 'sent');
        }
      } else {
        await createInvoiceWithLines(
          uid,
          {
            invoiceNumber,
            clientName,
            clientEmail,
            clientAddress,
            issueDate,
            dueDate,
            status: targetStatus,
            notes,
            lines: cleanLines,
            deductStock,
          },
          inventory
        );
      }
      setEditorOpen(false);
      await onRefresh();
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Erreur lors de la sauvegarde.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusTransition(inv: Invoice, nextStatus: InvoiceStatus) {
    setStatusBusy(true);
    try {
      const paidAt = nextStatus === 'paid' ? todayIso() : '';
      await updateInvoiceStatus(inv.id, nextStatus, paidAt);
      setViewingInvoice({ ...inv, status: nextStatus, paidAt });
      setConfirmLockAction(null);
      await onRefresh();
    } finally {
      setStatusBusy(false);
    }
  }

  async function handleDeleteDraft(invId: string) {
    setStatusBusy(true);
    try {
      await deleteDraftInvoice(uid, invId);
      setConfirmDeleteId(null);
      if (viewingInvoice?.id === invId) setViewingInvoice(null);
      await onRefresh();
    } finally {
      setStatusBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher n°, client..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
            {(
              [
                ['all', 'Toutes'],
                ['draft', 'Brouillons'],
                ['sent', 'En attente'],
                ['paid', 'Payées'],
                ['overdue', 'En retard'],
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
        </div>

        <div className="text-xs text-slate-500 shrink-0">
          <strong className="font-mono tabular-nums text-slate-900">
            {filteredInvoices.length}
          </strong>{' '}
          facture(s) affichée(s)
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
        {loading ? (
          <div className="divide-y divide-slate-100">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="h-12 px-5 flex items-center gap-4 animate-pulse">
                <div className="h-3.5 bg-slate-100 rounded w-28" />
                <div className="h-3.5 bg-slate-100 rounded w-44" />
                <div className="h-3.5 bg-slate-100 rounded w-24 ml-auto" />
              </div>
            ))}
          </div>
        ) : filteredInvoices.length === 0 ? (
          <div className="p-12 text-center">
            <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-900">
              {invoices.length === 0
                ? 'Aucune facture créée'
                : 'Aucune facture pour ce filtre'}
            </h3>
            <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
              {invoices.length === 0
                ? 'Émettez vos factures clients en sélectionnant vos articles en stock ou en saisissant vos prestations.'
                : 'Modifiez vos critères de recherche ou créez une nouvelle facture.'}
            </p>
            {invoices.length === 0 && (
              <button
                type="button"
                onClick={openCreateEditor}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Créer une facture</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">Numéro</th>
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4 whitespace-nowrap">Dates</th>
                  <th className="py-3 px-4 whitespace-nowrap">Statut</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Total TTC</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openDetail(inv)}
                        className="hover:text-blue-700 cursor-pointer"
                      >
                        {inv.invoiceNumber}
                      </button>
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900">{inv.clientName}</div>
                      {inv.clientEmail && (
                        <div className="text-xs text-slate-500">{inv.clientEmail}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      <div>Émise : {formatDateFr(inv.issueDate)}</div>
                      <div className="text-slate-400">Échéance : {formatDateFr(inv.dueDate)}</div>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className={`text-xs font-medium ${INVOICE_STATUS_STYLES[inv.status]}`}>
                        {INVOICE_STATUS_LABELS[inv.status]}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatCurrency(inv.totalTtc)}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      {confirmDeleteId === inv.id ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={statusBusy}
                            onClick={() => handleDeleteDraft(inv.id)}
                            className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
                          >
                            Supprimer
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
                            onClick={() => openDetail(inv)}
                            title="Voir et imprimer"
                            className="p-2 text-slate-500 hover:text-blue-700 rounded-lg hover:bg-slate-100 cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {inv.status === 'draft' && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditDraftEditor(inv)}
                                title="Modifier le brouillon"
                                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(inv.id)}
                                title="Supprimer le brouillon"
                                className="p-2 text-slate-400 hover:text-red-700 rounded-lg hover:bg-red-50 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Draft Invoice Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[92vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <h3 className="text-base font-semibold text-slate-900">
                {editingInvoice ? `Modifier ${editingInvoice.invoiceNumber}` : 'Nouvelle facture'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Fermer"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => saveInvoice('sent', e)}
              className="p-6 space-y-5"
            >
              {formError && (
                <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    N° de facture *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.invoiceNumberMax}
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Date d’émission *
                  </label>
                  <input
                    type="date"
                    required
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Date d’échéance *
                  </label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-medium text-slate-700">
                      Nom du client / Société *
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setClientName(EXTRACTED_CLIENT_AT.name);
                        setClientAddress(EXTRACTED_CLIENT_AT.formattedAddress);
                      }}
                      className="text-[11px] font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Remplir client Algérie Télécom
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.clientNameMax}
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Ex: EPE/SPA ALGERIE TELECOM"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email du client
                  </label>
                  <input
                    type="email"
                    maxLength={FIELD_LIMITS.emailMax}
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="client@exemple.dz"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Adresse de facturation
                </label>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.addressMax}
                  value={clientAddress}
                  onChange={(e) => setClientAddress(e.target.value)}
                  placeholder="Adresse postale et références fiscales du client"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              {/* Line items */}
              <div className="border-t border-slate-200 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-semibold text-slate-900">
                    Lignes de facturation
                  </span>
                  <button
                    type="button"
                    onClick={addLine}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Ajouter une ligne</span>
                  </button>
                </div>

                {bpuArticles.length > 0 && (
                  <div className="mb-3 relative">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={bpuQuery}
                        onChange={(e) => setBpuQuery(e.target.value)}
                        placeholder="Ajouter depuis le BPU : tapez un code (ex: 101a, RA501, 8001) ou un mot-clé..."
                        className="w-full pl-8 pr-3 py-2 text-xs bg-blue-50/40 border border-blue-200 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    {bpuMatches.length > 0 && (
                      <div className="mt-1 bg-white border border-slate-200 rounded-lg shadow-sm divide-y divide-slate-100 max-h-52 overflow-y-auto">
                        {bpuMatches.map((art) => (
                          <button
                            key={`${art.code}-${art.designation.slice(0, 16)}`}
                            type="button"
                            onClick={() => appendBpuArticle(art)}
                            className="w-full px-3 py-2 text-left hover:bg-blue-50 flex items-center justify-between gap-3 text-xs cursor-pointer"
                          >
                            <div className="min-w-0">
                              <span className="font-mono font-semibold text-blue-700 mr-2">
                                {art.code}
                              </span>
                              <span className="text-slate-900">{art.designation}</span>
                              <span className="text-slate-400 ml-1.5">({art.unite})</span>
                            </div>
                            <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                              {art.estPourcentage
                                ? `+${formatNumber(art.prixUnitaire * 100)} %`
                                : formatCurrency(art.prixUnitaire)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-3">
                  {lines.map((line, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        {inventory.length > 0 && (
                          <div className="sm:col-span-4">
                            <select
                              value={line.inventoryItemId}
                              onChange={(e) => handlePickStockItem(idx, e.target.value)}
                              aria-label="Choisir depuis le stock"
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                            >
                              <option value="">Saisie libre (hors stock)</option>
                              {inventory.map((item) => (
                                <option key={item.id} value={item.id}>
                                  {item.name} ({formatNumber(item.quantity)} {item.unit})
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                        <div className={inventory.length > 0 ? 'sm:col-span-8' : 'sm:col-span-12'}>
                          <input
                            type="text"
                            required
                            maxLength={FIELD_LIMITS.lineDescriptionMax}
                            value={line.description}
                            onChange={(e) =>
                              handleLineChange(idx, { description: e.target.value })
                            }
                            placeholder="Description de la prestation ou produit"
                            className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-12 gap-2 items-center">
                        <div className="col-span-3">
                          <label className="block text-[11px] text-slate-500 mb-0.5">
                            Qté
                          </label>
                          <input
                            type="number"
                            min={0.01}
                            step="any"
                            value={line.quantity}
                            onChange={(e) =>
                              handleLineChange(idx, { quantity: Number(e.target.value) })
                            }
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-md"
                          />
                        </div>
                        <div className="col-span-4">
                          <label className="block text-[11px] text-slate-500 mb-0.5">
                            Prix unit. HT
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={line.unitPriceHt}
                            onChange={(e) =>
                              handleLineChange(idx, { unitPriceHt: Number(e.target.value) })
                            }
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-md"
                          />
                        </div>
                        <div className="col-span-3">
                          <label className="block text-[11px] text-slate-500 mb-0.5">
                            TVA
                          </label>
                          <select
                            value={line.tvaRate}
                            onChange={(e) =>
                              handleLineChange(idx, { tvaRate: Number(e.target.value) })
                            }
                            className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-md"
                          >
                            {TVA_RATES.map((r) => (
                              <option key={r} value={r}>
                                {r}%
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="col-span-2 flex justify-end pt-4">
                          <button
                            type="button"
                            disabled={lines.length <= 1}
                            onClick={() => removeLine(idx)}
                            aria-label="Retirer cette ligne"
                            className="p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Totals & Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 border-t border-slate-200">
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Mentions / Notes sur la facture
                    </label>
                    <textarea
                      rows={2}
                      maxLength={FIELD_LIMITS.invoiceNotesMax}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  {!editingInvoice && lines.some((l) => l.inventoryItemId) && (
                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={deductStock}
                        onChange={(e) => setDeductStock(e.target.checked)}
                        className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                      />
                      <span>Déduire les articles liés du stock à l’envoi</span>
                    </label>
                  )}
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Sous-total HT</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(draftTotals.subtotalHt)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>TVA</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(draftTotals.tvaAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold text-slate-900 pt-2 border-t border-slate-200 text-base">
                    <span>Total TTC</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(draftTotals.totalTtc)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 pt-1 leading-relaxed">
                    {formatAmountInWordsFr(draftTotals.totalTtc)}.
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => saveInvoice('draft')}
                  className="px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  Enregistrer en brouillon
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{saving ? 'Enregistrement...' : 'Valider et émettre'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invoice Detail & Print Sheet Modal */}
      {viewingInvoice && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl my-8 overflow-hidden print-only-sheet">
            {/* Action Bar (Hidden when printing) */}
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 no-print">
              <div className="flex items-center gap-3">
                <span className="font-mono text-sm font-bold text-slate-900">
                  {viewingInvoice.invoiceNumber}
                </span>
                <span
                  className={`text-xs font-medium ${INVOICE_STATUS_STYLES[viewingInvoice.status]}`}
                >
                  {INVOICE_STATUS_LABELS[viewingInvoice.status]}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimer / PDF</span>
                </button>

                {viewingInvoice.status === 'draft' && (
                  <button
                    type="button"
                    disabled={statusBusy}
                    onClick={() => handleStatusTransition(viewingInvoice, 'sent')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Marquer envoyée</span>
                  </button>
                )}

                {(viewingInvoice.status === 'draft' ||
                  viewingInvoice.status === 'sent' ||
                  viewingInvoice.status === 'overdue') && (
                  <button
                    type="button"
                    disabled={statusBusy}
                    onClick={() => setConfirmLockAction('paid')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Marquer payée</span>
                  </button>
                )}

                {viewingInvoice.status === 'sent' && (
                  <button
                    type="button"
                    disabled={statusBusy}
                    onClick={() => handleStatusTransition(viewingInvoice, 'overdue')}
                    className="px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                  >
                    Signaler en retard
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setViewingInvoice(null)}
                  aria-label="Fermer"
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Confirmation banner for terminal locking */}
            {confirmLockAction && (
              <div className="px-6 py-3 bg-emerald-50 border-b border-emerald-200 flex flex-wrap items-center justify-between gap-3 no-print">
                <p className="text-xs text-emerald-900">
                  Confirmer le paiement ? Une facture payée est archivée et verrouillée conformément aux règles comptables.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={statusBusy}
                    onClick={() => handleStatusTransition(viewingInvoice, 'paid')}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer"
                  >
                    Confirmer le paiement
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmLockAction(null)}
                    className="px-3 py-1.5 text-xs text-slate-700 hover:text-slate-900 cursor-pointer"
                  >
                    Annuler
                  </button>
                </div>
              </div>
            )}

            {/* Printable Invoice Body */}
            <div className="p-8 md:p-10 space-y-8 text-sm text-slate-800">
              <div className="flex flex-col sm:flex-row justify-between gap-6 border-b border-slate-200 pb-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {company?.companyName || 'Mon Entreprise'}
                  </h2>
                  {company?.address && (
                    <p className="text-xs text-slate-600 mt-1 whitespace-pre-line">
                      {company.address}
                    </p>
                  )}
                  <div className="text-xs text-slate-500 mt-2 space-y-0.5 font-mono">
                    {company?.siret && <p>RC / SIRET : {company.siret}</p>}
                    {company?.tvaNumber && <p>N° ART / TVA : {company.tvaNumber}</p>}
                    {company?.email && <p>{company.email}</p>}
                    {company?.phone && <p>{company.phone}</p>}
                  </div>
                </div>

                <div className="sm:text-right">
                  <p className="text-xs font-medium text-slate-500">FACTURE</p>
                  <p className="text-xl font-bold font-mono text-slate-900 mt-0.5">
                    {viewingInvoice.invoiceNumber}
                  </p>
                  <p className="text-xs text-slate-600 mt-2">
                    Émise le : <strong className="font-mono">{formatDateFr(viewingInvoice.issueDate)}</strong>
                  </p>
                  <p className="text-xs text-slate-600">
                    Échéance : <strong className="font-mono">{formatDateFr(viewingInvoice.dueDate)}</strong>
                  </p>
                  {viewingInvoice.paidAt && (
                    <p className="text-xs text-emerald-700 font-medium mt-1">
                      Payée le {formatDateFr(viewingInvoice.paidAt)}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500 mb-1">Facturé à</p>
                <p className="text-base font-semibold text-slate-900">
                  {viewingInvoice.clientName}
                </p>
                {viewingInvoice.clientAddress && (
                  <p className="text-xs text-slate-600 mt-0.5 whitespace-pre-line">
                    {viewingInvoice.clientAddress}
                  </p>
                )}
                {viewingInvoice.clientEmail && (
                  <p className="text-xs text-slate-500 mt-0.5">{viewingInvoice.clientEmail}</p>
                )}
              </div>

              {/* Lines Table */}
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-4">Désignation</th>
                      <th className="py-2.5 px-4 text-right">Qté</th>
                      <th className="py-2.5 px-4 text-right">PU HT</th>
                      <th className="py-2.5 px-4 text-right">TVA</th>
                      <th className="py-2.5 px-4 text-right">Total HT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {loadingLines ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-slate-400">
                          Chargement des lignes...
                        </td>
                      </tr>
                    ) : (
                      viewingLines.map((line) => (
                        <tr key={line.id}>
                          <td className="py-3 px-4 font-medium text-slate-900">
                            {line.description}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {formatNumber(line.quantity)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {formatCurrency(line.unitPriceHt)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {line.tvaRate}%
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                            {formatCurrency(line.lineTotalHt)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Totals */}
              <div className="space-y-4">
                <div className="flex justify-end">
                  <div className="w-full sm:w-64 space-y-2 text-sm">
                    <div className="flex justify-between text-slate-600">
                      <span>Total HT</span>
                      <span className="font-mono tabular-nums">
                        {formatCurrency(viewingInvoice.subtotalHt)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>TVA</span>
                      <span className="font-mono tabular-nums">
                        {formatCurrency(viewingInvoice.tvaAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
                      <span>Net à payer TTC</span>
                      <span className="font-mono tabular-nums">
                        {formatCurrency(viewingInvoice.totalTtc)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-xs text-slate-700 leading-relaxed">
                  <span>Arrêtée la présente facture à la somme de : </span>
                  <strong className="font-semibold text-slate-900">
                    {formatAmountInWordsFr(viewingInvoice.totalTtc)}.
                  </strong>
                </div>
              </div>

              {/* Signature & Cachet */}
              <div className="flex justify-end pt-4 break-inside-avoid">
                <div className="w-full sm:w-72 print:w-72 border border-slate-200 rounded-lg p-4 flex flex-col justify-between min-h-[132px]">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">
                      Cachet et signature
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                      {company?.companyName || 'Mon Entreprise'}
                    </p>
                  </div>
                  <div className="border-t border-dashed border-slate-300 pt-2 text-[11px] text-slate-400">
                    Le Gérant / L’Entreprise
                  </div>
                </div>
              </div>

              {(viewingInvoice.notes || company?.footerNotes) && (
                <div className="pt-6 border-t border-slate-100 text-xs text-slate-500 space-y-1">
                  {viewingInvoice.notes && (
                    <p className="whitespace-pre-line">{viewingInvoice.notes}</p>
                  )}
                  {company?.footerNotes && company.footerNotes !== viewingInvoice.notes && (
                    <p className="whitespace-pre-line">{company.footerNotes}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
