import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  FIELD_LIMITS,
  type CompanyProfile,
  type InventoryItem,
  type Invoice,
  type InvoiceLine,
  type InvoiceStatus,
  type PaperworkDocument,
  type PaperworkStatus,
} from '../types/business';
import { addDaysIso, todayIso } from './format';
import { db, handleFirestoreError, OperationType } from './firebase';

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clampStr(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function clampNum(value: number, min: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n * 100) / 100));
}

// --- Company Profile ---

export async function fetchCompanyProfile(uid: string): Promise<CompanyProfile | null> {
  const path = `users/${uid}/private/company`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'company'));
    if (!snap.exists()) return null;
    return snap.data() as CompanyProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCompanyProfile(
  uid: string,
  input: Omit<CompanyProfile, 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `users/${uid}/private/company`;
  const ref = doc(db, 'users', uid, 'private', 'company');
  const cleanPrefix = (input.invoicePrefix || 'FAC')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, FIELD_LIMITS.invoicePrefixMax) || 'FAC';

  const payload = {
    companyName: clampStr(input.companyName || 'Mon Entreprise', FIELD_LIMITS.companyNameMax),
    siret: clampStr(input.siret || '', FIELD_LIMITS.siretMax),
    tvaNumber: clampStr(input.tvaNumber || '', FIELD_LIMITS.tvaNumberMax),
    address: clampStr(input.address || '', FIELD_LIMITS.addressMax),
    email: clampStr(input.email || '', FIELD_LIMITS.emailMax),
    phone: clampStr(input.phone || '', FIELD_LIMITS.phoneMax),
    invoicePrefix: cleanPrefix,
    defaultTvaRate: clampNum(input.defaultTvaRate, 0, 100),
    footerNotes: clampStr(input.footerNotes || '', FIELD_LIMITS.footerNotesMax),
  };

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Inventory ---

