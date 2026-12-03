"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import api from "@/lib/api";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Trash2, Plus, Search, Eye, Calendar, Target, Gift, AlertTriangle, Play, Pause, StopCircle, Send, Phone, MessageSquare, Mail, Settings } from "lucide-react";

type CampaignChannel = "sms" | "voice" | "whatsapp" | "email";
type CampaignStatus = "DRAFT" | "SCHEDULED" | "RUNNING" | "COMPLETED" | "CANCELLED" | "PAUSED";
type CampaignTriggerType = "MANUAL" | "SCHEDULED" | "RECURRING";

type Campaign = {
  _id: string;
  name: string;
  description?: string;
  targetType: "PRESCRIPTION_FARMERS" | "ALL_FARMERS" | "CUSTOM_LIST";
  targetFilters?: {
    cropIds?: string[];
    pestTypeIds?: string[];
    solutionIds?: string[];
    doseIds?: string[];
    dateFrom?: string;
    dateTo?: string;
    smsStatus?: string[];
  };
  estimatedReach: number;
  channels: {
    sms: { enabled: boolean };
    voice: { enabled: boolean };
    whatsapp: { enabled: boolean };
    email: { enabled: boolean };
  };
  triggerType: CampaignTriggerType;
  scheduledAt?: string;
  recurringPattern?: {
    frequency: "DAILY" | "WEEKLY" | "MONTHLY";
    interval: number;
    daysOfWeek?: number[];
    dayOfMonth?: number;
    endDate?: string;
  };
  status: CampaignStatus;
  startedAt?: string;
  completedAt?: string;
  cancelledAt?: string;
  cancelReason?: string;
  stats: {
    totalTargets: number;
    sms: { sent: number; delivered: number; failed: number; pending: number };
    voice: { initiated: number; answered: number; failed: number; pending: number };
    whatsapp: { sent: number; delivered: number; read: number; failed: number; pending: number };
    email: { sent: number; opened: number; clicked: number; failed: number; pending: number };
  };
  createdBy?: { _id: string; name: string };
  createdAt?: string;
  updatedAt?: string;
};

const STATUS_LABELS: Record<CampaignStatus, string> = {
  DRAFT: "Draft",
  SCHEDULED: "Scheduled",
  RUNNING: "Tracking",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  PAUSED: "Paused",
};

const STATUS_COLORS: Record<CampaignStatus, string> = {
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  SCHEDULED: "bg-blue-100 text-blue-700 border-blue-200",
  RUNNING: "bg-emerald-100 text-emerald-700 border-emerald-200",
  COMPLETED: "bg-green-100 text-green-700 border-green-200",
  CANCELLED: "bg-red-100 text-red-700 border-red-200",
  PAUSED: "bg-amber-100 text-amber-700 border-amber-200",
};

const TRIGGER_LABELS: Record<CampaignTriggerType, string> = {
  MANUAL: "Manual",
  SCHEDULED: "Scheduled",
  RECURRING: "Recurring",
};

const CHANNEL_ICONS = {
  sms: Send,
  voice: Phone,
  whatsapp: MessageSquare,
  email: Mail,
};

function formatDate(dateStr?: string) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatNumber(value?: number) {
  return (value || 0).toLocaleString();
}

function getStatusBadge(status: CampaignStatus) {
  return (
    <Badge variant="outline" className={STATUS_COLORS[status]}>
      {STATUS_LABELS[status]}
    </Badge>
  );
}

function getChannelBadges(channels: Campaign["channels"]) {
  const enabled = Object.entries(channels).filter(([, v]) => v.enabled);
  return enabled.map(([key]) => {
    const Icon = CHANNEL_ICONS[key as CampaignChannel];
    return (
      <Badge key={key} variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 gap-1">
        <Icon className="h-3 w-3" />
        {key.toUpperCase()}
      </Badge>
    );
  });
}

