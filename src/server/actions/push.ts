"use server";

import { z } from "zod";
import { db } from "../db";
import { requireUserId } from "../auth";
import { sendPush } from "../push";
import { firstError, type ActionResult } from "@/lib/validation";

const subInput = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

export async function savePushSubscription(raw: unknown): Promise<ActionResult> {
  const userId = await requireUserId();
  const parsed = subInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const { endpoint, keys } = parsed.data;
  // Endpoint is globally unique: re-subscribing from the same phone just re-points it at this user.
  await db.pushSubscription.upsert({ where: { endpoint }, update: { userId, p256dh: keys.p256dh, auth: keys.auth }, create: { userId, endpoint, p256dh: keys.p256dh, auth: keys.auth } });
  return { ok: true, data: undefined, message: "Notifications are on for this device" };
}

export async function removePushSubscription(endpoint: string): Promise<ActionResult> {
  const userId = await requireUserId();
  await db.pushSubscription.deleteMany({ where: { endpoint, userId } });
  return { ok: true, data: undefined, message: "Notifications are off for this device" };
}

export async function sendTestPush(): Promise<ActionResult> {
  const userId = await requireUserId();
  const n = await sendPush(userId, { title: "TrackMe", body: "Notifications work. You'll get reminders here.", url: "/", tag: "test" });
  return n > 0 ? { ok: true, data: undefined, message: "Test sent" } : { ok: false, error: "No device received it. Turn notifications on first." };
}
