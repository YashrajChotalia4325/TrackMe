import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/server/db";
import { loadContext } from "@/server/context";
import { generateNotifications, notify } from "@/server/maintenance";
import { formatMinute } from "@/lib/time";

export const dynamic = "force-dynamic";

const REMIND_AHEAD_MIN = 30;

function authorized(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  // Vercel Cron sends a Bearer header; an external pinger can use ?key= instead.
  const got = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? req.nextUrl.searchParams.get("key") ?? "";
  const a = Buffer.from(got);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Pushes due reminders, the morning plan and the usual notifications to users who enabled push. Safe to call every few minutes. */
export async function GET(req: NextRequest) {
  if (!authorized(req)) return new NextResponse("Unauthorized", { status: 401 });

  const users = await db.pushSubscription.findMany({ distinct: ["userId"], select: { userId: true } });
  let reminders = 0;
  for (const { userId } of users) {
    const ctx = await loadContext(userId);
    await generateNotifications(ctx);

    const soon = await db.task.findMany({
      where: { userId, date: ctx.today, status: "PENDING", startMinute: { gt: ctx.nowMinute, lte: ctx.nowMinute + REMIND_AHEAD_MIN } },
      orderBy: { startMinute: "asc" },
    });
    for (const t of soon) {
      await notify(userId, `remind:${t.id}`, { type: "task", title: `${t.title} at ${formatMinute(t.startMinute!)}`, body: `Starts in ${t.startMinute! - ctx.nowMinute} min`, href: "/my-day" });
      reminders += 1;
    }

    // Morning plan: once, in the first 3 hours after the user's usual wake time.
    const { wakeMinute } = ctx.settings;
    if (ctx.nowMinute >= wakeMinute && ctx.nowMinute < wakeMinute + 180) {
      const today = await db.task.findMany({ where: { userId, date: ctx.today, status: "PENDING" }, orderBy: [{ startMinute: "asc" }], take: 3 });
      const total = await db.task.count({ where: { userId, date: ctx.today, status: "PENDING" } });
      if (total > 0) await notify(userId, `morning:${ctx.today}`, { type: "plan", title: `Today: ${total} task${total === 1 ? "" : "s"}`, body: today.map((t) => t.title).join(" · "), href: "/my-day" });
    }
  }
  return NextResponse.json({ ok: true, users: users.length, reminders });
}
