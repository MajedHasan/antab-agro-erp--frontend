"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Bug,
  ChevronRight,
  FlaskConical,
  Leaf,
  Settings2,
  Droplets,
  Loader2,
  Database,
  Plus,
} from "lucide-react";
import Link from "next/link";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";

const setupItems = [
  {
    title: "Crops",
    description: "Manage crops and configure the pest types associated with each crop.",
    href: "/marketing-sales/setup/crops",
    icon: Leaf,
  },
  {
    title: "Pest Types",
    description: "Manage pest types and connect them with the relevant solutions.",
    href: "/marketing-sales/setup/pest-types",
    icon: Bug,
  },
  {
    title: "Solutions",
    description: "Manage solutions and define their available doses, units, frequency and duration.",
    href: "/marketing-sales/setup/solutions",
    icon: FlaskConical,
  },
  {
    title: "Doses",
    description: "Manage treatment doses for all solutions with amounts, frequency and duration.",
    href: "/marketing-sales/setup/doses",
    icon: Droplets,
  },
];

interface CropHierarchy {
  crop: { _id: string; name: string };
  pestTypes: Array<{
    pestType: { _id: string; name: string };
    solutions: Array<{
      solution: { _id: string; name: string };
      doses: Array<{ _id: string; amount: number; unit: string; frequency: string; duration: string }>;
    }>;
  }>;
}

interface HierarchyResponse {
  success: boolean;
  data: CropHierarchy[];
}

