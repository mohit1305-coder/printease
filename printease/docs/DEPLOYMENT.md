# PrintEase Deployment Guide

## Option 1: Docker Compose (Recommended Self-Hosted)

```bash
cd printease
docker compose up --build -d
docker compose exec app npm run prisma:seed
```

## Option 2: Vercel + Managed PostgreSQL + S3

1. Provision Managed PostgreSQL (Neon, Supabase, RDS, or Render Postgres).
2. Configure environment variables in Vercel / Render:
   - `DATABASE_URL`
   - `APP_URL` and `NEXT_PUBLIC_APP_URL`
   - `SESSION_SECRET`, `FILE_SIGNING_SECRET`, `QR_SIGNING_SECRET` (32+ random chars each)
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`
   - `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`
   - `CRON_SECRET`
3. Run database migrations:
   ```bash
   npx prisma migrate deploy
   npm run prisma:seed
   ```
4. Set up a daily Vercel Cron / Render Cron calling `POST /api/uploads/cleanup` with header `Authorization: Bearer <CRON_SECRET>` to purge expired temporary uploads.
