# PrintEase – Smart Photo Studio & Printing Automation Platform

PrintEase is a full-stack, multi-shop SaaS platform built with Next.js (TypeScript), PostgreSQL, Prisma ORM, Razorpay, and the official WhatsApp Business Cloud API. It automates local photo studios, photocopy shops, and document print centers from WhatsApp greeting to counter pickup.

## Key Features

- **Official WhatsApp Business Cloud API Automation**: Receives customer greetings (`Hi`, `Hello`, `Start`), verifies webhook signatures (`X-Hub-Signature-256`), prevents duplicate `wamid` processing, creates a secure temporary `OrderSession`, replies with a personalized dynamic order URL, and sends post-payment confirmations & pickup alerts to both customer and shop owner. Includes a built-in **Dev Mock Simulator** when Meta credentials are not configured.
- **Advanced Private File Upload**: Supports `PDF`, `JPG`, `JPEG`, `PNG`, `DOC`, `DOCX`, and `ZIP` with drag-and-drop, multi-file, folder selection (`webkitdirectory`), magic-byte validation, EICAR/AV scan hook, automatic `pdf-lib` page counting with manual adjustment, inline rename, preview, and HMAC-signed private download URLs (`/api/files/[id]/download`).
- **Dynamic Pricing Engine**: Database-driven `ServiceCategories`, `Services`, and `PricingRules` supporting per-page/set/file/flat rates, A4/A3 overrides, bulk page tiers, configurable double-sided multipliers, add-ons (Spiral Binding, Lamination, Scanning, Background Removal), and shop-level GST/tax.
- **Razorpay Verified Payments**: Server-side order creation, HMAC-SHA256 payment signature verification (`/api/payments/verify`), idempotent webhook processing (`/api/webhooks/razorpay`), refund management (`/api/payments/refund`), and a development-only **Razorpay Test Simulator** (disabled in production).
- **Atomic Order Tokens & QR Verification**: Generates unique sequential tokens (`PE-YYYY-NNNNNN`) inside PostgreSQL transactions **only after verified payment**, issues signed non-PII QR codes, printable receipts (`/receipt/[token]`), and a counter pickup verification terminal (`/admin/pickup`) preventing double redemption.
- **Role-Based Dashboards & Multi-Shop Isolation**:
  - **Customer**: Optional registration, guest OTP checkout, live order tracking (`/track`), order history (`/orders`), unpaid order cancellation.
  - **Admin / Shop Owner**: Full analytics, revenue charts, orders, services, pricing, customers, payments, refunds, employees, WhatsApp logs, CSV export, and shop settings.
  - **Staff / Employee**: Restricted access to printing queue, file downloads, status updates, and pickup token verification.
  - **Multi-Shop**: Storefronts isolated by slug (`/shop/printease-studio`, `/shop/abc-studio`).

## Quick Start (Local Development)

### 1. Prerequisites
- Node.js 20+
- PostgreSQL 15+ (or Docker via `docker compose up -d postgres`)

### 2. Configure Environment
```bash
cd printease
cp .env.example .env
```
Update `DATABASE_URL` in `.env` if your PostgreSQL credentials differ from `postgresql://postgres:postgres@localhost:5432/printease?schema=public`.

### 3. Install Dependencies, Migrate & Seed
```bash
npm install
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
```

### 4. Start the Application
```bash
npm run dev
```
Open `http://localhost:3000`.

## Demo Credentials & Test Data

- **Shop Admin**: `admin@printease.in` / `Admin@123` (Login at `/login`)
- **Shop Staff**: `staff@printease.in` / `Staff@123` (Login at `/login`)
- **Seeded Order Tokens**:
  - `PE-2026-000101` (Mobile: `9900112233` · Status: `READY_FOR_PICKUP`)
  - `PE-2026-000102` (Mobile: `9900445566` · Status: `PRINTING`)
  - `PE-2026-000103` (Mobile: `9900112233` · Status: `DELIVERED`)

## Activating Live Integrations

1. **Razorpay**: Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and `NEXT_PUBLIC_RAZORPAY_KEY_ID` in `.env`. Configure webhook URL `https://your-domain/api/webhooks/razorpay` for `payment.captured` and `order.paid`.
2. **WhatsApp Business Cloud API**: Set `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_VERIFY_TOKEN`, and `WHATSAPP_APP_SECRET` in `.env`. Configure Meta Webhook URL `https://your-domain/api/webhooks/whatsapp`.

## Testing

```bash
npm run typecheck
npm test
npm run build
```

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md), [docs/API.md](./docs/API.md), and [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) for full technical documentation.
