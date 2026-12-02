"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Link } from "next/link";
import api from "@/lib/api";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  ArrowLeft,
  Send,
  AlertCircle,
  CheckCircle,
  CircleAlert,
  Clock3,
  User,
  Smartphone,
  MessageSquare,
  Target,
  Gift,
  Calendar,
  Users,
  MapPin,
  UserRound,
  Eye,
  Edit,
  ExternalLink,
  Loader2,
  AlertTriangle,
} from "lucide-react";

type RewardType = "PRODUCT" | "POINTS" | "OTHER";

interface Campaign {
  _id: string;
  name: string;
  description?: string;
  startDate: string;
  endDate: string;
  paymentDueDate: string;
  isActive: boolean;
  rewardType: RewardType;
  rewardQuantity?: number;
  targetZoneIds?: string[];
  targetRegionIds?: string[];
  targetAreaIds?: string[];
  targetTerritoryIds?: string[];
  maxWinners?: number;
  maxTimesPerDealer?: number;
  createdAt?: string;
  updatedAt?: string;
}

const REWARD_TYPE_LABELS: Record<RewardType, string> = {
  PRODUCT: "Product",
  POINTS: "Points",
  OTHER: "Other",
};

const REWARD_TYPE_COLORS: Record<RewardType, string> = {
  PRODUCT: "bg-blue-100 text-blue-700 border-blue-200",
  POINTS: "bg-purple-100 text-purple-700 border-purple-200",
  OTHER: "bg-slate-100 text-slate-700 border-slate-200",
};

const REWARD_TYPE_ICONS: Record<RewardType, React.ReactNode> = {
  PRODUCT: <Gift className="h-4 w-4" />,
  POINTS: <Target className="h-4 w-4" />,
  OTHER: <AlertTriangle className="h-4 w-4" />,
};

function formatDate(dateStr?: string) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getStatusBadge(isActive: boolean) {
  return isActive ? (
    <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
      Active
    </Badge>
  ) : (
    <Badge variant="outline" className="bg-slate-100 text-slate-600 border-slate-200">
      Inactive
    </Badge>
  );
}

