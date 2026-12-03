"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  ArrowLeft,
  Clock3,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Save,
  Send,
  Settings2,
  ShieldCheck,
} from "lucide-react";

interface SenderSettings {
  sms: { providerName: string; senderId: string; senderName: string };
  whatsapp: { providerName: string; phoneNumber: string; businessName: string };
  email: { providerName: string; fromName: string; fromEmail: string; replyTo: string };
  voice: { providerName: string; callerId: string; displayName: string };
  timezone: string;
  quietHours: { enabled: boolean; start: string; end: string };
  optOutMessage: string;
}

const defaults: SenderSettings = {
  sms: { providerName: "", senderId: "", senderName: "" },
  whatsapp: { providerName: "", phoneNumber: "", businessName: "" },
  email: { providerName: "", fromName: "", fromEmail: "", replyTo: "" },
  voice: { providerName: "", callerId: "", displayName: "" },
  timezone: "Asia/Dhaka",
  quietHours: { enabled: false, start: "21:00", end: "08:00" },
  optOutMessage: "",
};

const channelInfo = [
  { key: "sms", title: "SMS sender", Icon: Send, description: "Name or sender ID shown on text messages." },
  { key: "whatsapp", title: "WhatsApp business", Icon: MessageSquare, description: "Business identity for future WhatsApp delivery." },
  { key: "email", title: "Email sender", Icon: Mail, description: "From name, email address, and reply address." },
  { key: "voice", title: "Voice caller", Icon: Phone, description: "Caller ID and display identity for future calls." },
] as const;

