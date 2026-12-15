import { createHmac, timingSafeEqual } from "node:crypto";
import { WHATSAPP_GRAPH_API_VERSION } from "@/lib/meta/types";

export class WhatsAppNotConfiguredError extends Error {
  constructor(missing: string) {
    super(`WhatsApp Business Platform is not configured: ${missing} is missing.`);
    this.name = "WhatsAppNotConfiguredError";
  }
}

export function verifyWhatsAppSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  if (!signatureHeader?.startsWith("sha256=")) return false;

  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret) {
    throw new WhatsAppNotConfiguredError("WHATSAPP_APP_SECRET");
  }

  const expected = createHmac("sha256", appSecret)
    .update(rawBody)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(
    signatureHeader.slice("sha256=".length),
    "utf8"
  );

  if (expectedBuf.length !== actualBuf.length) return false;

  return timingSafeEqual(expectedBuf, actualBuf);
}

export interface InboundWhatsAppMessage {
  fromPhone: string;
  messageId: string;
  text: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Extracts the first text message from a webhook payload, or null if there isn't one. */
export function extractInboundMessage(
  payload: unknown
): InboundWhatsAppMessage | null {
  if (!isRecord(payload) || !Array.isArray(payload.entry)) return null;

  const entry = payload.entry[0];
  if (!isRecord(entry) || !Array.isArray(entry.changes)) return null;

  const change = entry.changes[0];
  if (!isRecord(change) || !isRecord(change.value)) return null;

  const messages = change.value.messages;
  if (!Array.isArray(messages)) return null;

  const message = messages[0];

  if (!isRecord(message) || message.type !== "text") return null;

  if (
    typeof message.from !== "string" ||
    typeof message.id !== "string" ||
    !isRecord(message.text)
  ) {
    return null;
  }

  const body = message.text.body;

  return {
    fromPhone: message.from,
    messageId: message.id,
    text: typeof body === "string" ? body : "",
  };
}

export async function sendWhatsAppMessage(
  toPhone: string,
  body: string
): Promise<void> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!token) {
    throw new WhatsAppNotConfiguredError("WHATSAPP_ACCESS_TOKEN");
  }

  if (!phoneNumberId) {
    throw new WhatsAppNotConfiguredError("WHATSAPP_PHONE_NUMBER_ID");
  }

  const response = await fetch(
    `https://graph.facebook.com/${WHATSAPP_GRAPH_API_VERSION}/${phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: toPhone,
        type: "text",
        text: { body },
      }),
    }
  );

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(
      `WhatsApp send failed: ${response.status} ${errorBody}`
    );
  }
}
