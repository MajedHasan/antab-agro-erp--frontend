"use client";

import { useCallback, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import api from "@/lib/api";
import { toast } from "sonner";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  };
  channels: {
    sms: ChannelStats;
    voice: ChannelStats;
    whatsapp: ChannelStats;
    email: ChannelStats;
  };
}

const CHANNELS = [
  { key: "sms", label: "SMS", Icon: Send, primary: "sent", secondary: "delivered" },
  { key: "whatsapp", label: "WhatsApp", Icon: MessageSquare, primary: "sent", secondary: "delivered" },
  { key: "email", label: "Email", Icon: Mail, primary: "sent", secondary: "opened" },
  { key: "voice", label: "Voice", Icon: Phone, primary: "initiated", secondary: "answered" },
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
          <StatCard label="Enabled channels" value={enabledChannels.length} detail="Configured channel types" />
          <StatCard label="Message sequences" value={sequenceCount} detail="Steps configured for this campaign" />
          <StatCard label="Tracking status" value={STATUS_LABELS[campaign.status]} detail="Campaign workflow state" />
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

        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold">Channel summary</h2>
            <p className="text-sm text-muted-foreground">Channel-specific metrics stay separate; counters remain zero until provider data is connected.</p>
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
                    <div><p className="text-muted-foreground">{secondary === "answered" ? "Answered" : secondary === "opened" ? "Opened" : "Delivered"}</p><p className="text-lg font-semibold">{formatNumber(stats[secondary])}</p></div>
                    <div><p className="text-muted-foreground">Failed</p><p>{formatNumber(stats.failed)}</p></div>
                    <div><p className="text-muted-foreground">Pending</p><p>{formatNumber(stats.pending)}</p></div>
                    {key === "whatsapp" && <div><p className="text-muted-foreground">Read</p><p>{formatNumber(stats.read)}</p></div>}
                    {key === "email" && <div><p className="text-muted-foreground">Clicked</p><p>{formatNumber(stats.clicked)}</p></div>}
                    {key === "sms" && <div><p className="text-muted-foreground">Delivered</p><p>{formatNumber(stats.delivered)}</p></div>}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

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
