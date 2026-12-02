"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Loader2,
  Send,
  AlertCircle,
  CheckCircle,
  X,
  ChevronRight,
  ChevronLeft,
  Target,
  Gift,
  Calendar,
  Users,
  MapPin,
  Plus,
  AlertTriangle,
  Phone,
  MessageSquare,
  Mail,
  Play,
  Clock,
  RotateCcw,
  GripVertical,
  Trash2,
  Copy,
  Eye,
  Settings,
  Filter,
  Layers,
  Link2,
  Minus,
} from "lucide-react";

type CampaignChannel = "sms" | "voice" | "whatsapp" | "email";
type CampaignStatus = "DRAFT" | "SCHEDULED" | "RUNNING" | "COMPLETED" | "CANCELLED" | "PAUSED";
type CampaignTriggerType = "MANUAL" | "SCHEDULED" | "RECURRING";
type CampaignTargetType = "PRESCRIPTION_FARMERS" | "ALL_FARMERS" | "CUSTOM_LIST";
type LogicOperator = "AND" | "OR";

interface MarketingItem {
  _id: string;
  name: string;
  status?: string;
}

interface MessageSequence {
  id: string;
  channel: CampaignChannel;
  order: number;
  delayMinutes: number;
  content: {
    sms?: { message: string };
    voice?: { script: string; language: string };
    whatsapp?: { message: string; mediaUrl?: string };
    email?: { subject: string; htmlContent: string };
  };
  isActive: boolean;
}

interface AudienceSegment {
  id: string;
  operator: LogicOperator;
  filters: {
    cropIds: string[];
    pestTypeIds: string[];
    solutionIds: string[];
    doseIds: string[];
    dateFrom: string;
    dateTo: string;
    smsStatus: string[];
  };
}

interface FormData {
  name: string;
  description: string;
  targetType: CampaignTargetType;
  audienceSegments: AudienceSegment[];
  channels: {
    sms: { enabled: boolean; sequences: MessageSequence[] };
    voice: { enabled: boolean; sequences: MessageSequence[] };
    whatsapp: { enabled: boolean; sequences: MessageSequence[] };
    email: { enabled: boolean; sequences: MessageSequence[] };
  };
  triggerType: CampaignTriggerType;
  scheduledAt: string;
  endDate: string;
  recurringPattern: {
    frequency: "DAILY" | "WEEKLY" | "MONTHLY";
    interval: number;
    daysOfWeek: number[];
    dayOfMonth: number;
    endDate: string;
  };
  status: CampaignStatus;
}

const emptyForm: FormData = {
  name: "",
  description: "",
  targetType: "PRESCRIPTION_FARMERS",
  audienceSegments: [
    {
      id: "segment-1",
      operator: "AND",
      filters: {
        cropIds: [],
        pestTypeIds: [],
        solutionIds: [],
        doseIds: [],
        dateFrom: "",
        dateTo: "",
        smsStatus: [],
      },
    },
  ],
  channels: {
    sms: { enabled: true, sequences: [] },
    voice: { enabled: false, sequences: [] },
    whatsapp: { enabled: false, sequences: [] },
    email: { enabled: false, sequences: [] },
  },
  triggerType: "MANUAL",
  scheduledAt: "",
  endDate: "",
  recurringPattern: {
    frequency: "DAILY",
    interval: 1,
    daysOfWeek: [],
    dayOfMonth: 1,
    endDate: "",
  },
  status: "DRAFT",
};

const CHANNEL_CONFIG = {
  sms: { icon: Send, label: "SMS", color: "text-green-600 bg-green-50", desc: "Text messages to farmers", placeholder: "Enter SMS message..." },
  voice: { icon: Phone, label: "Voice Call", color: "text-blue-600 bg-blue-50", desc: "AI-powered voice calls", placeholder: "Enter voice script..." },
  whatsapp: { icon: MessageSquare, label: "WhatsApp", color: "text-green-700 bg-green-50", desc: "WhatsApp messages with media", placeholder: "Enter WhatsApp message..." },
  email: { icon: Mail, label: "Email", color: "text-purple-600 bg-purple-50", desc: "Email notifications", placeholder: "Enter email content..." },
};

const TARGET_TYPES = [
  { value: "PRESCRIPTION_FARMERS", label: "Prescription Farmers", desc: "Farmers from prescription records with filters", icon: Users },
  { value: "ALL_FARMERS", label: "All Farmers", desc: "All farmers in the system", icon: Users },
  { value: "CUSTOM_LIST", label: "Custom List", desc: "Manually selected farmers", icon: Target },
];

const TRIGGER_TYPES = [
  { value: "MANUAL", label: "Manual", desc: "Start manually when ready", icon: Play },
  { value: "SCHEDULED", label: "Scheduled", desc: "Run at a specific date/time", icon: Calendar },
  { value: "RECURRING", label: "Recurring", desc: "Repeat on a schedule", icon: RotateCcw },
];

const LOGIC_OPERATORS = [
  { value: "AND", label: "AND", desc: "All conditions must match", icon: Filter },
  { value: "OR", label: "OR", desc: "Any condition can match", icon: Layers },
];

function generateId() {
  return Math.random().toString(36).substring(2, 15);
}