export async function fetchInventory(uid: string): Promise<InventoryItem[]> {
  const path = 'inventory';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<InventoryItem, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface InventoryInput {
  name: string;
  sku: string;
  category: string;
  quantity: number;
  minThreshold: number;
  unit: string;
  purchasePriceHt: number;
  salePriceHt: number;
  tvaRate: number;
  supplier: string;
  notes: string;
}

export async function createInventoryItem(uid: string, input: InventoryInput): Promise<string> {
  const itemId = makeDocId('inv');
  const path = `inventory/${itemId}`;
  try {
    await setDoc(doc(db, 'inventory', itemId), {
      ownerId: uid,
      name: clampStr(input.name, FIELD_LIMITS.itemNameMax),
      sku: clampStr(input.sku, FIELD_LIMITS.skuMax),
      category: clampStr(input.category || 'Général', FIELD_LIMITS.categoryMax),
      quantity: clampNum(input.quantity, 0, 1000000),
      minThreshold: clampNum(input.minThreshold, 0, 1000000),
      unit: clampStr(input.unit || 'unité', FIELD_LIMITS.unitMax),
      purchasePriceHt: clampNum(input.purchasePriceHt, 0, 10000000),
      salePriceHt: clampNum(input.salePriceHt, 0, 10000000),
      tvaRate: clampNum(input.tvaRate, 0, 100),
      supplier: clampStr(input.supplier || '', FIELD_LIMITS.supplierMax),
      notes: clampStr(input.notes || '', FIELD_LIMITS.itemNotesMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return itemId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateInventoryItem(
  itemId: string,
  input: InventoryInput
): Promise<void> {
  const path = `inventory/${itemId}`;
  try {
    await updateDoc(doc(db, 'inventory', itemId), {
      name: clampStr(input.name, FIELD_LIMITS.itemNameMax),
      sku: clampStr(input.sku, FIELD_LIMITS.skuMax),
      category: clampStr(input.category || 'Général', FIELD_LIMITS.categoryMax),
      quantity: clampNum(input.quantity, 0, 1000000),
      minThreshold: clampNum(input.minThreshold, 0, 1000000),
      unit: clampStr(input.unit || 'unité', FIELD_LIMITS.unitMax),
      purchasePriceHt: clampNum(input.purchasePriceHt, 0, 10000000),
      salePriceHt: clampNum(input.salePriceHt, 0, 10000000),
      tvaRate: clampNum(input.tvaRate, 0, 100),
      supplier: clampStr(input.supplier || '', FIELD_LIMITS.supplierMax),
      notes: clampStr(input.notes || '', FIELD_LIMITS.itemNotesMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adjustInventoryQuantity(itemId: string, newQuantity: number): Promise<void> {
  const path = `inventory/${itemId}`;
  try {
    await updateDoc(doc(db, 'inventory', itemId), {
      quantity: clampNum(newQuantity, 0, 1000000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInventoryItem(itemId: string): Promise<void> {
  const path = `inventory/${itemId}`;
  try {
    await deleteDoc(doc(db, 'inventory', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Invoices & Lines ---

export async function fetchInvoices(uid: string): Promise<Invoice[]> {
  const path = 'invoices';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Invoice, 'id'>) }))
      .sort((a, b) => b.issueDate.localeCompare(a.issueDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchInvoiceLines(uid: string, invoiceId: string): Promise<InvoiceLine[]> {
  const path = `invoices/${invoiceId}/lines`;
  try {
    const q = query(
      collection(db, 'invoices', invoiceId, 'lines'),
      where('ownerId', '==', uid),
      limit(FIELD_LIMITS.maxLinesPerInvoice)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<InvoiceLine, 'id'>) }))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface InvoiceLineDraft {
  inventoryItemId: string;
  description: string;
  quantity: number;
  unitPriceHt: number;
  tvaRate: number;
}

export interface InvoiceInput {
  invoiceNumber: string;
  clientName: string;
  clientEmail: string;
  clientAddress: string;
  issueDate: string;
  dueDate: string;
  status: 'draft' | 'sent';
  notes: string;
  lines: InvoiceLineDraft[];
  deductStock?: boolean;
}

export function computeInvoiceTotals(lines: InvoiceLineDraft[]) {
  let subtotalHt = 0;
  let tvaAmount = 0;
  for (const line of lines) {
    const qty = clampNum(line.quantity, 0.01, 1000000);
    const price = clampNum(line.unitPriceHt, 0, 10000000);
    const tva = clampNum(line.tvaRate, 0, 100);
    const lineHt = Math.round(qty * price * 100) / 100;
    const lineTva = Math.round(lineHt * (tva / 100) * 100) / 100;
    subtotalHt += lineHt;
    tvaAmount += lineTva;
  }
  subtotalHt = Math.round(subtotalHt * 100) / 100;
  tvaAmount = Math.round(tvaAmount * 100) / 100;
  const totalTtc = Math.round((subtotalHt + tvaAmount) * 100) / 100;
  return { subtotalHt, tvaAmount, totalTtc };
}

export async function createInvoiceWithLines(
  uid: string,
  input: InvoiceInput,
  currentInventory: InventoryItem[]
): Promise<string> {
  const invoiceId = makeDocId('fac');
  const path = `invoices/${invoiceId}`;
  const validLines = input.lines.slice(0, FIELD_LIMITS.maxLinesPerInvoice);
  if (validLines.length === 0) {
    throw new Error('Une facture doit contenir au moins une ligne.');
  }

  const totals = computeInvoiceTotals(validLines);

  try {
    const batch = writeBatch(db);
    const invRef = doc(db, 'invoices', invoiceId);
    batch.set(invRef, {
      ownerId: uid,
      invoiceNumber: clampStr(input.invoiceNumber, FIELD_LIMITS.invoiceNumberMax),
      clientName: clampStr(input.clientName, FIELD_LIMITS.clientNameMax),
      clientEmail: clampStr(input.clientEmail || '', FIELD_LIMITS.emailMax),
      clientAddress: clampStr(input.clientAddress || '', FIELD_LIMITS.addressMax),
      issueDate: input.issueDate,
      dueDate: input.dueDate,
      status: input.status,
      subtotalHt: totals.subtotalHt,
      tvaAmount: totals.tvaAmount,
      totalTtc: totals.totalTtc,
      lineCount: validLines.length,
      notes: clampStr(input.notes || '', FIELD_LIMITS.invoiceNotesMax),
      paidAt: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    validLines.forEach((line, idx) => {
      const lineId = makeDocId(`ln${idx}`);
      const lineRef = doc(db, 'invoices', invoiceId, 'lines', lineId);
      const qty = clampNum(line.quantity, 0.01, 1000000);
      const price = clampNum(line.unitPriceHt, 0, 10000000);
      const tva = clampNum(line.tvaRate, 0, 100);
      const lineTotalHt = Math.round(qty * price * 100) / 100;

      batch.set(lineRef, {
        ownerId: uid,
        invoiceId,
        inventoryItemId: clampStr(line.inventoryItemId || '', FIELD_LIMITS.ownerIdMax),
        description: clampStr(line.description, FIELD_LIMITS.lineDescriptionMax),
        quantity: qty,
        unitPriceHt: price,
        tvaRate: tva,
        lineTotalHt,
        sortOrder: idx,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    // Optional stock deduction when creating & issuing invoice directly
    if (input.deductStock && input.status === 'sent') {
      const stockReductionMap = new Map<string, number>();
      for (const line of validLines) {
        if (line.inventoryItemId) {
          stockReductionMap.set(
            line.inventoryItemId,
            (stockReductionMap.get(line.inventoryItemId) || 0) + line.quantity
          );
        }
      }
      for (const [invItemId, qtyToDeduct] of stockReductionMap.entries()) {
        const found = currentInventory.find((i) => i.id === invItemId);
        if (found) {
          const nextQty = Math.max(0, Math.round((found.quantity - qtyToDeduct) * 100) / 100);
          batch.update(doc(db, 'inventory', invItemId), {
            quantity: nextQty,
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    await batch.commit();
    return invoiceId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDraftInvoiceWithLines(
  uid: string,
  invoiceId: string,
  input: Omit<InvoiceInput, 'status' | 'deductStock'>,
  previousLines: InvoiceLine[]
): Promise<void> {
  const path = `invoices/${invoiceId}`;
  const validLines = input.lines.slice(0, FIELD_LIMITS.maxLinesPerInvoice);
  if (validLines.length === 0) {
    throw new Error('Une facture doit contenir au moins une ligne.');
  }
  const totals = computeInvoiceTotals(validLines);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'invoices', invoiceId), {
      invoiceNumber: clampStr(input.invoiceNumber, FIELD_LIMITS.invoiceNumberMax),
      clientName: clampStr(input.clientName, FIELD_LIMITS.clientNameMax),
      clientEmail: clampStr(input.clientEmail || '', FIELD_LIMITS.emailMax),
      clientAddress: clampStr(input.clientAddress || '', FIELD_LIMITS.addressMax),
      issueDate: input.issueDate,
      dueDate: input.dueDate,
      subtotalHt: totals.subtotalHt,
      tvaAmount: totals.tvaAmount,
      totalTtc: totals.totalTtc,
      lineCount: validLines.length,
      notes: clampStr(input.notes || '', FIELD_LIMITS.invoiceNotesMax),
      updatedAt: serverTimestamp(),
    });

    for (const oldLine of previousLines) {
      batch.delete(doc(db, 'invoices', invoiceId, 'lines', oldLine.id));
    }

    validLines.forEach((line, idx) => {
      const lineId = makeDocId(`ln${idx}`);
      const qty = clampNum(line.quantity, 0.01, 1000000);
      const price = clampNum(line.unitPriceHt, 0, 10000000);
      const tva = clampNum(line.tvaRate, 0, 100);
      const lineTotalHt = Math.round(qty * price * 100) / 100;

      batch.set(doc(db, 'invoices', invoiceId, 'lines', lineId), {
        ownerId: uid,
        invoiceId,
        inventoryItemId: clampStr(line.inventoryItemId || '', FIELD_LIMITS.ownerIdMax),
        description: clampStr(line.description, FIELD_LIMITS.lineDescriptionMax),
        quantity: qty,
        unitPriceHt: price,
        tvaRate: tva,
        lineTotalHt,
        sortOrder: idx,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateInvoiceStatus(
  invoiceId: string,
  status: InvoiceStatus,
  paidAt = ''
): Promise<void> {
  const path = `invoices/${invoiceId}`;
  try {
    await updateDoc(doc(db, 'invoices', invoiceId), {
      status,
      paidAt: status === 'paid' ? paidAt || todayIso() : '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDraftInvoice(uid: string, invoiceId: string): Promise<void> {
  const path = `invoices/${invoiceId}`;
  try {
    const lines = await fetchInvoiceLines(uid, invoiceId);
    const batch = writeBatch(db);
    for (const line of lines) {
      batch.delete(doc(db, 'invoices', invoiceId, 'lines', line.id));
    }
    batch.delete(doc(db, 'invoices', invoiceId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Paperwork ---

export async function fetchPaperwork(uid: string): Promise<PaperworkDocument[]> {
  const path = 'paperwork';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<PaperworkDocument, 'id'>),
      }))
      .sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface PaperworkInput {
  title: string;
  category: PaperworkDocument['category'];
  reference: string;
  status: PaperworkStatus;
  dueDate: string;
  documentUrl: string;
  notes: string;
}

export async function createPaperworkDocument(
  uid: string,
  input: PaperworkInput
): Promise<string> {
  const docId = makeDocId('pap');
  const path = `paperwork/${docId}`;
  const cleanUrl = input.documentUrl.trim();
  const validUrl =
    cleanUrl && FIELD_LIMITS.urlPattern.test(cleanUrl)
      ? clampStr(cleanUrl, FIELD_LIMITS.paperworkUrlMax)
      : '';

  try {
    await setDoc(doc(db, 'paperwork', docId), {
      ownerId: uid,
      title: clampStr(input.title, FIELD_LIMITS.paperworkTitleMax),
      category: input.category,
      reference: clampStr(input.reference || '', FIELD_LIMITS.paperworkRefMax),
      status: input.status,
      dueDate: FIELD_LIMITS.datePattern.test(input.dueDate) ? input.dueDate : '',
      documentUrl: validUrl,
      notes: clampStr(input.notes || '', FIELD_LIMITS.paperworkNotesMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePaperworkDocument(
  docId: string,
  input: PaperworkInput
): Promise<void> {
  const path = `paperwork/${docId}`;
  const cleanUrl = input.documentUrl.trim();
  const validUrl =
    cleanUrl && FIELD_LIMITS.urlPattern.test(cleanUrl)
      ? clampStr(cleanUrl, FIELD_LIMITS.paperworkUrlMax)
      : '';

  try {
    await updateDoc(doc(db, 'paperwork', docId), {
      title: clampStr(input.title, FIELD_LIMITS.paperworkTitleMax),
      category: input.category,
      reference: clampStr(input.reference || '', FIELD_LIMITS.paperworkRefMax),
      status: input.status,
      dueDate: FIELD_LIMITS.datePattern.test(input.dueDate) ? input.dueDate : '',
      documentUrl: validUrl,
      notes: clampStr(input.notes || '', FIELD_LIMITS.paperworkNotesMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePaperworkStatus(
  docId: string,
  status: PaperworkStatus
): Promise<void> {
  const path = `paperwork/${docId}`;
  try {
    await updateDoc(doc(db, 'paperwork', docId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePaperworkDocument(docId: string): Promise<void> {
  const path = `paperwork/${docId}`;
  try {
    await deleteDoc(doc(db, 'paperwork', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Explicit Manual Sample Seeding (<= 10 docs total, user-triggered only) ---

export async function seedSampleBusinessData(uid: string, userEmail: string): Promise<void> {
  const companyRef = doc(db, 'users', uid, 'private', 'company');
  let hasCompany = false;
  try {
    const companySnap = await getDoc(companyRef);
    hasCompany = companySnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}/private/company`);
  }

  const batch = writeBatch(db);

  // 1. Company profile (1 doc, only if not already created)
  if (!hasCompany) {
    batch.set(companyRef, {
      ownerId: uid,
      companyName: 'Atelier Lumière & Bois',
      siret: '892 410 358 00024',
      tvaNumber: 'FR42892410358',
      address: '14 Rue des Artisans, 69007 Lyon',
      email: userEmail || 'contact@atelier-lumiere.fr',
      phone: '04 78 12 34 56',
      invoicePrefix: 'FAC',
      defaultTvaRate: 20,
      footerNotes: 'Paiement à 30 jours. Pas d’escompte pour règlement anticipé.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 2. Inventory (3 docs)
  const inv1 = makeDocId('inv');
  batch.set(doc(db, 'inventory', inv1), {
    ownerId: uid,
    name: 'Panneau chêne massif 200x60 cm',
    sku: 'BOIS-CH-200',
    category: 'Matériaux',
    quantity: 14,
    minThreshold: 5,
    unit: 'unité',
    purchasePriceHt: 68,
    salePriceHt: 145,
    tvaRate: 20,
    supplier: 'Scierie du Jura',
    notes: 'Épaisseur 28 mm, finition brute poncée.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const inv2 = makeDocId('inv');
  batch.set(doc(db, 'inventory', inv2), {
    ownerId: uid,
    name: 'Vernis mat écologique 2,5 L',
    sku: 'FIN-VER-25',
    category: 'Finitions',
    quantity: 3,
    minThreshold: 4,
    unit: 'unité',
    purchasePriceHt: 24,
    salePriceHt: 52,
    tvaRate: 20,
    supplier: 'Lasure Pro',
    notes: 'Commander avant fin de semaine.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const inv3 = makeDocId('inv');
  batch.set(doc(db, 'inventory', inv3), {
    ownerId: uid,
    name: 'Kit fixation murale acier noir',
    sku: 'QUIN-FIX-08',
    category: 'Quincaillerie',
    quantity: 0,
    minThreshold: 10,
    unit: 'lot',
    purchasePriceHt: 6.5,
    salePriceHt: 18,
    tvaRate: 20,
    supplier: 'Métal & Vis',
    notes: 'En réapprovisionnement fournisseur.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 3. Invoices (2 invoices + 2 lines = 4 docs; created as 'sent' per rules, then fac1 marked 'paid')
  const fac1 = makeDocId('fac');
  batch.set(doc(db, 'invoices', fac1), {
    ownerId: uid,
    invoiceNumber: 'FAC-2026-001',
    clientName: 'Boulangerie Saint-Jean',
    clientEmail: 'compta@boulangerie-sj.fr',
    clientAddress: '8 Place Saint-Jean, 69005 Lyon',
    issueDate: addDaysIso(-12),
    dueDate: addDaysIso(18),
    status: 'sent',
    subtotalHt: 580,
    tvaAmount: 116,
    totalTtc: 696,
    lineCount: 1,
    notes: 'Pose comptoir chêne sur mesure.',
    paidAt: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'invoices', fac1, 'lines', makeDocId('ln0')), {
    ownerId: uid,
    invoiceId: fac1,
    inventoryItemId: inv1,
    description: 'Panneau chêne massif 200x60 cm (fourniture & découpe)',
    quantity: 4,
    unitPriceHt: 145,
    tvaRate: 20,
    lineTotalHt: 580,
    sortOrder: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const fac2 = makeDocId('fac');
  batch.set(doc(db, 'invoices', fac2), {
    ownerId: uid,
    invoiceNumber: 'FAC-2026-002',
    clientName: 'Cabinet Architecture Moreau',
    clientEmail: 'factures@moreau-archi.fr',
    clientAddress: '27 Cours Gambetta, 69003 Lyon',
    issueDate: addDaysIso(-5),
    dueDate: addDaysIso(25),
    status: 'sent',
    subtotalHt: 394,
    tvaAmount: 78.8,
    totalTtc: 472.8,
    lineCount: 1,
    notes: 'Livraison prévue mardi matin.',
    paidAt: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'invoices', fac2, 'lines', makeDocId('ln0')), {
    ownerId: uid,
    invoiceId: fac2,
    inventoryItemId: inv2,
    description: 'Tablettes chêne + finition vernis mat',
    quantity: 2,
    unitPriceHt: 197,
    tvaRate: 20,
    lineTotalHt: 394,
    sortOrder: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 4. Paperwork (2 docs)
  batch.set(doc(db, 'paperwork', makeDocId('pap')), {
    ownerId: uid,
    title: 'Déclaration TVA mensuelle (CA3)',
    category: 'fiscal',
    reference: 'TVA-2026-12',
    status: 'todo',
    dueDate: addDaysIso(9),
    documentUrl: '',
    notes: 'Vérifier le total des factures encaissées et les factures fournisseurs avant saisie.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'paperwork', makeDocId('pap')), {
    ownerId: uid,
    title: 'Attestation Assurance Décennale & RC Pro',
    category: 'assurances',
    reference: 'POL-88412-AX',
    status: 'done',
    dueDate: addDaysIso(120),
    documentUrl: '',
    notes: 'Attestation 2026 reçue et prête à joindre aux devis.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    await updateInvoiceStatus(fac1, 'paid', addDaysIso(-4));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedSampleBusinessData');
  }
}
