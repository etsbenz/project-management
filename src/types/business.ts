import type { Timestamp } from 'firebase/firestore';

export type AppSection = 'dashboard' | 'bpu' | 'inventory' | 'invoices' | 'paperwork' | 'settings';

export type CurrencyCode = 'DZD' | 'EUR';

export interface BpuArticle {
  code: string;
  famille: string;
  chapitre: string;
  designation: string;
  unite: string;
  prixUnitaire: number;
  estPourcentage: boolean;
  typePrestation: string;
}

export interface CompanyProfile {
  ownerId: string;
  companyName: string;
  siret: string;
  tvaNumber: string;
  address: string;
  email: string;
  phone: string;
  invoicePrefix: string;
  defaultTvaRate: number;
  footerNotes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface InventoryItem {
  id: string;
  ownerId: string;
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
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';

export interface Invoice {
  id: string;
  ownerId: string;
  invoiceNumber: string;
  clientName: string;
  clientEmail: string;
  clientAddress: string;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  subtotalHt: number;
  tvaAmount: number;
  totalTtc: number;
  lineCount: number;
  notes: string;
  paidAt: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface InvoiceLine {
  id: string;
  ownerId: string;
  invoiceId: string;
  inventoryItemId: string;
  description: string;
  quantity: number;
  unitPriceHt: number;
  tvaRate: number;
  lineTotalHt: number;
  sortOrder: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type PaperworkCategory =
  | 'fiscal'
  | 'social'
  | 'juridique'
  | 'contrats'
  | 'assurances'
  | 'fournisseurs'
  | 'autre';

export type PaperworkStatus = 'todo' | 'in_progress' | 'done' | 'archived';

export interface PaperworkDocument {
  id: string;
  ownerId: string;
  title: string;
  category: PaperworkCategory;
  reference: string;
  status: PaperworkStatus;
  dueDate: string;
  documentUrl: string;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

// Validation constants synchronized verbatim with firebase-blueprint.json
export const FIELD_LIMITS = {
  ownerIdMax: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  invoicePrefixPattern: /^[A-Z0-9-]+$/,
  datePattern: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  urlPattern: /^https?:\/\/.*/,
  companyNameMax: 120,
  siretMax: 32,
  tvaNumberMax: 32,
  addressMax: 300,
  emailMax: 120,
  phoneMax: 40,
  invoicePrefixMax: 12,
  footerNotesMax: 500,
  itemNameMax: 120,
  skuMax: 40,
  categoryMax: 60,
  unitMax: 24,
  supplierMax: 120,
  itemNotesMax: 500,
  invoiceNumberMax: 40,
  clientNameMax: 120,
  invoiceNotesMax: 500,
  lineDescriptionMax: 200,
  paperworkTitleMax: 160,
  paperworkRefMax: 80,
  paperworkUrlMax: 400,
  paperworkNotesMax: 1000,
  maxLinesPerInvoice: 50,
} as const;
