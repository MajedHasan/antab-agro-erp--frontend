"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  FileText,
  Plus,
  Users,
  FlaskConical,
  TrendingUp,
  Loader2,
  Calendar,
  MapPin,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import api from "@/lib/api";

interface Prescription {
  _id: string;
  farmerName: string;
  cropName: string;
  pestTypeName: string;
  solutionName: string;
  doseName: string;
  previewMessageBn: string;
  smsStatus: "pending" | "sent" | "failed";
  createdAt: string;
}

interface Crop {
  _id: string;
  name: string;
}

interface PestType {
  _id: string;
  name: string;
}

interface Solution {
  _id: string;
  name: string;
}

interface Dose {
  _id: string;
  amount: number;
  unit: string;
}

interface Stats {
  totalPrescriptions: number;
  sentSMS: number;
  pendingSMS: number;
  thisMonth: number;
}

export default function MarketingSalesPage() {
  const [stats, setStats] = useState<Stats>({
    totalPrescriptions: 0,
    sentSMS: 0,
    pendingSMS: 0,
    thisMonth: 0,
  });
  const [recentPrescriptions, setRecentPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [crops, setCrops] = useState<Crop[]>([]);
  const [pestTypes, setPestTypes] = useState<PestType[]>([]);
  const [solutions, setSolutions] = useState<Solution[]>([]);

  const fetchStats = async () => {
    try {
      const [presRes, cropRes, pestRes, solRes] = await Promise.all([
        api.get("/prescriptions", { params: { limit: 5, sort: "-createdAt" } }),
        api.get("/marketing/crops", { params: { limit: 100, status: "active" } }),
        api.get("/marketing/pest-types", { params: { limit: 100, status: "active" } }),
        api.get("/marketing/solutions", { params: { limit: 100, status: "active" } }),
      ]);

      const prescriptions = presRes.data.data || [];
      setRecentPrescriptions(prescriptions);
      setStats({
        totalPrescriptions: presRes.data.total || 0,
        sentSMS: prescriptions.filter((p: Prescription) => p.smsStatus === "sent").length,
        pendingSMS: prescriptions.filter((p: Prescription) => p.smsStatus === "pending").length,
        thisMonth: prescriptions.filter((p: Prescription) => {
          const created = new Date(p.createdAt);
          const now = new Date();
          return created.getMonth() === now.getMonth() && created.getFullYear() === now.getFullYear();
        }).length,
      });
      setCrops(cropRes.data.data || []);
      setPestTypes(pestRes.data.data || []);
      setSolutions(solRes.data.data || []);
    } catch (error) {
      console.error("Failed to fetch dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "sent":
        return "bg-emerald-50 text-emerald-700";
      case "pending":
        return "bg-amber-50 text-amber-700";
      case "failed":
        return "bg-red-50 text-red-700";
      default:
        return "bg-slate-50 text-slate-700";
    }
  };

  return (
    <div className="min-h-full space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <span>Marketing</span>
            <ArrowRight className="h-4 w-4" />
            <span>Sales</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Marketing & Sales Admin</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage prescriptions, campaigns and marketing configurations.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href="/marketing-sales/prescription/new">
              <Plus className="mr-2 h-4 w-4" />
              New Prescription
            </Link>
          </Button>
          <Button asChild>
            <Link href="/marketing-sales/prescription">
              <FileText className="mr-2 h-4 w-4" />
              View All
            </Link>
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <StatCard
          icon={<FileText className="h-4 w-4" />}
          label="Total Prescriptions"
          value={stats.totalPrescriptions}
          color="text-blue-600 bg-blue-50"
          href="/marketing-sales/prescription"
        />
        <StatCard
          icon={<Users className="h-4 w-4" />}
          label="SMS Sent"
          value={stats.sentSMS}
          color="text-emerald-600 bg-emerald-50"
          href="/marketing-sales/prescription?status=sent"
        />
        <StatCard
          icon={<Calendar className="h-4 w-4" />}
          label="Pending SMS"
          value={stats.pendingSMS}
          color="text-amber-600 bg-amber-50"
          href="/marketing-sales/prescription?status=pending"
        />
        <StatCard
          icon={<TrendingUp className="h-4 w-4" />}
          label="This Month"
          value={stats.thisMonth}
          color="text-purple-600 bg-purple-50"
          href="/marketing-sales/prescription"
        />
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-3">
        <ActionCard
          icon={<FileText className="h-4 w-4" />}
          title="Create Prescription"
          description="Generate a new prescription for a farmer with crop, pest, solution and dose selection."
          href="/marketing-sales/prescription/new"
          color="text-blue-600 bg-blue-50"
        />
        <ActionCard
          icon={<FlaskConical className="h-4 w-4" />}
          title="Marketing Setup"
          description="Configure crops, pest types, solutions and treatment doses for prescriptions."
          href="/marketing-sales/setup"
          color="text-green-600 bg-green-50"
        />
        <ActionCard
          icon={<TrendingUp className="h-4 w-4" />}
          title="Campaigns"
          description="Create and manage marketing campaigns for products and promotions."
          href="/marketing-sales/campaigns"
          color="text-purple-600 bg-purple-50"
        />
      </div>

      {/* Recent Prescriptions */}
      <div className="rounded-xl border bg-card shadow-sm">
        <div className="border-b px-5 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Recent Prescriptions</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Latest 5 prescriptions created</p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/marketing-sales/prescription">
              View All <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70">
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Farmer</th>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Crop / Pest</th>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Solution / Dose</th>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">SMS Status</th>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Created</th>
                <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-16">
                    <div className="flex items-center justify-center gap-2 text-sm text-slate-500">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading...
                    </div>
                  </td>
                </tr>
              ) : recentPrescriptions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-16">
                    <div className="flex flex-col items-center justify-center text-center">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                        <FileText className="h-5 w-5 text-slate-400" />
                      </div>
                      <p className="mt-3 text-sm font-medium text-slate-900">No prescriptions yet</p>
                      <p className="mt-1 text-sm text-slate-500">Create your first prescription to get started.</p>
                      <Button asChild className="mt-5">
                        <Link href="/marketing-sales/prescription/new">
                          <Plus className="mr-2 h-4 w-4" />
                          Create Prescription
                        </Link>
                      </Button>
                    </div>
                  </td>
                </tr>
              ) : (
                recentPrescriptions.map((pres) => (
                  <tr key={pres._id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <p className="text-sm font-semibold text-slate-900">{pres.farmerName}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-sm font-medium text-slate-900">{pres.cropName}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{pres.pestTypeName}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-sm font-medium text-slate-900">{pres.solutionName}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{pres.doseName}</p>
                    </td>
                    <td className="px-5 py-4">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${getStatusColor(pres.smsStatus)}`}>
                        <span className={`mr-1.5 h-1.5 w-1.5 rounded-full ${pres.smsStatus === "sent" ? "bg-emerald-500" : pres.smsStatus === "pending" ? "bg-amber-500" : "bg-red-500"}`} />
                        {pres.smsStatus.charAt(0).toUpperCase() + pres.smsStatus.slice(1)}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-500">{formatDate(pres.createdAt)}</td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-1">
                        <Button asChild variant="outline" size="sm">
                          <Link href={`/marketing-sales/prescription/${pres._id}`}>
                            <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                            View
                          </Link>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, color, href }: { icon: React.ReactNode; label: string; value: number; color: string; href: string }) {
  return (
    <Link href={href} className="group block">
      <div className="rounded-xl border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
        <div className="flex items-center justify-between">
          <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${color}`}>{icon}</div>
          <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
        </div>
        <div className="mt-4">
          <div className="text-2xl font-bold text-slate-900">{value}</div>
          <div className="mt-1 text-sm text-muted-foreground">{label}</div>
        </div>
      </div>
    </Link>
  );
}

function ActionCard({ icon, title, description, href, color }: { icon: React.ReactNode; title: string; description: string; href: string; color: string }) {
  return (
    <Link href={href} className="group block">
      <div className="rounded-xl border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
        <div className="flex items-start justify-between">
          <div className={`flex h-11 w-11 items-center justify-center rounded-lg ${color}`}>{icon}</div>
          <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
        </div>
        <div className="mt-5">
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{description}</p>
        </div>
        <div className="mt-5 flex items-center text-sm font-medium">Open <ArrowRight className="ml-1.5 h-4 w-4 transition-transform group-hover:translate-x-1" /></div>
      </div>
    </Link>
  );
}