import "server-only";
import * as webpush from "web-push";
import { db } from "./db";

export type PushPayload = { title: string; body?: string; url?: string; tag?: string };

const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const priv = process.env.VAPID_PRIVATE_KEY;
export const pushConfigured = Boolean(pub && priv);
if (pub && priv) webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@trackme.local", pub, priv);

/** Sends a push to every device the user subscribed. Dead subscriptions (404/410) are removed. */
export async function sendPush(userId: string, payload: PushPayload) {
  if (!pushConfigured) return 0;
  const subs = await db.pushSubscription.findMany({ where: { userId } });
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 3600 });
        sent += 1;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await db.pushSubscription.delete({ where: { id: s.id } }).catch(() => undefined);
      }
    }),
  );
  return sent;
}
