"use client";

import { useCallback, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import api from "@/lib/api";
import { toast } from "sonner";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle,
  Clock3,
  Edit,
  Loader2,
  Mail,
  MessageSquare,
  Pause,
  Phone,
  Play,
  Send,
  Target,
  Users,
  XCircle,
  Settings,
} from "lucide-react";

type ChannelStats = {
  sent?: number;
  delivered?: number;
  failed?: number;
  pending?: number;
  initiated?: number;
  answered?: number;
  read?: number;
  opened?: number;
  clicked?: number;
  deliveryRate?: number;
  readRate?: number;
  openRate?: number;
  clickRate?: number;
  answerRate?: number;
  activity?: Record<string, number>;
};

type CampaignChannel = {
  enabled: boolean;
  sequences: Array<{
    _id?: string;
    order: number;
    delayMinutes: number;
    isActive: boolean;
    content: {
      sms?: { message?: string };
      voice?: { script?: string; language?: string };
      whatsapp?: { message?: string; mediaUrl?: string };
      email?: { subject?: string; htmlContent?: string };
    };
  }>;
};

interface Campaign {
  _id: string;
  name: string;
  description?: string;
  targetType: string;
  estimatedReach: number;
  audienceSegments?: Array<{
    operator: string;
    filters: {
      cropIds?: string[];
      pestTypeIds?: string[];
      solutionIds?: string[];
      doseIds?: string[];
      dateFrom?: string;
      dateTo?: string;
      smsStatus?: string[];
    };
  }>;
  channels: {
    sms: CampaignChannel;
    voice: CampaignChannel;
    whatsapp: CampaignChannel;
    email: CampaignChannel;
  };
  triggerType: string;
  scheduledAt?: string;
  endDate?: string;
  senderSettings?: {
    sms?: { providerName?: string; senderId?: string; senderName?: string };
    whatsapp?: { providerName?: string; phoneNumber?: string; businessName?: string };
    email?: { providerName?: string; fromName?: string; fromEmail?: string; replyTo?: string };
    voice?: { providerName?: string; callerId?: string; displayName?: string };
    timezone?: string;
    quietHours?: { enabled: boolean; start: string; end: string };
    optOutMessage?: string;
  };
  recurringPattern?: {
    frequency: string;
    interval: number;
    endDate?: string;
  };
  status: "DRAFT" | "SCHEDULED" | "RUNNING" | "COMPLETED" | "CANCELLED" | "PAUSED";
  createdAt?: string;
  updatedAt?: string;
  stats?: {
    totalTargets?: number;
    sms?: ChannelStats;
    voice?: ChannelStats;
    whatsapp?: ChannelStats;
    email?: ChannelStats;
  };
}

interface CampaignReport {
  campaign: Campaign;
  summary: {
    totalTargets: number;
    totalActivities: number;
    interested: number;
    notInterested: number;
    neutral: number;
    replies: number;
    autoReplies: number;
  };
  channels: {
    sms: ChannelStats;
    voice: ChannelStats;
    whatsapp: ChannelStats;
    email: ChannelStats;
  };
  recentActivity: CampaignActivity[];
}

interface CampaignActivity {
  _id: string;
  farmerName: string;
  farmerMobile: string;
  channel: "SMS" | "VOICE" | "WHATSAPP" | "EMAIL";
  eventType: string;
  details?: string;
  occurredAt: string;
}

const CHANNELS = [
  { key: "sms", label: "SMS", Icon: Send, primary: "sent", secondary: "delivered" },
  { key: "whatsapp", label: "WhatsApp", Icon: MessageSquare, primary: "sent", secondary: "delivered" },
  { key: "email", label: "Email", Icon: Mail, primary: "sent", secondary: "opened" },
  { key: "voice", label: "Voice", Icon: Phone, primary: "initiated", secondary: "answered" },
] as const;

const ACTIVITY_TYPES = [
  "MESSAGE_SENT",
  "DELIVERED",
  "FAILED",
  "OPENED",
  "CLICKED",
  "REPLIED",
  "AUTO_REPLY",
  "INTERESTED",
  "NOT_INTERESTED",
  "NEUTRAL",
  "ANSWERED",
  "CALL_COMPLETED",
  "UNSUBSCRIBED",
  "BOUNCED",
  "CUSTOM",
] as const;

