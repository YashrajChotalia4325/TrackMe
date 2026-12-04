import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/server/db";
import { parseQuickAdd } from "@/lib/domain/quick-add";
import { nowIn } from "@/lib/time";

/**
 * WhatsApp Cloud API webhook: a text from your own number becomes a task.
 * Env: WHATSAPP_VERIFY_TOKEN, WHATSAPP_APP_SECRET, WHATSAPP_TOKEN, WHATSAPP_PHONE_ID,
 * WHATSAPP_OWNER_NUMBER (digits only, e.g. 919876543210), WHATSAPP_USER_EMAIL (the TrackMe login).
 */
const env = (k: string) => process.env[k] ?? "";

/** Meta's one-time handshake when you save the webhook URL. */
export function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  if (q.get("hub.mode") === "subscribe" && env("WHATSAPP_VERIFY_TOKEN") && q.get("hub.verify_token") === env("WHATSAPP_VERIFY_TOKEN")) {
    return new NextResponse(q.get("hub.challenge") ?? "", { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

function validSignature(body: string, header: string | null) {
  const secret = env("WHATSAPP_APP_SECRET");
  if (!secret || !header?.startsWith("sha256=")) return false;
  const want = createHmac("sha256", secret).update(body).digest();
  const got = Buffer.from(header.slice(7), "hex");
  return got.length === want.length && timingSafeEqual(got, want);
}

async function reply(to: string, text: string) {
  if (!env("WHATSAPP_TOKEN") || !env("WHATSAPP_PHONE_ID")) return;
  await fetch(`https://graph.facebook.com/v21.0/${env("WHATSAPP_PHONE_ID")}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env("WHATSAPP_TOKEN")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to, text: { body: text } }),
  }).catch(() => undefined);
}

type Message = { id: string; from: string; type: string; text?: { body: string } };

export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!validSignature(raw, req.headers.get("x-hub-signature-256"))) return new NextResponse("Bad signature", { status: 401 });

  let messages: Message[] = [];
  try {
    const body = JSON.parse(raw) as { entry?: { changes?: { value?: { messages?: Message[] } }[] }[] };
    messages = body.entry?.flatMap((e) => e.changes?.flatMap((c) => c.value?.messages ?? []) ?? []) ?? [];
  } catch {
    return new NextResponse("Bad JSON", { status: 400 });
  }

  const owner = env("WHATSAPP_OWNER_NUMBER").replace(/\D/g, "");
  const user = owner && env("WHATSAPP_USER_EMAIL") ? await db.user.findUnique({ where: { email: env("WHATSAPP_USER_EMAIL") }, include: { settings: true } }) : null;
  // Always 200 so Meta doesn't retry; strangers' messages are dropped silently.
  if (!user?.settings) return NextResponse.json({ ok: true });

  for (const m of messages) {
    if (m.from !== owner || m.type !== "text" || !m.text?.body) continue;
    const dedupeKey = `wa:${m.id}`;
    if (await db.task.findUnique({ where: { userId_dedupeKey: { userId: user.id, dedupeKey } }, select: { id: true } })) continue;

    const q = parseQuickAdd(m.text.body, nowIn(user.settings.timezone).date);
    const category = await db.category.findFirst({ where: { userId: user.id, key: q.categoryKey } });
    if (!category) continue;
    const task = await db.task.create({
      data: { userId: user.id, title: q.title.slice(0, 200), categoryId: category.id, date: q.date, startMinute: q.startMinute, durationMin: q.durationMin, notes: "Added from WhatsApp", dedupeKey },
    });
    await db.scheduleChange.create({ data: { userId: user.id, taskId: task.id, taskTitle: task.title, action: "CREATE", toDate: task.date, toStart: task.startMinute, reason: "Added from WhatsApp" } });
    const h = q.startMinute == null ? "" : ` at ${String(Math.floor(q.startMinute / 60)).padStart(2, "0")}:${String(q.startMinute % 60).padStart(2, "0")}`;
    await reply(m.from, `Added ✅ ${task.title} · ${q.date}${h} · ${q.durationMin}m · ${category.name}`);
  }
  return NextResponse.json({ ok: true });
}
