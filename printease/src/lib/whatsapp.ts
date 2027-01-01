import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { getEnv } from "./env";
import { prisma } from "./prisma";
import { recordNotification } from "./audit";

export interface InboundWhatsAppText {
  waMessageId: string;
  from: string;
  to: string;
  body: string;
  contactName?: string;
}

export function isWhatsAppConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.whatsappAccessToken && env.whatsappPhoneNumberId);
}

/**
 * Verifies Meta WhatsApp Cloud API webhook payload signature (X-Hub-Signature-256).
 */
export function verifyWhatsAppWebhookSignature(rawBody: string, signatureHeader: string | null): boolean {
  const { whatsappAppSecret } = getEnv();
  if (!whatsappAppSecret) {
    // Allow local/simulator testing when WHATSAPP_APP_SECRET is not configured
    return true;
  }
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }
  const receivedHex = signatureHeader.slice("sha256=".length);
  const expectedHex = crypto
    .createHmac("sha256", whatsappAppSecret)
    .update(rawBody)
    .digest("hex");
  const recBuf = Buffer.from(receivedHex);
  const expBuf = Buffer.from(expectedHex);
  return recBuf.length === expBuf.length && crypto.timingSafeEqual(recBuf, expBuf);
}

/**
 * Sends a WhatsApp message via official Meta Graph API when configured,
 * or records a structured MOCK delivery in WhatsAppMessages for dev/testing.
 */
export async function sendWhatsAppMessage(params: {
  shopId: string;
  fromNumber: string;
  toNumber: string;
  body: string;
  templateName?: string;
  metadata?: Record<string, unknown>;
}) {
  const env = getEnv();
  const cleanTo = params.toNumber.replace(/\D/g, "");
  let waMessageId = `wamid.mock.${crypto.randomUUID()}`;
  let status = "SENT_MOCK";
  let provider = "MOCK";

  if (env.whatsappAccessToken && env.whatsappPhoneNumberId) {
    provider = "WHATSAPP_CLOUD_API";
    try {
      const url = `https://graph.facebook.com/${env.whatsappApiVersion}/${env.whatsappPhoneNumberId}/messages`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.whatsappAccessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: cleanTo,
          type: "text",
          text: { preview_url: true, body: params.body },
        }),
      });
      const json = (await res.json()) as { messages?: Array<{ id: string }>; error?: { message: string } };
      if (res.ok && json.messages?.[0]?.id) {
        waMessageId = json.messages[0].id;
        status = "SENT";
      } else {
        status = "FAILED";
        console.error("WhatsApp Cloud API error:", json.error?.message || res.statusText);
      }
    } catch (err) {
      status = "FAILED";
      console.error("WhatsApp Cloud API request failed:", err);
    }
  }

  return prisma.whatsAppMessage.create({
    data: {
      shopId: params.shopId,
      waMessageId,
      direction: "OUTBOUND",
      fromNumber: params.fromNumber.replace(/\D/g, ""),
      toNumber: cleanTo,
      templateName: params.templateName ?? null,
      body: params.body,
      status,
      provider,
      metadata: (params.metadata ?? {}) as Prisma.InputJsonValue,
    },
  });
}

/**
 * Handles an incoming WhatsApp text message ("Hi", "Hello", "Start", etc.):
 * creates a temporary secure OrderSession and sends back a personalized order link.
 */
export async function handleInboundWhatsAppMessage(shopId: string, msg: InboundWhatsAppText) {
  // Idempotency guard for duplicate webhook deliveries
  const existing = await prisma.whatsAppMessage.findUnique({
    where: { waMessageId: msg.waMessageId },
  });
  if (existing) {
    return { duplicate: true, message: existing };
  }

  const shop = await prisma.shop.findUnique({ where: { id: shopId } });
  if (!shop) {
    throw new Error("Shop not found for WhatsApp webhook");
  }

  const cleanFrom = msg.from.replace(/\D/g, "");
  await prisma.whatsAppMessage.create({
    data: {
      shopId: shop.id,
      waMessageId: msg.waMessageId,
      direction: "INBOUND",
      fromNumber: cleanFrom,
      toNumber: msg.to.replace(/\D/g, ""),
      body: msg.body,
      status: "RECEIVED",
      provider: isWhatsAppConfigured() ? "WHATSAPP_CLOUD_API" : "MOCK",
      metadata: { contactName: msg.contactName ?? null },
    },
  });

  // Create secure temporary order session (valid for 24 hours)
  const sessionToken = crypto.randomBytes(20).toString("hex");
  const expiresAt = new Date(Date.now() + 24 * 3600 * 1000);

  const session = await prisma.orderSession.create({
    data: {
      shopId: shop.id,
      sessionToken,
      mobile: cleanFrom,
      customerName: msg.contactName ?? null,
      source: "WHATSAPP",
      expiresAt,
    },
  });

  const { appUrl } = getEnv();
  const orderUrl = `${appUrl}/shop/${shop.slug}?session=${session.sessionToken}`;
  const welcomePrefix =
    shop.whatsappWelcomeText ||
    `Hello! Welcome to ${shop.name}.\n\nYou can upload your documents, select printing services, and pay online using the secure link below.`;

  const replyBody = `${welcomePrefix}\n\nStart your order:\n${orderUrl}\n\nThank you!`;

  const outbound = await sendWhatsAppMessage({
    shopId: shop.id,
    fromNumber: shop.whatsappNumber,
    toNumber: cleanFrom,
    templateName: "welcome_order_link",
    body: replyBody,
    metadata: { sessionToken: session.sessionToken, orderUrl },
  });

  return { duplicate: false, session, orderUrl, outbound };
}

