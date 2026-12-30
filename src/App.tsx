import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BookOpen,
  Building2,
  FileText,
  FolderCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Plus,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { BpuView } from './components/BpuView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InventoryView } from './components/InventoryView';
import { InvoicesView } from './components/InvoicesView';
import { PaperworkView } from './components/PaperworkView';
import { SettingsView } from './components/SettingsView';
import { loadBpuCatalog } from './lib/bpuCatalog';
import { auth, logOut } from './lib/firebase';
import {
  createInventoryItem,
  fetchCompanyProfile,
  fetchInventory,
  fetchInvoices,
  fetchPaperwork,
  seedSampleBusinessData,
  updatePaperworkStatus,
} from './lib/firestoreService';
import { getPreferredCurrency, setPreferredCurrency } from './lib/format';
import type {
  AppSection,
  BpuArticle,
  CompanyProfile,
  CurrencyCode,
  InventoryItem,
  Invoice,
  PaperworkDocument,
} from './types/business';

const NAV_ITEMS: {
  id: AppSection;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
  { id: 'bpu', label: 'BPU Tarifs', icon: BookOpen },
  { id: 'inventory', label: 'Stocks', icon: Package },
  { id: 'invoices', label: 'Factures', icon: FileText },
  { id: 'paperwork', label: 'Paperasse', icon: FolderCheck },
  { id: 'settings', label: 'Entreprise', icon: Building2 },
];

const SECTION_META: Record<
  AppSection,
  { title: string; ctaLabel: string | null }
> = {
  dashboard: { title: 'Tableau de bord', ctaLabel: 'Nouvelle facture' },
  bpu: { title: 'Bordereau des prix unitaires (BPU)', ctaLabel: 'Nouvelle facture' },
  inventory: { title: 'Suivi des stocks', ctaLabel: 'Nouvel article' },
  invoices: { title: 'Factures & règlements', ctaLabel: 'Nouvelle facture' },
  paperwork: { title: 'Paperasse & démarches', ctaLabel: 'Nouveau dossier' },
  settings: { title: 'Paramètres entreprise', ctaLabel: null },
};

function WorkspaceApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  const [section, setSection] = useState<AppSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currency, setCurrency] = useState<CurrencyCode>(() => getPreferredCurrency());

  const [company, setCompany] = useState<CompanyProfile | null>(null);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [paperwork, setPaperwork] = useState<PaperworkDocument[]>([]);
  const [bpuArticles, setBpuArticles] = useState<BpuArticle[]>([]);
  const [loadingBpu, setLoadingBpu] = useState(true);
  const [bpuError, setBpuError] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  // Signals to trigger contextual creation modal from top bar
  const [inventoryCreateSignal, setInventoryCreateSignal] = useState(0);
  const [invoiceCreateSignal, setInvoiceCreateSignal] = useState(0);
  const [paperworkCreateSignal, setPaperworkCreateSignal] = useState(0);
  const [pendingOpenInvoice, setPendingOpenInvoice] = useState<Invoice | null>(null);
  const [pendingBpuArticles, setPendingBpuArticles] = useState<BpuArticle[]>([]);

  if (asyncError) {
    throw asyncError;
  }

  useEffect(() => {
    let active = true;
    loadBpuCatalog()
      .then((list) => {
        if (active) {
          setBpuArticles(list);
          setBpuError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setBpuError(
            err instanceof Error ? err.message : 'Erreur lors du chargement du BPU.'
          );
        }
      })
      .finally(() => {
        if (active) setLoadingBpu(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const refreshAll = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setLoadingData(true);
    try {
      const [comp, inv, fac, pap] = await Promise.all([
        fetchCompanyProfile(uid),
        fetchInventory(uid),
        fetchInvoices(uid),
        fetchPaperwork(uid),
      ]);
      setCompany(comp);
      setInventory(inv);
      setInvoices(fac);
      setPaperwork(pap);
    } catch (error) {
      setAsyncError(error instanceof Error ? error : new Error(String(error)));
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && user) {
      refreshAll();
    } else if (authReady && !user) {
      setLoadingData(false);
      setCompany(null);
      setInventory([]);
      setInvoices([]);
      setPaperwork([]);
    }
  }, [authReady, user, refreshAll]);

  async function handleSeedSampleData() {
    if (!user) return;
    setSeeding(true);
    try {
      await seedSampleBusinessData(user.uid, user.email || '');
      await refreshAll();
    } catch (error) {
      setAsyncError(error instanceof Error ? error : new Error(String(error)));
    } finally {
      setSeeding(false);
    }
  }

  async function handleQuickCompletePaperwork(docId: string) {
    try {
      await updatePaperworkStatus(docId, 'done');
      await refreshAll();
    } catch (error) {
      setAsyncError(error instanceof Error ? error : new Error(String(error)));
    }
  }

  function handleChangeCurrency(next: CurrencyCode) {
    setPreferredCurrency(next);
    setCurrency(next);
  }

  function handleInvoiceFromBpu(selected: BpuArticle[]) {
    if (selected.length === 0) return;
    setPendingBpuArticles(selected);
    setSection('invoices');
  }

  async function handleImportBpuToStock(article: BpuArticle) {
    if (!user) return;
    try {
      await createInventoryItem(user.uid, {
        name: article.designation.slice(0, 120),
        sku: (article.code || 'BPU').slice(0, 40),
        category: (article.famille || 'BPU').slice(0, 60),
        quantity: 0,
        minThreshold: 5,
        unit: (article.unite || 'U').slice(0, 24),
        purchasePriceHt: 0,
        salePriceHt: article.estPourcentage ? 0 : article.prixUnitaire,
        tvaRate: company?.defaultTvaRate ?? 19,
        supplier: 'BPU',
        notes: `${article.chapitre} · ${article.typePrestation}`.slice(0, 500),
      });
      await refreshAll();
    } catch (error) {
      setAsyncError(error instanceof Error ? error : new Error(String(error)));
    }
  }

  function handlePrimaryCta() {
    if (section === 'inventory') {
      setInventoryCreateSignal((c) => c + 1);
    } else if (section === 'paperwork') {
      setPaperworkCreateSignal((c) => c + 1);
    } else if (section === 'invoices') {
      setInvoiceCreateSignal((c) => c + 1);
    } else if (section === 'dashboard' || section === 'bpu') {
      setSection('invoices');
      setInvoiceCreateSignal((c) => c + 1);
    }
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F5F6F8] flex items-center justify-center">
        <div className="text-sm font-medium text-slate-500">Chargement de votre espace...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  const meta = SECTION_META[section];
  const lowStockCount = inventory.filter((i) => i.quantity <= i.minThreshold).length;
  const pendingPaperworkCount = paperwork.filter(
    (p) => p.status === 'todo' || p.status === 'in_progress'
  ).length;

  return (
    <div className="min-h-screen bg-[#F5F6F8] flex">
      {/* Desktop Sidebar (240px) */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200 no-print">
        <div className="h-16 px-6 flex items-center border-b border-slate-100">
          <span className="text-lg font-bold tracking-tight text-slate-900 truncate">
            {company?.companyName || 'Comptoir'}
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Navigation principale">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            const countHint =
              item.id === 'inventory' && lowStockCount > 0
                ? lowStockCount
                : item.id === 'paperwork' && pendingPaperworkCount > 0
                  ? pendingPaperworkCount
                  : null;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3 whitespace-nowrap">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {countHint !== null && (
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {countHint}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 space-y-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {user.displayName || 'Utilisateur'}
            </p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => logOut()}
            className="w-full inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Se déconnecter</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden bg-slate-900/40 flex no-print">
          <div className="w-64 bg-white h-full flex flex-col border-r border-slate-200">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100">
              <span className="text-base font-bold text-slate-900 truncate">
                {company?.companyName || 'Comptoir'}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fermer le menu"
                className="p-1.5 text-slate-500 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                      active ? 'bg-blue-50 text-blue-700' : 'text-slate-700'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => logOut()}
                className="w-full inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Se déconnecter</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 md:pl-60 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb/Title left — Primary Action right */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Ouvrir le menu"
              className="md:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 whitespace-nowrap">
                Gestion
              </span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <h1 className="text-base font-semibold text-slate-900 truncate">
                {meta.title}
              </h1>
            </div>
          </div>

          {meta.ctaLabel && (
            <button
              type="button"
              onClick={handlePrimaryCta}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{meta.ctaLabel}</span>
            </button>
          )}
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto">
          {section === 'dashboard' && (
            <DashboardView
              inventory={inventory}
              invoices={invoices}
              paperwork={paperwork}
              loading={loadingData}
              seeding={seeding}
              onSeedSampleData={handleSeedSampleData}
              onNavigate={setSection}
              onOpenInvoice={(inv) => {
                setPendingOpenInvoice(inv);
                setSection('invoices');
              }}
              onQuickCompletePaperwork={handleQuickCompletePaperwork}
            />
          )}

          {section === 'bpu' && (
            <BpuView
              articles={bpuArticles}
              loading={loadingBpu}
              error={bpuError}
              onInvoiceArticles={handleInvoiceFromBpu}
              onImportToStock={handleImportBpuToStock}
            />
          )}

          {section === 'inventory' && (
            <InventoryView
              uid={user.uid}
              items={inventory}
              loading={loadingData}
              onRefresh={refreshAll}
              externalCreateSignal={inventoryCreateSignal}
            />
          )}

          {section === 'invoices' && (
            <InvoicesView
              uid={user.uid}
              invoices={invoices}
              inventory={inventory}
              bpuArticles={bpuArticles}
              company={company}
              loading={loadingData}
              onRefresh={refreshAll}
              externalCreateSignal={invoiceCreateSignal}
              initialOpenInvoice={pendingOpenInvoice}
              onClearInitialOpenInvoice={() => setPendingOpenInvoice(null)}
              pendingBpuArticles={pendingBpuArticles}
              onClearPendingBpu={() => setPendingBpuArticles([])}
            />
          )}

          {section === 'paperwork' && (
            <PaperworkView
              uid={user.uid}
              documents={paperwork}
              loading={loadingData}
              onRefresh={refreshAll}
              externalCreateSignal={paperworkCreateSignal}
            />
          )}

          {section === 'settings' && (
            <SettingsView
              uid={user.uid}
              userEmail={user.email || ''}
              company={company}
              currency={currency}
              existingInvoices={invoices}
              existingPaperwork={paperwork}
              onChangeCurrency={handleChangeCurrency}
              onRefresh={refreshAll}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
