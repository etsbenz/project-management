# Security Specification — Comptoir Gestion

## 1. Data Invariants
1. **Strict Ownership**: Every document in `/users/{userId}/private/{docId}`, `/inventory/{itemId}`, `/invoices/{invoiceId}`, `/invoices/{invoiceId}/lines/{lineId}`, and `/paperwork/{docId}` belongs exclusively to a single verified user (`ownerId == request.auth.uid`).
2. **PII Isolation**: Company contact details, SIRET, email, phone, and address are isolated under `/users/{userId}/private/company`, readable and writable only when `request.auth.uid == userId` and `email_verified == true`.
3. **Master Gate Relational Integrity**: Every `/invoices/{invoiceId}/lines/{lineId}` document must reference an existing (or same-batch created) parent `/invoices/{invoiceId}` whose `ownerId == request.auth.uid`, and mutations to lines are forbidden unless the parent invoice is in `draft` status.
4. **Immutable Ownership & Temporal Integrity**: `ownerId`, `invoiceId` (on lines), and `createdAt` can never be changed after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
5. **Terminal State Locking**: Invoices in `'paid'` or `'cancelled'` status and paperwork in `'archived'` status cannot be modified after reaching those terminal states.
6. **Strict Schema Enforcement**: Every create enforces `keys().hasAll(...) && keys().hasOnly(...)` with strict type, range, and string length constraints; every update is split into named action branches using `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Email Spoof**: Authenticated token with `email_verified: false` attempting to create an inventory item. -> Expected: `PERMISSION_DENIED`.
2. **Identity Spoofing on Create**: User A creating `/inventory/item1` with `ownerId: "user_b"`. -> Expected: `PERMISSION_DENIED`.
3. **Shadow / Ghost Field Injection**: User A creating `/inventory/item1` with all valid fields plus `isAdmin: true`. -> Expected: `PERMISSION_DENIED`.
4. **ID Poisoning**: Creating `/inventory/` with a 200-char or `../hack` document ID. -> Expected: `PERMISSION_DENIED`.
5. **Negative Stock / Negative Price**: Creating `/inventory/item1` with `quantity: -5` or `salePriceHt: -10`. -> Expected: `PERMISSION_DENIED`.
6. **Client Timestamp Forgery**: Creating `/invoices/inv1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`. -> Expected: `PERMISSION_DENIED`.
7. **Owner Reassignment on Update**: Updating `/inventory/item1` to change `ownerId` to another UID. -> Expected: `PERMISSION_DENIED`.
8. **Terminal State Bypass (Invoice)**: Attempting to update `totalTtc` or `status` on an invoice whose `existing().status == 'paid'`. -> Expected: `PERMISSION_DENIED`.
9. **Terminal State Bypass (Paperwork)**: Attempting to modify a paperwork document whose `existing().status == 'archived'`. -> Expected: `PERMISSION_DENIED`.
10. **Orphaned / Cross-Tenant Invoice Line**: User A creating `/invoices/user_b_invoice/lines/line1` with `ownerId: "user_a"`. -> Expected: `PERMISSION_DENIED`.
11. **Non-Draft Line Mutation**: Updating a line item under an invoice whose status is `'sent'` or `'paid'`. -> Expected: `PERMISSION_DENIED`.
12. **Blanket List Query Scraping**: User A calling `list` on `/inventory` or `/invoices` without filtering by `ownerId == user_a`. -> Expected: `PERMISSION_DENIED`.