/**
 * Dispatches payment confirmation to both Customer and Shop Owner via WhatsApp.
 */
export async function sendOrderPaidWhatsAppNotifications(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      shop: true,
      token: true,
      items: true,
      files: true,
    },
  });

  if (!order || !order.token) return;

  const customerBody = [
    `Your payment has been successfully received!`,
    ``,
    `Order Token: ${order.token.tokenCode}`,
    `Order Amount: ₹${Number(order.totalAmount).toFixed(2)}`,
    `Order Status: Confirmed`,
    ``,
    `Please keep your token ID safe. Show this token at ${order.shop.name} to collect your printed documents.`,
  ].join("\n");

  await sendWhatsAppMessage({
    shopId: order.shopId,
    fromNumber: order.shop.whatsappNumber,
    toNumber: order.customerMobile,
    templateName: "payment_confirmed_customer",
    body: customerBody,
    metadata: { orderId: order.id, tokenCode: order.token.tokenCode },
  });

  await recordNotification({
    shopId: order.shopId,
    customerId: order.customerId,
    orderId: order.id,
    recipient: order.customerMobile,
    title: `Order Confirmed (${order.token.tokenCode})`,
    message: customerBody,
  });

  const fileList = order.files.map((f) => `${f.displayName} (${f.manualPages ?? f.detectedPages} pg)`).join(", ") || "No files";
  const serviceList = order.items.map((i) => `${i.serviceName} x${i.copies}`).join(", ");
  const ownerBody = [
    `New Paid Print Order Received!`,
    `Token ID: ${order.token.tokenCode}`,
    `Customer: ${order.customerName} (${order.customerMobile})`,
    `Files: ${fileList}`,
    `Services: ${serviceList}`,
    `Total Pages: ${order.totalPages} | Copies: ${order.totalCopies}`,
    `Payment Status: PAID`,
    `Total Amount: ₹${Number(order.totalAmount).toFixed(2)}`,
  ].join("\n");

  await sendWhatsAppMessage({
    shopId: order.shopId,
    fromNumber: order.shop.whatsappNumber,
    toNumber: order.shop.ownerWhatsappNumber,
    templateName: "new_order_owner_alert",
    body: ownerBody,
    metadata: { orderId: order.id, tokenCode: order.token.tokenCode },
  });
}

/**
 * Dispatches status update WhatsApp notifications (e.g. READY_FOR_PICKUP, DELIVERED).
 */
export async function sendOrderStatusWhatsAppNotification(orderId: string, newStatus: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { shop: true, token: true },
  });
  if (!order || !order.token) return;

  let message = "";
  if (newStatus === "READY_FOR_PICKUP") {
    message = `Your order ${order.token.tokenCode} is now ready for pickup!\n\nPlease visit ${order.shop.name} (${order.shop.address}) and show your token ID.`;
  } else if (newStatus === "PRINTING") {
    message = `Good news! Your order ${order.token.tokenCode} is now being printed at ${order.shop.name}.`;
  } else if (newStatus === "DELIVERED") {
    message = `Your order ${order.token.tokenCode} has been collected. Thank you for choosing ${order.shop.name}!`;
  } else {
    return;
  }

  await sendWhatsAppMessage({
    shopId: order.shopId,
    fromNumber: order.shop.whatsappNumber,
    toNumber: order.customerMobile,
    templateName: `order_status_${newStatus.toLowerCase()}`,
    body: message,
    metadata: { orderId: order.id, status: newStatus, tokenCode: order.token.tokenCode },
  });

  await recordNotification({
    shopId: order.shopId,
    customerId: order.customerId,
    orderId: order.id,
    recipient: order.customerMobile,
    title: `Order ${newStatus}`,
    message,
  });
}
