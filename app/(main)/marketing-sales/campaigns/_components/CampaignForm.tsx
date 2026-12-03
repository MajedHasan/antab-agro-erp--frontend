"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Loader2,
  Send,
  CheckCircle,
  X,
  ChevronRight,
  ChevronLeft,
  ChevronUp,
  ChevronDown,
  Target,
  Calendar,
  Users,
  Plus,
  AlertTriangle,
  Phone,
  MessageSquare,
  Mail,
  Play,
  RotateCcw,
  GripVertical,
  Trash2,
  Copy,
  Eye,
  Search,
  Filter,
  Layers,
  Settings,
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

interface CampaignApiRecord {
  _id: string;
  name: string;
  description?: string;
  targetType: CampaignTargetType;
  targetFilters?: Partial<AudienceSegment["filters"]>;
  audienceSegments?: Array<{
    operator: LogicOperator;
    filters: Partial<AudienceSegment["filters"]>;
  }>;
  channels?: Partial<FormData["channels"]>;
  triggerType: CampaignTriggerType;
  scheduledAt?: string;
  endDate?: string;
  recurringPattern?: Partial<FormData["recurringPattern"]>;
  status: CampaignStatus;
  estimatedReach?: number;
  stats?: { totalTargets?: number };
}

interface ICampaignSenderSettings {
  sms: { providerName: string; senderId: string; senderName: string };
  whatsapp: { providerName: string; phoneNumber: string; businessName: string };
  email: { providerName: string; fromName: string; fromEmail: string; replyTo: string };
  voice: { providerName: string; callerId: string; displayName: string };
  timezone: string;
  quietHours: { enabled: boolean; start: string; end: string };
  optOutMessage: string;
}

function getSenderIdentity(channel: CampaignChannel, settings: ICampaignSenderSettings) {
  switch (channel) {
    case "sms":
      return settings.sms.senderId || settings.sms.senderName;
    case "whatsapp":
      return settings.whatsapp.businessName || settings.whatsapp.phoneNumber;
    case "email":
      return settings.email.fromName || settings.email.fromEmail;
    case "voice":
      return settings.voice.displayName || settings.voice.callerId;
  }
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
  voice: { icon: Phone, label: "Voice Call", color: "text-blue-600 bg-blue-50", desc: "Voice call script", placeholder: "Enter voice script..." },
  whatsapp: { icon: MessageSquare, label: "WhatsApp", color: "text-green-700 bg-green-50", desc: "WhatsApp messages with media", placeholder: "Enter WhatsApp message..." },
  email: { icon: Mail, label: "Email", color: "text-purple-600 bg-purple-50", desc: "Email notifications", placeholder: "Enter email content..." },
};

const TARGET_TYPES = [
  { value: "PRESCRIPTION_FARMERS", label: "Prescription Farmers", desc: "Farmers from prescription records with filters", icon: Users, disabled: false },
  { value: "ALL_FARMERS", label: "All Farmers", desc: "Farmers with recorded prescription contacts", icon: Users, disabled: false },
  { value: "CUSTOM_LIST", label: "Custom List", desc: "Farmer selection is not available yet", icon: Target, disabled: true },
];

const TRIGGER_TYPES = [
  { value: "MANUAL", label: "Manual", desc: "Start tracking when ready", icon: Play },
  { value: "SCHEDULED", label: "Scheduled", desc: "Save a planned start time", icon: Calendar },
  { value: "RECURRING", label: "Recurring", desc: "Configure a repeat schedule", icon: RotateCcw },
];

const FORM_STEPS = [
  { value: "basic", label: "Campaign", helper: "Name and goal" },
  { value: "audience", label: "Audience", helper: "Who to reach" },
  { value: "channels", label: "Messages", helper: "Channels and content" },
  { value: "schedule", label: "Timing", helper: "When to track" },
  { value: "review", label: "Review", helper: "Check everything" },
];

function generateId() {
  return Math.random().toString(36).substring(2, 15);
}

