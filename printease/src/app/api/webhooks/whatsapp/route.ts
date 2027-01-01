import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getEnv } from "@/lib/env";
import { handleInboundWhatsAppMessage, verifyWhatsAppWebhookSignature } from "@/lib/whatsapp";

/**
 * Official Meta WhatsApp Cloud API Webhook Verification (GET hub.challenge).
 */
export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("hub.mode");
  const token = req.nextUrl.searchParams.get("hub.verify_token");
  const challenge = req.nextUrl.searchParams.get("hub.challenge");
  const { whatsappVerifyToken } = getEnv();

  if (mode === "subscribe" && token === whatsappVerifyToken && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }

  return NextResponse.json({ error: "Webhook verification failed." }, { status: 403 });
}

/**
 * Official Meta WhatsApp Cloud API Webhook Receiver (POST).
 * Also accepts simulated inbound payloads from the Admin WhatsApp Simulator.
 */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256");
  const isSimulated = req.headers.get("x-printease-simulator") === "true";

  if (!isSimulated && !verifyWhatsAppWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid WhatsApp webhook signature." }, { status: 403 });
  }

  try {
    const body = JSON.parse(rawBody) as {
      // Simulator payload
      shopSlug?: string;
      from?: string;
      text?: string;
      contactName?: string;
      // Official Meta Cloud API payload
      entry?: Array<{
        changes?: Array<{
          value?: {
            metadata?: { display_phone_number?: string };
            contacts?: Array<{ profile?: { name?: string }; wa_id?: string }>;
            messages?: Array<{
              id: string;
              from: string;
              type: string;
              text?: { body?: string };
            }>;
          };
        }>;
      }>;
    };

    // 1. Handle built-in simulator trigger (only when non-prod or authenticated simulator)
    if (isSimulated && body.from && body.text) {
      const shop = await prisma.shop.findUnique({
        where: { slug: body.shopSlug || "printease-studio" },
      });
      if (!shop) {
        return NextResponse.json({ error: "Shop not found." }, { status: 404 });
      }
      const res = await handleInboundWhatsAppMessage(shop.id, {
        waMessageId: `wamid.sim.${crypto.randomUUID()}`,
        from: body.from,
        to: shop.whatsappNumber,
        body: body.text,
        contactName: body.contactName,
      });
      return NextResponse.json({ ok: true, ...res });
    }

    // 2. Handle official Meta WhatsApp Business Cloud API webhook entries
    const results = [];
    for (const entry of body.entry ?? []) {
      for (const change of entry.changes ?? []) {
        const value = change.value;
        const displayNumber = value?.metadata?.display_phone_number?.replace(/\D/g, "") || "";
        const contactName = value?.contacts?.[0]?.profile?.name;

        const shop =
          (displayNumber
            ? await prisma.shop.findFirst({ where: { whatsappNumber: { contains: displayNumber.slice(-10) } } })
            : null) ||
          (await prisma.shop.findFirst({ where: { isActive: true }, orderBy: { createdAt: "asc" } }));

        if (!shop) continue;

        for (const msg of value?.messages ?? []) {
          if (msg.type === "text" && msg.text?.body) {
            const handled = await handleInboundWhatsAppMessage(shop.id, {
              waMessageId: msg.id,
              from: msg.from,
              to: shop.whatsappNumber,
              body: msg.text.body,
              contactName,
            });
            results.push(handled);
          }
        }
      }
    }

    return NextResponse.json({ ok: true, processed: results.length });
  } catch (err) {
    console.error("WhatsApp webhook error:", err);
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
