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
  Wheat,
  Bug,
  FlaskConical,
  Droplets,
  UserRound,
  Calendar,
  Eye,
  Edit,
  ExternalLink,
  Loader2,
} from "lucide-react";

type User = {
  _id: string;
  name?: string;
  email?: string;
  mobileNo?: string;
  role?: string;
};

interface Prescription {
  _id: string;
  title: "MR" | "MS";
  farmerName: string;
  farmerMobile: string;
  cropId: string;
  cropName: string;
  pestTypeId: string;
  pestTypeName: string;
  solutionId: string;
  solutionName: string;
  doseId: string;
  doseName: string;
  previewMessageBn: string;
  smsStatus: "pending" | "sent" | "failed";
  smsProviderMessageId?: string;
  smsError?: string;
  createdBy?: User | null;
  createdAt?: string;
  updatedAt?: string;
}

const SMS_STATUS_STYLES: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800 border-amber-200",
  sent: "bg-emerald-100 text-emerald-800 border-emerald-200",
  failed: "bg-red-100 text-red-800 border-red-200",
};

const SMS_STATUS_ICONS = {
  pending: Clock3,
  sent: CheckCircle,
  failed: CircleAlert,
};

function getStatusIcon(status: Prescription["smsStatus"]) {
  const Icon = SMS_STATUS_ICONS[status] || Clock3;
  return <Icon className="h-5 w-5" />;
}

function titleLabel(title: Prescription["title"]) {
  return title === "MR" ? "MR (ভাই)" : "MS (বোন)";
}

function smsLabel(status: Prescription["smsStatus"]) {
  switch (status) {
    case "pending": return "Pending";
    case "sent": return "Sent";
    case "failed": return "Failed";
    default: return status;
  }
}

function creatorLabel(user?: User | null) {
  if (!user) return "—";
  return user.name || user.email || user.mobileNo || user._id || "—";
}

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

