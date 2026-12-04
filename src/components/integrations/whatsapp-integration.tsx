import { Info, MessageCircle } from "lucide-react";
import { appUrl } from "@/lib/app-url";
import { Code, Note, ProviderCard, SetupStepList } from "./provider-card";

const REQUIRED = ["WHATSAPP_VERIFY_TOKEN", "WHATSAPP_APP_SECRET", "WHATSAPP_TOKEN", "WHATSAPP_PHONE_ID", "WHATSAPP_OWNER_NUMBER", "WHATSAPP_USER_EMAIL"];

/** WhatsApp quick-add card: text your TrackMe number and it becomes a task. */
export function WhatsappIntegration() {
  const configured = REQUIRED.every((k) => process.env[k]);
  const base = appUrl();
  return (
    <ProviderCard
      id="whatsapp"
      block="bg-block-lime"
      icon={MessageCircle}
      title="WhatsApp quick-add"
      description="Text a task to your TrackMe WhatsApp number and it lands in your plan. TrackMe only replies to you."
      status={configured ? "connected" : "not-set-up"}
    >
      <div className="space-y-4">
        <Note icon={Info} className="text-sm">
          <span className="text-muted-foreground">
            Examples: <Code>buy milk</Code> · <Code>call dad tomorrow 5pm</Code> · <Code>gym fri 7am 1h #fitness</Code>. Tags: #study #career #ai #mba #fitness #creative #finance. Default is Personal, 30 min, today.
          </span>
        </Note>
        {!configured && (
          <SetupStepList
            steps={[
              <>
                At <strong>developers.facebook.com</strong> create a <strong>Business</strong> app and add the <strong>WhatsApp</strong> product. Add your own number as a recipient.
              </>,
              <>
                In <strong>WhatsApp → Configuration</strong> set Callback URL to <Code wrap>{`${base}/api/whatsapp`}</Code> and pick any Verify token. Subscribe to <strong>messages</strong>.
              </>,
              <>
                In Vercel add <Code>WHATSAPP_VERIFY_TOKEN</Code>, <Code>WHATSAPP_APP_SECRET</Code> (App settings → Basic), <Code>WHATSAPP_TOKEN</Code>, <Code>WHATSAPP_PHONE_ID</Code>,{" "}
                <Code>WHATSAPP_OWNER_NUMBER</Code> (your number, digits only) and <Code>WHATSAPP_USER_EMAIL</Code> (your TrackMe login), then redeploy.
              </>,
              <>
                Vercel Deployment Protection must allow Meta to reach <Code>/api/whatsapp</Code> (turn it off, or use a protection-bypass URL).
              </>,
            ]}
          />
        )}
      </div>
    </ProviderCard>
  );
}
