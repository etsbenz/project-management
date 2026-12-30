/**
 * Security Rules Verification Suite ("Dirty Dozen" Payloads)
 * Maps each adversarial payload from security_spec.md against the Firestore rules invariants.
 */

export interface AdversarialTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'create' | 'update' | 'list' | 'get' | 'delete';
  auth: { uid: string; email_verified: boolean } | null;
  payload: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  enforcingRule: string;
}

export const DIRTY_DOZEN_CASES: AdversarialTestCase[] = [
  {
    id: 1,
    name: 'Unverified Email Spoof',
    collectionPath: '/inventory/item_01',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: false },
    payload: { ownerId: 'user_a', name: 'Cahier A4', sku: 'CAH-01' },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'isVerified() requires request.auth.token.email_verified == true'
  },
  {
    id: 2,
    name: 'Identity Spoofing on Create',
    collectionPath: '/inventory/item_02',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_b', name: 'Cahier A4', sku: 'CAH-01' },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'isValidInventoryItem enforces data.ownerId == request.auth.uid'
  },
  {
    id: 3,
    name: 'Shadow / Ghost Field Injection',
    collectionPath: '/inventory/item_03',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', name: 'Cahier A4', isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'isValidInventoryItem enforces data.keys().hasOnly(...)'
  },
  {
    id: 4,
    name: 'ID Poisoning (Oversized ID)',
    collectionPath: `/inventory/${'a'.repeat(200)}`,
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', name: 'Test' },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'isValidId(itemId) enforces id.size() <= 128 && ^[a-zA-Z0-9_\\-]+$'
  },
  {
    id: 5,
    name: 'Negative Stock / Negative Price',
    collectionPath: '/inventory/item_05',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', quantity: -5, salePriceHt: -10 },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'isValidInventoryItem enforces quantity >= 0 && salePriceHt >= 0'
  },
  {
    id: 6,
    name: 'Client Timestamp Forgery',
    collectionPath: '/invoices/inv_06',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'allow create enforces incoming().createdAt == request.time'
  },
  {
    id: 7,
    name: 'Owner Reassignment on Update',
    collectionPath: '/inventory/item_07',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_b' },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'allow update enforces incoming().ownerId == existing().ownerId'
  },
  {
    id: 8,
    name: 'Terminal State Bypass (Paid Invoice)',
    collectionPath: '/invoices/inv_paid_08',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: { status: 'draft', totalTtc: 0 },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'allow update enforces existing().status != "paid" && existing().status != "cancelled"'
  },
  {
    id: 9,
    name: 'Terminal State Bypass (Archived Paperwork)',
    collectionPath: '/paperwork/doc_arch_09',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: { status: 'todo' },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'allow update enforces existing().status != "archived"'
  },
  {
    id: 10,
    name: 'Orphaned / Cross-Tenant Invoice Line',
    collectionPath: '/invoices/user_b_inv/lines/line_10',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', invoiceId: 'user_b_inv' },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'Master Gate checks getAfter(/invoices/invoiceId).data.ownerId == request.auth.uid'
  },
  {
    id: 11,
    name: 'Non-Draft Invoice Line Mutation',
    collectionPath: '/invoices/sent_inv/lines/line_11',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: { quantity: 99 },
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'allow update checks get(/invoices/invoiceId).data.status == "draft"'
  },
  {
    id: 12,
    name: 'Blanket List Query Scraping',
    collectionPath: '/inventory',
    operation: 'list',
    auth: { uid: 'user_a', email_verified: true },
    payload: {},
    expectedResult: 'PERMISSION_DENIED',
    enforcingRule: 'allow list enforces existing().ownerId == request.auth.uid'
  }
];
