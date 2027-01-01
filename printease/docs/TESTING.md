# PrintEase Testing Guide

## 1. Automated Unit & Security Tests (Vitest)

```bash
cd printease
npm test
```

Covered test suites:
- [tests/pricing.test.ts](../tests/pricing.test.ts): Dynamic pricing tiers (100+ B&W bulk rate, standard A4, spiral binding add-on, GST calculation, double-sided multiplier, passport photo sets).
- [tests/security.test.ts](../tests/security.test.ts): `scrypt` password hashing, HMAC-signed staff sessions, Razorpay HMAC-SHA256 signature verification & tamper rejection, signed private download URL verification, EICAR malware scan blocking, magic-byte file spoofing rejection, and QR payload token extraction.
- [tests/pdf.test.ts](../tests/pdf.test.ts): Multi-page PDF generation & `detectPageCount` verification via `pdf-lib`.

## 2. TypeScript & Production Build Checks

```bash
npm run typecheck
npm run lint
npm run build
```

## 3. End-to-End Manual Workflow Verification

1. **WhatsApp Automation Flow**:
   - On `/`, use the **WhatsApp Automation Simulator** (or `/admin/whatsapp`) to send `"Hi"` from `9876543210`.
   - Click the generated dynamic order link (`/shop/printease-studio?session=...`).
2. **Upload, Auto Page Count & Checkout**:
   - Upload a multi-page PDF and verify detected page count + live server-calculated breakdown.
   - Click **Pay & Generate Token**, authorize via the Razorpay Test Simulator (or Razorpay Test Mode card/UPI).
   - Confirm unique token (`PE-2026-XXXXXX`), QR code, and printable receipt (`/receipt/PE-2026-XXXXXX`).
3. **Shop Queue & Pickup Verification**:
   - Log in at `/login` as Staff (`staff@printease.in` / `Staff@123`) or Admin (`admin@printease.in` / `Admin@123`).
   - Open `/admin/orders` to inspect the order, download customer files, and advance status to `READY_FOR_PICKUP`.
   - Open `/admin/pickup`, enter the token ID (or `PEQR:...` payload), confirm handover, and verify double-redemption is blocked.