function CampaignMultiSelect({
  options,
  selected,
  onChange,
  placeholder,
}: {
  options: { label: string; value: string }[];
  selected: string[];
  onChange: (values: string[]) => void;
  placeholder: string;
}) {
  const [query, setQuery] = useState("");
  const selectedOptions = options.filter((option) => selected.includes(option.value));
  const visibleOptions = options.filter((option) =>
    option.label.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const toggle = (value: string) => onChange(
    selected.includes(value)
      ? selected.filter((item) => item !== value)
      : [...selected, value],
  );

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b bg-slate-50/80 px-3 py-2">
        <Search className="h-4 w-4 shrink-0 text-slate-400" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
        />
        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
          {selected.length} selected
        </span>
      </div>
      {selectedOptions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-b px-3 py-2">
          {selectedOptions.map((option) => (
            <button key={option.value} type="button" onClick={() => toggle(option.value)}
              className="inline-flex max-w-full items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100"
              aria-label={`Remove ${option.label}`}>
              <span className="truncate">{option.label}</span><X className="h-3 w-3 shrink-0" />
            </button>
          ))}
        </div>
      )}
      <div className="grid max-h-40 gap-1 overflow-y-auto p-2 sm:grid-cols-2">
        {visibleOptions.length ? visibleOptions.map((option) => {
          const isSelected = selected.includes(option.value);
          return (
            <button key={option.value} type="button" aria-pressed={isSelected} onClick={() => toggle(option.value)}
              className={`flex min-h-9 items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors ${isSelected ? "bg-emerald-600 font-medium text-white shadow-sm" : "text-slate-700 hover:bg-emerald-50 hover:text-emerald-900"}`}>
              <span className="truncate">{option.label}</span>
              {isSelected && <CheckCircle className="h-4 w-4 shrink-0" />}
            </button>
          );
        }) : (
          <p className="col-span-full px-2 py-4 text-center text-xs text-muted-foreground">
            {options.length ? "No matching options" : "No options available"}
          </p>
        )}
      </div>
    </div>
  );
}