export default function CampaignsListPage() {
  const router = useRouter();
  const [data, setData] = useState<Campaign[]>([]);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | CampaignStatus>("ALL");
  const [triggerFilter, setTriggerFilter] = useState<"ALL" | CampaignTriggerType>("ALL");
  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  async function fetchList() {
    try {
      setLoading(true);
      const params: Record<string, any> = { page, limit };
      if (q.trim()) params.q = q.trim();
      if (statusFilter !== "ALL") params.status = statusFilter;
      if (triggerFilter !== "ALL") params.triggerType = triggerFilter;

      const res = await api.get("/campaigns", { params });
      setData(res.data?.data || []);
      setTotal(res.data?.total || 0);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load campaigns");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchList();
  }, [page, q, statusFilter, triggerFilter]);

  const totalPages = useMemo(
    () => Math.max(1, Math.ceil(total / limit)),
    [total, limit],
  );

  async function handleAction(campaign: Campaign, action: "start" | "pause" | "resume" | "cancel" | "complete") {
      const confirmation = action === "start"
        ? "Start tracking this campaign? No messages will be sent."
        : `Are you sure you want to ${action} this campaign?`;
      if (!confirm(confirmation)) return;
    try {
      setActionLoading(campaign._id);
      let res;
      if (action === "cancel") {
        res = await api.post(`/campaigns/${campaign._id}/cancel`, { reason: "Cancelled by user" });
      } else {
        res = await api.post(`/campaigns/${campaign._id}/${action}`);
      }
      const successMessage: Record<typeof action, string> = {
        start: "Campaign tracking started",
        pause: "Campaign paused",
        resume: "Campaign resumed",
        cancel: "Campaign cancelled",
        complete: "Campaign completed",
      };
      toast.success(successMessage[action]);
      setData((d) => d.map((c) => (c._id === campaign._id ? res.data.data : c)));
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.message || `Failed to ${action} campaign`);
    } finally {
      setActionLoading(null);
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete this campaign? This action cannot be undone.")) return;
    try {
      setDeletingId(id);
      await api.delete(`/campaigns/${id}`);
      toast.success("Campaign deleted");
      fetchList();
    } catch (err) {
      console.error(err);
      toast.error("Failed to delete campaign");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
              <span>Marketing</span>
              <span>/</span>
              <span>Campaigns</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Campaigns</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Configure and track campaigns for farmers. Message delivery will be added when providers are connected.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/marketing-sales/campaigns/settings"><Settings className="mr-2 h-4 w-4" />Settings</Link>
            </Button>
            <Button asChild>
              <Link href="/marketing-sales/campaigns/new">
                <Plus className="h-4 w-4 mr-2" />
                New Campaign
              </Link>
            </Button>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <p>Campaigns currently track configuration and status only. Starting does not send messages, and saved start times will not run automatically.</p>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          <StatCard icon={<Target className="h-4 w-4" />} label="Total Campaigns" value={total} color="text-blue-600 bg-blue-50" />
          <StatCard icon={<Play className="h-4 w-4" />} label="Tracking" value={data.filter((c) => c.status === "RUNNING").length} color="text-emerald-600 bg-emerald-50" />
          <StatCard icon={<Pause className="h-4 w-4" />} label="Paused" value={data.filter((c) => c.status === "PAUSED").length} color="text-amber-600 bg-amber-50" />
          <StatCard icon={<StopCircle className="h-4 w-4" />} label="Completed" value={data.filter((c) => c.status === "COMPLETED").length} color="text-green-600 bg-green-50" />
        </div>

        {/* Filters */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Search className="h-4 w-4" />
              Filters
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-4">
            <div className="relative max-w-md flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search campaigns..."
                className="pl-9"
              />
            </div>
            <div className="min-w-[180px]">
              <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as typeof statusFilter)}>
                <SelectTrigger>
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Status</SelectItem>
                  <SelectItem value="DRAFT">Draft</SelectItem>
                  <SelectItem value="SCHEDULED">Scheduled</SelectItem>
                  <SelectItem value="RUNNING">Tracking</SelectItem>
                  <SelectItem value="COMPLETED">Completed</SelectItem>
                  <SelectItem value="CANCELLED">Cancelled</SelectItem>
                  <SelectItem value="PAUSED">Paused</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-[180px]">
              <Select value={triggerFilter} onValueChange={(value) => setTriggerFilter(value as typeof triggerFilter)}>
                <SelectTrigger>
                  <SelectValue placeholder="All Triggers" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Triggers</SelectItem>
                  <SelectItem value="MANUAL">Manual</SelectItem>
                  <SelectItem value="SCHEDULED">Scheduled</SelectItem>
                  <SelectItem value="RECURRING">Recurring</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Table */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Campaigns</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="flex items-center gap-2 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading campaigns...
                </div>
              </div>
            ) : data.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100">
                  <Target className="h-5 w-5 text-slate-400" />
                </div>
                <h3 className="mt-4 text-sm font-semibold">No campaigns found</h3>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                  {q || statusFilter !== "ALL" || triggerFilter !== "ALL"
                    ? "Try changing your search or filter."
                    : "Create your first campaign to get started."}
                </p>
                {!q && statusFilter === "ALL" && triggerFilter === "ALL" && (
                  <Button asChild className="mt-5">
                    <a href="/marketing-sales/campaigns/new">
                      <Plus className="mr-2 h-4 w-4" />
                      Create Campaign
                    </a>
                  </Button>
                )}
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1000px]">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70">
                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Campaign
                        </th>
                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Target
                        </th>
                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Channels
                        </th>
                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Trigger
                        </th>
                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Status
                        </th>
                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Stats
                        </th>
                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Schedule
                        </th>
                        <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.map((campaign) => (
                        <tr key={campaign._id} className="transition hover:bg-slate-50/70">
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                                <Target className="h-4 w-4" />
                              </div>
                              <div>
                                <p className="text-sm font-semibold text-slate-900">{campaign.name}</p>
                                {campaign.description && (
                                  <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">{campaign.description}</p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-sm text-slate-700">
                            <div className="space-y-1">
                              <span className="inline-flex items-center gap-1 text-xs text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                                <Target className="h-3 w-3" />
                                {campaign.targetType === "PRESCRIPTION_FARMERS" ? "Prescription Farmers" :
                                 campaign.targetType === "ALL_FARMERS" ? "All Farmers" : "Custom List"}
                              </span>
                              {campaign.targetFilters?.cropIds && campaign.targetFilters.cropIds.length > 0 && (
                                <span className="inline-flex items-center gap-1 text-xs text-slate-600 bg-green-50 px-2 py-0.5 rounded">
                                  <Gift className="h-3 w-3" />
                                  {campaign.targetFilters.cropIds.length} Crop(s)
                                </span>
                              )}
                              <div className="text-xs text-slate-500">Reach: {formatNumber(campaign.estimatedReach)} farmers</div>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex flex-wrap gap-1">{getChannelBadges(campaign.channels)}</div>
                          </td>
                          <td className="px-5 py-4 text-sm text-slate-700">
                            <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">
                              {TRIGGER_LABELS[campaign.triggerType]}
                            </Badge>
                          </td>
                          <td className="px-5 py-4">{getStatusBadge(campaign.status)}</td>
                          <td className="px-5 py-4 text-sm text-slate-700">
                            <div className="space-y-1">
                              <div className="text-xs text-slate-500">Audience: {formatNumber(campaign.stats?.totalTargets ?? campaign.estimatedReach)}</div>
                              {campaign.channels.sms.enabled && (
                                <div className="text-xs text-slate-500">SMS recorded: {formatNumber(campaign.stats?.sms?.sent)}</div>
                              )}
                              {campaign.channels.voice.enabled && (
                                <div className="text-xs text-slate-500">Voice answered: {formatNumber(campaign.stats?.voice?.answered)}</div>
                              )}
                              {campaign.channels.whatsapp.enabled && (
                                <div className="text-xs text-slate-500">WA delivered: {formatNumber(campaign.stats?.whatsapp?.delivered)}</div>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-4 text-sm text-slate-700">
                            {campaign.triggerType === "SCHEDULED" && campaign.scheduledAt && (
                              <div className="flex items-center gap-1.5">
                                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                <span>{formatDate(campaign.scheduledAt)}</span>
                              </div>
                            )}
                            {campaign.triggerType === "RECURRING" && (
                              <div className="flex items-center gap-1.5 text-amber-600">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                <span>Recurring</span>
                              </div>
                            )}
                            {campaign.triggerType === "MANUAL" && (
                              <span className="text-slate-400">Manual</span>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="outline"
                                size="sm"
                                asChild
                              >
                                <a href={`/marketing-sales/campaigns/${campaign._id}`}>
                                  <Eye className="mr-1.5 h-3.5 w-3.5" />
                                  View
                                </a>
                              </Button>
                              {campaign.status === "DRAFT" && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleAction(campaign, "start")}
                                  disabled={actionLoading === campaign._id}
                                  title="Start tracking; no messages will be sent"
                                >
                                  <Play className="mr-1 h-3.5 w-3.5" /> Track
                                </Button>
                              )}
                              {campaign.status === "SCHEDULED" && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleAction(campaign, "start")}
                                  disabled={actionLoading === campaign._id}
                                  title="Start tracking; no messages will be sent"
                                >
                                  <Play className="mr-1 h-3.5 w-3.5" /> Track
                                </Button>
                              )}
                              {campaign.status === "RUNNING" && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleAction(campaign, "pause")}
                                  disabled={actionLoading === campaign._id}
                                  title="Pause tracking"
                                  aria-label="Pause tracking"
                                >
                                  <Pause className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              {campaign.status === "PAUSED" && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleAction(campaign, "resume")}
                                  disabled={actionLoading === campaign._id}
                                  title="Resume tracking"
                                  aria-label="Resume tracking"
                                >
                                  <Play className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              {(campaign.status === "RUNNING" || campaign.status === "PAUSED" || campaign.status === "SCHEDULED") && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleAction(campaign, "cancel")}
                                  disabled={actionLoading === campaign._id}
                                  title="Cancel campaign"
                                  aria-label="Cancel campaign"
                                >
                                  <StopCircle className="h-3.5 w-3.5 text-red-600" />
                                </Button>
                              )}
                              {(campaign.status === "RUNNING" || campaign.status === "PAUSED") && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleAction(campaign, "complete")}
                                  disabled={actionLoading === campaign._id}
                                  title="Complete campaign"
                                  aria-label="Complete campaign"
                                >
                                  <StopCircle className="h-3.5 w-3.5 text-green-600" />
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => remove(campaign._id)}
                                disabled={deletingId === campaign._id}
                              >
                                <Trash2 className="h-3.5 w-3.5 text-red-600" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div className="flex items-center justify-between border-t border-slate-200 mt-4 pt-4">
                  <p className="text-sm text-slate-500">
                    Page <span className="font-medium">{page}</span> of{" "}
                    <span className="font-medium">{totalPages}</span>
                  </p>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Prev
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number; color: string }) {
  return (
    <Card className="shadow-sm">
      <CardContent className="flex items-center gap-4 p-5">
        <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${color}`}>{icon}</div>
        <div>
          <div className="text-2xl font-bold text-slate-900">{value}</div>
          <div className="mt-1 text-sm text-slate-500">{label}</div>
        </div>
      </CardContent>
    </Card>
  );
}