import { useMemo, useState, type FormEvent } from 'react';
import {
  Archive,
  Check,
  ExternalLink,
  FolderCheck,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  createPaperworkDocument,
  deletePaperworkDocument,
  updatePaperworkDocument,
  updatePaperworkStatus,
  type PaperworkInput,
} from '../lib/firestoreService';
import {
  formatDateFr,
  PAPERWORK_CATEGORY_LABELS,
  PAPERWORK_STATUS_LABELS,
  PAPERWORK_STATUS_STYLES,
  todayIso,
} from '../lib/format';
import {
  FIELD_LIMITS,
  type PaperworkCategory,
  type PaperworkDocument,
  type PaperworkStatus,
} from '../types/business';

interface PaperworkViewProps {
  uid: string;
  documents: PaperworkDocument[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  externalCreateSignal: number;
}

type PaperworkFilter = 'all' | 'todo' | 'in_progress' | 'done' | 'archived';

const EMPTY_FORM: PaperworkInput = {
  title: '',
  category: 'fiscal',
  reference: '',
  status: 'todo',
  dueDate: '',
  documentUrl: '',
  notes: '',
};

export function PaperworkView({
  uid,
  documents,
  loading,
  onRefresh,
  externalCreateSignal,
}: PaperworkViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<PaperworkFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | PaperworkCategory>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<PaperworkDocument | null>(null);
  const [form, setForm] = useState<PaperworkInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const [lastSignal, setLastSignal] = useState(externalCreateSignal);
  if (externalCreateSignal !== lastSignal) {
    setLastSignal(externalCreateSignal);
    setEditingDoc(null);
    setForm(EMPTY_FORM);
    setErrorText(null);
    setModalOpen(true);
  }

  const today = todayIso();

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((doc) => {
      if (statusFilter !== 'all' && doc.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && doc.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.reference.toLowerCase().includes(q) ||
        doc.notes.toLowerCase().includes(q)
      );
    });
  }, [documents, search, statusFilter, categoryFilter]);

  function openCreateModal() {
    setEditingDoc(null);
    setForm(EMPTY_FORM);
    setErrorText(null);
    setModalOpen(true);
  }

  function openEditModal(doc: PaperworkDocument) {
    setEditingDoc(doc);
    setForm({
      title: doc.title,
      category: doc.category,
      reference: doc.reference,
      status: doc.status,
      dueDate: doc.dueDate,
      documentUrl: doc.documentUrl,
      notes: doc.notes,
    });
    setErrorText(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) {
      setErrorText('Le titre du document ou de la démarche est obligatoire.');
      return;
    }
    if (form.documentUrl.trim() && !FIELD_LIMITS.urlPattern.test(form.documentUrl.trim())) {
      setErrorText('Le lien du document doit commencer par http:// ou https://.');
      return;
    }

    setSaving(true);
    setErrorText(null);
    try {
      if (editingDoc) {
        await updatePaperworkDocument(editingDoc.id, form);
      } else {
        await createPaperworkDocument(uid, form);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (error) {
      setErrorText(
        error instanceof Error ? error.message : 'Erreur lors de l’enregistrement.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(docId: string, nextStatus: PaperworkStatus) {
    setBusyId(docId);
    try {
      await updatePaperworkStatus(docId, nextStatus);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(docId: string) {
    setBusyId(docId);
    try {
      await deletePaperworkDocument(docId);
      setConfirmDeleteId(null);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher dossier, référence..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
            {(
              [
                ['all', 'Tous'],
                ['todo', 'À faire'],
                ['in_progress', 'En cours'],
                ['done', 'À jour'],
                ['archived', 'Archivés'],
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

          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'all' | PaperworkCategory)
            }
            aria-label="Filtrer par catégorie"
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-600"
          >
            <option value="all">Toutes catégories</option>
            {(Object.keys(PAPERWORK_CATEGORY_LABELS) as PaperworkCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {PAPERWORK_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs text-slate-500 shrink-0">
          <strong className="font-mono tabular-nums text-slate-900">
            {filteredDocs.length}
          </strong>{' '}
          dossier(s)
        </div>
      </div>

      {/* Documents List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="divide-y divide-slate-100">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="h-14 px-5 flex items-center gap-4 animate-pulse">
                <div className="h-3.5 bg-slate-100 rounded w-56" />
                <div className="h-3.5 bg-slate-100 rounded w-24 ml-auto" />
              </div>
            ))}
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="p-12 text-center">
            <FolderCheck className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-900">
              {documents.length === 0
                ? 'Aucun dossier administratif suivi'
                : 'Aucun dossier ne correspond aux filtres'}
            </h3>
            <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
              {documents.length === 0
                ? 'Centralisez ici vos déclarations URSSAF, TVA, contrats clients, assurances et attestations pour ne manquer aucune échéance.'
                : 'Ajustez vos filtres ou ajoutez un nouveau dossier.'}
            </p>
            {documents.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Ajouter un dossier</span>
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredDocs.map((doc) => {
              const isOverdue =
                Boolean(doc.dueDate) &&
                doc.dueDate < today &&
                (doc.status === 'todo' || doc.status === 'in_progress');
              const isBusy = busyId === doc.id;
              const isLocked = doc.status === 'archived';

              return (
                <div
                  key={doc.id}
                  className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {doc.title}
                      </h3>
                      {doc.reference && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-xs font-mono text-slate-500">
                            {doc.reference}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{PAPERWORK_CATEGORY_LABELS[doc.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-medium ${PAPERWORK_STATUS_STYLES[doc.status]}`}>
                        {PAPERWORK_STATUS_LABELS[doc.status]}
                      </span>
                      {doc.dueDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              isOverdue
                                ? 'text-red-700 font-medium'
                                : 'text-slate-500'
                            }
                          >
                            {isOverdue ? 'En retard — ' : 'Échéance : '}
                            {formatDateFr(doc.dueDate)}
                          </span>
                        </>
                      )}
                    </div>

                    {doc.notes && (
                      <p className="text-xs text-slate-500 line-clamp-2 pt-0.5">
                        {doc.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {doc.documentUrl && (
                      <a
                        href={doc.documentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <span>Ouvrir le lien</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}

                    {!isLocked && doc.status !== 'done' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(doc.id, 'done')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Marquer à jour</span>
                      </button>
                    )}

                    {doc.status === 'done' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(doc.id, 'archived')}
                        title="Archiver définitivement"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Archive className="w-3.5 h-3.5" />
                        <span>Archiver</span>
                      </button>
                    )}

                    {!isLocked && (
                      <button
                        type="button"
                        onClick={() => openEditModal(doc)}
                        aria-label={`Modifier ${doc.title}`}
                        className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    )}

                    {confirmDeleteId === doc.id ? (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(doc.id)}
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
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(doc.id)}
                        aria-label={`Supprimer ${doc.title}`}
                        className="p-2 text-slate-400 hover:text-red-700 rounded-lg hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {editingDoc ? 'Modifier le dossier' : 'Nouveau dossier administratif'}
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

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Titre du document ou de la démarche *
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.paperworkTitleMax}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Ex: Déclaration TVA, Attestation URSSAF, Bail..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Catégorie
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as PaperworkCategory })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-600"
                  >
                    {(Object.keys(PAPERWORK_CATEGORY_LABELS) as PaperworkCategory[]).map(
                      (cat) => (
                        <option key={cat} value={cat}>
                          {PAPERWORK_CATEGORY_LABELS[cat]}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Statut
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as PaperworkStatus })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-600"
                  >
                    <option value="todo">À faire</option>
                    <option value="in_progress">En cours</option>
                    <option value="done">À jour</option>
                    <option value="archived">Archivé</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Référence / N° dossier
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.paperworkRefMax}
                    value={form.reference}
                    onChange={(e) => setForm({ ...form, reference: e.target.value })}
                    placeholder="Ex: CA3-2026-12"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Date d’échéance / validité
                  </label>
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Lien vers le document (Drive, portail, PDF en ligne)
                </label>
                <input
                  type="url"
                  maxLength={FIELD_LIMITS.paperworkUrlMax}
                  value={form.documentUrl}
                  onChange={(e) => setForm({ ...form, documentUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Notes & instructions
                </label>
                <textarea
                  rows={3}
                  maxLength={FIELD_LIMITS.paperworkNotesMax}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Pièces à préparer, contact comptable, numéro de contrat..."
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
                  {saving ? 'Enregistrement...' : editingDoc ? 'Mettre à jour' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