export default function CampaignViewPage() {
  const params = useParams();
  const id = params.id as string;

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    loadCampaign();
  }, [id]);

  const loadCampaign = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/special-offers/${id}`);
      setCampaign(res.data.data);
    } catch (err: any) {
      console.error("Failed to load campaign:", err);
      setError(err.response?.data?.message || "Failed to load campaign");
      toast.error("Failed to load campaign");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 flex items-center justify-center">
        <div className="flex items-center gap-3 text-lg text-slate-600">
          <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
          Loading campaign...
        </div>
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="mx-auto h-12 w-12 text-red-500" />
          <h2 className="mt-4 text-xl font-semibold">Campaign Not Found</h2>
          <p className="mt-2 text-sm text-muted-foreground">{error || "The campaign could not be found."}</p>
          <Button asChild className="mt-6">
            <Link href="/marketing-sales/campaigns">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to List
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const c = campaign;

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => window.history.back()}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span>Marketing</span>
                <span>/</span>
                <span>Campaigns</span>
                <span>/</span>
                <span>View</span>
              </div>
              <h1 className="text-2xl font-semibold tracking-tight">Campaign Details</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Review the complete campaign configuration and status.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <Link href={`/marketing-sales/campaigns/${id}/edit`}>
                <Edit className="mr-2 h-4 w-4" />
                Edit
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/marketing-sales/campaigns">
                <ExternalLink className="mr-2 h-4 w-4" />
                Back to List
              </Link>
            </Button>
          </div>
        </div>

        {/* Status Banner */}
        <Card className={
          c.isActive ? "border-emerald-200 bg-emerald-50" :
          "border-slate-200 bg-slate-50"
        }>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className={
                c.isActive ? "bg-emerald-100 text-emerald-700" :
                "bg-slate-100 text-slate-700"
              } className="flex h-10 w-10 items-center justify-center rounded-lg">
                <Target className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <div className="text-sm font-medium text-slate-900">
                  Status: {getStatusBadge(c.isActive)}
                </div>
                <div className="mt-1 text-sm text-slate-600">
                  {c.isActive
                    ? "This campaign is active and visible to targeted dealers."
                    : "This campaign is inactive and not visible to dealers."}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Main Content Grid */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left Column - Campaign Info */}
          <div className="lg:col-span-2 space-y-6">
            {/* Basic Info */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-5 w-5" />
                  Campaign Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Name</label>
                    <div className="font-semibold text-slate-900">{c.name}</div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Status</label>
                    {getStatusBadge(c.isActive)}
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Description</label>
                    <div className="text-slate-700">{c.description || "—"}</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Schedule */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Schedule
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Start Date</label>
                    <div className="flex items-center gap-2 font-medium text-slate-900">
                      <Calendar className="h-4 w-4 text-slate-400" />
                      {formatDate(c.startDate)}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">End Date</label>
                    <div className="flex items-center gap-2 font-medium text-slate-900">
                      <Calendar className="h-4 w-4 text-slate-400" />
                      {formatDate(c.endDate)}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Payment Due</label>
                    <div className="flex items-center gap-2 font-medium text-slate-900">
                      <Calendar className="h-4 w-4 text-slate-400" />
                      {formatDate(c.paymentDueDate)}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Reward Configuration */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Gift className="h-5 w-5" />
                  Reward Configuration
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Reward Type</label>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className={REWARD_TYPE_COLORS[c.rewardType]}>
                        {REWARD_TYPE_ICONS[c.rewardType]}
                        <span className="ml-1">{REWARD_TYPE_LABELS[c.rewardType]}</span>
                      </Badge>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Quantity</label>
                    <div className="font-medium text-slate-900">
                      {c.rewardQuantity ? `${c.rewardQuantity}` : "—"}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Max Winners</label>
                    <div className="font-medium text-slate-900">
                      {c.maxWinners ? `${c.maxWinners}` : "No limit"}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Max/Dealer</label>
                    <div className="font-medium text-slate-900">
                      {c.maxTimesPerDealer ? `${c.maxTimesPerDealer}` : "No limit"}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Target Configuration */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Target Dealers
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                  {c.targetZoneIds && c.targetZoneIds.length > 0 && (
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-muted-foreground">Zones</label>
                      <div className="flex flex-wrap gap-1.5">
                        {c.targetZoneIds.map((id) => (
                          <Badge key={id} variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                            <MapPin className="mr-1 h-3 w-3" /> Zone
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  {c.targetRegionIds && c.targetRegionIds.length > 0 && (
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-muted-foreground">Regions</label>
                      <div className="flex flex-wrap gap-1.5">
                        {c.targetRegionIds.map((id) => (
                          <Badge key={id} variant="outline" className="bg-green-50 text-green-700 border-green-200">
                            <MapPin className="mr-1 h-3 w-3" /> Region
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  {c.targetAreaIds && c.targetAreaIds.length > 0 && (
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-muted-foreground">Areas</label>
                      <div className="flex flex-wrap gap-1.5">
                        {c.targetAreaIds.map((id) => (
                          <Badge key={id} variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">
                            <MapPin className="mr-1 h-3 w-3" /> Area
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  {c.targetTerritoryIds && c.targetTerritoryIds.length > 0 && (
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-muted-foreground">Territories</label>
                      <div className="flex flex-wrap gap-1.5">
                        {c.targetTerritoryIds.map((id) => (
                          <Badge key={id} variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">
                            <MapPin className="mr-1 h-3 w-3" /> Territory
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                {!c.targetZoneIds?.length && !c.targetRegionIds?.length && !c.targetAreaIds?.length && !c.targetTerritoryIds?.length && (
                  <div className="text-center py-4 text-slate-500">
                    <MapPin className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2">All dealers (no geographic restrictions)</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Metadata */}
          <div className="space-y-6">
            {/* System Info */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="h-5 w-5" />
                  System Info
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Campaign ID</span>
                  <code className="font-mono text-slate-600">{c._id}</code>
                </div>
              </CardContent>
            </Card>

            {/* Timestamps */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Timestamps
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock3 className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">Created</span>
                  </div>
                  <span className="font-medium text-slate-900">{formatDate(c.createdAt)}</span>
                </div>
                {c.updatedAt && c.updatedAt !== c.createdAt && (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Clock3 className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">Last Updated</span>
                    </div>
                    <span className="font-medium text-slate-900">{formatDate(c.updatedAt)}</span>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Quick Actions */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-5 w-5" />
                  Quick Actions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button variant="outline" asChild className="w-full">
                  <Link href={`/marketing-sales/campaigns/${id}/progress`}>
                    <Target className="mr-2 h-4 w-4" />
                    View Dealer Progress
                  </Link>
                </Button>
                <Button variant="outline" asChild className="w-full">
                  <Link href={`/marketing-sales/campaigns/${id}/rewards`}>
                    <Gift className="mr-2 h-4 w-4" />
                    View Rewards Issued
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}