export default function CampaignForm({ campaignId }: { campaignId?: string }) {
  const router = useRouter();
  const [form, setForm] = useState<FormData>(emptyForm);
  const [loading, setLoading] = useState(Boolean(campaignId));
  const [submitting, setSubmitting] = useState(false);
  const [estimatedReach, setEstimatedReach] = useState<number>(0);
  const [calculatingReach, setCalculatingReach] = useState(false);
  const [reachError, setReachError] = useState("");
  const [activeTab, setActiveTab] = useState("basic");
  const [activeChannelTab, setActiveChannelTab] = useState<CampaignChannel>("sms");
  const [previewReach, setPreviewReach] = useState<{ segmentId: string; count: number } | null>(null);
  const [campaignSettings, setCampaignSettings] = useState<ICampaignSenderSettings | null>(null);

  const [crops, setCrops] = useState<MarketingItem[]>([]);
  const [pestTypes, setPestTypes] = useState<MarketingItem[]>([]);
  const [solutions, setSolutions] = useState<MarketingItem[]>([]);
  const [doses, setDoses] = useState<MarketingItem[]>([]);
  const reachRequestId = useRef(0);

  useEffect(() => {
    void loadMarketingData();
    void loadCampaignSettings();
    if (campaignId) void loadCampaign(campaignId);
  }, [campaignId]);

  useEffect(() => {
    void calculateReach();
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
      setDoses((doseRes.data.data || []).map((dose: { _id: string; amount: number; unit: string; frequency?: string }) => ({
        _id: dose._id,
        name: `${dose.amount} ${dose.unit}${dose.frequency ? ` · ${dose.frequency}` : ""}`,
      })));
    } catch (err) {
      console.error("Failed to load marketing data:", err);
      toast.error("Failed to load configuration data");
    }
  };

  const loadCampaignSettings = async () => {
    try {
      const response = await api.get("/campaigns/settings");
      setCampaignSettings(response.data.data);
    } catch (error) {
      console.error("Could not load campaign sender settings:", error);
      toast.error("Could not load campaign sender settings");
    }
  };

  const loadCampaign = async (id: string) => {
    try {
      const response = await api.get(`/campaigns/${id}`);
      const campaign = response.data.data as CampaignApiRecord;
      const sourceSegments = campaign.audienceSegments?.length
        ? campaign.audienceSegments
        : [{ operator: "AND" as const, filters: campaign.targetFilters || {} }];
      const segments: AudienceSegment[] = sourceSegments.map((segment, index) => ({
        id: `segment-${index + 1}`,
        operator: segment.operator || "AND",
        filters: {
          cropIds: (segment.filters.cropIds || []).map(String),
          pestTypeIds: (segment.filters.pestTypeIds || []).map(String),
          solutionIds: (segment.filters.solutionIds || []).map(String),
          doseIds: (segment.filters.doseIds || []).map(String),
          dateFrom: segment.filters.dateFrom ? new Date(segment.filters.dateFrom).toISOString().slice(0, 10) : "",
          dateTo: segment.filters.dateTo ? new Date(segment.filters.dateTo).toISOString().slice(0, 10) : "",
          smsStatus: segment.filters.smsStatus || [],
        },
      }));

      const channels = { ...emptyForm.channels };
      for (const channel of Object.keys(channels) as CampaignChannel[]) {
        const channelData = campaign.channels?.[channel];
        channels[channel] = {
          enabled: channelData?.enabled ?? false,
          sequences: (channelData?.sequences || []).map((sequence: any, index: number) => ({
            id: String(sequence._id || `sequence-${index + 1}`),
            channel,
            order: sequence.order || index + 1,
            delayMinutes: sequence.delayMinutes || 0,
            content: sequence.content || {},
            isActive: sequence.isActive ?? true,
          })),
        };
      }

      setForm({
        ...emptyForm,
        name: campaign.name,
        description: campaign.description || "",
        targetType: campaign.targetType,
        audienceSegments: segments,
        channels,
        triggerType: campaign.triggerType,
        scheduledAt: campaign.scheduledAt ? new Date(new Date(campaign.scheduledAt).getTime() - new Date(campaign.scheduledAt).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "",
        endDate: campaign.endDate ? new Date(campaign.endDate).toISOString().slice(0, 10) : "",
        recurringPattern: {
          ...emptyForm.recurringPattern,
          ...campaign.recurringPattern,
          endDate: campaign.recurringPattern?.endDate
            ? new Date(campaign.recurringPattern.endDate).toISOString().slice(0, 10)
            : "",
        },
        status: campaign.status,
      });
      setEstimatedReach(campaign.estimatedReach || campaign.stats?.totalTargets || 0);
    } catch (err: any) {
      console.error("Failed to load campaign:", err);
      toast.error(err.response?.data?.message || "Failed to load campaign");
      router.push("/marketing-sales/campaigns");
    } finally {
      setLoading(false);
    }
  };

  const calculateReach = async () => {
    const requestId = ++reachRequestId.current;
    try {
      setCalculatingReach(true);
      setReachError("");
      const res = await api.post("/campaigns/reach", {
        targetType: form.targetType,
        audienceSegments: form.targetType === "PRESCRIPTION_FARMERS"
          ? form.audienceSegments.map(({ operator, filters }) => ({ operator, filters }))
          : [],
      });
      if (requestId === reachRequestId.current) {
        setEstimatedReach(res.data.data.estimatedReach);
      }
    } catch (err) {
      console.error("Failed to calculate reach:", err);
      if (requestId === reachRequestId.current) {
        setEstimatedReach(0);
        setReachError("Audience estimate is unavailable. Check your connection and try again.");
      }
    } finally {
      if (requestId === reachRequestId.current) setCalculatingReach(false);
    }
  };

  const previewSegmentReach = async (segment: AudienceSegment) => {
    try {
      const response = await api.post("/campaigns/reach", {
        targetType: "PRESCRIPTION_FARMERS",
        audienceSegments: [{ operator: segment.operator, filters: segment.filters }],
      });
      setPreviewReach({ segmentId: segment.id, count: response.data.data.estimatedReach });
    } catch (err) {
      console.error("Failed to preview segment reach:", err);
      toast.error("Could not calculate this segment's reach");
    }
  };

  const handleChange = (field: keyof FormData, value: any) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleNestedChange = (
    child: keyof FormData["recurringPattern"],
    value: FormData["recurringPattern"][keyof FormData["recurringPattern"]],
  ) => {
    setForm((prev) => ({
      ...prev,
      recurringPattern: { ...prev.recurringPattern, [child]: value },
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
      handleChange("scheduledAt", `${nextWeek}T09:00`);
    }
    if (!form.endDate && form.triggerType !== "MANUAL") {
      handleChange("endDate", nextMonth);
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
    if (form.targetType === "PRESCRIPTION_FARMERS" && form.audienceSegments.length === 0) {
      toast.error("At least one audience segment is required");
      return false;
    }
    if (form.targetType === "CUSTOM_LIST" && !campaignId) {
      toast.error("Custom farmer selection is not available yet. Choose prescription farmers or all farmers.");
      return false;
    }
    for (const [channel, config] of enabledChannels) {
      for (const sequence of config.sequences) {
        const content = sequence.content;
        const hasContent =
          channel === "sms" ? Boolean(content.sms?.message?.trim()) :
          channel === "voice" ? Boolean(content.voice?.script?.trim()) :
          channel === "whatsapp" ? Boolean(content.whatsapp?.message?.trim()) :
          Boolean(content.email?.subject?.trim() && content.email?.htmlContent?.trim());
        if (!hasContent) {
          toast.error(`Please complete the ${channel.toUpperCase()} content for every sequence`);
          return false;
        }
      }
    }
    return true;
  };

  const submitForm = async () => {
    if (!validateForm()) return;

    try {
      setSubmitting(true);
      const audienceSegments = form.audienceSegments.map(({ operator, filters }) => ({
        operator,
        filters: {
          ...filters,
          dateFrom: filters.dateFrom || undefined,
          dateTo: filters.dateTo || undefined,
        },
      }));
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        targetType: form.targetType,
        targetFilters: audienceSegments[0]?.filters || {},
        audienceSegments,
        channels: Object.fromEntries(
          Object.entries(form.channels).map(([channel, config]) => [
            channel,
            {
              enabled: config.enabled,
              sequences: config.sequences.map((sequence) => ({
                ...( /^[a-f\d]{24}$/i.test(sequence.id) ? { _id: sequence.id } : {}),
                order: sequence.order,
                channel: channel.toUpperCase(),
                delayMinutes: sequence.delayMinutes,
                content: sequence.content,
                isActive: sequence.isActive,
              })),
            },
          ]),
        ),
        triggerType: form.triggerType,
        scheduledAt: form.triggerType === "SCHEDULED" && form.scheduledAt
          ? new Date(form.scheduledAt).toISOString()
          : undefined,
        endDate: form.endDate || undefined,
        recurringPattern: form.recurringPattern,
      };
      const res = campaignId
        ? await api.put(`/campaigns/${campaignId}`, payload)
        : await api.post("/campaigns", payload);
      toast.success(campaignId ? "Campaign updated successfully" : "Campaign created successfully");
      router.push(`/marketing-sales/campaigns/${res.data.data._id}`);
    } catch (err: any) {
      console.error(campaignId ? "Campaign update failed:" : "Campaign creation failed:", err);
      toast.error(err.response?.data?.message || "Failed to create campaign");
    } finally {
      setSubmitting(false);
    }
  };

  const stepIndex = FORM_STEPS.findIndex((step) => step.value === activeTab);
  const goToNextStep = () => {
    if (activeTab === "basic" && !form.name.trim()) {
      toast.error("Add a campaign name to continue");
      return;
    }
    if (activeTab === "audience") {
      if (form.targetType === "CUSTOM_LIST") {
        toast.error("Custom farmer selection is not available yet");
        return;
      }
      if (form.targetType === "PRESCRIPTION_FARMERS" && !form.audienceSegments.length) {
        toast.error("Add at least one audience segment");
        return;
      }
    }
    if (activeTab === "channels") {
      const enabled = Object.entries(form.channels).filter(([, channel]) => channel.enabled);
      if (!enabled.length) {
        toast.error("Enable at least one channel");
        return;
      }
      const missingSequence = enabled.find(([, channel]) => !channel.sequences.length);
      if (missingSequence) {
        toast.error(`Add a message sequence for ${missingSequence[0].toUpperCase()}`);
        return;
      }
    }
    if (activeTab === "schedule") {
      if (form.triggerType === "SCHEDULED" && !form.scheduledAt) {
        toast.error("Choose a planned start date and time");
        return;
      }
      if (form.triggerType === "RECURRING" && !form.recurringPattern.endDate) {
        toast.error("Choose an end date for the repeat schedule");
        return;
      }
    }
    setActiveTab(FORM_STEPS[Math.min(stepIndex + 1, FORM_STEPS.length - 1)].value);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex items-center gap-2 text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading campaign...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-emerald-50/40 p-4 pb-28 sm:p-6 sm:pb-28">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
              <span>Marketing</span>
              <ChevronRight className="h-4 w-4" />
              <span>Campaigns</span>
              <ChevronRight className="h-4 w-4" />
              <span>{campaignId ? "Edit" : "New"}</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-emerald-600 to-blue-600 bg-clip-text text-transparent">
              {campaignId ? "Edit Campaign" : "Create Campaign"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              A guided setup to define who you want to reach, what to say, and how to track the campaign.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" className="gap-2">
              <Link href="/marketing-sales/campaigns/settings"><Settings className="h-4 w-4" />Sender settings</Link>
            </Button>
            <Button variant="ghost" onClick={() => router.back()} className="gap-2">
              <X className="h-4 w-4" />
              Cancel
            </Button>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <p>
            <strong>Tracking mode:</strong> this campaign records activity only. Messages are not sent, and schedules do not launch automatically until a delivery provider is connected.
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-xl border bg-white p-2 shadow-sm sm:grid-cols-5">
            {FORM_STEPS.map((step, index) => (
              <TabsTrigger key={step.value} value={step.value} className="h-auto min-h-14 flex-col items-start justify-center gap-0.5 rounded-lg px-3 py-2 text-left data-[state=active]:bg-emerald-600 data-[state=active]:text-white data-[state=active]:shadow-md">
                <span className="text-sm font-semibold">{index + 1}. {step.label}</span>
                <span className="text-[11px] font-normal opacity-75">{step.helper}</span>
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
                <CardDescription>Give the campaign a clear name and purpose.</CardDescription>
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
                    <CardDescription>Choose who this campaign is intended to reach.</CardDescription>
                  </div>
                  {form.targetType === "PRESCRIPTION_FARMERS" && (
                    <Button variant="outline" size="sm" onClick={addSegment} className="gap-2">
                      <Plus className="h-4 w-4" />
                      Add Segment
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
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
                                : type.disabled
                                  ? "border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed"
                                  : "border-slate-200 hover:border-slate-300"
                            }`}
                          >
                            <input
                              type="radio"
                              name="targetType"
                              value={type.value}
                              checked={form.targetType === type.value}
                              onChange={() => handleChange("targetType", type.value)}
                              disabled={type.disabled}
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

                <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                  <div className="flex items-center gap-3">
                    <Users className="h-5 w-5 text-emerald-700" />
                    <div>
                      <p className="font-medium text-emerald-900">Estimated audience</p>
                      <p className="text-sm text-emerald-800">Unique farmers matching the current selection</p>
                    </div>
                  </div>
                  <p className="text-xl font-semibold text-emerald-900">
                    {calculatingReach ? "Calculating..." : estimatedReach.toLocaleString()}
                  </p>
                </div>
                {reachError && <p role="alert" className="text-sm text-red-600">{reachError}</p>}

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
                          Connect each segment to the previous one: AND requires both; OR includes either.
                        </p>
                      </div>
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
                                      {index === 0 ? "First segment" : segment.operator}
                                    </Badge>
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <Select
                                  value={segment.operator}
                                  onValueChange={(v) => handleSegmentOperatorChange(segment.id, v as LogicOperator)}
                                  disabled={index === 0}
                                >
                                  <SelectTrigger className="w-40">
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
                                <CampaignMultiSelect
                                  options={crops.map((crop) => ({ value: crop._id, label: crop.name }))}
                                  selected={segment.filters.cropIds}
                                  onChange={(values) => handleSegmentChange(segment.id, "cropIds", values)}
                                  placeholder="Find or choose crops"
                                />
                              </div>

                              <div className="space-y-2">
                                <Label>Pest Types</Label>
                                <CampaignMultiSelect
                                  options={pestTypes.map((pest) => ({ value: pest._id, label: pest.name }))}
                                  selected={segment.filters.pestTypeIds}
                                  onChange={(values) => handleSegmentChange(segment.id, "pestTypeIds", values)}
                                  placeholder="Find or choose pest types"
                                />
                              </div>

                              <div className="space-y-2">
                                <Label>Solutions</Label>
                                <CampaignMultiSelect
                                  options={solutions.map((solution) => ({ value: solution._id, label: solution.name }))}
                                  selected={segment.filters.solutionIds}
                                  onChange={(values) => handleSegmentChange(segment.id, "solutionIds", values)}
                                  placeholder="Find or choose solutions"
                                />
                              </div>

                              <div className="space-y-2">
                                <Label>Doses</Label>
                                <CampaignMultiSelect
                                  options={doses.map((dose) => ({ value: dose._id, label: dose.name }))}
                                  selected={segment.filters.doseIds}
                                  onChange={(values) => handleSegmentChange(segment.id, "doseIds", values)}
                                  placeholder="Find or choose doses"
                                />
                              </div>
                            </div>

                            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                              <div className="space-y-2">
                                <Label>Date From</Label>
                                <Input
                                  type="date"
                                  value={segment.filters.dateFrom}
                                  onChange={(e) => handleSegmentChange(segment.id, "dateFrom", e.target.value)}
                                />
                              </div>
                              <div className="space-y-2">
                                <Label>Date To</Label>
                                <Input
                                  type="date"
                                  value={segment.filters.dateTo}
                                  onChange={(e) => handleSegmentChange(segment.id, "dateTo", e.target.value)}
                                  min={segment.filters.dateFrom || undefined}
                                />
                              </div>
                              <div className="space-y-2">
                                <Label>SMS Status</Label>
                                <CampaignMultiSelect
                                  options={[
                                    { value: "pending", label: "Pending" },
                                    { value: "sent", label: "Sent" },
                                    { value: "failed", label: "Failed" },
                                  ]}
                                  selected={segment.filters.smsStatus}
                                  onChange={(values) => handleSegmentChange(segment.id, "smsStatus", values)}
                                  placeholder="Choose SMS statuses"
                                />
                              </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2 border-t">
                              <Button variant="outline" size="sm" onClick={() => previewSegmentReach(segment)} className="gap-2">
                                <Eye className="h-3.5 w-3.5" />
                                Preview Reach{previewReach?.segmentId === segment.id ? `: ${previewReach.count}` : ""}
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
                    Choose where to communicate and prepare each message. Delivery is not active yet.
                </CardDescription>
                  {campaignSettings && (
                    <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="font-semibold text-emerald-950">Your sender identities</p>
                          <p className="text-sm text-emerald-800">These saved defaults will be copied into this campaign.</p>
                        </div>
                        <Button asChild size="sm" variant="outline" className="border-emerald-300 bg-white">
                          <Link href="/marketing-sales/campaigns/settings">Edit sender settings</Link>
                        </Button>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {Object.entries(form.channels).filter(([, channel]) => channel.enabled).map(([key]) => {
                          const channel = key as CampaignChannel;
                          return (
                            <span key={key} className="rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs text-emerald-900">
                              {CHANNEL_CONFIG[channel].label}: {getSenderIdentity(channel, campaignSettings) || "Not set"}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
              </CardHeader>
              <CardContent className="space-y-6">
                <Tabs value={activeChannelTab} onValueChange={(value) => setActiveChannelTab(value as CampaignChannel)} className="w-full">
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
                                        onChange={(e) => updateSequence("voice", sequence.id, { content: { ...sequence.content, voice: { script: e.target.value, language: sequence.content.voice?.language || "bn-BD" } } })}
                                        placeholder="Enter voice call script for AI caller..."
                                        rows={3}
                                      ></Textarea>
                                      </div>
                                      <div className="space-y-2">
                                        <Label>Language</Label>
                                        <Select
                                          value={sequence.content.voice?.language || "bn-BD"}
                                          onValueChange={(v) => updateSequence("voice", sequence.id, { content: { ...sequence.content, voice: { script: sequence.content.voice?.script || "", language: v } } })}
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
                                        onChange={(e) => updateSequence("whatsapp", sequence.id, { content: { ...sequence.content, whatsapp: { message: e.target.value, mediaUrl: sequence.content.whatsapp?.mediaUrl } } })}
                                        placeholder="Enter WhatsApp template..."
                                        rows={3}
                                      ></Textarea>
                                      </div>
                                    <div className="space-y-2">
                                      <Label>Media URL (Optional)</Label>
                                      <Input
                                        type="url"
                                        value={sequence.content.whatsapp?.mediaUrl || ""}
                                        onChange={(e) => updateSequence("whatsapp", sequence.id, { content: { ...sequence.content, whatsapp: { message: sequence.content.whatsapp?.message || "", mediaUrl: e.target.value } } })}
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
                                        onChange={(e) => updateSequence("email", sequence.id, { content: { ...sequence.content, email: { subject: e.target.value, htmlContent: sequence.content.email?.htmlContent || "" } } })}
                                        placeholder="Email subject line"
                                      />
                                    </div>
                                    <div className="space-y-2">
                                      <Label>HTML Content <span className="text-red-500">*</span></Label>
                                      <Textarea
                                        value={sequence.content.email?.htmlContent || ""}
                                        onChange={(e) => updateSequence("email", sequence.id, { content: { ...sequence.content, email: { subject: sequence.content.email?.subject || "", htmlContent: e.target.value } } })}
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
                    <div className="space-y-2">
                      <Label htmlFor="scheduledAt">Start Date/Time <span className="text-red-500">*</span></Label>
                      <Input
                        id="scheduledAt"
                        type="datetime-local"
                        value={form.scheduledAt}
                        onChange={(e) => handleChange("scheduledAt", e.target.value)}
                        min={today + "T00:00"}
                      />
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
                          onValueChange={(v) => handleNestedChange("frequency", v as "DAILY" | "WEEKLY" | "MONTHLY")}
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
                        <Input type="number" min="1" value={form.recurringPattern.interval} onChange={(e) => handleNestedChange("interval", parseInt(e.target.value) || 1)} />
                      </div>
                      <div className="space-y-2">
                        <Label>Days of Week (for Weekly)</Label>
                        <CampaignMultiSelect
                          options={["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((label, value) => ({ label, value: String(value) }))}
                          selected={form.recurringPattern.daysOfWeek.map(String)}
                          onChange={(values) => handleNestedChange("daysOfWeek", values.map(Number))}
                          placeholder="Choose days"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Day of Month (for Monthly)</Label>
                        <Input type="number" min="1" max="31" value={form.recurringPattern.dayOfMonth} onChange={(e) => handleNestedChange("dayOfMonth", parseInt(e.target.value) || 1)} />
                      </div>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="recurring-end">End Date <span className="text-red-500">*</span></Label>
                        <Input
                          id="recurring-end"
                          type="date"
                          value={form.recurringPattern.endDate}
                          onChange={(e) => handleNestedChange("endDate", e.target.value)}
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
                      onChange={(e) => handleChange("endDate", e.target.value)}
                    />
                    <p className="text-sm text-muted-foreground">Set a final date for this campaign configuration.</p>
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
                    <Badge variant="outline" className={(campaignId ? form.status : form.triggerType === "SCHEDULED" ? "SCHEDULED" : "DRAFT") === "DRAFT" ? "bg-slate-100 text-slate-700 border-slate-200" : "bg-emerald-50 text-emerald-700 border-emerald-200"}>
                      {campaignId ? form.status : form.triggerType === "SCHEDULED" ? "SCHEDULED" : "DRAFT"}
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    <Label>Target Type</Label>
                    <p className="font-medium text-slate-900">
                      {TARGET_TYPES.find(t => t.value === form.targetType)?.label || form.targetType}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label>Estimated audience</Label>
                    <p className="font-semibold text-emerald-700">
                      {calculatingReach ? "Calculating..." : `${estimatedReach.toLocaleString()} farmers`}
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
                        {campaignId ? "Save your campaign configuration changes." : `This campaign will be saved as ${form.triggerType === "SCHEDULED" ? "scheduled" : "a draft"}.`}
                        {" "}Delivery remains off; messages won't be sent.
                      </p>
                    </div>
                  </div>
                </div>

              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-white/95 p-3 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur sm:p-4">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div className="hidden text-sm text-muted-foreground sm:block">
              Step {stepIndex + 1} of {FORM_STEPS.length} · {FORM_STEPS[stepIndex]?.helper}
            </div>
            <div className="ml-auto flex gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={stepIndex <= 0}
                onClick={() => setActiveTab(FORM_STEPS[Math.max(stepIndex - 1, 0)].value)}
              >
                <ChevronLeft className="mr-1 h-4 w-4" />
                Back
              </Button>
              {activeTab === "review" ? (
                <Button onClick={submitForm} disabled={submitting} className="min-w-36 gap-2 bg-emerald-600 hover:bg-emerald-700">
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
                  {submitting ? (campaignId ? "Saving..." : "Creating...") : (campaignId ? "Save changes" : "Create campaign")}
                </Button>
              ) : (
                <Button onClick={goToNextStep} className="min-w-28 gap-2 bg-emerald-600 hover:bg-emerald-700">
                  Continue
                  <ChevronRight className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}