export default function CampaignSettingsPage() {
  const [settings, setSettings] = useState<SenderSettings>(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const response = await api.get("/campaigns/settings");
      setSettings({
        ...defaults,
        ...response.data.data,
        sms: { ...defaults.sms, ...response.data.data.sms },
        whatsapp: { ...defaults.whatsapp, ...response.data.data.whatsapp },
        email: { ...defaults.email, ...response.data.data.email },
        voice: { ...defaults.voice, ...response.data.data.voice },
        quietHours: { ...defaults.quietHours, ...response.data.data.quietHours },
      });
    } catch (error: any) {
      console.error("Could not load campaign sender settings:", error);
      toast.error(error.response?.data?.message || "Could not load campaign settings");
    } finally {
      setLoading(false);
    }
  };

  const updateChannel = (
    channel: keyof Pick<SenderSettings, "sms" | "whatsapp" | "email" | "voice">,
    field: string,
    value: string,
  ) => {
    setSettings((current) => ({
      ...current,
      [channel]: { ...current[channel], [field]: value },
    }));
  };

  const saveSettings = async () => {
    try {
      setSaving(true);
      const response = await api.put("/campaigns/settings", settings);
      setSettings({ ...defaults, ...response.data.data });
      toast.success("Campaign settings saved");
    } catch (error: any) {
      console.error("Could not save campaign sender settings:", error);
      toast.error(error.response?.data?.message || "Could not save campaign settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="flex min-h-[50vh] items-center justify-center gap-2 text-slate-600"><Loader2 className="h-5 w-5 animate-spin" />Loading sender settings...</div>;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-emerald-50/40 p-4 sm:p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Button asChild variant="outline" size="icon" aria-label="Back to campaigns">
              <Link href="/marketing-sales/campaigns"><ArrowLeft className="h-4 w-4" /></Link>
            </Button>
            <div>
              <p className="text-sm text-muted-foreground">Marketing / Campaigns / Settings</p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight">Campaign settings</h1>
              <p className="mt-1 text-sm text-muted-foreground">Set the sender identities and delivery preferences used as defaults for new campaigns.</p>
            </div>
          </div>
          <Button onClick={saveSettings} disabled={saving} className="bg-emerald-600 hover:bg-emerald-700">
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save settings
          </Button>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">Sender setup only — delivery is not connected</p>
            <p className="mt-1">Provider names are notes for future integration. Do not enter passwords, API keys, or other secrets here. These defaults are copied into new campaigns; existing campaigns keep their original sender snapshot.</p>
          </div>
        </div>

        <section className="grid gap-4 md:grid-cols-2">
          {channelInfo.map(({ key, title, Icon, description }) => (
            <Card key={key} className="overflow-hidden border-slate-200/80 shadow-sm">
              <CardHeader className="border-b bg-white">
                <CardTitle className="flex items-center gap-3 text-base">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700"><Icon className="h-5 w-5" /></span>
                  {title}
                </CardTitle>
                <CardDescription>{description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 pt-5">
                {key === "sms" && <>
                  <Field label="Sender ID" value={settings.sms.senderId} onChange={(v) => updateChannel("sms", "senderId", v)} placeholder="e.g. ANTAB AGRO" />
                  <Field label="Sender name" value={settings.sms.senderName} onChange={(v) => updateChannel("sms", "senderName", v)} placeholder="Name customers recognize" />
                  <Field label="Planned provider (optional)" value={settings.sms.providerName} onChange={(v) => updateChannel("sms", "providerName", v)} placeholder="Provider name only" />
                </>}
                {key === "whatsapp" && <>
                  <Field label="Business display name" value={settings.whatsapp.businessName} onChange={(v) => updateChannel("whatsapp", "businessName", v)} placeholder="Business name shown to farmers" />
                  <Field label="Business phone number" value={settings.whatsapp.phoneNumber} onChange={(v) => updateChannel("whatsapp", "phoneNumber", v)} placeholder="+880..." />
                  <Field label="Planned provider (optional)" value={settings.whatsapp.providerName} onChange={(v) => updateChannel("whatsapp", "providerName", v)} placeholder="Provider name only" />
                </>}
                {key === "email" && <>
                  <Field label="From name" value={settings.email.fromName} onChange={(v) => updateChannel("email", "fromName", v)} placeholder="Antab Agro" />
                  <Field label="From email" type="email" value={settings.email.fromEmail} onChange={(v) => updateChannel("email", "fromEmail", v)} placeholder="campaigns@example.com" />
                  <Field label="Reply-to email" type="email" value={settings.email.replyTo} onChange={(v) => updateChannel("email", "replyTo", v)} placeholder="replies@example.com" />
                  <Field label="Planned provider (optional)" value={settings.email.providerName} onChange={(v) => updateChannel("email", "providerName", v)} placeholder="Provider name only" />
                </>}
                {key === "voice" && <>
                  <Field label="Caller ID" value={settings.voice.callerId} onChange={(v) => updateChannel("voice", "callerId", v)} placeholder="+880..." />
                  <Field label="Display name" value={settings.voice.displayName} onChange={(v) => updateChannel("voice", "displayName", v)} placeholder="Name shown to recipients" />
                  <Field label="Planned provider (optional)" value={settings.voice.providerName} onChange={(v) => updateChannel("voice", "providerName", v)} placeholder="Provider name only" />
                </>}
              </CardContent>
            </Card>
          ))}
        </section>

        <Card className="border-slate-200/80 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Clock3 className="h-5 w-5 text-emerald-700" />Campaign preferences</CardTitle>
            <CardDescription>Defaults to help prepare safe, consistent campaigns. These preferences are saved for future delivery integration.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="timezone">Timezone</Label>
                <Input id="timezone" value={settings.timezone} onChange={(event) => setSettings((current) => ({ ...current, timezone: event.target.value }))} placeholder="Asia/Dhaka" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="opt-out">Opt-out instructions (optional)</Label>
                <Textarea id="opt-out" value={settings.optOutMessage} onChange={(event) => setSettings((current) => ({ ...current, optOutMessage: event.target.value }))} placeholder="Add opt-out wording to use when channel rules require it." rows={2} />
              </div>
            </div>
            <div className="rounded-xl border bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <Label htmlFor="quiet-hours">Quiet hours</Label>
                  <p className="mt-1 text-sm text-muted-foreground">Record a preferred no-contact window for future scheduling rules.</p>
                </div>
                <Switch id="quiet-hours" checked={settings.quietHours.enabled} onCheckedChange={(enabled) => setSettings((current) => ({ ...current, quietHours: { ...current.quietHours, enabled } }))} />
              </div>
              {settings.quietHours.enabled && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2"><Label htmlFor="quiet-start">Quiet hours start</Label><Input id="quiet-start" type="time" value={settings.quietHours.start} onChange={(event) => setSettings((current) => ({ ...current, quietHours: { ...current.quietHours, start: event.target.value } }))} /></div>
                  <div className="space-y-2"><Label htmlFor="quiet-end">Quiet hours end</Label><Input id="quiet-end" type="time" value={settings.quietHours.end} onChange={(event) => setSettings((current) => ({ ...current, quietHours: { ...current.quietHours, end: event.target.value } }))} /></div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button onClick={saveSettings} disabled={saving} className="bg-emerald-600 hover:bg-emerald-700">
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save settings
          </Button>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  type?: string;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input type={type} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
    </div>
  );
}
