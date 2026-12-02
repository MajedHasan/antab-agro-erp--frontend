"use client";

/**
 * Marketing & Sales Admin → Prescription.
 * Guided wizard: farmer → crop → problem → treatment → dose → review.
 * Uses the project's existing shadcn/ui primitives.
 * Creator identity is never collected or sent from the browser.
 */

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, ArrowRight, Bug, Check, CheckCircle2, ChevronRight,
  ClipboardCheck, Copy, Droplets, FlaskConical, Loader2, MapPin,
  MessageCircle, Pencil, Plus, RotateCcw, Save, Search, Sparkles,
  Trash2, UserRound, Wheat, X,
} from "lucide-react";
import api from "@/lib/api";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  CropRow, DoseRow, DURATION_OPTIONS, FREQUENCY_OPTIONS, JoinType,
  OTHER, Option, PRESCRIPTION_API, PRESCRIPTION_LIST_PATH, PestRow,
  PrescriptionForm, SolutionRow, UNIT_OPTIONS, buildFullPreview,
  buildPayload, cropName, doseName, emptyCrop, emptyDose, emptyForm,
  emptyPest, emptySolution, enNumber, extractArray, hydrateForm,
  joinLabel, normalizeOptions, pestName, solutionName, validateForm,
  withOther,
} from "../_lib/prescription";

type Step = "farmer" | "crop" | "pest" | "solution" | "dose" | "review";
const STEPS: { key: Step; label: string; short: string }[] = [
  { key: "farmer", label: "কৃষকের তথ্য", short: "কৃষক" },
  { key: "crop", label: "কোন ফসল?", short: "ফসল" },
  { key: "pest", label: "কী সমস্যা?", short: "সমস্যা" },
  { key: "solution", label: "কী সমাধান?", short: "সমাধান" },
  { key: "dose", label: "কতটুকু ও কতদিন?", short: "ডোজ" },
  { key: "review", label: "দেখে নিশ্চিত করুন", short: "পর্যালোচনা" },
];

/* -------------------------------------------------------------------------- */
/* Immutable helpers                                                           */
/* -------------------------------------------------------------------------- */

function patchCrop(form: PrescriptionForm, id: string, patch: Partial<CropRow>): PrescriptionForm {
  return { ...form, crops: form.crops.map((row) => row.id === id ? { ...row, ...patch } : row) };
}
function patchPest(form: PrescriptionForm, cropId: string, pestId: string, patch: Partial<PestRow>): PrescriptionForm {
  return patchCrop(form, cropId, { pests: (form.crops.find((c) => c.id === cropId)?.pests || []).map((row) => row.id === pestId ? { ...row, ...patch } : row) });
}
function patchSolution(form: PrescriptionForm, cropId: string, pestId: string, solutionId: string, patch: Partial<SolutionRow>): PrescriptionForm {
  const pest = form.crops.find((c) => c.id === cropId)?.pests.find((p) => p.id === pestId);
  return patchPest(form, cropId, pestId, { solutions: (pest?.solutions || []).map((row) => row.id === solutionId ? { ...row, ...patch } : row) });
}
function patchDose(form: PrescriptionForm, cropId: string, pestId: string, solutionId: string, doseId: string, patch: Partial<DoseRow>): PrescriptionForm {
  const solution = form.crops.find((c) => c.id === cropId)?.pests.find((p) => p.id === pestId)?.solutions.find((s) => s.id === solutionId);
  return patchSolution(form, cropId, pestId, solutionId, { doses: (solution?.doses || []).map((row) => row.id === doseId ? { ...row, ...patch } : row) });
}

function useOptions(url: string | null, type: "pest" | "solution" | "dose") {
  const [options, setOptions] = useState<Option[]>(() => withOther([]));
  const [loading, setLoading] = useState(Boolean(url));
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    setOptions(withOther([])); setFailed(false);
    if (!url) { setLoading(false); return; }
    setLoading(true);
    api.get(url).then((response) => {
      if (active) setOptions(withOther(normalizeOptions(extractArray(response), type)));
    }).catch(() => { if (active) setFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [url, type]);
  return { options, loading, failed };
}

/* -------------------------------------------------------------------------- */
/* shadcn-based searchable picker                                              */
/* -------------------------------------------------------------------------- */

function SearchablePicker({
  value, options, loading, failed, placeholder, displayLabel, onChange, columns = 2,
}: {
  value: string; options: Option[]; loading?: boolean; failed?: boolean;
  placeholder: string; displayLabel?: string; onChange: (option: Option) => void; columns?: 1 | 2;
}) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((item) => item.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder} className="h-12 pl-10 text-base" aria-label={placeholder} />
      </div>
      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-dashed py-10 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />তালিকা লোড হচ্ছে...</div>
      ) : (
        <>
          {failed && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">তালিকা লোড হয়নি। আবার চেষ্টা করুন বা “অন্যান্য” নির্বাচন করুন।</p>}
          <div className={cn("grid max-h-[340px] gap-2 overflow-y-auto pr-1", columns === 2 && "sm:grid-cols-2")} role="listbox" aria-label={placeholder}>
            {filtered.map((option) => {
              const selected = option.id === value;
              return (
                <Button key={option.id} type="button" variant={selected ? "default" : "outline"}
                  className={cn("h-auto min-h-14 justify-between whitespace-normal px-4 py-3 text-left text-sm font-semibold", selected && "bg-emerald-600 hover:bg-emerald-700")}
                  onClick={() => onChange(option)} aria-pressed={selected}>
                  <span>{option.label}</span>
                  {selected ? <CheckCircle2 className="ml-2 h-5 w-5 shrink-0" /> : <ChevronRight className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" />}
                </Button>
              );
            })}
            {!filtered.length && <div className="col-span-full rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">কিছু পাওয়া যায়নি। অন্য নামে খুঁজুন বা “অন্যান্য” বেছে নিন।</div>}
          </div>
          {value && !options.some((o) => o.id === value) && displayLabel && <p className="text-xs text-muted-foreground">নির্বাচিত: <strong>{displayLabel}</strong></p>}
        </>
      )}
    </div>
  );
}

function OtherInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return <div className="mt-4 space-y-2"><Label>{placeholder}</Label><Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-12 text-base" autoFocus /></div>;
}

function StepHeading({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="mb-6 flex items-start gap-4">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">{icon}</div>
      <div><h2 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p></div>
    </div>
  );
}

function JoinPicker({ value, onChange }: { value: JoinType; onChange: (v: JoinType) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-muted/30 p-2">
      <span className="px-1 text-xs text-muted-foreground">আগেরটির সাথে:</span>
      {(["AND", "OR", "ANY"] as JoinType[]).map((join) => (
        <Button key={join} type="button" size="sm" variant={value === join ? "default" : "ghost"} onClick={() => onChange(join)} className="h-8 text-xs">{joinLabel(join)}</Button>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Wizard                                                                      */
/* -------------------------------------------------------------------------- */

export default function PrescriptionBuilder({ mode, initialData }: { mode: "create" | "edit"; initialData?: any }) {
  const router = useRouter();
  const [form, setForm] = useState<PrescriptionForm>(() => initialData ? hydrateForm(initialData) : emptyForm());
  const [step, setStep] = useState<Step>(mode === "edit" ? "review" : "farmer");
  const [activeCropId, setActiveCropId] = useState("");
  const [activePestId, setActivePestId] = useState("");
  const [activeSolutionId, setActiveSolutionId] = useState("");
  const [activeDoseId, setActiveDoseId] = useState("");
  const [cropOptions, setCropOptions] = useState<Option[]>([]);
  const [territoryOptions, setTerritoryOptions] = useState<Option[]>([]);
  const [loadingCrops, setLoadingCrops] = useState(true);
  const [loadingTerritories, setLoadingTerritories] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      api.get("/marketing/crops", { params: { limit: 1000 } }),
      api.get("/territories", { params: { limit: 1000 } }),
    ]).then(([crops, territories]) => {
      if (!active) return;
      if (crops.status === "fulfilled") setCropOptions(withOther(normalizeOptions(extractArray(crops.value), "crop")));
      else setError("ফসলের তালিকা লোড হয়নি। পাতাটি রিফ্রেশ করুন।");
      if (territories.status === "fulfilled") setTerritoryOptions(normalizeOptions(extractArray(territories.value), "territory"));
    }).finally(() => { if (active) { setLoadingCrops(false); setLoadingTerritories(false); } });
    return () => { active = false; };
  }, []);

  const crop = form.crops.find((c) => c.id === activeCropId);
  const pest = crop?.pests.find((p) => p.id === activePestId);
  const solution = pest?.solutions.find((s) => s.id === activeSolutionId);
  const dose = solution?.doses.find((d) => d.id === activeDoseId);

  const pestUrl = crop?.cropId && crop.cropId !== OTHER ? `/marketing/crops/${encodeURIComponent(crop.cropId)}/pest-types` : null;
  const solutionUrl = pest?.pestTypeId && pest.pestTypeId !== OTHER ? `/marketing/pest-types/${encodeURIComponent(pest.pestTypeId)}/solutions` : null;
  const doseUrl = solution?.solutionId && solution.solutionId !== OTHER ? `/marketing/solutions/${encodeURIComponent(solution.solutionId)}/doses` : null;
  const pests = useOptions(step === "pest" ? pestUrl : null, "pest");
  const solutions = useOptions(step === "solution" ? solutionUrl : null, "solution");
  const doses = useOptions(step === "dose" ? doseUrl : null, "dose");

  const preview = useMemo(() => buildFullPreview(form), [form]);
  const stepIndex = STEPS.findIndex((s) => s.key === step);
  const progress = ((stepIndex + 1) / STEPS.length) * 100;

  const goList = () => router.push(PRESCRIPTION_LIST_PATH);
  const scrollTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  // Keep the wizard context valid when users jump back from review/edit mode.
  const focusFirstPath = () => {
    const c = form.crops[0];
    const p = c?.pests[0];
    const s = p?.solutions[0];
    const d = s?.doses[0];
    setActiveCropId(c?.id || ""); setActivePestId(p?.id || "");
    setActiveSolutionId(s?.id || ""); setActiveDoseId(d?.id || "");
  };
  const gotoStep = (target: Step) => {
    setError("");
    if (target !== "farmer" && target !== "review" && !activeCropId) focusFirstPath();
    if (target === "review") { setStep(target); scrollTop(); return; }
    if (target === "crop" && !form.crops.length) { startCrop(); return; }
    setStep(target); scrollTop();
  };

  const startCrop = (existing?: CropRow) => {
    if (existing) { setActiveCropId(existing.id); setStep("crop"); scrollTop(); return; }
    const row = emptyCrop();
    setForm((prev) => ({ ...prev, crops: [...prev.crops, row] }));
    setActiveCropId(row.id); setActivePestId(""); setActiveSolutionId(""); setActiveDoseId("");
    setStep("crop"); scrollTop();
  };
  const startPest = (cropRow: CropRow, existing?: PestRow) => {
    setActiveCropId(cropRow.id);
    if (existing) setActivePestId(existing.id);
    else { const row = emptyPest(); setForm((prev) => patchCrop(prev, cropRow.id, { pests: [...cropRow.pests, row] })); setActivePestId(row.id); }
    setActiveSolutionId(""); setActiveDoseId(""); setStep("pest"); scrollTop();
  };
  const startSolution = (cropRow: CropRow, pestRow: PestRow, existing?: SolutionRow) => {
    setActiveCropId(cropRow.id); setActivePestId(pestRow.id);
    if (existing) setActiveSolutionId(existing.id);
    else { const row = emptySolution(); setForm((prev) => patchPest(prev, cropRow.id, pestRow.id, { solutions: [...pestRow.solutions, row] })); setActiveSolutionId(row.id); }
    setActiveDoseId(""); setStep("solution"); scrollTop();
  };
  const startDose = (cropRow: CropRow, pestRow: PestRow, solutionRow: SolutionRow, existing?: DoseRow) => {
    setActiveCropId(cropRow.id); setActivePestId(pestRow.id); setActiveSolutionId(solutionRow.id);
    if (existing) setActiveDoseId(existing.id);
    else { const row = emptyDose(); setForm((prev) => patchSolution(prev, cropRow.id, pestRow.id, solutionRow.id, { doses: [...solutionRow.doses, row] })); setActiveDoseId(row.id); }
    setStep("dose"); scrollTop();
  };

  const removeCrop = (id: string) => setForm((prev) => ({ ...prev, crops: prev.crops.filter((c) => c.id !== id) }));
  const removePest = (cropRow: CropRow, id: string) => setForm((prev) => patchCrop(prev, cropRow.id, { pests: cropRow.pests.filter((p) => p.id !== id) }));
  const removeSolution = (cropRow: CropRow, pestRow: PestRow, id: string) => setForm((prev) => patchPest(prev, cropRow.id, pestRow.id, { solutions: pestRow.solutions.filter((s) => s.id !== id) }));
  const removeDose = (cropRow: CropRow, pestRow: PestRow, solutionRow: SolutionRow, id: string) => setForm((prev) => patchSolution(prev, cropRow.id, pestRow.id, solutionRow.id, { doses: solutionRow.doses.filter((d) => d.id !== id) }));

  const stepError = (): string => {
    if (step === "farmer") {
      if (!form.farmerName.trim()) return "কৃষকের নাম লিখুন।";
      const mobile = enNumber(form.farmerMobile).replace(/[\s-]/g, "");
      if (mobile && !/^01[3-9]\d{8}$/.test(mobile)) return "সঠিক মোবাইল নম্বর দিন।";
      if (form.whatsappAvailable && !mobile) return "হোয়াটসঅ্যাপ চিহ্নিত করতে মোবাইল নম্বর দিন।";
    }
    if (step === "crop") {
      if (!crop?.cropId) return "একটি ফসল নির্বাচন করুন।";
      if (crop.cropId === OTHER && !crop.cropOther.trim()) return "ফসলের নাম লিখুন।";
    }
    if (step === "pest") {
      if (!pest?.pestTypeId) return "একটি সমস্যা নির্বাচন করুন।";
      if (pest.pestTypeId === OTHER && !pest.pestTypeOther.trim()) return "সমস্যার নাম লিখুন।";
    }
    if (step === "solution") {
      if (!solution?.solutionId) return "একটি সমাধান নির্বাচন করুন।";
      if (solution.solutionId === OTHER && !solution.solutionOther.trim()) return "সমাধানের নাম লিখুন।";
    }
    if (step === "dose") {
      if (!dose?.doseId) return "ডোজ নির্বাচন করুন।";
      if (dose.doseId === OTHER && !dose.doseOther.trim()) return "ডোজ লিখুন।";
      if (!dose.frequency) return "কখন ব্যবহার করবেন তা নির্বাচন করুন।";
      if (dose.frequency === OTHER && !dose.frequencyOther.trim()) return "ব্যবহারের সময় লিখুন।";
      if (!dose.duration) return "কতদিন ব্যবহার করবেন তা নির্বাচন করুন।";
      if (dose.duration === OTHER && !dose.durationOther.trim()) return "ব্যবহারের সময়কাল লিখুন।";
      if (dose.waterAmount.trim() && (!Number.isFinite(Number(enNumber(dose.waterAmount))) || Number(enNumber(dose.waterAmount)) <= 0)) return "পানির পরিমাণ সঠিকভাবে লিখুন।";
    }
    return "";
  };

  const next = () => {
    const message = stepError();
    if (message) { setError(message); return; }
    setError("");
    if (step === "farmer") {
      const existing = crop || form.crops[0];
      if (existing) { setActiveCropId(existing.id); setStep("crop"); scrollTop(); }
      else startCrop();
      return;
    }
    if (step === "crop" && crop) { const existing = crop.pests[0]; if (existing) { setActivePestId(existing.id); setStep("pest"); } else startPest(crop); return; }
    if (step === "pest" && crop && pest) { const existing = pest.solutions[0]; if (existing) { setActiveSolutionId(existing.id); setStep("solution"); } else startSolution(crop, pest); return; }
    if (step === "solution" && crop && pest && solution) { const existing = solution.doses[0]; if (existing) { setActiveDoseId(existing.id); setStep("dose"); } else startDose(crop, pest, solution); return; }
    if (step === "dose") { setStep("review"); scrollTop(); }
  };

  const back = () => {
    setError("");
    if (step === "review") {
      if (activeDoseId) setStep("dose");
      else gotoStep("farmer");
      return;
    }
    if (stepIndex > 0) gotoStep(STEPS[stepIndex - 1].key);
    else goList();
  };

  const save = async () => {
    const message = validateForm(form);
    if (message) { setError(message); setConfirmOpen(false); setStep("review"); return; }
    setSaving(true); setError("");
    try {
      if (mode === "edit") {
        const id = initialData?._id || initialData?.id;
        if (!id) throw new Error("প্রেসক্রিপশন আইডি পাওয়া যায়নি।");
        await api.put(`${PRESCRIPTION_API}/${encodeURIComponent(String(id))}`, buildPayload(form));
      } else await api.post(PRESCRIPTION_API, buildPayload(form));
      setConfirmOpen(false); router.push(PRESCRIPTION_LIST_PATH);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।");
      setConfirmOpen(false);
    } finally { setSaving(false); }
  };

  const copyPreview = async () => {
    try { await navigator.clipboard.writeText(preview); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    catch { setError("কপি করা যায়নি।"); }
  };

  const reset = () => {
    if (window.confirm("সব তথ্য মুছে নতুন করে শুরু করবেন?")) {
      setForm(emptyForm()); setStep("farmer"); setActiveCropId(""); setActivePestId(""); setActiveSolutionId(""); setActiveDoseId(""); setError("");
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 pb-28">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button variant="outline" size="icon" onClick={goList} aria-label="তালিকায় ফিরুন"><ArrowLeft className="h-4 w-4" /></Button>
          <div className="min-w-0"><h1 className="truncate text-lg font-bold sm:text-xl">{mode === "edit" ? "প্রেসক্রিপশন সম্পাদনা" : "নতুন প্রেসক্রিপশন"}</h1><p className="text-xs text-muted-foreground">ধাপে ধাপে পূরণ করুন — তাড়াহুড়ো করার প্রয়োজন নেই</p></div>
        </div>
        {mode === "create" && <Button variant="ghost" size="sm" onClick={reset} className="shrink-0 text-muted-foreground"><RotateCcw className="mr-1.5 h-3.5 w-3.5" />নতুন করে</Button>}
      </div>

      {/* Progress */}
      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex items-center justify-between text-xs"><span className="font-semibold text-emerald-700">ধাপ {stepIndex + 1} / {STEPS.length}</span><span className="text-muted-foreground">{STEPS[stepIndex].label}</span></div>
          <Progress value={progress} className="h-2 [&>div]:bg-emerald-600" />
          <div className="hidden justify-between sm:flex">{STEPS.map((item, index) => <button key={item.key} type="button" disabled={index > stepIndex && step !== "review"} onClick={() => { if (index <= stepIndex || step === "review") gotoStep(item.key); }} className={cn("text-[11px] font-medium", index === stepIndex ? "text-emerald-700" : index < stepIndex ? "text-foreground" : "text-muted-foreground")}>{index < stepIndex ? <Check className="mr-1 inline h-3 w-3" /> : null}{item.short}</button>)}</div>
        </CardContent>
      </Card>

      {error && <div role="alert" className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"><X className="mt-0.5 h-4 w-4 shrink-0" /><span className="flex-1">{error}</span><Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setError("")}><X className="h-3.5 w-3.5" /></Button></div>}

      <Card className="border-emerald-100 shadow-sm">
        <CardContent className="p-5 sm:p-8">
          {/* FARMER */}
          {step === "farmer" && <>
            <StepHeading icon={<UserRound className="h-6 w-6" />} title="প্রথমে কৃষকের পরিচয় দিন" description="নাম আবশ্য়ক। মোবাইল ও এলাকা ঐচ্ছিক — পরেও যোগ করতে পারবেন।" />
            <div className="space-y-5">
              <div className="space-y-2"><Label>কৃষককে কীভাবে সম্বোধন করবেন?</Label><div className="grid grid-cols-2 gap-3">{(["MR", "MS"] as const).map((value) => <Button key={value} type="button" variant={form.salutation === value ? "default" : "outline"} className={cn("h-14 text-base", form.salutation === value && "bg-emerald-600 hover:bg-emerald-700")} onClick={() => setForm((p) => ({ ...p, salutation: value }))}>{value === "MR" ? "ভাই" : "বোন"}{form.salutation === value && <Check className="ml-2 h-4 w-4" />}</Button>)}</div></div>
              <div className="space-y-2"><Label htmlFor="farmer-name">কৃষকের নাম <span className="text-destructive">*</span></Label><Input id="farmer-name" value={form.farmerName} onChange={(e) => setForm((p) => ({ ...p, farmerName: e.target.value }))} placeholder="যেমন: আব্দুল মাজেদ" className="h-12 text-base" autoFocus /></div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="farmer-mobile">মোবাইল নম্বর</Label><Input id="farmer-mobile" type="tel" inputMode="tel" value={form.farmerMobile} onChange={(e) => setForm((p) => ({ ...p, farmerMobile: e.target.value, whatsappAvailable: e.target.value.trim() ? p.whatsappAvailable : false }))} placeholder="01XXXXXXXXX" className="h-12 text-base" /></div>
                <div className="space-y-2"><Label>এলাকা / টেরিটরি</Label><SearchablePicker value={form.territoryId} options={territoryOptions} loading={loadingTerritories} placeholder="এলাকা খুঁজুন..." displayLabel={form.territoryName} columns={1} onChange={(option) => setForm((p) => ({ ...p, territoryId: option.id, territoryName: option.label }))} /></div>
              </div>
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border p-4"><Checkbox checked={form.whatsappAvailable} disabled={!form.farmerMobile.trim()} onCheckedChange={(checked) => setForm((p) => ({ ...p, whatsappAvailable: checked === true }))} /><MessageCircle className="h-5 w-5 text-emerald-600" /><div><div className="text-sm font-semibold">এই নম্বরে হোয়াটসঅ্যাপ আছে</div><div className="text-xs text-muted-foreground">{form.farmerMobile.trim() ? "প্রেসক্রিপশন পাঠাতে সুবিধা হবে" : "আগে মোবাইল নম্বর দিন"}</div></div></label>
            </div>
          </>}

          {/* CROP */}
          {step === "crop" && <>
            <StepHeading icon={<Wheat className="h-6 w-6" />} title="কোন ফসলের জন্য?" description="তালিকা থেকে বেছে নিন। না পেলে “অন্যান্য” নির্বাচন করে নাম লিখুন।" />
            {form.crops.length > 1 && crop && <div className="mb-4"><JoinPicker value={crop.joinWithPrevious} onChange={(v) => setForm((p) => patchCrop(p, crop.id, { joinWithPrevious: v }))} /></div>}
            <SearchablePicker value={crop?.cropId || ""} options={cropOptions} loading={loadingCrops} placeholder="ফসলের নাম লিখে খুঁজুন..." displayLabel={crop?.cropName} onChange={(option) => { if (!crop) return; setForm((p) => patchCrop(p, crop.id, { cropId: option.id, cropName: option.id === OTHER ? "" : option.label, cropOther: "", pests: [] })); setActivePestId(""); setActiveSolutionId(""); setActiveDoseId(""); }} />
            {crop?.cropId === OTHER && <OtherInput value={crop.cropOther} onChange={(v) => setForm((p) => patchCrop(p, crop.id, { cropOther: v }))} placeholder="ফসলের নাম লিখুন" />}
          </>}

          {/* PEST */}
          {step === "pest" && crop && <>
            <StepHeading icon={<Bug className="h-6 w-6" />} title={`${cropName(crop)} ফসলে কী সমস্যা?`} description="যে পোকা বা রোগের সমস্যা দেখা যাচ্ছে সেটি বেছে নিন।" />
            {crop.pests.length > 1 && pest && <div className="mb-4"><JoinPicker value={pest.joinWithPrevious} onChange={(v) => setForm((p) => patchPest(p, crop.id, pest.id, { joinWithPrevious: v }))} /></div>}
            <SearchablePicker value={pest?.pestTypeId || ""} options={pests.options} loading={pests.loading} failed={pests.failed} placeholder="পোকা বা রোগের নাম খুঁজুন..." displayLabel={pest?.pestTypeName} onChange={(option) => { if (!pest) return; setForm((p) => patchPest(p, crop.id, pest.id, { pestTypeId: option.id, pestTypeName: option.id === OTHER ? "" : option.label, pestTypeOther: "", solutions: [] })); setActiveSolutionId(""); setActiveDoseId(""); }} />
            {pest?.pestTypeId === OTHER && <OtherInput value={pest.pestTypeOther} onChange={(v) => setForm((p) => patchPest(p, crop.id, pest.id, { pestTypeOther: v }))} placeholder="সমস্যার নাম লিখুন" />}
          </>}

          {/* SOLUTION */}
          {step === "solution" && crop && pest && <>
            <StepHeading icon={<FlaskConical className="h-6 w-6" />} title={`${pestName(pest)} সমস্যার কী সমাধান?`} description="এই সমস্যার জন্য কী ব্যবহার করতে বলবেন সেটি বেছে নিন।" />
            {pest.solutions.length > 1 && solution && <div className="mb-4"><JoinPicker value={solution.joinWithPrevious} onChange={(v) => setForm((p) => patchSolution(p, crop.id, pest.id, solution.id, { joinWithPrevious: v }))} /></div>}
            <SearchablePicker value={solution?.solutionId || ""} options={solutions.options} loading={solutions.loading} failed={solutions.failed} placeholder="সমাধানের নাম খুঁজুন..." displayLabel={solution?.solutionName} onChange={(option) => { if (!solution) return; setForm((p) => patchSolution(p, crop.id, pest.id, solution.id, { solutionId: option.id, solutionName: option.id === OTHER ? "" : option.label, solutionOther: "", doses: [] })); setActiveDoseId(""); }} />
            {solution?.solutionId === OTHER && <OtherInput value={solution.solutionOther} onChange={(v) => setForm((p) => patchSolution(p, crop.id, pest.id, solution.id, { solutionOther: v }))} placeholder="সমাধানের নাম লিখুন" />}
          </>}

          {/* DOSE */}
          {step === "dose" && crop && pest && solution && <>
            <StepHeading icon={<Droplets className="h-6 w-6" />} title={`${solutionName(solution)} — কতটুকু ও কতদিন?`} description="কৃষক যেন সহজে বুঝতে পারেন সেভাবে পরিমাণ, সময় ও মেয়াদ দিন।" />
            {solution.doses.length > 1 && dose && <div className="mb-4"><JoinPicker value={dose.joinWithPrevious} onChange={(v) => setForm((p) => patchDose(p, crop.id, pest.id, solution.id, dose.id, { joinWithPrevious: v }))} /></div>}
            <div className="space-y-6">
              <div className="space-y-2"><Label>ডোজ নির্বাচন করুন <span className="text-destructive">*</span></Label><SearchablePicker value={dose?.doseId || ""} options={doses.options} loading={doses.loading} failed={doses.failed} placeholder="ডোজ খুঁজুন..." displayLabel={dose?.doseName} onChange={(option) => { if (!dose) return; setForm((p) => patchDose(p, crop.id, pest.id, solution.id, dose.id, { doseId: option.id, doseName: option.id === OTHER ? "" : option.label, doseOther: "" })); }} />{dose?.doseId === OTHER && <OtherInput value={dose.doseOther} onChange={(v) => setForm((p) => patchDose(p, crop.id, pest.id, solution.id, dose.id, { doseOther: v }))} placeholder="যেমন: ২ মিলি প্রতি লিটার পানিতে" />}</div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2"><Label>একক</Label><div className="flex flex-wrap gap-2">{UNIT_OPTIONS.map((unit) => <Button key={unit.value} type="button" size="sm" variant={dose?.unit === unit.value ? "default" : "outline"} onClick={() => dose && setForm((p) => patchDose(p, crop.id, pest.id, solution.id, dose.id, { unit: unit.value }))}>{unit.label}</Button>)}</div></div>
                <div className="space-y-2"><Label htmlFor="water">কত লিটার পানিতে? <span className="text-xs font-normal text-muted-foreground">(ঐচ্ছিক)</span></Label><Input id="water" inputMode="decimal" value={dose?.waterAmount || ""} onChange={(e) => dose && setForm((p) => patchDose(p, crop.id, pest.id, solution.id, dose.id, { waterAmount: e.target.value }))} placeholder="যেমন: 10" className="h-11" /></div>
              </div>
              <div className="space-y-2"><Label>কখন ব্যবহার করবেন? <span className="text-destructive">*</span></Label><div className="flex flex-wrap gap-2">{[...FREQUENCY_OPTIONS, OTHER].map((value) => <Button key={value} type="button" variant={dose?.frequency === value ? "default" : "outline"} className="h-10" onClick={() => dose && setForm((p) => patchDose(p, crop.id, pest.id, solution.id, dose.id, { frequency: value, frequencyOther: "" }))}>{value === OTHER ? "অন্যান্য" : value}</Button>)}</div>{dose?.frequency === OTHER && <Input value={dose.frequencyOther} onChange={(e) => setForm((p) => patchDose(p, crop.id, pest.id, solution.id, dose.id, { frequencyOther: e.target.value }))} placeholder="ব্যবহারের সময় লিখুন" className="h-11" />}</div>
              <div className="space-y-2"><Label>কতদিন ব্যবহার করবেন? <span className="text-destructive">*</span></Label><div className="flex flex-wrap gap-2">{[...DURATION_OPTIONS, OTHER].map((value) => <Button key={value} type="button" variant={dose?.duration === value ? "default" : "outline"} className="h-10" onClick={() => dose && setForm((p) => patchDose(p, crop.id, pest.id, solution.id, dose.id, { duration: value, durationOther: "" }))}>{value === OTHER ? "অন্যান্য" : value}</Button>)}</div>{dose?.duration === OTHER && <Input value={dose.durationOther} onChange={(e) => setForm((p) => patchDose(p, crop.id, pest.id, solution.id, dose.id, { durationOther: e.target.value }))} placeholder="যেমন: ১২ দিন" className="h-11" />}</div>
            </div>
          </>}

          {/* REVIEW */}
          {step === "review" && <>
            <StepHeading icon={<ClipboardCheck className="h-6 w-6" />} title="সব ঠিক আছে কি না দেখে নিন" description="ভুল হলে “সম্পাদনা” চাপুন। আরও ফসল, সমস্যা, সমাধান বা ডোজ যোগ করতে নিচের বোতামগুলো ব্যবহার করুন।" />
            <div className="space-y-4">
              <Card className="bg-muted/30"><CardContent className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4 text-sm"><span className="font-semibold">{form.salutation === "MS" ? "বোন" : "ভাই"} {form.farmerName}</span>{form.farmerMobile && <span className="text-muted-foreground">{form.farmerMobile}</span>}{form.whatsappAvailable && <Badge variant="secondary"><MessageCircle className="mr-1 h-3 w-3" />WhatsApp</Badge>}{form.territoryName && <span className="flex items-center gap-1 text-muted-foreground"><MapPin className="h-3.5 w-3.5" />{form.territoryName}</span>}<Button variant="ghost" size="sm" className="ml-auto" onClick={() => gotoStep("farmer")}><Pencil className="mr-1 h-3.5 w-3.5" />সম্পাদনা</Button></CardContent></Card>

              {form.crops.map((cropRow, cropIndex) => (
                <Card key={cropRow.id} className="overflow-hidden">
                  <CardHeader className="border-b bg-emerald-50/50 py-3">
                    <div className="flex items-center gap-2"><Wheat className="h-4 w-4 text-emerald-700" /><CardTitle className="text-base">{cropName(cropRow)}</CardTitle><div className="ml-auto flex gap-1"><Button variant="ghost" size="sm" onClick={() => startCrop(cropRow)}><Pencil className="h-3.5 w-3.5" /></Button><Button variant="ghost" size="sm" className="text-destructive" onClick={() => { if (window.confirm(`${cropName(cropRow)} ফসল ও এর সব নির্দেশনা মুছবেন?`)) removeCrop(cropRow.id); }}><Trash2 className="h-3.5 w-3.5" /></Button></div></div>
                    {cropIndex > 0 && <JoinPicker value={cropRow.joinWithPrevious} onChange={(v) => setForm((p) => patchCrop(p, cropRow.id, { joinWithPrevious: v }))} />}
                  </CardHeader>
                  <CardContent className="space-y-3 p-4">
                    {cropRow.pests.map((pestRow, pestIndex) => (
                      <div key={pestRow.id} className="rounded-xl border p-3">
                        {pestIndex > 0 && <div className="mb-2"><JoinPicker value={pestRow.joinWithPrevious} onChange={(v) => setForm((p) => patchPest(p, cropRow.id, pestRow.id, { joinWithPrevious: v }))} /></div>}
                        <div className="flex items-center gap-2"><Bug className="h-4 w-4 text-amber-600" /><span className="font-semibold">{pestName(pestRow)}</span><div className="ml-auto flex gap-1"><Button variant="ghost" size="sm" onClick={() => startPest(cropRow, pestRow)}><Pencil className="h-3.5 w-3.5" /></Button><Button variant="ghost" size="sm" className="text-destructive" onClick={() => { if (window.confirm(`${pestName(pestRow)} সমস্যা ও এর সমাধানগুলো মুছবেন?`)) removePest(cropRow, pestRow.id); }}><Trash2 className="h-3.5 w-3.5" /></Button></div></div>
                        <div className="mt-3 space-y-3 border-l-2 border-amber-100 pl-3">
                          {pestRow.solutions.map((solutionRow, solutionIndex) => (
                            <div key={solutionRow.id}>
                              {solutionIndex > 0 && <div className="mb-2"><JoinPicker value={solutionRow.joinWithPrevious} onChange={(v) => setForm((p) => patchSolution(p, cropRow.id, pestRow.id, solutionRow.id, { joinWithPrevious: v }))} /></div>}
                              <div className="flex items-center gap-2"><FlaskConical className="h-4 w-4 text-violet-600" /><span className="text-sm font-semibold">{solutionName(solutionRow)}</span><div className="ml-auto flex gap-1"><Button variant="ghost" size="sm" onClick={() => startSolution(cropRow, pestRow, solutionRow)}><Pencil className="h-3.5 w-3.5" /></Button><Button variant="ghost" size="sm" className="text-destructive" onClick={() => { if (window.confirm(`${solutionName(solutionRow)} সমাধান ও এর ডোজগুলো মুছবেন?`)) removeSolution(cropRow, pestRow, solutionRow.id); }}><Trash2 className="h-3.5 w-3.5" /></Button></div></div>
                              <div className="mt-2 space-y-2">
                                {solutionRow.doses.map((doseRow, doseIndex) => (
                                  <div key={doseRow.id}>
                                    {doseIndex > 0 && <JoinPicker value={doseRow.joinWithPrevious} onChange={(v) => setForm((p) => patchDose(p, cropRow.id, pestRow.id, solutionRow.id, doseRow.id, { joinWithPrevious: v }))} />}
                                    <div className="flex items-start gap-2 rounded-lg bg-sky-50 p-2.5 text-xs"><Droplets className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" /><span className="flex-1 leading-5">{doseName(doseRow)} {doseRow.unit}{doseRow.waterAmount ? ` · ${doseRow.waterAmount} লিটার পানি` : ""} · {doseRow.frequency === OTHER ? doseRow.frequencyOther : doseRow.frequency} · {doseRow.duration === OTHER ? doseRow.durationOther : doseRow.duration}</span><Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => startDose(cropRow, pestRow, solutionRow, doseRow)}><Pencil className="h-3 w-3" /></Button><Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-destructive" onClick={() => { if (window.confirm("এই ডোজটি মুছবেন?")) removeDose(cropRow, pestRow, solutionRow, doseRow.id); }}><Trash2 className="h-3 w-3" /></Button></div>
                                  </div>
                                ))}
                                <Button variant="outline" size="sm" className="w-full border-dashed text-xs" onClick={() => startDose(cropRow, pestRow, solutionRow)}><Plus className="mr-1 h-3.5 w-3.5" />আরেকটি ডোজ</Button>
                              </div>
                            </div>
                          ))}
                          <Button variant="outline" size="sm" className="w-full border-dashed text-xs" onClick={() => startSolution(cropRow, pestRow)}><Plus className="mr-1 h-3.5 w-3.5" />আরেকটি সমাধান</Button>
                        </div>
                      </div>
                    ))}
                    <Button variant="outline" size="sm" className="w-full border-dashed text-xs" onClick={() => startPest(cropRow)}><Plus className="mr-1 h-3.5 w-3.5" />আরেকটি সমস্যা</Button>
                  </CardContent>
                </Card>
              ))}
              <Button variant="outline" className="w-full border-dashed" onClick={() => startCrop()}><Plus className="mr-2 h-4 w-4" />আরেকটি ফসল যোগ করুন</Button>

              <Card className="border-emerald-200 bg-emerald-50/50"><CardHeader className="pb-2"><div className="flex items-center justify-between"><CardTitle className="text-sm text-emerald-800">কৃষককে যা পাঠাবেন</CardTitle><Button variant="ghost" size="sm" disabled={!preview} onClick={copyPreview}>{copied ? <Check className="mr-1 h-3.5 w-3.5" /> : <Copy className="mr-1 h-3.5 w-3.5" />}{copied ? "কপি হয়েছে" : "কপি"}</Button></div><CardDescription>সহজ ভাষায় তৈরি হওয়া সম্পূর্ণ নির্দেশনা</CardDescription></CardHeader><CardContent><p className="text-sm leading-8 text-foreground">{preview || "এখনো সম্পূর্ণ নির্দেশনা তৈরি হয়নি।"}</p></CardContent></Card>
              <p className="text-xs leading-6 text-muted-foreground"><strong>এবং</strong> = সবগুলো একসাথে · <strong>অথবা</strong> = বিকল্প · <strong>যেকোনো একটি</strong> = তালিকা থেকে একটি বেছে নেওয়া</p>
            </div>
          </>}
        </CardContent>
      </Card>

      {/* Sticky navigation */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 p-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex max-w-4xl items-center gap-3">
          <Button variant="outline" className="h-12 flex-1 sm:flex-none sm:px-8" onClick={back}><ArrowLeft className="mr-2 h-4 w-4" />{step === "farmer" ? "তালিকা" : "পেছনে"}</Button>
          {step === "review" ? <Button className="h-12 flex-1 bg-emerald-600 text-base hover:bg-emerald-700" disabled={Boolean(validateForm(form)) || saving} onClick={() => setConfirmOpen(true)}><ClipboardCheck className="mr-2 h-4 w-4" />{mode === "edit" ? "পরিবর্তন সংরক্ষণ" : "প্রেসক্রিপশন তৈরি করুন"}</Button> : <Button className="h-12 flex-1 bg-emerald-600 text-base hover:bg-emerald-700" onClick={next}>{step === "dose" ? "সব দেখে নিন" : "পরবর্তী ধাপ"}<ArrowRight className="ml-2 h-4 w-4" /></Button>}
        </div>
      </div>

      {/* Final confirmation */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>সংরক্ষণের আগে শেষবার দেখুন</DialogTitle><DialogDescription>এই নির্দেশনাটি কৃষকের জন্য সংরক্ষিত হবে।</DialogDescription></DialogHeader>
          <div className="max-h-[50vh] overflow-y-auto rounded-xl bg-emerald-50 p-4 text-sm leading-8">{preview}</div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" disabled={saving} onClick={() => setConfirmOpen(false)}>আরও পরিবর্তন</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" disabled={saving} onClick={save}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}{saving ? "সংরক্ষণ হচ্ছে..." : "নিশ্চিত করুন"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