export default function PrescriptionViewPage() {
  const params = useParams();
  const id = params.id as string;

  const [prescription, setPrescription] = useState<Prescription | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    loadPrescription();
  }, [id]);

  const loadPrescription = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/prescriptions/${id}`);
      setPrescription(res.data.data);
    } catch (err: any) {
      console.error("Failed to load prescription:", err);
      setError(err.response?.data?.message || "Failed to load prescription");
      toast.error("Failed to load prescription");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 flex items-center justify-center">
        <div className="flex items-center gap-3 text-lg text-slate-600">
          <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
          Loading prescription...
        </div>
      </div>
    );
  }

  if (error || !prescription) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="mx-auto h-12 w-12 text-red-500" />
          <h2 className="mt-4 text-xl font-semibold">Prescription Not Found</h2>
          <p className="mt-2 text-sm text-muted-foreground">{error || "The prescription could not be found."}</p>
          <Button asChild className="mt-6">
            <Link href="/marketing-sales/prescription">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to List
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const p = prescription;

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
                <span>Prescription</span>
                <span>/</span>
                <span>View</span>
              </div>
              <h1 className="text-2xl font-semibold tracking-tight">Prescription Details</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Review the complete prescription information and SMS delivery status.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <Link href={`/marketing-sales/prescription/${id}/edit`}>
                <Edit className="mr-2 h-4 w-4" />
                Edit
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/marketing-sales/prescription">
                <ExternalLink className="mr-2 h-4 w-4" />
                Back to List
              </Link>
            </Button>
          </div>
        </div>

        {/* SMS Status Banner */}
        <Card className={
          p.smsStatus === "sent" ? "border-emerald-200 bg-emerald-50" :
          p.smsStatus === "pending" ? "border-amber-200 bg-amber-50" :
          "border-red-200 bg-red-50"
        }>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className={
                p.smsStatus === "sent" ? "bg-emerald-100 text-emerald-700" :
                p.smsStatus === "pending" ? "bg-amber-100 text-amber-700" :
                "bg-red-100 text-red-700"
              } className="flex h-10 w-10 items-center justify-center rounded-lg">
                {getStatusIcon(p.smsStatus)}
              </div>
              <div className="flex-1">
                <div className="text-sm font-medium text-slate-900">
                  SMS Status: <span className="capitalize">{p.smsStatus}</span>
                </div>
                <div className="mt-1 text-sm text-slate-600">
                  {p.smsStatus === "sent" && "Message delivered successfully to farmer's mobile."}
                  {p.smsStatus === "pending" && "Message is queued for delivery."}
                  {p.smsStatus === "failed" && (p.smsError ? `Failed: ${p.smsError}` : "Message delivery failed.")}
                </div>
              </div>
              {p.smsProviderMessageId && (
                <div className="text-sm text-slate-500 font-mono">
                  Provider ID: {p.smsProviderMessageId}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Main Content Grid */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left Column - Farmer & Prescription */}
          <div className="lg:col-span-2 space-y-6">
            {/* Farmer Info */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5" />
                  Farmer Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Name</label>
                    <div className="font-semibold text-slate-900">{p.farmerName}</div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Title</label>
                    <Badge variant="outline">{titleLabel(p.title)}</Badge>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Mobile</label>
                    <div className="font-medium text-slate-900">{p.farmerMobile}</div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">SMS Status</label>
                    <Badge variant="outline" className={SMS_STATUS_STYLES[p.smsStatus]}>
                      {smsLabel(p.smsStatus)}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Treatment Configuration */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Wheat className="h-5 w-5" />
                  Treatment Configuration
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Crop</label>
                    <div className="flex items-center gap-2 font-medium text-slate-900">
                      <Wheat className="h-4 w-4 text-amber-600" />
                      {p.cropName}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Pest Type</label>
                    <div className="flex items-center gap-2 font-medium text-slate-900">
                      <Bug className="h-4 w-4 text-orange-600" />
                      {p.pestTypeName}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Solution</label>
                    <div className="flex items-center gap-2 font-medium text-slate-900">
                      <FlaskConical className="h-4 w-4 text-blue-600" />
                      {p.solutionName}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Dose</label>
                    <div className="flex items-center gap-2 font-medium text-slate-900">
                      <Droplets className="h-4 w-4 text-cyan-600" />
                      {p.doseName}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Message Preview */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5" />
                  Bengali SMS Preview
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="rounded-xl border bg-slate-50 p-6">
                  <div className="rounded-lg bg-white p-5 text-slate-700 leading-8 border text-right" dir="rtl" style={{ fontFamily: "'Noto Sans Bengali', sans-serif" }}>
                    {p.previewMessageBn}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Metadata */}
          <div className="space-y-6">
            {/* Created By */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserRound className="h-5 w-5" />
                  Created By
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100">
                    <UserRound className="h-5 w-5 text-slate-600" />
                  </div>
                  <div>
                    <div className="font-medium text-slate-900">{creatorLabel(p.createdBy)}</div>
                    {p.createdBy?.role && (
                      <div className="text-xs text-muted-foreground capitalize">{p.createdBy.role}</div>
                    )}
                    {p.createdBy?.mobileNo && (
                      <div className="text-xs text-muted-foreground">{p.createdBy.mobileNo}</div>
                    )}
                  </div>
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
                  <span className="font-medium text-slate-900">{formatDate(p.createdAt)}</span>
                </div>
                {p.updatedAt && p.updatedAt !== p.createdAt && (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Clock3 className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">Last Updated</span>
                    </div>
                    <span className="font-medium text-slate-900">{formatDate(p.updatedAt)}</span>
                  </div>
                )}
              </CardContent>
            </Card>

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
                  <span className="text-muted-foreground">Prescription ID</span>
                  <code className="font-mono text-slate-600">{p._id}</code>
                </div>
                {p.smsProviderMessageId && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">SMS Provider ID</span>
                    <code className="font-mono text-slate-600">{p.smsProviderMessageId}</code>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}