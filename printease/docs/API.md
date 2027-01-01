# PrintEase API Documentation

## Health
- `GET /api/health` — Returns database connectivity and integration mode (`live` vs `simulator`).

## Authentication & OTP
- `POST /api/auth/login` — Staff/Admin email + password login (`pe_session` HTTP-only cookie).
- `POST /api/auth/logout` — Clears session cookies.
- `GET /api/auth/me` — Returns current staff and/or customer session.
- `POST /api/auth/otp/request` — Rate-limited (5 req / 10 min) mobile OTP request.
- `POST /api/auth/otp/verify` — Verifies 6-digit OTP and sets `pe_customer` cookie.

## Multi-Shop & Catalog
- `GET /api/shops` — Lists active shops.
- `GET /api/shops/[slug]?session=...` — Returns shop config, categories, services, pricing rules, and optional WhatsApp session.
- `GET /api/services` / `POST /api/services` (Admin) — List or create services.
- `PATCH /api/services/[id]` / `DELETE /api/services/[id]` (Admin) — Update, disable, or delete service.
- `GET /api/pricing` / `POST /api/pricing` / `PATCH /api/pricing` / `DELETE /api/pricing` (Admin) — Manage dynamic pricing rules.
- `POST /api/pricing/calculate` — Calculates authoritative item-level & total pricing breakdown.

## Files & Storage
- `POST /api/uploads` — Multipart upload (`PDF`, `JPG`, `JPEG`, `PNG`, `DOC`, `DOCX`, `ZIP`), magic-byte check, malware scan, `pdf-lib` page counting.
- `PATCH /api/files/[id]` / `DELETE /api/files/[id]` — Rename or adjust manual page count / delete temp upload.
- `GET /api/files/[id]/download` — Authorized private download/preview stream.
- `POST /api/uploads/cleanup` — Removes expired unattached temporary files (Admin or `Bearer CRON_SECRET`).

## Orders, Payments & Tokens
- `GET /api/orders` — Shop orders (Staff/Admin) or customer order history (Customer session).
- `POST /api/orders` — Creates order with server-calculated totals.
- `GET /api/orders/track?token=PE-...&mobile=...` — Public/customer order tracking with QR code and status timeline.
- `GET /api/orders/[id]` / `PATCH /api/orders/[id]` / `DELETE /api/orders/[id]` — Inspect, update printing status, or cancel unpaid order.
- `GET /api/orders/[id]/receipt` — Printable receipt payload + QR code data URL.
- `POST /api/payments/create-order` — Creates Razorpay order.
- `POST /api/payments/verify` — Verifies Razorpay HMAC signature and atomically generates unique `PE-YYYY-NNNNNN` token.
- `POST /api/payments/refund` (Admin) — Initiates Razorpay refund.
- `POST /api/webhooks/razorpay` — Verified idempotent Razorpay webhook receiver.

## Pickup Verification & Admin
- `POST /api/pickup/verify` (Staff/Admin) — Validates token or QR payload.
- `POST /api/pickup/deliver` (Staff/Admin) — Confirms handover, prevents double redemption, creates `PickupRecord`, marks `DELIVERED`.
- `GET /api/admin/analytics` (Staff/Admin; revenue Admin-only)
- `GET /api/admin/customers` (Admin)
- `GET /api/admin/payments` (Admin)
- `GET /api/admin/employees` / `POST` / `PATCH` (Admin)
- `GET /api/admin/settings` / `PATCH` (Admin)
- `GET /api/admin/whatsapp` (Staff/Admin)
- `GET /api/admin/orders/export` (Admin) — CSV export.
- `GET /api/webhooks/whatsapp` / `POST /api/webhooks/whatsapp` — Official Meta WhatsApp Cloud API verification & webhook receiver.