export default function NewCampaignPage() {
  const router = useRouter();
  const [form, setForm] = useState<FormData>(emptyForm);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [estimatedReach, setEstimatedReach] = useState<number>(0);
  const [calculatingReach, setCalculatingReach] = useState(false);
  const [activeTab, setActiveTab] = useState("basic");
  const [activeChannelTab, setActiveChannelTab] = useState<CampaignChannel>("sms");
  const [previewSegment, setPreviewSegment] = useState<AudienceSegment | null>(null);

  const [crops, setCrops] = useState<MarketingItem[]>([]);
  const [pestTypes, setPestTypes] = useState<MarketingItem[]>([]);
  const [solutions, setSolutions] = useState<MarketingItem[]>([]);
  const [doses, setDoses] = useState<MarketingItem[]>([]);

  useEffect(() => {
    loadMarketingData();
  }, []);

  useEffect(() => {
    if (form.targetType === "PRESCRIPTION_FARMERS") {
      calculateReach();
    }
  }, [form.audienceSegments, form.targetType]);

  const loadMarketingData = async () => {
    try {
      const [cropRes, pestRes, solRes, doseRes] = await Promise.all([
        api.get("/marketing/crops", { params: { limit: 100, status: "active", sort: "name" } }),
        api.get("/marketing/pest-types", { params: { limit: 100, status: "active", sort: "name" } }),
        api.get("/marketing/solutions", { params: { limit: 100, status: "active", sort: "name" } }),
        api.get("/marketing/solution-doses", { params: { limit: 100, status: "active", sort: "amount" } }),
      ]);

      setCrops(cropRes.data.data || []);
      setPestTypes(pestRes.data.data || []);
      setSolutions(solRes.data.data || []);
      setDoses(doseRes.data.data || []);
    } catch (err) {
      console.error("Failed to load marketing data:", err);
      toast.error("Failed to load configuration data");
    }
  };

  const calculateReach = async () => {
    if (form.targetType !== "PRESCRIPTION_FARMERS") {
      setEstimatedReach(0);
      return;
    }
    try {
      setCalculatingReach(true);
      const params: Record<string, any> = {};
      const segment = form.audienceSegments[0];
      if (segment?.filters.cropIds?.length) params.cropIds = segment.filters.cropIds;
      if (segment?.filters.pestTypeIds?.length) params.pestTypeIds = segment.filters.pestTypeIds;
      if (segment?.filters.solutionIds?.length) params.solutionIds = segment.filters.solutionIds;
      if (segment?.filters.doseIds?.length) params.doseIds = segment.filters.doseIds;
      if (segment?.filters.dateFrom) params.dateFrom = segment.filters.dateFrom;
      if (segment?.filters.dateTo) params.dateTo = segment.filters.dateTo;
      if (segment?.filters.smsStatus?.length) params.smsStatus = segment.filters.smsStatus;

      const res = await api.post("/campaigns/reach", params);
      setEstimatedReach(res.data.data.estimatedReach);
    } catch (err) {
      console.error("Failed to calculate reach:", err);
    } finally {
      setCalculatingReach(false);
    }
  };

  const handleChange = (field: keyof FormData, value: any) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleNestedChange = (parent: keyof FormData, child: string, value: any) => {
    setForm((prev) => ({
      ...prev,
      [parent]: { ...prev[parent], [child]: value },
    }));
  };

  const handleArrayChange = (parent: keyof FormData, child: string, values: string[]) => {
    setForm((prev) => ({
      ...prev,
      [parent]: { ...prev[parent], [child]: values },
    }));
  };

  const handleSegmentChange = (segmentId: string, field: keyof AudienceSegment["filters"], value: any) => {
    setForm((prev) => ({
      ...prev,
      audienceSegments: prev.audienceSegments.map((seg) =>
        seg.id === segmentId ? { ...seg, filters: { ...seg.filters, [field]: value } } : seg
      ),
    }));
  };

  const handleSegmentOperatorChange = (segmentId: string, operator: LogicOperator) => {
    setForm((prev) => ({
      ...prev,
      audienceSegments: prev.audienceSegments.map((seg) =>
        seg.id === segmentId ? { ...seg, operator } : seg
      ),
    }));
  };

  const addSegment = () => {
    setForm((prev) => ({
      ...prev,
      audienceSegments: [
        ...prev.audienceSegments,
        {
          id: `segment-${generateId()}`,
          operator: "AND",
          filters: {
            cropIds: [],
            pestTypeIds: [],
            solutionIds: [],
            doseIds: [],
            dateFrom: "",
            dateTo: "",
            smsStatus: [],
          },
        },
      ],
    }));
  };

  const removeSegment = (segmentId: string) => {
    if (form.audienceSegments.length <= 1) return;
    setForm((prev) => ({
      ...prev,
      audienceSegments: prev.audienceSegments.filter((seg) => seg.id !== segmentId),
    }));
  };

  const duplicateSegment = (segmentId: string) => {
    setForm((prev) => ({
      ...prev,
      audienceSegments: prev.audienceSegments.flatMap((seg) =>
        seg.id === segmentId ? [seg, { ...seg, id: `segment-${generateId()}` }] : [seg]
      ),
    }));
  };

  const handleChannelToggle = (channel: CampaignChannel) => {
    setForm((prev) => ({
      ...prev,
      channels: {
        ...prev.channels,
        [channel]: { ...prev.channels[channel], enabled: !prev.channels[channel].enabled },
      },
    }));
  };

  const addSequence = (channel: CampaignChannel) => {
    const newSequence: MessageSequence = {
      id: `seq-${generateId()}`,
      channel,
      order: form.channels[channel].sequences.length + 1,
      delayMinutes: 0,
      content: {},
      isActive: true,
    };
    setForm((prev) => ({
      ...prev,
      channels: {
        ...prev.channels,
        [channel]: {
          ...prev.channels[channel],
          sequences: [...prev.channels[channel].sequences, newSequence],
        },
      },
    }));
  };

  const updateSequence = (channel: CampaignChannel, sequenceId: string, updates: Partial<MessageSequence>) => {
    setForm((prev) => ({
      ...prev,
      channels: {
        ...prev.channels,
        [channel]: {
          ...prev.channels[channel],
          sequences: prev.channels[channel].sequences.map((seq) =>
            seq.id === sequenceId ? { ...seq, ...updates } : seq
          ),
        },
      },
    }));
  };

  const removeSequence = (channel: CampaignChannel, sequenceId: string) => {
    setForm((prev) => ({
      ...prev,
      channels: {
        ...prev.channels,
        [channel]: {
          ...prev.channels[channel],
          sequences: prev.channels[channel].sequences.filter((seq) => seq.id !== sequenceId),
        },
      },
    }));
  };

  const reorderSequence = (channel: CampaignChannel, fromIndex: number, toIndex: number) => {
    setForm((prev) => {
      const sequences = [...prev.channels[channel].sequences];
      const [removed] = sequences.splice(fromIndex, 1);
      sequences.splice(toIndex, 0, removed);
      return {
        ...prev,
        channels: {
          ...prev.channels,
          [channel]: { ...prev.channels[channel], sequences: sequences.map((s, i) => ({ ...s, order: i + 1 })) },
        },
      };
    });
  };

  const formatDateForInput = (date: Date) => date.toISOString().split("T")[0];
  const today = formatDateForInput(new Date());
  const nextWeek = formatDateForInput(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
  const nextMonth = formatDateForInput(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000));

  useEffect(() => {
    if (!form.scheduledAt && form.triggerType === "SCHEDULED") {
      handleNestedChange("triggerType", "scheduledAt", nextWeek);
    }
    if (!form.endDate && form.triggerType !== "MANUAL") {
      handleNestedChange("triggerType", "endDate", nextMonth);
    }
  }, [form.triggerType]);

  const validateForm = () => {
    if (!form.name.trim()) {
      toast.error("Campaign name is required");
      return false;
    }
    const enabledChannels = Object.entries(form.channels).filter(([, v]) => v.enabled);
    if (enabledChannels.length === 0) {
      toast.error("At least one channel must be enabled");
      return false;
    }
    for (const [channel, config] of enabledChannels) {
      if (config.sequences.length === 0) {
        toast.error(`Please add at least one message sequence for ${channel.toUpperCase()}`);
        return false;
      }
    }
    if (form.triggerType === "SCHEDULED" && !form.scheduledAt) {
      toast.error("Scheduled date/time is required");
      return false;
    }
    if (form.triggerType === "RECURRING" && !form.recurringPattern.endDate) {
      toast.error("Recurring end date is required");
      return false;
    }
    if (form.audienceSegments.length === 0) {
      toast.error("At least one audience segment is required");
      return false;
    }
    return true;
  };

  const submitForm = async () => {
    if (!validateForm()) return;

    try {
      setSubmitting(true);
      const res = await api.post("/campaigns", form);
      toast.success("Campaign created successfully");
      router.push(`/marketing-sales/campaigns/${res.data.data._id}`);
    } catch (err: any) {
      console.error("Create failed:", err);
      toast.error(err.response?.data?.message || "Failed to create campaign");
    } finally {
      setSubmitting(false);
    }
  };

  const getMultiSelectLabel = (ids: string[] | string | undefined, items: MarketingItem[]) => {
    if (!ids) return "";
    const idArray = Array.isArray(ids) ? ids : [ids];
    return idArray.map((id) => items.find((i) => i._id === id)?.name).filter(Boolean).join(", ");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
              <span>Marketing</span>
              <ChevronRight className="h-4 w-4" />
              <span>Campaigns</span>
              <ChevronRight className="h-4 w-4" />
              <span>New</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-emerald-600 to-blue-600 bg-clip-text text-transparent">
              Create Campaign
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Build a multi-channel campaign with message sequences, audience segments, and smart scheduling.
            </p>
          </div>
          <Button variant="outline" onClick={() => router.back()} className="gap-2">
            <X className="h-4 w-4" />
            Cancel
          </Button>
        </div>

        <div className="hidden md:flex items-center gap-2">
          {["basic", "audience", "channels", "schedule", "review"].map((step, index) => (
            <div key={step} className="flex items-center gap-2">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium transition-all ${
                  ["basic", "audience", "channels", "schedule", "review"].indexOf(activeTab) >= index
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-200 text-slate-400 dark:bg-slate-700"
                }`}
              >
                {index + 1}
              </div>
              {index < 4 && <ChevronRight className="h-4 w-4 text-slate-300" />}
            </div>
          ))}
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="hidden md:grid grid-cols-5">
            {["basic", "audience", "channels", "schedule", "review"].map((tab) => (
              <TabsTrigger key={tab} value={tab} className="text-xs py-2">
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="basic" className="space-y-6 pt-4">
            <Card className="shadow-sm border-slate-200/50 bg-white/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-5 w-5 text-emerald-600" />
                  Basic Information
                </CardTitle>
                <CardDescription>Define the campaign name, description, and status.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="name">Campaign Name <span className="text-red-500">*</span></Label>
                  <Input
                    id="name"
                    value={form.name}
                    onChange={(e) => handleChange("name", e.target.value)}
                    placeholder="e.g. Monsoon Fertilizer Promotion 2024"
                    className="text-lg"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={form.description}
                    onChange={(e) => handleChange("description", e.target.value)}
                    placeholder="Describe the campaign purpose, goals, and key details..."
                    rows={4}
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Status</Label>
                    <Select
                      value={form.status}
                      onValueChange={(v) => handleChange("status", v as CampaignStatus)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="DRAFT">Draft</SelectItem>
                        <SelectItem value="SCHEDULED">Scheduled</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="audience" className="space-y-6 pt-4">
            <Card className="shadow-sm border-slate-200/50 bg-white/80 backdrop-blur-sm">
              <CardHeader>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Users className="h-5 w-5 text-emerald-600" />
                      Audience Segments
                    </CardTitle>
                    <CardDescription>Define who should receive this campaign using prescription data filters.</CardDescription>
                  </div>
                  <Button variant="outline" size="sm" onClick={addSegment} className="gap-2">
                    <Plus className="h-4 w-4" />
                    Add Segment
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                {form.targetType === "PRESCRIPTION_FARMERS" && (
                  <div className="space-y-5">
                    <div className="space-y-2">
                      <Label>Target Type <span className="text-red-500">*</span></Label>
                      <div className="grid gap-3 sm:grid-cols-3">
                        {TARGET_TYPES.map((type) => (
                          <label
                            key={type.value}
                            className={`flex items-center gap-3 p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                              form.targetType === type.value
                                ? "border-emerald-500 bg-emerald-50"
                                : "border-slate-200 hover:border-slate-300"
                            }`}
                          >
                            <input
                              type="radio"
                              name="targetType"
                              value={type.value}
                              checked={form.targetType === type.value}
                              onChange={() => handleChange("targetType", type.value)}
                              className="sr-only"
                            />
                            <div className="flex items-center gap-3 text-sm">
                              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                <type.icon className="h-5 w-5" />
                              </span>
                              <div className="flex flex-col">
                                <span className="font-medium">{type.label}</span>
                                <span className="text-xs text-muted-foreground">{type.desc}</span>
                              </div>
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {form.targetType === "PRESCRIPTION_FARMERS" && (
                  <div className="space-y-5">
                    <Separator />
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-medium text-slate-900 flex items-center gap-2">
                          <Filter className="h-4 w-4" />
                          Audience Segments
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          Combine segments with AND/OR logic. Farmers matching any segment will be included.
                        </p>
                      </div>
                      <Button variant="outline" size="sm" onClick={addSegment} className="gap-2">
                        <Plus className="h-4 w-4" />
                        Add Segment
                      </Button>
                    </div>

                    <div className="space-y-4">
                      {form.audienceSegments.map((segment, index) => (
                        <Card key={segment.id} className="border-emerald-200 bg-emerald-50/30">
                          <CardHeader className="pb-3">
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                              <div className="flex items-center gap-3">
                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                  <Layers className="h-4 w-4" />
                                </div>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="font-medium text-slate-900">Segment {index + 1}</span>
                                    <Badge variant="outline" className="bg-emerald-100 text-emerald-700 border-emerald-200">
                                      {segment.operator}
                                    </Badge>
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <Select
                                  value={segment.operator}
                                  onValueChange={(v) => handleSegmentOperatorChange(segment.id, v as LogicOperator)}
                                  className="w-40"
                                >
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="AND">AND (All match)</SelectItem>
                                    <SelectItem value="OR">OR (Any match)</SelectItem>
                                  </SelectContent>
                                </Select>
                                <Button variant="ghost" size="icon" onClick={() => duplicateSegment(segment.id)} className="text-muted-foreground hover:text-slate-600">
                                  <Copy className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon" onClick={() => removeSegment(segment.id)} disabled={form.audienceSegments.length <= 1} className="text-muted-foreground hover:text-red-600">
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </CardHeader>
                          <CardContent className="space-y-4">
                            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                              <div className="space-y-2">
                                <Label>Crops</Label>
                                <Select
                                  multiple
                                  value={segment.filters.cropIds}
                                  onValueChange={(v) => handleSegmentChange(segment.id, "cropIds", v)}
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select crops..." />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {crops.map((c) => (<SelectItem key={c._id} value={c._id}>{c.name}</SelectItem>))}
                                  </SelectContent>
                                </Select>
                              </div>

                              <div className="space-y-2">
                                <Label>Pest Types</Label>
                                <Select
                                  multiple
                                  value={segment.filters.pestTypeIds}
                                  onValueChange={(v) => handleSegmentChange(segment.id, "pestTypeIds", v)}
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select pests..." />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {pestTypes.map((p) => (<SelectItem key={p._id} value={p._id}>{p.name}</SelectItem>))}
                                  </SelectContent>
                                </Select>
                              </div>

                              <div className="space-y-2">
                                <Label>Solutions</Label>
                                <Select
                                  multiple
                                  value={segment.filters.solutionIds}
                                  onValueChange={(v) => handleSegmentChange(segment.id, "solutionIds", v)}
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select solutions..." />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {solutions.map((s) => (<SelectItem key={s._id} value={s._id}>{s.name}</SelectItem>))}
                                  </SelectContent>
                                </Select>
                              </div>

                              <div className="space-y-2">
                                <Label>Doses</Label>
                                <Select
                                  multiple
                                  value={segment.filters.doseIds}
                                  onValueChange={(v) => handleSegmentChange(segment.id, "doseIds", v)}
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select doses..." />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {doses.map((d) => (<SelectItem key={d._id} value={d._id}>{d.name}</SelectItem>))}
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>

                            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                              <div className="space-y-2">
                                <Label>Date From</Label>
                                <Input
                                  type="date"
                                  value={segment.filters.dateFrom}
                                  onChange={(e) => handleSegmentChange(segment.id, "dateFrom", e.target.value)}
                                  min={today}
                                />
                              </div>
                              <div className="space-y-2">
                                <Label>Date To</Label>
                                <Input
                                  type="date"
                                  value={segment.filters.dateTo}
                                  onChange={(e) => handleSegmentChange(segment.id, "dateTo", e.target.value)}
                                  min={segment.filters.dateFrom || today}
                                />
                              </div>
                              <div className="space-y-2">
                                <Label>SMS Status</Label>
                                <Select
                                  multiple
                                  value={segment.filters.smsStatus}
                                  onValueChange={(v) => handleSegmentChange(segment.id, "smsStatus", v)}
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder="All statuses..." />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="pending">Pending</SelectItem>
                                    <SelectItem value="sent">Sent</SelectItem>
                                    <SelectItem value="failed">Failed</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2 border-t">
                              <Button variant="outline" size="sm" onClick={() => setPreviewSegment(segment)} className="gap-2">
                                <Eye className="h-3.5 w-3.5" />
                                Preview Reach
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="channels" className="space-y-6 pt-4">
            <Card className="shadow-sm border-slate-200/50 bg-white/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Send className="h-5 w-5 text-emerald-600" />
                  Channels & Message Sequences
                </CardTitle>
                <CardDescription>
                  Configure channels and create message sequences for each. Each sequence is a step in your campaign flow.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <Tabs value={activeChannelTab} onValueChange={setActiveChannelTab} className="w-full">
                  <TabsList className="grid w-full grid-cols-4">
                    {Object.entries(CHANNEL_CONFIG).map(([key, config]) => {
                      const enabled = form.channels[key as CampaignChannel].enabled;
                      return (
                        <TabsTrigger
                          key={key}
                          value={key}
                          className={`relative flex flex-col items-center gap-1 py-3 ${
                            activeChannelTab === key
                              ? "bg-emerald-50 text-emerald-700"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                            form.channels[key as CampaignChannel].enabled
                              ? config.color
                              : "bg-slate-100 text-slate-400"
                          }`}>
                            <config.icon className="h-5 w-5" />
                          </div>
                          <span className="text-xs font-medium">{config.label}</span>
                          <span className={`absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-medium ${
                            form.channels[key as CampaignChannel].enabled
                              ? "bg-emerald-500 text-white"
                              : "bg-slate-200 text-slate-500"
                          }`}>
                            {form.channels[key as CampaignChannel].sequences.length}
                          </span>
                        </TabsTrigger>
                      );
                    })}
                  </TabsList>

                  <TabsContent value="sms" className="space-y-6 pt-4">
                    <div className="space-y-6">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={form.channels.sms.enabled}
                              onChange={() => handleChannelToggle("sms")}
                              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                            />
                            <div className="flex flex-col">
                              <span className="font-medium">Enable SMS Channel</span>
                              <span className="text-xs text-muted-foreground">Text messages to farmers</span>
                            </div>
                          </label>
                        </div>
                      </div>

                      {form.channels.sms.enabled && (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <h4 className="font-medium text-slate-900 flex items-center gap-2">
                              <Send className="h-4 w-4" />
                              Message Sequences
                            </h4>
                            <Button size="sm" onClick={() => addSequence("sms")} className="gap-2">
                              <Plus className="h-3.5 w-3.5" />
                              Add Sequence
                            </Button>
                          </div>

                          {form.channels.sms.sequences.length === 0 ? (
                            <div className="text-center py-8 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50">
                              <Send className="mx-auto h-10 w-10 text-slate-300" />
                              <p className="mt-3 text-sm text-muted-foreground">No sequences yet. Click "Add Sequence" to create your first message.</p>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              {form.channels.sms.sequences.map((sequence, index) => (
                                <Card key={sequence.id} className="border-slate-200 bg-white">
                                  <CardHeader className="pb-3">
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center gap-3">
                                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-green-100 text-green-600">
                                          <span className="text-sm font-bold">{sequence.order}</span>
                                        </div>
                                        <div>
                                          <div className="font-medium text-slate-900">Sequence {sequence.order}</div>
                                          <div className="text-sm text-muted-foreground">
                                            {sequence.delayMinutes === 0 ? "Send immediately" : `Delay: ${sequence.delayMinutes} minutes after previous`}
                                          </div>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <Button variant="ghost" size="icon" onClick={() => index > 0 && reorderSequence("sms", index, index - 1)} disabled={index === 0} className="text-muted-foreground">
                                          <ChevronUp className="h-4 w-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" onClick={() => index < form.channels.sms.sequences.length - 1 && reorderSequence("sms", index, index + 1)} disabled={index === form.channels.sms.sequences.length - 1} className="text-muted-foreground">
                                          <ChevronDown className="h-4 w-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" onClick={() => removeSequence("sms", sequence.id)} className="text-red-600 hover:text-red-700">
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      </div>
                                    </div>
                                  </CardHeader>
                                  <CardContent className="space-y-4">
                                    <div className="space-y-2">
                                      <Label>Delay (minutes)</Label>
                                      <Input
                                        type="number"
                                        min="0"
                                        value={sequence.delayMinutes}
                                        onChange={(e) => updateSequence("sms", sequence.id, { delayMinutes: parseInt(e.target.value) || 0 })}
                                        placeholder="0 = immediate"
                                      />
                                    </div>
                                    <div className="space-y-2">
                                      <Label>SMS Message <span className="text-red-500">*</span></Label>
                                      <Textarea
                                        value={sequence.content.sms?.message || ""}
                                        onChange={(e) => updateSequence("sms", sequence.id, { content: { ...sequence.content, sms: { message: e.target.value } } })}
                                        placeholder="Enter SMS template (max 160 chars)..."
                                        rows={3}
                                      />
                                    </div>
                                  </CardContent>
                                </Card>
                              ))}
                            </div>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => addSequence("sms")}
                            disabled={!form.channels.sms.enabled}
                            className="gap-2 w-full sm:w-auto"
                          >
                            <Plus className="h-4 w-4" />
                            Add SMS Sequence
                          </Button>
                        </div>
                      )}
                    </div>
                  </TabsContent>

                  <TabsContent value="voice" className="space-y-6 pt-4">
                    <div className="space-y-6">
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={form.channels.voice.enabled}
                            onChange={() => handleChannelToggle("voice")}
                            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                          <div className="flex flex-col">
                            <span className="font-medium">Enable Voice Channel</span>
                            <span className="text-xs text-muted-foreground">AI-powered voice calls</span>
                          </div>
                        </label>
                      </div>

                      {form.channels.voice.enabled && (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <h4 className="font-medium text-slate-900 flex items-center gap-2">
                              <Phone className="h-4 w-4" />
                              Voice Sequences
                            </h4>
                            <Button size="sm" onClick={() => addSequence("voice")} className="gap-2">
                              <Plus className="h-3.5 w-3.5" />
                              Add Sequence
                            </Button>
                          </div>

                          {form.channels.voice.sequences.length === 0 ? (
                            <div className="text-center py-8 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50">
                              <Phone className="mx-auto h-10 w-10 text-slate-300" />
                              <p className="mt-3 text-sm text-muted-foreground">No sequences yet. Click "Add Sequence" to create your first voice script.</p>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              {form.channels.voice.sequences.map((sequence, index) => (
                                <Card key={sequence.id} className="border-slate-200 bg-white">
                                  <CardHeader className="pb-3">
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center gap-3">
                                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                                          <span className="text-sm font-bold">{sequence.order}</span>
                                        </div>
                                        <div>
                                          <div className="font-medium text-slate-900">Sequence {sequence.order}</div>
                                          <div className="text-sm text-muted-foreground">
                                            {sequence.delayMinutes === 0 ? "Call immediately" : `Delay: ${sequence.delayMinutes} minutes after previous`}
                                          </div>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <Button variant="ghost" size="icon" onClick={() => index > 0 && reorderSequence("voice", index, index - 1)} disabled={index === 0} className="text-muted-foreground">
                                          <ChevronUp className="h-4 w-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" onClick={() => index < form.channels.voice.sequences.length - 1 && reorderSequence("voice", index, index + 1)} disabled={index === form.channels.voice.sequences.length - 1} className="text-muted-foreground">
                                          <ChevronDown className="h-4 w-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" onClick={() => removeSequence("voice", sequence.id)} className="text-red-600 hover:text-red-700">
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      </div>
                                    </div>
                                  </CardHeader>
                                  <CardContent className="space-y-4">
                                    <div className="space-y-2">
                                      <Label>Delay (minutes)</Label>
                                      <Input
                                        type="number"
                                        min="0"
                                        value={sequence.delayMinutes}
                                        onChange={(e) => updateSequence("voice", sequence.id, { delayMinutes: parseInt(e.target.value) || 0 })}
                                        placeholder="0 = immediate"
                                      />
                                    </div>
                                    <div className="space-y-2">
                                      <Label>Voice Script <span className="text-red-500">*</span></Label>
                                      <Textarea
                                        value={sequence.content.voice?.script || ""}
                                        onChange={(e) => updateSequence("voice", sequence.id, { content: { ...sequence.content, voice: { ...sequence.content.voice, script: e.target.value } } })}
                                        placeholder="Enter voice call script for AI caller..."
                                        rows={3}
                                      ></Textarea>
                                      </div>
                                      <div className="space-y-2">
                                        <Label>Language</Label>
                                        <Select
                                          value={sequence.content.voice?.language || "bn-BD"}
                                          onValueChange={(v) => updateSequence("voice", sequence.id, { content: { ...sequence.content, voice: { ...sequence.content.voice, language: v } } })}
                                        >
                                          <SelectTrigger>
                                            <SelectValue placeholder="Select language" />
                                          </SelectTrigger>
                                          <SelectContent>
                                            <SelectItem value="bn-BD">Bengali (Bangladesh)</SelectItem>
                                            <SelectItem value="en-US">English (US)</SelectItem>
                                            <SelectItem value="hi-IN">Hindi (India)</SelectItem>
                                          </SelectContent>
                                        </Select>
                                      </div>
                                  </CardContent>
                                </Card>
                              ))}
                            </div>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => addSequence("voice")}
                            disabled={!form.channels.voice.enabled}
                            className="gap-2 w-full sm:w-auto"
                          >
                            <Plus className="h-4 w-4" />
                            Add Voice Sequence
                          </Button>
                        </div>
                      )}
                    </div>
                  </TabsContent>

                  <TabsContent value="whatsapp" className="space-y-6 pt-4">
                    <div className="space-y-6">
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={form.channels.whatsapp.enabled}
                            onChange={() => handleChannelToggle("whatsapp")}
                            className="h-4 w-4 rounded border-slate-300 text-green-700 focus:ring-green-500"
                          />
                          <div className="flex flex-col">
                            <span className="font-medium">Enable WhatsApp Channel</span>
                            <span className="text-xs text-muted-foreground">WhatsApp messages with media support</span>
                          </div>
                        </label>
                      </div>

                      {form.channels.whatsapp.enabled && (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <h4 className="font-medium text-slate-900 flex items-center gap-2">
                              <MessageSquare className="h-4 w-4" />
                              WhatsApp Sequences
                            </h4>
                            <Button size="sm" onClick={() => addSequence("whatsapp")} className="gap-2">
                              <Plus className="h-3.5 w-3.5" />
                              Add Sequence
                            </Button>
                          </div>

                          {form.channels.whatsapp.sequences.length === 0 ? (
                            <div className="text-center py-8 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50">
                              <MessageSquare className="mx-auto h-10 w-10 text-slate-300" />
                              <p className="mt-3 text-sm text-muted-foreground">No sequences yet. Click "Add Sequence" to create your first WhatsApp message.</p>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              {form.channels.whatsapp.sequences.map((sequence, index) => (
                                <Card key={sequence.id} className="border-slate-200 bg-white">
                                  <CardHeader className="pb-3">
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center gap-3">
                                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-green-100 text-green-700">
                                          <span className="text-sm font-bold">{sequence.order}</span>
                                        </div>
                                        <div>
                                          <div className="font-medium text-slate-900">Sequence {sequence.order}</div>
                                          <div className="text-sm text-muted-foreground">
                                            {sequence.delayMinutes === 0 ? "Send immediately" : `Delay: ${sequence.delayMinutes} minutes after previous`}
                                          </div>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <Button variant="ghost" size="icon" onClick={() => index > 0 && reorderSequence("whatsapp", index, index - 1)} disabled={index === 0} className="text-muted-foreground">
                                          <ChevronUp className="h-4 w-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" onClick={() => index < form.channels.whatsapp.sequences.length - 1 && reorderSequence("whatsapp", index, index + 1)} disabled={index === form.channels.whatsapp.sequences.length - 1} className="text-muted-foreground">
                                          <ChevronDown className="h-4 w-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" onClick={() => removeSequence("whatsapp", sequence.id)} className="text-red-600 hover:text-red-700">
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      </div>
                                    </div>
                                  </CardHeader>
                                  <CardContent className="space-y-4">
                                    <div className="space-y-2">
                                      <Label>Delay (minutes)</Label>
                                      <Input
                                        type="number"
                                        min="0"
                                        value={sequence.delayMinutes}
                                        onChange={(e) => updateSequence("whatsapp", sequence.id, { delayMinutes: parseInt(e.target.value) || 0 })}
                                        placeholder="0 = immediate"
                                      />
                                    </div>
                                    <div className="space-y-2">
                                      <Label>WhatsApp Message <span className="text-red-500">*</span></Label>
                                      <Textarea
                                        value={sequence.content.whatsapp?.message || ""}
                                        onChange={(e) => updateSequence("whatsapp", sequence.id, { content: { ...sequence.content, whatsapp: { ...sequence.content.whatsapp, message: e.target.value } } })}
                                        placeholder="Enter WhatsApp template..."
                                        rows={3}
                                      ></Textarea>
                                      </div>
                                    <div className="space-y-2">
                                      <Label>Media URL (Optional)</Label>
                                      <Input
                                        type="url"
                                        value={sequence.content.whatsapp?.mediaUrl || ""}
                                        onChange={(e) => updateSequence("whatsapp", sequence.id, { content: { ...sequence.content, whatsapp: { ...sequence.content.whatsapp, mediaUrl: e.target.value } } })}
                                        placeholder="https://example.com/image.jpg"
                                      />
                                    </div>
                                  </CardContent>
                                </Card>
                              ))}
                            </div>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => addSequence("whatsapp")}
                            disabled={!form.channels.whatsapp.enabled}
                            className="gap-2 w-full sm:w-auto"
                          >
                            <Plus className="h-4 w-4" />
                            Add WhatsApp Sequence
                          </Button>
                        </div>
                      )}
                    </div>
                  </TabsContent>

                  <TabsContent value="email" className="space-y-6 pt-4">
                    <div className="space-y-6">
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={form.channels.email.enabled}
                            onChange={() => handleChannelToggle("email")}
                            className="h-4 w-4 rounded border-slate-300 text-purple-600 focus:ring-purple-500"
                          />
                          <div className="flex flex-col">
                            <span className="font-medium">Enable Email Channel</span>
                            <span className="text-xs text-muted-foreground">Email notifications</span>
                          </div>
                        </label>
                      </div>

                      {form.channels.email.enabled && (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <h4 className="font-medium text-slate-900 flex items-center gap-2">
                              <Mail className="h-4 w-4" />
                              Email Sequences
                            </h4>
                            <Button size="sm" onClick={() => addSequence("email")} className="gap-2">
                              <Plus className="h-3.5 w-3.5" />
                              Add Sequence
                            </Button>
                          </div>

                          {form.channels.email.sequences.length === 0 ? (
                            <div className="text-center py-8 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50">
                              <Mail className="mx-auto h-10 w-10 text-slate-300" />
                              <p className="mt-3 text-sm text-muted-foreground">No sequences yet. Click "Add Sequence" to create your first email.</p>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              {form.channels.email.sequences.map((sequence, index) => (
                                <Card key={sequence.id} className="border-slate-200 bg-white">
                                  <CardHeader className="pb-3">
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center gap-3">
                                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-100 text-purple-600">
                                          <span className="text-sm font-bold">{sequence.order}</span>
                                        </div>
                                        <div>
                                          <div className="font-medium text-slate-900">Sequence {sequence.order}</div>
                                          <div className="text-sm text-muted-foreground">
                                            {sequence.delayMinutes === 0 ? "Send immediately" : `Delay: ${sequence.delayMinutes} minutes after previous`}
                                          </div>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <Button variant="ghost" size="icon" onClick={() => index > 0 && reorderSequence("email", index, index - 1)} disabled={index === 0} className="text-muted-foreground">
                                          <ChevronUp className="h-4 w-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" onClick={() => index < form.channels.email.sequences.length - 1 && reorderSequence("email", index, index + 1)} disabled={index === form.channels.email.sequences.length - 1} className="text-muted-foreground">
                                          <ChevronDown className="h-4 w-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" onClick={() => removeSequence("email", sequence.id)} className="text-red-600 hover:text-red-700">
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      </div>
                                    </div>
                                  </CardHeader>
                                  <CardContent className="space-y-4">
                                    <div className="space-y-2">
                                      <Label>Delay (minutes)</Label>
                                      <Input
                                        type="number"
                                        min="0"
                                        value={sequence.delayMinutes}
                                        onChange={(e) => updateSequence("email", sequence.id, { delayMinutes: parseInt(e.target.value) || 0 })}
                                        placeholder="0 = immediate"
                                      />
                                    </div>
                                    <div className="space-y-2">
                                      <Label>Subject <span className="text-red-500">*</span></Label>
                                      <Input
                                        value={sequence.content.email?.subject || ""}
                                        onChange={(e) => updateSequence("email", sequence.id, { content: { ...sequence.content, email: { ...sequence.content.email, subject: e.target.value } } })}
                                        placeholder="Email subject line"
                                      />
                                    </div>
                                    <div className="space-y-2">
                                      <Label>HTML Content <span className="text-red-500">*</span></Label>
                                      <Textarea
                                        value={sequence.content.email?.htmlContent || ""}
                                        onChange={(e) => updateSequence("email", sequence.id, { content: { ...sequence.content, email: { ...sequence.content.email, htmlContent: e.target.value } } })}
                                        placeholder="Enter HTML email template..."
                                        rows={4}
                                      ></Textarea>
                                      </div>
                                    </CardContent>
                                  </Card>
                                ))}
                              </div>
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => addSequence("email")}
                              disabled={!form.channels.email.enabled}
                              className="gap-2 w-full sm:w-auto"
                            >
                              <Plus className="h-4 w-4" />
                              Add Email Sequence
                            </Button>
                          </div>
                        )}
                      </div>
                    </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="schedule" className="space-y-6 pt-4">
            <Card className="shadow-sm border-slate-200/50 bg-white/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-emerald-600" />
                  Schedule & Trigger
                </CardTitle>
                <CardDescription>
                  Define when and how the campaign should run. Set start/end dates, recurrence, and end conditions.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label>Trigger Type <span className="text-red-500">*</span></Label>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {TRIGGER_TYPES.map((type) => (
                      <label
                        key={type.value}
                        className={`flex items-center gap-3 p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                          form.triggerType === type.value
                            ? "border-emerald-500 bg-emerald-50"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <input
                          type="radio"
                          name="triggerType"
                          value={type.value}
                          checked={form.triggerType === type.value}
                          onChange={() => handleChange("triggerType", type.value)}
                          className="sr-only"
                        />
                        <div className="flex items-center gap-3 text-sm">
                          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                            <type.icon className="h-5 w-5" />
                          </span>
                          <div className="flex flex-col">
                            <span className="font-medium">{type.label}</span>
                            <span className="text-xs text-muted-foreground">{type.desc}</span>
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {form.triggerType === "SCHEDULED" && (
                  <div className="space-y-2">
                    <Separator />
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="scheduledAt">Start Date/Time <span className="text-red-500">*</span></Label>
                        <Input
                          id="scheduledAt"
                          type="datetime-local"
                          value={form.scheduledAt}
                          onChange={(e) => handleNestedChange("triggerType", "scheduledAt", e.target.value)}
                          min={today + "T00:00"}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="endDate">End Date/Time (Optional)</Label>
                        <Input
                          id="endDate"
                          type="datetime-local"
                          value={form.endDate}
                          onChange={(e) => handleNestedChange("triggerType", "endDate", e.target.value)}
                          min={form.scheduledAt || today + "T00:00"}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {form.triggerType === "RECURRING" && (
                  <div className="space-y-2">
                    <Separator />
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                      <div className="space-y-2">
                        <Label>Frequency</Label>
                        <Select
                          value={form.recurringPattern.frequency}
                          onValueChange={(v) => handleNestedChange("recurringPattern", "frequency", v as "DAILY" | "WEEKLY" | "MONTHLY")}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select frequency" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="DAILY">Daily</SelectItem>
                            <SelectItem value="WEEKLY">Weekly</SelectItem>
                            <SelectItem value="MONTHLY">Monthly</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Interval</Label>
                        <Input type="number" min="1" value={form.recurringPattern.interval} onChange={(e) => handleNestedChange("recurringPattern", "interval", parseInt(e.target.value) || 1)} />
                      </div>
                      <div className="space-y-2">
                        <Label>Days of Week (for Weekly)</Label>
                        <Select
                          multiple
                          value={form.recurringPattern.daysOfWeek}
                          onValueChange={(v) => handleNestedChange("recurringPattern", "daysOfWeek", v.map(Number))}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select days..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={0}>Sunday</SelectItem>
                            <SelectItem value={1}>Monday</SelectItem>
                            <SelectItem value={2}>Tuesday</SelectItem>
                            <SelectItem value={3}>Wednesday</SelectItem>
                            <SelectItem value={4}>Thursday</SelectItem>
                            <SelectItem value={5}>Friday</SelectItem>
                            <SelectItem value={6}>Saturday</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Day of Month (for Monthly)</Label>
                        <Input type="number" min="1" max="31" value={form.recurringPattern.dayOfMonth} onChange={(e) => handleNestedChange("recurringPattern", "dayOfMonth", parseInt(e.target.value) || 1)} />
                      </div>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="recurring-end">End Date <span className="text-red-500">*</span></Label>
                        <Input
                          id="recurring-end"
                          type="date"
                          value={form.recurringPattern.endDate}
                          onChange={(e) => handleNestedChange("recurringPattern", "endDate", e.target.value)}
                          min={today}
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <Separator />
                  <div className="space-y-2">
                    <Label>Campaign End Date (Optional)</Label>
                    <Input
                      type="date"
                      value={form.endDate}
                      onChange={(e) => handleNestedChange("triggerType", "endDate", e.target.value)}
                      min={form.scheduledAt || today}
                    />
                    <p className="text-sm text-muted-foreground">Campaign will automatically complete after this date.</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="review" className="space-y-6 pt-4">
            <Card className="shadow-sm border-slate-200/50 bg-white/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="h-5 w-5 text-emerald-600" />
                  Review & Submit
                </CardTitle>
                <CardDescription>
                  Review your campaign configuration before submitting.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Campaign Name</Label>
                    <p className="font-medium text-slate-900">{form.name || "—"}</p>
                  </div>
                  <div className="space-y-2">
                    <Label>Status</Label>
                    <Badge variant="outline" className={form.status === "DRAFT" ? "bg-slate-100 text-slate-700 border-slate-200" : "bg-emerald-50 text-emerald-700 border-emerald-200"}>
                      {form.status}
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    <Label>Target Type</Label>
                    <p className="font-medium text-slate-900">
                      {TARGET_TYPES.find(t => t.value === form.targetType)?.label || form.targetType}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label>Trigger Type</Label>
                    <p className="font-medium text-slate-900">
                      {TRIGGER_TYPES.find(t => t.value === form.triggerType)?.label || form.triggerType}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label>Audience Segments</Label>
                    <p className="font-medium text-slate-900">{form.audienceSegments.length}</p>
                  </div>
                  <div className="space-y-2">
                    <Label>Enabled Channels</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(form.channels)
                        .filter(([, config]) => config.enabled)
                        .map(([key, config]) => {
                          const channelConfig = CHANNEL_CONFIG[key as CampaignChannel];
                          return (
                            <Badge key={key} variant="outline" className={channelConfig.color.replace("bg-", "bg-").replace("text-", "text-").replace("border-", "border-")}>
                              <channelConfig.icon className="mr-1 h-3 w-3" />
                              {channelConfig.label} ({config.sequences.length})
                            </Badge>
                          );
                        })}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Total Sequences</Label>
                    <p className="font-medium text-slate-900">
                      {Object.values(form.channels).reduce((sum, c) => sum + c.sequences.length, 0)}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className="h-5 w-5 text-emerald-600" />
                    <div>
                      <h4 className="font-medium text-emerald-800">Ready to Submit?</h4>
                      <p className="mt-1 text-sm text-emerald-700">
                        Please review all settings above. Once submitted, the campaign will be created in {form.status === "SCHEDULED" ? "scheduled" : form.status === "DRAFT" ? "draft" : "active"} mode.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t">
                  <Button variant="outline" onClick={() => setActiveTab("schedule")} className="gap-2">
                    <ChevronLeft className="h-4 w-4" />
                    Back
                  </Button>
                  <Button onClick={submitForm} disabled={submitting} className="gap-2 bg-emerald-600 hover:bg-emerald-700">
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      <>
                        <CheckCircle className="h-4 w-4" />
                        Create Campaign
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <div className="md:hidden fixed bottom-0 left-0 right-0 border-t bg-white/95 backdrop-blur-sm p-4 shadow-lg">
          <div className="mx-auto max-w-7xl flex justify-end gap-3">
            <Button variant="outline" onClick={() => router.back()}>
              Cancel
            </Button>
            <Button onClick={submitForm} disabled={submitting} className="gap-2">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <CheckCircle className="h-4 w-4" />
                  Create Campaign
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}