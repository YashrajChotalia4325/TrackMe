"use client";

import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAction } from "@/components/common/use-action";
import { removePushSubscription, savePushSubscription, sendTestPush } from "@/server/actions/push";

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

function keyBytes(b64: string) {
  const raw = atob(b64.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(b64.length / 4) * 4, "="));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Turns phone/browser notifications on or off for this device. */
export function PushToggle() {
  const { run, pending } = useAction();
  const [state, setState] = useState<"loading" | "unsupported" | "off" | "on" | "denied">("loading");

  useEffect(() => {
    if (!VAPID || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState("unsupported");
    if (Notification.permission === "denied") return setState("denied");
    navigator.serviceWorker.register("/sw.js").then(async (reg) => setState((await reg.pushManager.getSubscription()) ? "on" : "off"), () => setState("unsupported"));
  }, []);

  async function enable() {
    if ((await Notification.requestPermission()) !== "granted") return setState("denied");
    const reg = await navigator.serviceWorker.register("/sw.js");
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID!) }));
    run(() => savePushSubscription(sub.toJSON()), { onSuccess: () => setState("on") });
  }

  async function disable() {
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (!sub) return setState("off");
    run(() => removePushSubscription(sub.endpoint), { onSuccess: () => sub.unsubscribe().then(() => setState("off")) });
  }

  if (state === "loading") return null;
  if (state === "unsupported") return <p className="text-sm text-muted-foreground">Phone notifications aren&apos;t available here. Open TrackMe from the installed app on your phone (Chrome on Android).</p>;
  if (state === "denied") return <p className="text-sm text-muted-foreground">Notifications are blocked for TrackMe. Allow them in your phone&apos;s app settings, then reload.</p>;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {state === "off" ? (
        <Button onClick={enable} disabled={pending}>
          <BellRing aria-hidden className="size-4" /> Turn on phone notifications
        </Button>
      ) : (
        <>
          <Button variant="outline" onClick={() => run(() => sendTestPush())} disabled={pending}>
            Send a test
          </Button>
          <Button variant="ghost" onClick={disable} disabled={pending}>
            Turn off on this device
          </Button>
        </>
      )}
    </div>
  );
}
