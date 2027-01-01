# PrintEase System Architecture

## High-Level Flow

```
Customer WhatsApp ("Hi")
   │
   ▼
POST /api/webhooks/whatsapp (HMAC X-Hub-Signature-256 verified)
   │  └─ Creates temporary OrderSession + sends dynamic /shop/[slug]?session=... URL
   ▼
Customer Storefront (/shop/[slug])
   ├─ POST /api/uploads         -> Magic-byte check + Malware scan + pdf-lib page count -> Private Storage
   ├─ POST /api/pricing/calculate -> Authoritative DB PricingRule calculation
   ├─ POST /api/auth/otp/*      -> Sliding-window rate-limited OTP verification
   └─ POST /api/orders          -> Creates PENDING_PAYMENT order + OrderItems
         │
         ▼
POST /api/payments/create-order -> Razorpay Order ID
         │
         ▼
POST /api/payments/verify & POST /api/webhooks/razorpay
   └─ Atomic Prisma Transaction:
       1. Verify HMAC-SHA256 signature
       2. Mark Payment CAPTURED & Order PAID
       3. Increment TokenSequence -> Issue unique PE-YYYY-NNNNNN OrderToken + QR reference
       4. Dispatch WhatsApp confirmations to Customer & Shop Owner
         │
         ▼
Shop Queue (/admin/orders) -> RECEIVED -> PRINTING -> QUALITY_CHECK -> READY_FOR_PICKUP
         │
         ▼
Counter Pickup (/admin/pickup)
   └─ POST /api/pickup/verify -> POST /api/pickup/deliver
       1. Verify PAID + READY_FOR_PICKUP + !isRedeemed
       2. Create PickupRecord (employeeId, timestamp) + Mark DELIVERED + AuditLog
       3. Send WhatsApp delivery confirmation
```

## Database Schema (23 Models, All 20 Required Core Entities)

- **Identity & RBAC**: `Role`, `User`, `Employee`, `Customer`, `OtpVerification`
- **Multi-Shop & Catalog**: `Shop`, `ServiceCategory`, `Service`, `PricingRule`
- **Orders & Files**: `Order`, `OrderItem`, `UploadedFile`, `OrderStatusHistory`, `OrderSession`
- **Payments & Tokens**: `Payment`, `PaymentWebhook`, `Refund`, `OrderToken`, `TokenSequence`, `PickupRecord`
- **Messaging & Audit**: `WhatsAppMessage`, `Notification`, `AuditLog`

## Security Controls

- **Zero Public File URLs**: All uploads are written to `storage/private` outside `public/` and streamed only via `/api/files/[id]/download` after checking either an HMAC-signed time-limited URL or an authenticated shop staff/owning customer session.
- **No Trust in Client Payment Status**: Orders only become `PAID` and receive a token inside `finalizeVerifiedPayment()` after server-side HMAC-SHA256 verification.
- **RBAC Isolation**: `STAFF` accounts are blocked (`403`) from financial analytics, pricing edits, service mutations, refunds, employee creation, and shop settings. All queries scope strictly by `session.shopId`.