export default function MarketingSetupPage() {
  const [hierarchy, setHierarchy] = useState<CropHierarchy[]>([]);
  const [loadingHierarchy, setLoadingHierarchy] = useState(true);
  const [expandedCrops, setExpandedCrops] = useState<Set<string>>(new Set());
  const [expandedPests, setExpandedPests] = useState<Set<string>>(new Set());
  const [expandedSolutions, setExpandedSolutions] = useState<Set<string>>(new Set());

  const fetchHierarchy = async () => {
    try {
      setLoadingHierarchy(true);
      const response = await api.get<HierarchyResponse>("/marketing/crops/hierarchy");
      setHierarchy(response.data.data || []);
    } catch (error) {
      console.error("Failed to fetch hierarchy:", error);
    } finally {
      setLoadingHierarchy(false);
    }
  };

  useEffect(() => {
    fetchHierarchy();
  }, []);

  const toggleCrop = (cropId: string) => {
    setExpandedCrops((current) => {
      const next = new Set(current);
      if (next.has(cropId)) next.delete(cropId);
      else next.add(cropId);
      return next;
    });
  };

  const togglePest = (pestId: string) => {
    setExpandedPests((current) => {
      const next = new Set(current);
      if (next.has(pestId)) next.delete(pestId);
      else next.add(pestId);
      return next;
    });
  };

  const toggleSolution = (solutionId: string) => {
    setExpandedSolutions((current) => {
      const next = new Set(current);
      if (next.has(solutionId)) next.delete(solutionId);
      else next.add(solutionId);
      return next;
    });
  };

  const totalStats = useMemo(() => {
    let crops = 0, pests = 0, solutions = 0, doses = 0;
    hierarchy.forEach((h) => {
      crops++;
      h.pestTypes.forEach((p) => {
        pests++;
        p.solutions.forEach((s) => {
          solutions++;
          doses += s.doses.length;
        });
      });
    });
    return { crops, pests, solutions, doses };
  }, [hierarchy]);

  return (
    <div className="min-h-full space-y-6 p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <span>Marketing</span>
            <ChevronRight className="h-4 w-4" />
            <span>Setup</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Marketing Setup</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage crops, pest types, solutions and their treatment configurations.
          </p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-lg border bg-background shadow-sm">
          <Settings2 className="h-5 w-5 text-muted-foreground" />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <StatCard icon={<Leaf className="h-4 w-4" />} label="Crops" value={totalStats.crops} color="text-green-600 bg-green-50" href="/marketing-sales/setup/crops" />
        <StatCard icon={<Bug className="h-4 w-4" />} label="Pest Types" value={totalStats.pests} color="text-orange-600 bg-orange-50" href="/marketing-sales/setup/pest-types" />
        <StatCard icon={<FlaskConical className="h-4 w-4" />} label="Solutions" value={totalStats.solutions} color="text-blue-600 bg-blue-50" href="/marketing-sales/setup/solutions" />
        <StatCard icon={<Droplets className="h-4 w-4" />} label="Doses" value={totalStats.doses} color="text-cyan-600 bg-cyan-50" href="/marketing-sales/setup/doses" />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {setupItems.map((item, index) => {
          const Icon = item.icon;
          return (
            <motion.div key={item.title} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: index * 0.06 }}>
              <Link href={item.href} className="group block h-full rounded-xl border bg-card p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
                <div className="flex items-start justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-muted"><Icon className="h-5 w-5 text-foreground" /></div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1" />
                </div>
                <div className="mt-5">
                  <h2 className="text-base font-semibold">{item.title}</h2>
                  <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{item.description}</p>
                </div>
                <div className="mt-5 flex items-center text-sm font-medium">Manage {item.title} <ArrowRight className="ml-1.5 h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" /></div>
              </Link>
            </motion.div>
          );
        })}
      </div>

      <div className="rounded-xl border bg-card shadow-sm">
        <div className="border-b px-5 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted"><Database className="h-4 w-4" /></div>
              <div>
                <h2 className="text-sm font-semibold">Configuration Hierarchy</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">Visual overview of all crop → pest → solution → dose relationships</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={fetchHierarchy} disabled={loadingHierarchy}>
              <Loader2 className={`mr-1.5 h-3.5 w-3.5 ${loadingHierarchy ? "animate-spin" : ""}`} /> Refresh
            </Button>
          </div>
        </div>

        <div className="p-5">
          {loadingHierarchy ? (
            <div className="flex items-center justify-center py-12"><div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading hierarchy...</div></div>
          ) : hierarchy.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted"><Database className="h-5 w-5 text-muted-foreground" /></div>
              <h3 className="mt-4 text-sm font-semibold">No configuration yet</h3>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">Create crops and configure their pest types, solutions, and doses to see the hierarchy here.</p>
              <div className="mt-5 flex gap-2">
                <Button asChild size="sm"><Link href="/marketing-sales/setup/crops"><Plus className="mr-1.5 h-3.5 w-3.5" /> Add Crop</Link></Button>
                <Button asChild variant="outline" size="sm"><Link href="/marketing-sales/setup/pest-types">Add Pest Type</Link></Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {hierarchy.map((h, index) => (
                <motion.div key={h.crop._id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, delay: index * 0.05 }}>
                  <CropNode crop={h.crop} pestTypes={h.pestTypes} expanded={expandedCrops.has(h.crop._id)} expandedPests={expandedPests} expandedSolutions={expandedSolutions} onToggleCrop={toggleCrop} onTogglePest={togglePest} onToggleSolution={toggleSolution} />
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted"><Settings2 className="h-4 w-4" /></div>
          <div>
            <h2 className="text-sm font-semibold">How Marketing Setup Works</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">Configure the relationship between your crops, pest types, solutions and treatment doses. A pest type can be associated with multiple crops, and a solution can be used for multiple pest types. Doses define the exact application rate, frequency, and duration for each solution.</p>
          </div>
        </div>
        <div className="mt-5 overflow-x-auto">
          <div className="flex min-w-[680px] items-center gap-3">
            <RelationshipItem icon={<Leaf className="h-4 w-4" />} title="Crop" />
            <RelationshipArrow />
            <RelationshipItem icon={<Bug className="h-4 w-4" />} title="Pest Type" />
            <RelationshipArrow />
            <RelationshipItem icon={<FlaskConical className="h-4 w-4" />} title="Solution" />
            <RelationshipArrow />
            <RelationshipItem icon={<Droplets className="h-4 w-4" />} title="Dose" />
          </div>
        </div>
      </div>
    </div>
  );
}

function CropNode({
  crop,
  pestTypes,
  expanded,
  expandedPests,
  expandedSolutions,
  onToggleCrop,
  onTogglePest,
  onToggleSolution,
}: {
  crop: { _id: string; name: string };
  pestTypes: Array<{ pestType: { _id: string; name: string }; solutions: Array<{ solution: { _id: string; name: string }; doses: Array<{ _id: string; amount: number; unit: string; frequency: string; duration: string }> }> }>;
  expanded: boolean;
  expandedPests: Set<string>;
  expandedSolutions: Set<string>;
  onToggleCrop: (id: string) => void;
  onTogglePest: (id: string) => void;
  onToggleSolution: (id: string) => void;
}) {
  if (!expanded) {
    return (
      <button type="button" onClick={() => onToggleCrop(crop._id)} className="flex w-full items-center gap-3 p-4 hover:bg-muted/30 transition-colors">
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-green-50 text-green-600"><Leaf className="h-4 w-4" /></div>
        <div className="flex-1 min-w-0">
          <div className="font-medium text-slate-900 truncate">{crop.name}</div>
          <div className="text-xs text-muted-foreground">
            {pestTypes.length} pest type{pestTypes.length !== 1 ? "s" : ""} • {pestTypes.reduce((sum, p) => sum + p.solutions.length, 0)} solution{pestTypes.reduce((sum, p) => sum + p.solutions.length, 0) !== 1 ? "s" : ""} • {pestTypes.reduce((sum, p) => sum + p.solutions.reduce((s, sol) => s + sol.doses.length, 0), 0)} dose{pestTypes.reduce((sum, p) => sum + p.solutions.reduce((s, sol) => s + sol.doses.length, 0), 0) !== 1 ? "s" : ""}
          </div>
        </div>
        <Button asChild variant="ghost" size="icon" className="h-8 w-8"><Link href={`/marketing-sales/setup/crops/${crop._id}`}><ArrowRight className="h-4 w-4" /></Link></Button>
      </button>
    );
  }

  return (
    <div className="rounded-lg border bg-background">
      <button type="button" onClick={() => onToggleCrop(crop._id)} className="flex w-full items-center gap-3 p-4 hover:bg-muted/30 transition-colors">
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground rotate-90" />
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-green-50 text-green-600"><Leaf className="h-4 w-4" /></div>
        <div className="flex-1 min-w-0">
          <div className="font-medium text-slate-900 truncate">{crop.name}</div>
          <div className="text-xs text-muted-foreground">
            {pestTypes.length} pest type{pestTypes.length !== 1 ? "s" : ""} • {pestTypes.reduce((sum, p) => sum + p.solutions.length, 0)} solution{pestTypes.reduce((sum, p) => sum + p.solutions.length, 0) !== 1 ? "s" : ""} • {pestTypes.reduce((sum, p) => sum + p.solutions.reduce((s, sol) => s + sol.doses.length, 0), 0)} dose{pestTypes.reduce((sum, p) => sum + p.solutions.reduce((s, sol) => s + sol.doses.length, 0), 0) !== 1 ? "s" : ""}
          </div>
        </div>
        <Button asChild variant="ghost" size="icon" className="h-8 w-8"><Link href={`/marketing-sales/setup/crops/${crop._id}`}><ArrowRight className="h-4 w-4" /></Link></Button>
      </button>

      <div className="border-t bg-muted/20 pl-12">
        {pestTypes.map((p) => {
          const pestId = p.pestType._id;
          const pestExpanded = expandedPests.has(pestId);
          return (
            <motion.div key={pestId} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
              <button type="button" onClick={() => onTogglePest(pestId)} className="flex w-full items-center gap-3 px-4 py-3 hover:bg-muted/30 transition-colors">
                <ChevronRight className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${pestExpanded ? "rotate-90" : ""}`} />
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600"><Bug className="h-4 w-4" /></div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-slate-900 truncate">{p.pestType.name}</div>
                  <div className="text-xs text-muted-foreground">{p.solutions.length} solution{p.solutions.length !== 1 ? "s" : ""} • {p.solutions.reduce((sum, s) => sum + s.doses.length, 0)} dose{p.solutions.reduce((sum, s) => sum + s.doses.length, 0) !== 1 ? "s" : ""}</div>
                </div>
              </button>

              {pestExpanded && (
                <div className="border-t bg-muted/20 pl-8">
                  {p.solutions.map((s) => {
                    const solutionId = s.solution._id;
                    const solExpanded = expandedSolutions.has(solutionId);
                    return (
                      <motion.div key={solutionId} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
                        <button type="button" onClick={() => onToggleSolution(solutionId)} className="flex w-full items-center gap-3 px-4 py-2 hover:bg-muted/30 transition-colors">
                          <ChevronRight className={`h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform ${solExpanded ? "rotate-90" : ""}`} />
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600"><FlaskConical className="h-3.5 w-3.5" /></div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-slate-900 truncate">{s.solution.name}</div>
                            <div className="text-xs text-muted-foreground">{s.doses.length} dose{s.doses.length !== 1 ? "s" : ""}</div>
                          </div>
                        </button>

                        {solExpanded && s.doses.length > 0 && (
                          <div className="border-t pl-6 py-2 space-y-1">
                            {s.doses.map((dose) => (
                              <div key={dose._id} className="flex items-center gap-3 px-3 py-1.5 rounded-lg bg-muted/30 text-sm">
                                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-background text-xs font-semibold text-slate-600">D</div>
                                <div className="flex-1 min-w-0">
                                  <div className="font-medium text-slate-900 truncate">{dose.amount} {dose.unit}</div>
                                  <div className="text-[10px] text-muted-foreground">{dose.frequency} • {dose.duration}</div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          );
        })}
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

function RelationshipItem({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div className="flex min-w-[120px] items-center gap-2 rounded-lg border bg-background px-4 py-3">
      <div className="flex h-7 w-7 items-center justify-center rounded-md bg-muted">{icon}</div>
      <span className="text-sm font-medium">{title}</span>
    </div>
  );
}

function RelationshipArrow() {
  return <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />;
}