const STATUS_LABELS: Record<Campaign["status"], string> = {
  DRAFT: "Draft",
  SCHEDULED: "Scheduled",
  RUNNING: "Tracking",
  PAUSED: "Paused",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

function formatDate(value?: string) {
  if (!value) return "Not set";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not set"
    : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function formatNumber(value?: number) {
  return (value || 0).toLocaleString();
}

function getSenderSummary(campaign: Campaign, channel: CampaignActivity["channel"]) {
  switch (channel) {
    case "SMS":
      return {
        identity: campaign.senderSettings?.sms?.senderId || campaign.senderSettings?.sms?.senderName,
        provider: campaign.senderSettings?.sms?.providerName,
      };
    case "WHATSAPP":
      return {
        identity: campaign.senderSettings?.whatsapp?.businessName || campaign.senderSettings?.whatsapp?.phoneNumber,
        provider: campaign.senderSettings?.whatsapp?.providerName,
      };
    case "EMAIL":
      return {
        identity: campaign.senderSettings?.email?.fromName || campaign.senderSettings?.email?.fromEmail,
        provider: campaign.senderSettings?.email?.providerName,
      };
    case "VOICE":
      return {
        identity: campaign.senderSettings?.voice?.displayName || campaign.senderSettings?.voice?.callerId,
        provider: campaign.senderSettings?.voice?.providerName,
      };
  }
}

function StatCard({ label, value, detail }: { label: string; value: string | number; detail: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold">{typeof value === "number" ? formatNumber(value) : value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
      </CardContent>
    </Card>
  );
}

export default function CampaignViewPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [report, setReport] = useState<CampaignReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [activitySaving, setActivitySaving] = useState(false);
  const [activityForm, setActivityForm] = useState({
    farmerName: "",
    farmerMobile: "",
    channel: "SMS" as CampaignActivity["channel"],
    eventType: "MESSAGE_SENT",
    details: "",
  });

  const loadReport = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get(`/campaigns/${id}/report`);
      setReport(response.data.data);
    } catch (error: any) {
      console.error("Failed to load campaign report:", error);
      toast.error(error.response?.data?.message || "Failed to load campaign");
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) void loadReport();
  }, [id, loadReport]);

  const runAction = async (action: "start" | "pause" | "resume" | "complete" | "cancel") => {
    if (!report) return;
    const message = action === "start"
      ? "Start tracking this campaign? No messages will be sent."
      : `Are you sure you want to ${action} this campaign?`;
    if (!window.confirm(message)) return;

    try {
      setActionLoading(true);
      await api.post(`/campaigns/${id}/${action}`, action === "cancel" ? { reason: "Cancelled by user" } : {});
      toast.success(action === "start" ? "Campaign tracking started" : `Campaign ${action}ed`);
      await loadReport();
    } catch (error: any) {
      console.error(`Failed to ${action} campaign:`, error);
      toast.error(error.response?.data?.message || `Failed to ${action} campaign`);
    } finally {
      setActionLoading(false);
    }
  };

  const saveActivity = async () => {
    if (!activityForm.farmerMobile.trim()) {
      toast.error("Enter the farmer's mobile number");
      return;
    }
    try {
      setActivitySaving(true);
      await api.post(`/campaigns/${id}/activity`, activityForm);
      toast.success("Campaign activity recorded");
      setActivityForm((current) => ({ ...current, details: "" }));
      await loadReport();
    } catch (error: any) {
      console.error("Could not record campaign activity:", error);
      toast.error(error.response?.data?.message || "Could not record campaign activity");
    } finally {
      setActivitySaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-2 text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
        Loading campaign report...
      </div>
    );
  }

  if (!report) {
    return (
      <div className="mx-auto max-w-xl p-8 text-center">
        <XCircle className="mx-auto h-10 w-10 text-red-500" />
        <h1 className="mt-3 text-xl font-semibold">Campaign not found</h1>
        <Button asChild className="mt-5">
          <Link href="/marketing-sales/campaigns">Back to campaigns</Link>
        </Button>
      </div>
    );
  }

  const campaign = report.campaign;
  const canStart = campaign.status === "DRAFT" || campaign.status === "SCHEDULED";
  const canPause = campaign.status === "RUNNING";
  const canResume = campaign.status === "PAUSED";
  const canFinish = canPause || canResume;
  const enabledChannels = CHANNELS.filter(({ key }) => campaign.channels?.[key]?.enabled);
  const sequenceCount = enabledChannels.reduce(
    (total, { key }) => total + (campaign.channels[key].sequences?.length || 0),
    0,
  );

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Button variant="outline" size="icon" asChild>
              <Link href="/marketing-sales/campaigns" aria-label="Back to campaigns">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <div>
              <p className="text-sm text-muted-foreground">Marketing / Campaigns / Report</p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight">{campaign.name}</h1>
              {campaign.description && <p className="mt-1 text-sm text-muted-foreground">{campaign.description}</p>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline" className="px-3 py-1">{STATUS_LABELS[campaign.status]}</Badge>
            <Button variant="outline" asChild>
              <Link href={`/marketing-sales/campaigns/${id}/edit`}>
                <Edit className="mr-2 h-4 w-4" /> Edit
              </Link>
            </Button>
            {canStart && <Button onClick={() => runAction("start")} disabled={actionLoading}>
              {actionLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Play className="mr-2 h-4 w-4" />}
              Start tracking
            </Button>}
            {canPause && <Button variant="outline" onClick={() => runAction("pause")} disabled={actionLoading}>
              <Pause className="mr-2 h-4 w-4" /> Pause tracking
            </Button>}
            {canResume && <Button onClick={() => runAction("resume")} disabled={actionLoading}>
              <Play className="mr-2 h-4 w-4" /> Resume tracking
            </Button>}
            {canFinish && <>
              <Button variant="outline" onClick={() => runAction("complete")} disabled={actionLoading}>
                <CheckCircle className="mr-2 h-4 w-4" /> Complete
              </Button>
              <Button variant="outline" onClick={() => runAction("cancel")} disabled={actionLoading}>
                <XCircle className="mr-2 h-4 w-4" /> Cancel
              </Button>
            </>}
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <p>
            <strong>Delivery and scheduling are not connected.</strong> Starting updates tracking status only; scheduled times will not start automatically and no SMS, WhatsApp, email, or voice messages are sent.
          </p>
        </div>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Estimated audience" value={report.summary.totalTargets} detail="Unique farmers in the selected audience" />
          <StatCard label="Activity recorded" value={report.summary.totalActivities} detail="Events logged across all channels" />
          <StatCard label="Interested" value={report.summary.interested} detail="Farmers marked interested" />
          <StatCard label="Replies" value={`${report.summary.replies} · ${report.summary.autoReplies} auto`} detail={`${enabledChannels.length} channels · ${sequenceCount} configured steps`} />
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Target className="h-5 w-5 text-emerald-600" />Campaign setup</CardTitle>
              <CardDescription>Audience, timing, and current tracking state.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div><p className="text-xs text-muted-foreground">Target</p><p className="mt-1 font-medium">{campaign.targetType.replace(/_/g, " ")}</p></div>
              <div><p className="text-xs text-muted-foreground">Trigger</p><p className="mt-1 font-medium">{campaign.triggerType}</p></div>
              <div><p className="text-xs text-muted-foreground">Scheduled start</p><p className="mt-1 font-medium">{formatDate(campaign.scheduledAt)}</p></div>
              <div><p className="text-xs text-muted-foreground">Campaign end date</p><p className="mt-1 font-medium">{formatDate(campaign.endDate)}</p></div>
              {campaign.recurringPattern && <div><p className="text-xs text-muted-foreground">Repeat schedule</p><p className="mt-1 font-medium">{campaign.recurringPattern.frequency} · every {campaign.recurringPattern.interval}</p></div>}
              <div><p className="text-xs text-muted-foreground">Timezone</p><p className="mt-1 font-medium">{campaign.senderSettings?.timezone || "Asia/Dhaka"}</p></div>
              <div><p className="text-xs text-muted-foreground">Created</p><p className="mt-1 flex items-center gap-1 font-medium"><Clock3 className="h-4 w-4 text-slate-400" />{formatDate(campaign.createdAt)}</p></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5 text-emerald-600" />Audience segments</CardTitle>
              <CardDescription>Prescription filters used to estimate this audience.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {campaign.audienceSegments?.length ? campaign.audienceSegments.map((segment, index) => (
                <div key={index} className="rounded-lg border p-3">
                  <p className="font-medium">Segment {index + 1} <span className="text-xs text-muted-foreground">({segment.operator})</span></p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {[
                      segment.filters.cropIds?.length ? `${segment.filters.cropIds.length} crops` : null,
                      segment.filters.pestTypeIds?.length ? `${segment.filters.pestTypeIds.length} pest types` : null,
                      segment.filters.solutionIds?.length ? `${segment.filters.solutionIds.length} solutions` : null,
                      segment.filters.doseIds?.length ? `${segment.filters.doseIds.length} doses` : null,
                    ].filter(Boolean).join(" · ") || "No crop, pest, solution, or dose filters"}
                  </p>
                  {(segment.filters.dateFrom || segment.filters.dateTo) && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Prescription dates: {formatDate(segment.filters.dateFrom)} – {formatDate(segment.filters.dateTo)}
                    </p>
                  )}
                </div>
              )) : <p className="text-sm text-muted-foreground">No prescription segments configured.</p>}
            </CardContent>
          </Card>
        </section>

        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2"><Settings className="h-5 w-5 text-emerald-600" />Sender snapshot</CardTitle>
              <CardDescription>Sender details copied from campaign settings when this campaign was created.</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm"><Link href="/marketing-sales/campaigns/settings">Campaign settings</Link></Button>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CHANNELS.filter(({ key }) => campaign.channels?.[key]?.enabled).map(({ key, label }) => {
              const sender = getSenderSummary(campaign, key.toUpperCase() as CampaignActivity["channel"]);
              return (
                <div key={key} className="rounded-lg border bg-slate-50 p-3">
                  <p className="text-xs font-medium uppercase text-muted-foreground">{label}</p>
                  <p className="mt-1 font-medium">{sender.identity || "Sender not configured"}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{sender.provider ? `Planned provider: ${sender.provider} (not connected)` : "No provider connected"}</p>
                </div>
              );
            })}
            {!enabledChannels.length && <p className="text-sm text-muted-foreground">Enable a channel to configure its sender.</p>}
          </CardContent>
        </Card>

        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold">Channel summary</h2>
            <p className="text-sm text-muted-foreground">These totals are based on recorded events. Provider integrations can write to the same tracking ledger later.</p>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {enabledChannels.map(({ key, label, Icon, primary, secondary }) => {
              const stats = report.channels[key];
              return (
                <Card key={key}>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base"><Icon className="h-4 w-4 text-emerald-600" />{label}</CardTitle>
                  </CardHeader>
                  <CardContent className="grid grid-cols-2 gap-3 text-sm">
                    <div><p className="text-muted-foreground">{primary === "initiated" ? "Calls initiated" : "Sent"}</p><p className="text-lg font-semibold">{formatNumber(stats[primary])}</p></div>
                    <div><p className="text-muted-foreground">{secondary === "answered" ? "Answered" : secondary === "opened" ? "Opened" : "Delivered"}</p><p className="text-lg font-semibold">{formatNumber(stats.activity?.[secondary === "answered" ? "ANSWERED" : secondary === "opened" ? "OPENED" : "DELIVERED"] ?? stats[secondary])}</p></div>
                    <div><p className="text-muted-foreground">Failed</p><p>{formatNumber(stats.failed)}</p></div>
                    <div><p className="text-muted-foreground">Pending</p><p>{formatNumber(stats.pending)}</p></div>
                    {key === "whatsapp" && <div><p className="text-muted-foreground">Read</p><p>{formatNumber(stats.activity?.OPENED ?? stats.read)}</p></div>}
                    {key === "email" && <div><p className="text-muted-foreground">Clicked</p><p>{formatNumber(stats.activity?.CLICKED ?? stats.clicked)}</p></div>}
                    <div><p className="text-muted-foreground">Interested</p><p>{formatNumber(stats.activity?.INTERESTED)}</p></div>
                    <div><p className="text-muted-foreground">Not interested</p><p>{formatNumber(stats.activity?.NOT_INTERESTED)}</p></div>
                    <div><p className="text-muted-foreground">Neutral</p><p>{formatNumber(stats.activity?.NEUTRAL)}</p></div>
                    <div><p className="text-muted-foreground">Replies · auto</p><p>{formatNumber(stats.activity?.REPLIED)} · {formatNumber(stats.activity?.AUTO_REPLY)}</p></div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        <Card>
          <CardHeader>
            <CardTitle>Record campaign activity</CardTitle>
            <CardDescription>Log activity manually now; future provider integrations can record events here automatically.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-2"><Label htmlFor="activity-name">Farmer name</Label><Input id="activity-name" value={activityForm.farmerName} onChange={(event) => setActivityForm((current) => ({ ...current, farmerName: event.target.value }))} placeholder="Optional" /></div>
              <div className="space-y-2"><Label htmlFor="activity-mobile">Mobile number</Label><Input id="activity-mobile" value={activityForm.farmerMobile} onChange={(event) => setActivityForm((current) => ({ ...current, farmerMobile: event.target.value }))} placeholder="+880..." /></div>
              <div className="space-y-2">
                <Label>Channel</Label>
                <Select value={activityForm.channel} onValueChange={(channel) => setActivityForm((current) => ({ ...current, channel: channel as CampaignActivity["channel"] }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CHANNELS.map(({ key, label }) => <SelectItem key={key} value={key.toUpperCase()}>{label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Activity</Label>
                <Select value={activityForm.eventType} onValueChange={(eventType) => setActivityForm((current) => ({ ...current, eventType }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{ACTIVITY_TYPES.map((type) => <SelectItem key={type} value={type}>{type.replace(/_/g, " ").toLowerCase()}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="activity-details">Reply, call outcome, or notes</Label>
              <Textarea id="activity-details" value={activityForm.details} onChange={(event) => setActivityForm((current) => ({ ...current, details: event.target.value }))} rows={2} placeholder="Optional details. Use AUTO REPLY for automated responses." />
            </div>
            <div className="flex justify-end">
              <Button onClick={saveActivity} disabled={activitySaving}>
                {activitySaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Record activity
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>Latest 100 tracked events for this campaign.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {report.recentActivity?.length ? report.recentActivity.map((activity) => (
              <div key={activity._id} className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium">{activity.farmerName || activity.farmerMobile} <span className="text-xs font-normal text-muted-foreground">· {activity.channel}</span></p>
                  <p className="text-sm text-emerald-800">{activity.eventType.replace(/_/g, " ")}</p>
                  {activity.details && <p className="mt-1 text-sm text-slate-600">{activity.details}</p>}
                </div>
                <time className="text-xs text-muted-foreground">{formatDate(activity.occurredAt)}</time>
              </div>
            )) : <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No activity recorded yet. Use the form above to log a campaign event.</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Configured sequences</CardTitle>
            <CardDescription>Saved message content, for review only. No delivery will occur until a provider is integrated.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 lg:grid-cols-2">
            {CHANNELS.filter(({ key }) => campaign.channels?.[key]?.enabled).flatMap(({ key, label }) =>
              campaign.channels[key].sequences.map((sequence) => {
                const message = key === "sms" ? sequence.content.sms?.message
                  : key === "voice" ? sequence.content.voice?.script
                  : key === "whatsapp" ? sequence.content.whatsapp?.message
                  : sequence.content.email?.htmlContent;
                return (
                  <div key={`${key}-${sequence._id || sequence.order}`} className="rounded-lg border p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium">{label} · Step {sequence.order}</p>
                      <Badge variant="outline">{sequence.isActive ? "Active" : "Inactive"}</Badge>
                    </div>
                    {key === "email" && <p className="mt-2 text-sm font-medium">{sequence.content.email?.subject || "No subject"}</p>}
                    <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-700">{message || "No content configured"}</p>
                    {key === "whatsapp" && sequence.content.whatsapp?.mediaUrl && <p className="mt-2 break-all text-xs text-blue-700">{sequence.content.whatsapp.mediaUrl}</p>}
                    <p className="mt-2 text-xs text-muted-foreground">Delay: {sequence.delayMinutes} minutes</p>
                  </div>
                );
              }),
            )}
            {!CHANNELS.some(({ key }) => campaign.channels?.[key]?.enabled) && (
              <p className="text-sm text-muted-foreground">No channels are enabled.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
