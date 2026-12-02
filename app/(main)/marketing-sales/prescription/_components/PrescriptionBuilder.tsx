"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, Check, ChevronDown, ClipboardCheck, Copy, Plus, Trash2,
  UserRound, Wheat, Bug, FlaskConical, Droplets, MapPin, MessageCircle,
  Loader2, Save, Search, X, RotateCcw,
} from "lucide-react";

import api from "@/lib/api";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  CropRow, DoseRow, DURATION_OPTIONS, FREQUENCY_OPTIONS, JoinType,
  OTHER, Option, PRESCRIPTION_API, PRESCRIPTION_LIST_PATH, PestRow,
  PrescriptionForm, SolutionRow, UNIT_OPTIONS, bnNumber, buildFullPreview,
  buildPayload, cropName, doseName, emptyCrop, emptyDose, emptyForm,
  emptyPest, emptySolution, enNumber, extractArray, extractRecord,
  hydrateForm, joinLabel, normalizeOptions, pestName, solutionName, validateForm,
  withOther,
} from "../_lib/prescription";

type Props = {
  mode: "create" | "edit";
  initialData?: any;
};

type OptionState = {
  options: Option[];
  loading: boolean;
  failed: boolean;
};

const EMPTY_OPTION_STATE: OptionState = {
  options: [],
  loading: false,
  failed: false,
};

function FieldLabel({
  children,
  required,
  compact,
}: {
  children: React.ReactNode;
  required?: boolean;
  compact?: boolean;
}) {
  return (
    <Label
      className={cn(
        "font-semibold text-slate-700",
        compact ? "text-xs" : "text-sm",
      )}
    >
      {children}
      {required && <span className="ml-1 text-destructive">*</span>}
    </Label>
  );
}

function SectionHeading({
  icon,
  title,
  description,
  count,
  compact,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  count?: number;
  compact?: boolean;
}) {
  return (
    <div className="flex items-start gap-3">
      <div
        className={cn(
          "flex shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700",
          compact ? "h-9 w-9" : "h-10 w-10",
        )}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2
            className={cn(
              "font-bold text-slate-900",
              compact ? "text-sm" : "text-base",
            )}
          >
            {title}
          </h2>
          {count !== undefined && (
            <Badge variant="secondary">{count}টি</Badge>
          )}
        </div>
        {description && (
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}

function CreateTreeStepHeading({
  step,
  title,
  description,
  count,
  tone,
}: {
  step: number;
  title: string;
  description: string;
  count: number;
  tone: "amber" | "sky" | "violet";
}) {
  const styles = {
    amber: {
      background: "bg-amber-50/80",
      badge: "bg-amber-600",
      title: "text-amber-950",
      count: "text-amber-700",
    },
    sky: {
      background: "bg-sky-50/80",
      badge: "bg-sky-600",
      title: "text-sky-950",
      count: "text-sky-700",
    },
    violet: {
      background: "bg-violet-50/80",
      badge: "bg-violet-600",
      title: "text-violet-950",
      count: "text-violet-700",
    },
  }[tone];

  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-xl px-2.5 py-2",
        styles.background,
      )}
    >
      <span
        className={cn(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white",
          styles.badge,
        )}
      >
        {bnNumber(step)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className={cn("text-xs font-semibold", styles.title)}>{title}</p>
          <span className={cn("ml-auto text-[10px] font-medium", styles.count)}>
            {bnNumber(count)}টি
          </span>
        </div>
        <p className="mt-0.5 text-[10px] leading-4 text-slate-600">
          {description}
        </p>
      </div>
    </div>
  );
}

function JoinControl({
  value,
  onChange,
  compact,
}: {
  value: JoinType;
  onChange: (value: JoinType) => void;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);

  if (compact) {
    const labels: Record<JoinType, string> = {
      AND: "সবগুলোই প্রয়োজন",
      OR: "বিকল্প হিসেবে ব্যবহার",
      ANY: "একটি বেছে নিন",
    };

    return (
      <div className="min-w-0">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((previous) => !previous)}
          className="inline-flex min-h-8 max-w-full items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-600 hover:border-emerald-300 hover:text-emerald-700"
        >
          <span className="truncate">{labels[value]}</span>
          <ChevronDown
            className={cn("h-3.5 w-3.5 shrink-0 transition", open && "rotate-180")}
          />
        </button>
        {open && (
          <div className="mt-2 grid gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
            <p className="px-1 pb-1 text-[10px] text-slate-500">
              একাধিক নির্দেশনা কীভাবে ব্যবহার হবে?
            </p>
            {(["AND", "OR", "ANY"] as JoinType[]).map((join) => (
              <button
                key={join}
                type="button"
                onClick={() => {
                  onChange(join);
                  setOpen(false);
                }}
                className={cn(
                  "rounded-lg px-2.5 py-2 text-left text-xs transition",
                  value === join
                    ? "bg-emerald-50 font-semibold text-emerald-800"
                    : "text-slate-600 hover:bg-slate-50",
                )}
              >
                {labels[join]}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-50 p-2">
      <span className="mr-1 text-[11px] text-muted-foreground">
        আগেরটির সাথে:
      </span>
      {(["AND", "OR", "ANY"] as JoinType[]).map((join) => (
        <button
          key={join}
          type="button"
          onClick={() => onChange(join)}
          className={cn(
            "rounded-md px-3 py-1.5 text-xs font-semibold transition",
            value === join
              ? "bg-emerald-600 text-white shadow-sm"
              : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100",
          )}
        >
          {joinLabel(join)}
        </button>
      ))}
    </div>
  );
}

function OptionSelect({
  value,
  options,
  loading,
  failed,
  collapsible,
  placeholder,
  onChange,
}: {
  value: string;
  options: Option[];
  loading?: boolean;
  failed?: boolean;
  collapsible?: boolean;
  placeholder: string;
  onChange: (option: Option) => void;
}) {
  const [search, setSearch] = useState("");
  const [showOptions, setShowOptions] = useState(false);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return options;
    return options.filter((option) =>
      option.label.toLowerCase().includes(query),
    );
  }, [options, search]);

  const selected = options.find((option) => option.id === value);

  if (collapsible) {
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-expanded={showOptions}
            onClick={() => {
              setShowOptions((previous) => !previous);
              setSearch("");
            }}
            className={cn(
              "flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border px-3 text-left text-xs transition",
              showOptions
                ? "border-emerald-500 bg-white ring-2 ring-emerald-500/10"
                : selected
                  ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                  : "border-slate-200 bg-white text-slate-500 hover:border-emerald-300",
            )}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-emerald-600" />
            ) : selected ? (
              <Check className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
            )}
            <span className="flex-1 truncate font-medium">
              {loading ? "তালিকা লোড হচ্ছে..." : selected?.label || placeholder}
            </span>
            <ChevronDown
              className={cn(
                "h-4 w-4 shrink-0 text-slate-400 transition",
                showOptions && "rotate-180",
              )}
            />
          </button>
          {selected && (
            <button
              type="button"
              onClick={() => {
                onChange({ id: "", label: "" });
                setSearch("");
                setShowOptions(false);
              }}
              aria-label="নির্বাচন মুছুন"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {showOptions && (
          <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                autoFocus
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="নাম লিখে খুঁজুন..."
                className="h-9 pl-9 text-xs"
              />
            </div>
            {loading ? (
              <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-3 text-xs text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                তালিকা লোড হচ্ছে...
              </div>
            ) : (
              <>
                {failed && (
                  <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
                    তালিকা লোড করা যায়নি। আবার চেষ্টা করুন।
                  </p>
                )}
                <div className="grid max-h-44 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
                  {filtered.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => {
                        onChange(option);
                        setSearch("");
                        setShowOptions(false);
                      }}
                      className={cn(
                        "flex min-h-9 items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition",
                        value === option.id
                          ? "bg-emerald-50 font-semibold text-emerald-800"
                          : "text-slate-700 hover:bg-slate-50",
                      )}
                    >
                      <span className="truncate">{option.label}</span>
                      {value === option.id && (
                        <Check className="ml-2 h-4 w-4 shrink-0 text-emerald-600" />
                      )}
                    </button>
                  ))}
                  {!filtered.length && (
                    <p className="col-span-full rounded-lg bg-slate-50 p-3 text-center text-xs text-muted-foreground">
                      কোনো ফলাফল পাওয়া যায়নি।
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {(!collapsible || !selected || showOptions) && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={placeholder}
            className="h-10 pl-9"
          />
        </div>
      )}

      {selected && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm">
          <span className="font-semibold text-emerald-800">
            {selected.label}
          </span>
          {collapsible ? (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowOptions((previous) => !previous)}
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                {showOptions ? "লুকান" : "পরিবর্তন"}
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange({ id: "", label: "" });
                  setShowOptions(true);
                }}
                className="text-xs text-slate-600 hover:underline"
              >
                মুছুন
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onChange({ id: "", label: "" })}
              className="text-xs text-emerald-700 hover:underline"
            >
              পরিবর্তন
            </button>
          )}
        </div>
      )}

      {(!collapsible || !selected || showOptions) && (loading ? (
        <div className="flex items-center gap-2 rounded-lg border border-dashed p-4 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          তালিকা লোড হচ্ছে...
        </div>
      ) : (
        <>
          {failed && (
            <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
              তালিকা লোড করা যায়নি। আবার চেষ্টা করুন।
            </p>
          )}
          <div className="grid max-h-52 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
            {filtered.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  onChange(option);
                  setSearch("");
                  setShowOptions(false);
                }}
                className={cn(
                  "flex min-h-10 items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition",
                  value === option.id
                    ? "border-emerald-500 bg-emerald-50 font-semibold text-emerald-800"
                    : "border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/50",
                )}
              >
                <span>{option.label}</span>
                {value === option.id && (
                  <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                )}
              </button>
            ))}
            {!filtered.length && (
              <p className="col-span-full rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                কোনো ফলাফল পাওয়া যায়নি।
              </p>
            )}
          </div>
        </>
      ))}
    </div>
  );
}

function OtherField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <Input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className="mt-2 h-10"
    />
  );
}

export default function PrescriptionBuilder({ mode, initialData }: Props) {
  const router = useRouter();

  const [form, setForm] = useState<PrescriptionForm>(() =>
    initialData ? hydrateForm(initialData) : emptyForm(),
  );
  const [cropOptions, setCropOptions] = useState<Option[]>([]);
  const [territoryOptions, setTerritoryOptions] = useState<Option[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(true);

  const [optionCache, setOptionCache] = useState<Record<string, OptionState>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [editFarmer, setEditFarmer] = useState(true);
  const [createStep, setCreateStep] = useState<1 | 2 | 3>(1);
  const [expandedCropId, setExpandedCropId] = useState<string | null>(null);
  const [expandedPestId, setExpandedPestId] = useState<string | null>(null);
  const [expandedSolutionId, setExpandedSolutionId] = useState<string | null>(null);
  const [expandedDoseId, setExpandedDoseId] = useState<string | null>(null);
  const initialOptionLoadRef = useRef(false);

  const preview = useMemo(() => buildFullPreview(form), [form]);
  const validationError = useMemo(() => validateForm(form), [form]);

  useEffect(() => {
    let active = true;

    Promise.allSettled([
      api.get("/marketing/crops", { params: { limit: 1000 } }),
      api.get("/territories", { params: { limit: 1000 } }),
    ]).then(([cropsResult, territoryResult]) => {
      if (!active) return;

      if (cropsResult.status === "fulfilled") {
        setCropOptions(
          withOther(normalizeOptions(extractArray(cropsResult.value), "crop")),
        );
      } else {
        setError("ফসলের তালিকা লোড করা যায়নি। পাতা রিফ্রেশ করে চেষ্টা করুন।");
      }

      if (territoryResult.status === "fulfilled") {
        setTerritoryOptions(
          normalizeOptions(extractArray(territoryResult.value), "territory"),
        );
      }
    }).finally(() => {
      if (active) setLoadingInitial(false);
    });

    return () => {
      active = false;
    };
  }, []);

  const loadOptions = useCallback(
    async (
      key: string,
      url: string,
      type: "pest" | "solution" | "dose",
    ) => {
      setOptionCache((previous) => ({
        ...previous,
        [key]: {
          ...(previous[key] || EMPTY_OPTION_STATE),
          loading: true,
          failed: false,
        },
      }));

      try {
        const response = await api.get(url);
        setOptionCache((previous) => ({
          ...previous,
          [key]: {
            options: withOther(normalizeOptions(extractArray(response), type)),
            loading: false,
            failed: false,
          },
        }));
      } catch {
        setOptionCache((previous) => ({
          ...previous,
          [key]: {
            options: withOther([]),
            loading: false,
            failed: true,
          },
        }));
      }
    },
    [],
  );

  useEffect(() => {
    if (
      mode !== "edit" ||
      !initialData ||
      initialOptionLoadRef.current
    ) {
      return;
    }

    initialOptionLoadRef.current = true;

    for (const crop of form.crops) {
      if (!crop.cropId || crop.cropId === OTHER) continue;

      loadOptions(
        `pest-list:${crop.id}:${crop.cropId}`,
        `/marketing/crops/${encodeURIComponent(crop.cropId)}/pest-types`,
        "pest",
      );

      for (const pest of crop.pests) {
        if (!pest.pestTypeId || pest.pestTypeId === OTHER) continue;

        loadOptions(
          `solution-list:${pest.id}:${pest.pestTypeId}`,
          `/marketing/pest-types/${encodeURIComponent(pest.pestTypeId)}/solutions`,
          "solution",
        );

        for (const solution of pest.solutions) {
          if (!solution.solutionId) continue;

          loadOptions(
            `dose-list:${solution.id}:${solution.solutionId}`,
            "/marketing/solution-doses?limit=1000&sort=amount&status=active",
            "dose",
          );
        }
      }
    }
  }, [form.crops, initialData, loadOptions, mode]);

  const updateCrop = (cropId: string, patch: Partial<CropRow>) => {
    setForm((previous) => ({
      ...previous,
      crops: previous.crops.map((crop) =>
        crop.id === cropId ? { ...crop, ...patch } : crop,
      ),
    }));
  };

  const updatePest = (
    cropId: string,
    pestId: string,
    patch: Partial<PestRow>,
  ) => {
    setForm((previous) => ({
      ...previous,
      crops: previous.crops.map((crop) =>
        crop.id !== cropId
          ? crop
          : {
              ...crop,
              pests: crop.pests.map((pest) =>
                pest.id === pestId ? { ...pest, ...patch } : pest,
              ),
            },
      ),
    }));
  };

  const updateSolution = (
    cropId: string,
    pestId: string,
    solutionId: string,
    patch: Partial<SolutionRow>,
  ) => {
    setForm((previous) => ({
      ...previous,
      crops: previous.crops.map((crop) =>
        crop.id !== cropId
          ? crop
          : {
              ...crop,
              pests: crop.pests.map((pest) =>
                pest.id !== pestId
                  ? pest
                  : {
                      ...pest,
                      solutions: pest.solutions.map((solution) =>
                        solution.id === solutionId
                          ? { ...solution, ...patch }
                          : solution,
                      ),
                    },
              ),
            },
      ),
    }));
  };

  const updateDose = (
    cropId: string,
    pestId: string,
    solutionId: string,
    doseId: string,
    patch: Partial<DoseRow>,
  ) => {
    setForm((previous) => ({
      ...previous,
      crops: previous.crops.map((crop) =>
        crop.id !== cropId
          ? crop
          : {
              ...crop,
              pests: crop.pests.map((pest) =>
                pest.id !== pestId
                  ? pest
                  : {
                      ...pest,
                      solutions: pest.solutions.map((solution) =>
                        solution.id !== solutionId
                          ? solution
                          : {
                              ...solution,
                              doses: solution.doses.map((dose) =>
                                dose.id === doseId
                                  ? { ...dose, ...patch }
                                  : dose,
                              ),
                            },
                      ),
                    },
              ),
            },
      ),
    }));
  };

  const addCrop = () => {
    const row = emptyCrop();
    setForm((previous) => ({
      ...previous,
      crops: [...previous.crops, row],
    }));
    setExpandedCropId(row.id);
    setExpandedPestId(null);
    setExpandedSolutionId(null);
    setExpandedDoseId(null);
  };

  const addPest = (crop: CropRow) => {
    if (!crop.cropId) {
      setError("আগে এই ফসলটি নির্বাচন করুন।");
      return;
    }

    const row = emptyPest();
    setExpandedCropId(crop.id);
    setExpandedPestId(row.id);
    setExpandedSolutionId(null);
    setExpandedDoseId(null);
    setForm((previous) => ({
      ...previous,
      crops: previous.crops.map((item) =>
        item.id === crop.id
          ? { ...item, pests: [...item.pests, row] }
          : item,
      ),
    }));

    if (crop.cropId !== OTHER) {
      loadOptions(
        `pest:${row.id}`,
        `/marketing/crops/${encodeURIComponent(crop.cropId)}/pest-types`,
        "pest",
      );
    }
  };

  const addSolution = (crop: CropRow, pest: PestRow) => {
    if (!pest.pestTypeId) {
      setError("আগে সমস্যাটি নির্বাচন করুন।");
      return;
    }

    const row = emptySolution();
    setExpandedCropId(crop.id);
    setExpandedPestId(pest.id);
    setExpandedSolutionId(row.id);
    setExpandedDoseId(null);
    setForm((previous) => ({
      ...previous,
      crops: previous.crops.map((item) =>
        item.id !== crop.id
          ? item
          : {
              ...item,
              pests: item.pests.map((p) =>
                p.id === pest.id
                  ? { ...p, solutions: [...p.solutions, row] }
                  : p,
              ),
            },
      ),
    }));

    if (pest.pestTypeId !== OTHER) {
      loadOptions(
        `solution:${row.id}`,
        `/marketing/pest-types/${encodeURIComponent(pest.pestTypeId)}/solutions`,
        "solution",
      );
    }
  };

  const addDose = (
    crop: CropRow,
    pest: PestRow,
    solution: SolutionRow,
  ) => {
    if (!solution.solutionId) {
      setError("আগে সমাধানটি নির্বাচন করুন।");
      return;
    }

    const row = emptyDose();
    setExpandedCropId(crop.id);
    setExpandedPestId(pest.id);
    setExpandedSolutionId(solution.id);
    setExpandedDoseId(row.id);
    setForm((previous) => ({
      ...previous,
      crops: previous.crops.map((item) =>
        item.id !== crop.id
          ? item
          : {
              ...item,
              pests: item.pests.map((p) =>
                p.id !== pest.id
                  ? p
                  : {
                      ...p,
                      solutions: p.solutions.map((s) =>
                        s.id === solution.id
                          ? { ...s, doses: [...s.doses, row] }
                          : s,
                      ),
                    },
              ),
            },
      ),
    }));

    loadOptions(
      `dose:${row.id}`,
      "/marketing/solution-doses?limit=1000&sort=amount&status=active",
      "dose",
    );
  };

  const removeCrop = (id: string) => {
    if (expandedCropId === id) setExpandedCropId(null);
    setForm((previous) => ({
      ...previous,
      crops: previous.crops.filter((crop) => crop.id !== id),
    }));
  };

  const removePest = (cropId: string, pestId: string) => {
    if (expandedPestId === pestId) setExpandedPestId(null);
    setForm((previous) => ({
      ...previous,
      crops: previous.crops.map((crop) =>
        crop.id !== cropId
          ? crop
          : {
              ...crop,
              pests: crop.pests.filter((pest) => pest.id !== pestId),
            },
      ),
    }));
  };

  const removeSolution = (
    cropId: string,
    pestId: string,
    solutionId: string,
  ) => {
    if (expandedSolutionId === solutionId) setExpandedSolutionId(null);
    setForm((previous) => ({
      ...previous,
      crops: previous.crops.map((crop) =>
        crop.id !== cropId
          ? crop
          : {
              ...crop,
              pests: crop.pests.map((pest) =>
                pest.id !== pestId
                  ? pest
                  : {
                      ...pest,
                      solutions: pest.solutions.filter(
                        (solution) => solution.id !== solutionId,
                      ),
                    },
              ),
            },
      ),
    }));
  };

  const removeDose = (
    cropId: string,
    pestId: string,
    solutionId: string,
    doseId: string,
  ) => {
    if (expandedDoseId === doseId) setExpandedDoseId(null);
    setForm((previous) => ({
      ...previous,
      crops: previous.crops.map((crop) =>
        crop.id !== cropId
          ? crop
          : {
              ...crop,
              pests: crop.pests.map((pest) =>
                pest.id !== pestId
                  ? pest
                  : {
                      ...pest,
                      solutions: pest.solutions.map((solution) =>
                        solution.id !== solutionId
                          ? solution
                          : {
                              ...solution,
                              doses: solution.doses.filter(
                                (dose) => dose.id !== doseId,
                              ),
                            },
                      ),
                    },
              ),
            },
      ),
    }));
  };

  const save = async () => {
    const message = validateForm(form);
    if (message) {
      setError(message);
      setConfirmOpen(false);
      return;
    }

    setSaving(true);
    setError("");

    try {
      if (mode === "edit") {
        const id = initialData?._id || initialData?.id;
        if (!id) throw new Error("প্রেসক্রিপশন আইডি পাওয়া যায়নি।");

        await api.put(
          `${PRESCRIPTION_API}/${encodeURIComponent(String(id))}`,
          buildPayload(form),
        );
      } else {
        await api.post(PRESCRIPTION_API, buildPayload(form));
      }

      setConfirmOpen(false);
      router.push(PRESCRIPTION_LIST_PATH);
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।",
      );
      setConfirmOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const copyPreview = async () => {
    try {
      await navigator.clipboard.writeText(preview);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("কপি করা যায়নি।");
    }
  };

  const resetForm = () => {
    if (!window.confirm("সব তথ্য মুছে নতুন করে শুরু করবেন?")) return;
    setForm(emptyForm());
    setOptionCache({});
    setError("");
    setCreateStep(1);
    setExpandedCropId(null);
    setExpandedPestId(null);
    setExpandedSolutionId(null);
    setExpandedDoseId(null);
  };

  const continueFromFarmer = () => {
    if (!form.farmerName.trim()) {
      setError("কৃষকের নাম লিখুন।");
      return;
    }

    const mobile = enNumber(form.farmerMobile).replace(/[\s-]/g, "");
    if (form.whatsappAvailable && !mobile) {
      setError("হোয়াটসঅ্যাপ আছে চিহ্নিত করতে মোবাইল নম্বর দিন।");
      return;
    }
    if (mobile && !/^01[3-9]\d{8}$/.test(mobile)) {
      setError("সঠিক মোবাইল নম্বর দিন (যেমন: 01XXXXXXXXX)।");
      return;
    }

    setError("");
    setCreateStep(2);
  };

  const continueToReview = () => {
    const message = validateForm(form);
    if (message) {
      setError(message);
      return;
    }

    setError("");
    setCreateStep(3);
  };

  const selectCrop = (crop: CropRow, option: Option) => {
    setExpandedCropId(crop.id);
    setExpandedPestId(null);
    setExpandedSolutionId(null);
    setExpandedDoseId(null);
    updateCrop(crop.id, {
      cropId: option.id,
      cropName: option.id === OTHER ? "" : option.label,
      cropOther: "",
      pests: [],
    });

    if (option.id !== OTHER) {
      loadOptions(
        `pest-list:${crop.id}:${option.id}`,
        `/marketing/crops/${encodeURIComponent(option.id)}/pest-types`,
        "pest",
      );
    }
  };

  const selectPest = (
    crop: CropRow,
    pest: PestRow,
    option: Option,
  ) => {
    setExpandedCropId(crop.id);
    setExpandedPestId(pest.id);
    setExpandedSolutionId(null);
    setExpandedDoseId(null);
    updatePest(crop.id, pest.id, {
      pestTypeId: option.id,
      pestTypeName: option.id === OTHER ? "" : option.label,
      pestTypeOther: "",
      solutions: [],
    });

    if (option.id !== OTHER) {
      loadOptions(
        `solution-list:${pest.id}:${option.id}`,
        `/marketing/pest-types/${encodeURIComponent(option.id)}/solutions`,
        "solution",
      );
    }
  };

  const selectSolution = (
    crop: CropRow,
    pest: PestRow,
    solution: SolutionRow,
    option: Option,
  ) => {
    setExpandedCropId(crop.id);
    setExpandedPestId(pest.id);
    setExpandedSolutionId(solution.id);
    setExpandedDoseId(null);
    updateSolution(crop.id, pest.id, solution.id, {
      solutionId: option.id,
      solutionName: option.id === OTHER ? "" : option.label,
      solutionOther: "",
      doses: [],
    });

    loadOptions(
      `dose-list:${solution.id}:${option.id}`,
      "/marketing/solution-doses?limit=1000&sort=amount&status=active",
      "dose",
    );
  };

  const farmerCard = (
    <Card
      className={cn(
        "overflow-hidden border-slate-200 shadow-sm",
        mode === "create" && "rounded-2xl",
      )}
    >
      <CardHeader
        className={cn(
          "border-b bg-slate-50/80 pb-4",
          mode === "create" && "px-4 py-3",
        )}
      >
        <SectionHeading
          icon={
            <UserRound
              className={mode === "create" ? "h-4 w-4" : "h-5 w-5"}
            />
          }
          title="কৃষকের তথ্য"
          description="যার জন্য এই প্রেসক্রিপশন তৈরি করছেন তার তথ্য দিন।"
          compact={mode === "create"}
        />
      </CardHeader>
      <CardContent
        className={cn(
          "space-y-5 p-4 sm:p-6",
          mode === "create" && "space-y-4 p-4 sm:p-5",
        )}
      >
        <div className="space-y-2">
          <FieldLabel compact={mode === "create"}>
            কৃষককে কীভাবে সম্বোধন করবেন?
          </FieldLabel>
          <div className="grid grid-cols-2 gap-2">
            {(["MR", "MS"] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() =>
                  setForm((previous) => ({ ...previous, salutation: value }))
                }
                className={cn(
                  "rounded-xl border font-semibold transition",
                  mode === "create" ? "h-10 text-xs" : "h-12 text-sm",
                  form.salutation === value
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-slate-200 bg-white hover:bg-slate-50",
                )}
              >
                {value === "MR" ? "ভাই" : "বোন"}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <FieldLabel required compact={mode === "create"}>
              কৃষকের নাম
            </FieldLabel>
            <Input
              value={form.farmerName}
              onChange={(event) =>
                setForm((previous) => ({
                  ...previous,
                  farmerName: event.target.value,
                }))
              }
              placeholder="কৃষকের পুরো নাম"
              className={mode === "create" ? "h-10" : "h-11"}
            />
          </div>

          <div className="space-y-2">
            <FieldLabel compact={mode === "create"}>মোবাইল নম্বর</FieldLabel>
            <Input
              type="tel"
              inputMode="tel"
              value={form.farmerMobile}
              onChange={(event) =>
                setForm((previous) => ({
                  ...previous,
                  farmerMobile: event.target.value,
                  whatsappAvailable: event.target.value.trim()
                    ? previous.whatsappAvailable
                    : false,
                }))
              }
              placeholder="01XXXXXXXXX"
              className={mode === "create" ? "h-10" : "h-11"}
            />
          </div>
        </div>

        <label
          className={cn(
            "flex cursor-pointer items-center gap-3 rounded-xl border",
            mode === "create" ? "p-2.5" : "p-3",
          )}
        >
          <Checkbox
            checked={form.whatsappAvailable}
            disabled={!form.farmerMobile.trim()}
            onCheckedChange={(checked) =>
              setForm((previous) => ({
                ...previous,
                whatsappAvailable: checked === true,
              }))
            }
          />
          <MessageCircle className="h-5 w-5 text-emerald-600" />
          <span className="min-w-0 flex-1">
            <span
              className={cn(
                "block font-semibold",
                mode === "create" ? "text-xs" : "text-sm",
              )}
            >
              এই নম্বরে WhatsApp আছে
            </span>
            <span className="block text-xs text-muted-foreground">
              {form.farmerMobile.trim()
                ? "এই নম্বরে প্রেসক্রিপশন পাঠানো যাবে"
                : "আগে মোবাইল নম্বর লিখুন"}
            </span>
          </span>
        </label>

        <div className="space-y-2">
          <FieldLabel compact={mode === "create"}>
            এলাকা / টেরিটরি (ঐচ্ছিক)
          </FieldLabel>
          <OptionSelect
            value={form.territoryId}
            options={territoryOptions}
            loading={loadingInitial}
            collapsible={mode === "create"}
            placeholder="এলাকার নাম লিখে খুঁজুন..."
            onChange={(option) =>
              setForm((previous) => ({
                ...previous,
                territoryId: option.id,
                territoryName: option.label,
              }))
            }
          />
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 pb-28">
      {mode === "create" ? (
        <header className="relative overflow-hidden rounded-3xl border border-emerald-100 bg-gradient-to-br from-white via-emerald-50/80 to-white px-4 py-4 shadow-sm sm:px-6 sm:py-5">
          <div className="absolute -right-8 -top-10 h-36 w-36 rounded-full bg-emerald-100/40 blur-2xl" />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <Button
                variant="outline"
                size="icon"
                onClick={() => router.push(PRESCRIPTION_LIST_PATH)}
                aria-label="তালিকায় ফিরুন"
                className="h-9 w-9 shrink-0 rounded-xl border-white bg-white/80"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-md shadow-emerald-700/15">
                <ClipboardCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-700">
                  সহজ ডিজিটাল পরামর্শ
                </p>
                <h1 className="mt-0.5 text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                  নতুন প্রেসক্রিপশন
                </h1>
                <p className="mt-0.5 text-xs text-slate-600">
                  কৃষকের জন্য পরামর্শ তৈরি করুন—মাত্র ৩টি সহজ ধাপে।
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={resetForm}
              className="rounded-xl text-slate-600 hover:bg-white/80"
            >
              <RotateCcw className="mr-2 h-3.5 w-3.5" />
              নতুন করে শুরু
            </Button>
          </div>
        </header>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              variant="outline"
              size="icon"
              onClick={() => router.push(PRESCRIPTION_LIST_PATH)}
              aria-label="তালিকায় ফিরুন"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                প্রেসক্রিপশন সম্পাদনা
              </h1>
              <p className="text-xs text-muted-foreground">
                কৃষকের তথ্য দিন, নির্দেশনা তৈরি করুন, তারপর যাচাই করুন।
              </p>
            </div>
          </div>
        </div>
      )}

      {mode === "create" && (
        <nav
          aria-label="প্রেসক্রিপশন তৈরির ধাপ"
          className="rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm sm:p-2"
        >
          <ol className="grid grid-cols-3 gap-1.5 sm:gap-2">
            {[
              {
                step: 1 as const,
                label: "কৃষকের তথ্য",
                icon: <UserRound className="h-4 w-4" />,
              },
              {
                step: 2 as const,
                label: "ফসলের পরামর্শ",
                icon: <Wheat className="h-4 w-4" />,
              },
              {
                step: 3 as const,
                label: "যাচাই ও সংরক্ষণ",
                icon: <ClipboardCheck className="h-4 w-4" />,
              },
            ].map(({ step, label, icon }) => (
              <li key={step}>
                <button
                  type="button"
                  aria-current={createStep === step ? "step" : undefined}
                  disabled={step > createStep}
                  onClick={() => setCreateStep(step)}
                  className={cn(
                    "flex min-h-12 w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left transition sm:min-h-14 sm:gap-3 sm:px-3 sm:py-2",
                    createStep === step
                      ? "bg-emerald-50 text-emerald-800"
                      : step < createStep
                        ? "text-emerald-700 hover:bg-emerald-50/60"
                        : "cursor-not-allowed text-slate-400",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold sm:h-8 sm:w-8",
                      step < createStep
                        ? "bg-emerald-600 text-white"
                        : createStep === step
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-100 text-slate-500",
                    )}
                  >
                    {step < createStep ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <span className="flex items-center justify-center">
                        {icon}
                      </span>
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11px] font-semibold leading-4 sm:text-sm">
                      {label}
                    </span>
                    <span className="hidden text-[10px] text-slate-500 sm:block">
                      ধাপ {step} / ৩
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
      )}

      {error && (
        <div
          role="alert"
          className={cn(
            "flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 text-red-700",
            mode === "create" ? "p-2.5 text-xs" : "p-3 text-sm",
          )}
        >
          <X
            className={cn(
              "mt-0.5 shrink-0",
              mode === "create" ? "h-3.5 w-3.5" : "h-4 w-4",
            )}
          />
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError("")} aria-label="বার্তা বন্ধ করুন">
            <X className={mode === "create" ? "h-3.5 w-3.5" : "h-4 w-4"} />
          </button>
        </div>
      )}

      {(mode === "edit" || createStep === 1) && farmerCard}

      {(mode === "edit" || createStep === 2) && (
      <div
        className={cn(
          "space-y-4",
          mode === "create" &&
            "grid items-start gap-4 space-y-0 lg:grid-cols-[minmax(0,1fr)_18rem]",
        )}
      >
        {mode === "create" && (
          <details className="order-1 rounded-xl border border-emerald-100 bg-white shadow-sm lg:hidden">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700">
              <ClipboardCheck className="h-4 w-4 text-emerald-600" />
              <span className="flex-1">কৃষক কী নির্দেশনা পাবেন?</span>
              <ChevronDown className="h-4 w-4 text-slate-400" />
            </summary>
            <div className="border-t border-slate-100 px-3 py-3">
              {preview ? (
                <p className="whitespace-pre-wrap text-xs leading-6 text-slate-700">
                  {preview}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  ফসল ও ডোজ বাছাই করলে নির্দেশনাটি এখানে দেখা যাবে।
                </p>
              )}
            </div>
          </details>
        )}

      <Card
        className={cn(
          "overflow-hidden border-slate-200 shadow-sm",
          mode === "create" && "order-2 rounded-2xl",
        )}
      >
        <CardHeader
          className={cn(
            "border-b bg-slate-50/80 pb-4",
            mode === "create" && "px-4 py-3",
          )}
        >
          <SectionHeading
            icon={<Wheat className={mode === "create" ? "h-4 w-4" : "h-5 w-5"} />}
            title={
              mode === "create"
                ? "ফসলের জন্য পরামর্শ"
                : "ফসল ও চিকিৎসার নির্দেশনা"
            }
            description={
              mode === "create"
                ? "প্রতি ফসলের নিচে তার সমস্যা, পণ্য এবং ব্যবহারের নিয়ম যোগ করুন।"
                : "প্রতিটি ফসলের জন্য সমস্যা, সমাধান এবং ডোজ যোগ করুন। একাধিক ফসলও যোগ করা যাবে।"
            }
            count={form.crops.length}
            compact={mode === "create"}
          />
        </CardHeader>

        <CardContent
          className={cn(
            "space-y-5 p-4 sm:p-6",
            mode === "create" && "space-y-4 p-3 sm:p-4",
          )}
        >
          {mode === "create" && (
            <ol
              aria-label="পরামর্শ তৈরির অগ্রগতি"
              className="grid grid-cols-4 gap-1 rounded-xl bg-slate-50 p-1.5"
            >
              {[
                {
                  label: "ফসল",
                  done: form.crops.some((crop) => Boolean(crop.cropId)),
                },
                {
                  label: "সমস্যা",
                  done: form.crops.some((crop) =>
                    crop.pests.some((pest) => Boolean(pest.pestTypeId)),
                  ),
                },
                {
                  label: "পণ্য",
                  done: form.crops.some((crop) =>
                    crop.pests.some((pest) =>
                      pest.solutions.some((solution) =>
                        Boolean(solution.solutionId),
                      ),
                    ),
                  ),
                },
                {
                  label: "মাত্রা",
                  done: form.crops.some((crop) =>
                    crop.pests.some((pest) =>
                      pest.solutions.some((solution) =>
                        solution.doses.some((dose) => Boolean(dose.doseId)),
                      ),
                    ),
                  ),
                },
              ].map(({ label, done }, index) => (
                <li key={label} className="flex items-center gap-1.5 px-1 py-1">
                  <span
                    className={cn(
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                      done
                        ? "bg-emerald-600 text-white"
                        : "bg-white text-slate-500 ring-1 ring-slate-200",
                    )}
                  >
                    {done ? <Check className="h-3 w-3" /> : index + 1}
                  </span>
                  <span
                    className={cn(
                      "truncate text-[10px] font-medium",
                      done ? "text-emerald-800" : "text-slate-500",
                    )}
                  >
                    {label}
                  </span>
                </li>
              ))}
            </ol>
          )}

          {mode === "create" && (
            <p className="rounded-lg border border-emerald-100 bg-emerald-50/50 px-3 py-2 text-[11px] leading-5 text-emerald-900">
              একটি ফসল বাছুন → সেই ফসলের সমস্যা যোগ করুন → সমস্যার জন্য পণ্য
              বাছুন → পণ্যটি কীভাবে ব্যবহার করবেন তা লিখুন।
            </p>
          )}

          {!form.crops.length && (
            <div
              className={cn(
                "rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/40 text-center",
                mode === "create" ? "px-4 py-6" : "px-5 py-10",
              )}
            >
              <Wheat
                className={cn(
                  "mx-auto text-emerald-600",
                  mode === "create" ? "h-7 w-7" : "h-9 w-9",
                )}
              />
              <h3
                className={cn(
                  "font-semibold text-slate-900",
                  mode === "create" ? "mt-2 text-sm" : "mt-3",
                )}
              >
                এখনো কোনো ফসল যোগ করা হয়নি
              </h3>
              <p
                className={cn(
                  "mt-1 text-muted-foreground",
                  mode === "create" ? "text-xs" : "text-sm",
                )}
              >
                {mode === "create"
                  ? "শুরু করতে প্রথম ফসলটি বেছে নিন।"
                  : "নিচের বোতামে চাপ দিয়ে প্রথম ফসল যোগ করুন।"}
              </p>
              <Button
                className={cn(
                  "mt-4 bg-emerald-600 hover:bg-emerald-700",
                  mode === "create" && "h-9 rounded-xl px-3 text-xs",
                )}
                onClick={addCrop}
              >
                <Plus
                  className={mode === "create" ? "mr-2 h-3.5 w-3.5" : "mr-2 h-4 w-4"}
                />
                {mode === "create" ? "প্রথম ফসল বাছুন" : "প্রথম ফসল যোগ করুন"}
              </Button>
            </div>
          )}

          {form.crops.map((crop, cropIndex) => {
            const cropPestOptions =
              optionCache[`pest-list:${crop.id}:${crop.cropId}`] ||
              EMPTY_OPTION_STATE;
            const cropExpanded =
              mode === "edit" || expandedCropId === crop.id;

            return (
              <div
                key={crop.id}
                className={cn(
                  "overflow-hidden rounded-2xl border border-emerald-200",
                  mode === "create" && "shadow-sm",
                )}
              >
                <div
                  className={cn(
                    "flex flex-wrap items-center gap-2 bg-emerald-50",
                    mode === "create" ? "px-3 py-2" : "px-4 py-3",
                  )}
                >
                  <div
                    className={cn(
                      "flex items-center justify-center rounded-lg bg-emerald-600 text-white",
                      mode === "create" ? "h-7 w-7" : "h-8 w-8",
                    )}
                  >
                    <Wheat
                      className={mode === "create" ? "h-3.5 w-3.5" : "h-4 w-4"}
                    />
                  </div>
                  <div className="flex-1">
                    {mode === "create" ? (
                      <button
                        type="button"
                        aria-expanded={cropExpanded}
                        onClick={() =>
                          setExpandedCropId(
                            cropExpanded ? null : crop.id,
                          )
                        }
                        className="flex min-h-8 w-full items-center justify-between gap-2 rounded-lg text-left"
                      >
                        <span className="min-w-0">
                          <span className="block text-[10px] font-medium text-emerald-700">
                            ফসল {bnNumber(cropIndex + 1)}
                          </span>
                          <span className="block truncate text-xs font-bold text-emerald-950">
                            {crop.cropId
                              ? cropName(crop)
                              : "ফসল বাছুন"}
                          </span>
                        </span>
                        <ChevronDown
                          className={cn(
                            "h-4 w-4 shrink-0 text-emerald-700 transition",
                            cropExpanded && "rotate-180",
                          )}
                        />
                      </button>
                    ) : (
                      <p className="text-sm font-bold text-emerald-950">
                        ফসল {cropIndex + 1}
                        {crop.cropId
                          ? ` · ${cropName(crop)}`
                          : " · ফসল নির্বাচন করুন"}
                      </p>
                    )}
                  </div>
                  {cropIndex > 0 && (
                    <div className="w-full sm:w-auto">
                      <JoinControl
                        value={crop.joinWithPrevious}
                        compact={mode === "create"}
                        onChange={(value) =>
                          updateCrop(crop.id, { joinWithPrevious: value })
                        }
                      />
                    </div>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-red-600 hover:bg-red-50 hover:text-red-700"
                    onClick={() => removeCrop(crop.id)}
                    aria-label="ফসল মুছুন"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>

                {cropExpanded && (
                <div
                  className={cn(
                    "space-y-4 p-4",
                    mode === "create" && "space-y-3 p-3",
                  )}
                >
                  <div className="space-y-2">
                    <FieldLabel required compact={mode === "create"}>
                      {mode === "create"
                        ? "কোন ফসলের জন্য পরামর্শ?"
                        : "ফসল নির্বাচন করুন"}
                    </FieldLabel>
                    <OptionSelect
                      value={crop.cropId}
                      options={cropOptions}
                      loading={loadingInitial}
                      collapsible={mode === "create"}
                      placeholder={
                        mode === "create"
                          ? "ফসল বাছুন"
                          : "ফসলের নাম লিখে খুঁজুন..."
                      }
                      onChange={(option) => selectCrop(crop, option)}
                    />
                    {crop.cropId === OTHER && (
                      <OtherField
                        value={crop.cropOther}
                        onChange={(value) =>
                          updateCrop(crop.id, { cropOther: value })
                        }
                        placeholder="অন্যান্য ফসলের নাম লিখুন"
                      />
                    )}
                  </div>

                  {crop.cropId && (
                    <div
                      className={cn(
                        "space-y-3 border-l-2",
                        mode === "create"
                          ? "border-amber-300 pl-4 sm:pl-5"
                          : "border-amber-200 pl-3 sm:pl-4",
                      )}
                    >
                      {mode === "create" && (
                        <CreateTreeStepHeading
                          step={2}
                          title="এই ফসলের সমস্যা"
                          description={`${cropName(crop)} ফসলে কী সমস্যা দেখা যাচ্ছে?`}
                          count={crop.pests.length}
                          tone="amber"
                        />
                      )}
                      {crop.pests.map((pest, pestIndex) => {
                        const pestOptions =
                          optionCache[`pest:${pest.id}`] ||
                          cropPestOptions;
                        const pestExpanded =
                          mode === "edit" || expandedPestId === pest.id;
                        const pestSolutionOptions =
                          optionCache[
                            `solution-list:${pest.id}:${pest.pestTypeId}`
                          ] || EMPTY_OPTION_STATE;

                        return (
                          <div
                            key={pest.id}
                            className={cn(
                              "rounded-xl border",
                              mode === "create"
                                ? "border-amber-300 bg-amber-50/30"
                                : "border-amber-200 bg-amber-50/20",
                            )}
                          >
                            <div
                              className={cn(
                                "flex flex-wrap items-center gap-2 border-b px-3 py-2.5",
                                mode === "create"
                                  ? "border-amber-200 bg-amber-50/80"
                                  : "border-amber-100",
                              )}
                            >
                              <Bug
                                className={cn(
                                  "h-4 w-4",
                                  mode === "create"
                                    ? "text-amber-700"
                                    : "text-amber-700",
                                )}
                              />
                              {mode === "create" ? (
                                <button
                                  type="button"
                                  aria-expanded={pestExpanded}
                                  onClick={() =>
                                    setExpandedPestId(
                                      pestExpanded ? null : pest.id,
                                    )
                                  }
                                  className="flex min-h-8 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg text-left"
                                >
                                  <span className="min-w-0">
                                    <span className="block text-[10px] font-medium text-slate-500">
                                      সমস্যা {bnNumber(pestIndex + 1)}
                                    </span>
                                    <span className="block truncate text-xs font-semibold text-slate-800">
                                      {pest.pestTypeId
                                        ? pestName(pest)
                                        : "সমস্যা বাছুন"}
                                    </span>
                                  </span>
                                  <ChevronDown
                                    className={cn(
                                      "h-4 w-4 shrink-0 text-slate-500 transition",
                                      pestExpanded && "rotate-180",
                                    )}
                                  />
                                </button>
                              ) : (
                                <span className="flex-1 text-sm font-semibold">
                                  সমস্যা {pestIndex + 1}
                                  {pest.pestTypeId
                                    ? ` · ${pestName(pest)}`
                                    : ""}
                                </span>
                              )}
                              {pestIndex > 0 && (
                                <JoinControl
                                  value={pest.joinWithPrevious}
                                  compact={mode === "create"}
                                  onChange={(value) =>
                                    updatePest(crop.id, pest.id, {
                                      joinWithPrevious: value,
                                    })
                                  }
                                />
                              )}
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-red-600"
                                onClick={() => removePest(crop.id, pest.id)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>

                            {pestExpanded && (
                            <div className="space-y-3 p-3">
                              <div className="space-y-2">
                                <FieldLabel required compact={mode === "create"}>
                                  {mode === "create"
                                    ? "ফসলে কী সমস্যা দেখা যাচ্ছে?"
                                    : "পোকা বা রোগ নির্বাচন করুন"}
                                </FieldLabel>
                                <OptionSelect
                                  value={pest.pestTypeId}
                                  options={pestOptions.options}
                                  loading={pestOptions.loading}
                                  failed={pestOptions.failed}
                                  collapsible={mode === "create"}
                                  placeholder={
                                    mode === "create"
                                      ? "সমস্যা বাছুন"
                                      : "সমস্যার নাম খুঁজুন..."
                                  }
                                  onChange={(option) =>
                                    selectPest(crop, pest, option)
                                  }
                                />
                                {pest.pestTypeId === OTHER && (
                                  <OtherField
                                    value={pest.pestTypeOther}
                                    onChange={(value) =>
                                      updatePest(crop.id, pest.id, {
                                        pestTypeOther: value,
                                      })
                                    }
                                    placeholder="সমস্যার নাম লিখুন"
                                  />
                                )}
                              </div>

                              {pest.pestTypeId && (
                                <div
                                  className={cn(
                                    "space-y-3 border-l-2",
                                    mode === "create"
                                      ? "border-sky-300 pl-4"
                                      : "border-violet-200 pl-3",
                                  )}
                                >
                                  {mode === "create" && (
                                    <CreateTreeStepHeading
                                      step={3}
                                      title="এই সমস্যার জন্য কী ব্যবহার করবেন?"
                                      description={`${pestName(pest)} সমস্যার জন্য পণ্য বা পরামর্শ বাছুন।`}
                                      count={pest.solutions.length}
                                      tone="sky"
                                    />
                                  )}
                                  {pest.solutions.map(
                                    (solution, solutionIndex) => {
                                      const solutionOptions =
                                        optionCache[`solution:${solution.id}`] ||
                                        pestSolutionOptions;
                                      const solutionDoseOptions =
                                        optionCache[
                                          `dose-list:${solution.id}:${solution.solutionId}`
                                        ] || EMPTY_OPTION_STATE;
                                      const solutionExpanded =
                                        mode === "edit" ||
                                        expandedSolutionId === solution.id;

                                      return (
                                        <div
                                          key={solution.id}
                                          className={cn(
                                            "rounded-xl border bg-white",
                                            mode === "create"
                                              ? "border-sky-300 bg-sky-50/30"
                                              : "border-violet-200",
                                          )}
                                        >
                                          <div
                                            className={cn(
                                              "flex flex-wrap items-center gap-2 border-b px-3 py-2.5",
                                              mode === "create"
                                                ? "border-sky-200 bg-sky-50/80"
                                                : "border-violet-100",
                                            )}
                                          >
                                            <FlaskConical
                                              className={cn(
                                                "h-4 w-4",
                                                mode === "create"
                                                  ? "text-sky-700"
                                                  : "text-violet-700",
                                              )}
                                            />
                                            {mode === "create" ? (
                                              <button
                                                type="button"
                                                aria-expanded={solutionExpanded}
                                                onClick={() =>
                                                  setExpandedSolutionId(
                                                    solutionExpanded
                                                      ? null
                                                      : solution.id,
                                                  )
                                                }
                                                className="flex min-h-8 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg text-left"
                                              >
                                                <span className="min-w-0">
                                                  <span className="block text-[10px] font-medium text-slate-500">
                                                    পণ্য {bnNumber(solutionIndex + 1)}
                                                  </span>
                                                  <span className="block truncate text-xs font-semibold text-slate-800">
                                                    {solution.solutionId
                                                      ? solutionName(solution)
                                                      : "পণ্য বা পরামর্শ বাছুন"}
                                                  </span>
                                                </span>
                                                <ChevronDown
                                                  className={cn(
                                                    "h-4 w-4 shrink-0 text-slate-500 transition",
                                                    solutionExpanded &&
                                                      "rotate-180",
                                                  )}
                                                />
                                              </button>
                                            ) : (
                                              <span className="flex-1 text-sm font-semibold">
                                                সমাধান {solutionIndex + 1}
                                                {solution.solutionId
                                                  ? ` · ${solutionName(solution)}`
                                                  : ""}
                                              </span>
                                            )}
                                            {solutionIndex > 0 && (
                                              <JoinControl
                                                value={solution.joinWithPrevious}
                                                compact={mode === "create"}
                                                onChange={(value) =>
                                                  updateSolution(
                                                    crop.id,
                                                    pest.id,
                                                    solution.id,
                                                    { joinWithPrevious: value },
                                                  )
                                                }
                                              />
                                            )}
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              size="icon"
                                              className="h-7 w-7 text-red-600"
                                              onClick={() =>
                                                removeSolution(
                                                  crop.id,
                                                  pest.id,
                                                  solution.id,
                                                )
                                              }
                                            >
                                              <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                          </div>

                                          {solutionExpanded && (
                                          <div className="space-y-3 p-3">
                                            <div className="space-y-2">
                                              <FieldLabel required compact={mode === "create"}>
                                                {mode === "create"
                                                  ? "কী ব্যবহার করবেন?"
                                                  : "সমাধান নির্বাচন করুন"}
                                              </FieldLabel>
                                              <OptionSelect
                                                value={solution.solutionId}
                                                options={solutionOptions.options}
                                                loading={solutionOptions.loading}
                                                failed={solutionOptions.failed}
                                                collapsible={mode === "create"}
                                                placeholder={
                                                  mode === "create"
                                                    ? "পণ্য বা পরামর্শ বাছুন"
                                                    : "সমাধানের নাম খুঁজুন..."
                                                }
                                                onChange={(option) =>
                                                  selectSolution(
                                                    crop,
                                                    pest,
                                                    solution,
                                                    option,
                                                  )
                                                }
                                              />
                                              {solution.solutionId ===
                                                OTHER && (
                                                <OtherField
                                                  value={solution.solutionOther}
                                                  onChange={(value) =>
                                                    updateSolution(
                                                      crop.id,
                                                      pest.id,
                                                      solution.id,
                                                      { solutionOther: value },
                                                    )
                                                  }
                                                  placeholder="সমাধানের নাম লিখুন"
                                                />
                                              )}
                                            </div>

                                            {solution.solutionId && (
                                              <div
                                                className={cn(
                                                  "space-y-3 border-l-2",
                                                  mode === "create"
                                                    ? "border-violet-300 pl-4"
                                                    : "border-sky-200 pl-3",
                                                )}
                                              >
                                                {mode === "create" && (
                                                  <CreateTreeStepHeading
                                                    step={4}
                                                    title="ব্যবহারের নিয়ম"
                                                    description={`${solutionName(solution)} কীভাবে ব্যবহার করবেন?`}
                                                    count={solution.doses.length}
                                                    tone="violet"
                                                  />
                                                )}
                                                {solution.doses.map(
                                                  (dose, doseIndex) => {
                                                    const doseOptions =
                                                      optionCache[
                                                        `dose:${dose.id}`
                                                      ] ||
                                                      solutionDoseOptions;
                                                    const doseExpanded =
                                                      mode === "edit" ||
                                                      expandedDoseId === dose.id;

                                                    return (
                                                      <div
                                                        key={dose.id}
                                                        className={cn(
                                                          "rounded-xl border p-3",
                                                          mode === "create"
                                                            ? "border-violet-300 bg-violet-50/50"
                                                            : "border-sky-200 bg-sky-50/30",
                                                        )}
                                                      >
                                                        <div className="mb-3 flex flex-wrap items-center gap-2">
                                                          <Droplets
                                                            className={cn(
                                                              "h-4 w-4",
                                                              mode === "create"
                                                                ? "text-violet-700"
                                                                : "text-sky-700",
                                                            )}
                                                          />
                                                          {mode === "create" ? (
                                                            <button
                                                              type="button"
                                                              aria-expanded={doseExpanded}
                                                              onClick={() =>
                                                                setExpandedDoseId(
                                                                  doseExpanded
                                                                    ? null
                                                                    : dose.id,
                                                                )
                                                              }
                                                              className="flex min-h-8 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg text-left"
                                                            >
                                                              <span className="min-w-0">
                                                                <span className="block text-[10px] font-medium text-slate-500">
                                                                  নিয়ম {bnNumber(doseIndex + 1)}
                                                                </span>
                                                                <span className="block truncate text-xs font-semibold text-slate-800">
                                                                  {dose.doseId
                                                                    ? `${doseName(dose)} · ${dose.unit}`
                                                                    : "পরিমাণ ও সময় বাছুন"}
                                                                </span>
                                                              </span>
                                                              <ChevronDown
                                                                className={cn(
                                                                  "h-4 w-4 shrink-0 text-slate-500 transition",
                                                                  doseExpanded &&
                                                                    "rotate-180",
                                                                )}
                                                              />
                                                            </button>
                                                          ) : (
                                                            <span className="flex-1 text-sm font-semibold">
                                                              ডোজ {doseIndex + 1}
                                                            </span>
                                                          )}
                                                          {doseIndex > 0 && (
                                                            <JoinControl
                                                              value={
                                                                dose.joinWithPrevious
                                                              }
                                                              compact={mode === "create"}
                                                              onChange={(value) =>
                                                                updateDose(
                                                                  crop.id,
                                                                  pest.id,
                                                                  solution.id,
                                                                  dose.id,
                                                                  {
                                                                    joinWithPrevious:
                                                                      value,
                                                                  },
                                                                )
                                                              }
                                                            />
                                                          )}
                                                          <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            className="h-7 w-7 text-red-600"
                                                            onClick={() =>
                                                              removeDose(
                                                                crop.id,
                                                                pest.id,
                                                                solution.id,
                                                                dose.id,
                                                              )
                                                            }
                                                          >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                          </Button>
                                                        </div>

                                                        {doseExpanded && (
                                                        <div className="space-y-3">
                                                          <div className="space-y-2">
                                                            <FieldLabel required compact={mode === "create"}>
                                                              {mode === "create"
                                                                ? "কতটুকু ব্যবহার করবেন?"
                                                                : "ডোজ নির্বাচন করুন"}
                                                            </FieldLabel>
                                                            <OptionSelect
                                                              value={dose.doseId}
                                                              options={
                                                                doseOptions.options
                                                              }
                                                              loading={
                                                                doseOptions.loading
                                                              }
                                                              failed={
                                                                doseOptions.failed
                                                              }
                                                              collapsible={mode === "create"}
                                                              placeholder={
                                                                mode === "create"
                                                                  ? "ডোজ বাছুন"
                                                                  : "ডোজ খুঁজুন..."
                                                              }
                                                              onChange={(
                                                                option,
                                                              ) => {
                                                                const masterFrequency =
                                                                  String(
                                                                    option.raw
                                                                      ?.frequency ||
                                                                      "",
                                                                  );
                                                                const masterDuration =
                                                                  String(
                                                                    option.raw
                                                                      ?.duration ||
                                                                      "",
                                                                  );
                                                                const isOther =
                                                                  option.id ===
                                                                  OTHER;
                                                                const knownFrequency =
                                                                  FREQUENCY_OPTIONS.includes(
                                                                    masterFrequency,
                                                                  );
                                                                const knownDuration =
                                                                  DURATION_OPTIONS.includes(
                                                                    masterDuration,
                                                                  );

                                                                updateDose(
                                                                  crop.id,
                                                                  pest.id,
                                                                  solution.id,
                                                                  dose.id,
                                                                  {
                                                                    doseId:
                                                                      option.id,
                                                                    doseName:
                                                                      isOther
                                                                        ? ""
                                                                        : bnNumber(
                                                                            option.raw
                                                                              ?.amount ??
                                                                              option.label,
                                                                          ),
                                                                    doseOther: "",
                                                                    unit: isOther
                                                                      ? UNIT_OPTIONS[0]
                                                                          .value
                                                                      : option.raw
                                                                          ?.unit ||
                                                                        UNIT_OPTIONS[0]
                                                                          .value,
                                                                    frequency: isOther
                                                                      ? ""
                                                                      : knownFrequency
                                                                        ? masterFrequency
                                                                        : masterFrequency
                                                                          ? OTHER
                                                                          : "",
                                                                    frequencyOther:
                                                                      isOther ||
                                                                      knownFrequency
                                                                        ? ""
                                                                        : masterFrequency,
                                                                    duration: isOther
                                                                      ? ""
                                                                      : knownDuration
                                                                        ? masterDuration
                                                                        : masterDuration
                                                                          ? OTHER
                                                                          : "",
                                                                    durationOther:
                                                                      isOther ||
                                                                      knownDuration
                                                                        ? ""
                                                                        : masterDuration,
                                                                  },
                                                                );
                                                              }}
                                                            />
                                                            {dose.doseId ===
                                                              OTHER && (
                                                              <OtherField
                                                                value={
                                                                  dose.doseOther
                                                                }
                                                                onChange={(
                                                                  value,
                                                                ) =>
                                                                  updateDose(
                                                                    crop.id,
                                                                    pest.id,
                                                                    solution.id,
                                                                    dose.id,
                                                                    {
                                                                      doseOther:
                                                                        value,
                                                                    },
                                                                  )
                                                                }
                                                                placeholder="ডোজের পরিমাণ লিখুন"
                                                              />
                                                            )}
                                                          </div>

                                                          <div className="grid gap-3 sm:grid-cols-2">
                                                            <div className="space-y-2">
                                                              <FieldLabel compact={mode === "create"}>
                                                                পরিমাপের একক
                                                              </FieldLabel>
                                                              <select
                                                                value={dose.unit}
                                                                onChange={(
                                                                  event,
                                                                ) =>
                                                                  updateDose(
                                                                    crop.id,
                                                                    pest.id,
                                                                    solution.id,
                                                                    dose.id,
                                                                    {
                                                                      unit: event
                                                                        .target
                                                                        .value,
                                                                    },
                                                                  )
                                                                }
                                                                className={cn(
                                                                  "h-10 w-full rounded-md border border-input bg-background px-3",
                                                                  mode === "create" ? "text-xs" : "text-sm",
                                                                )}
                                                              >
                                                                {UNIT_OPTIONS.map(
                                                                  (unit) => (
                                                                    <option
                                                                      key={
                                                                        unit.value
                                                                      }
                                                                      value={
                                                                        unit.value
                                                                      }
                                                                    >
                                                                      {unit.label}
                                                                    </option>
                                                                  ),
                                                                )}
                                                              </select>
                                                            </div>

                                                            <div className="space-y-2">
                                                              <FieldLabel compact={mode === "create"}>
                                                                কত লিটার পানিতে?
                                                              </FieldLabel>
                                                              <Input
                                                                inputMode="decimal"
                                                                value={
                                                                  dose.waterAmount
                                                                }
                                                                onChange={(
                                                                  event,
                                                                ) =>
                                                                  updateDose(
                                                                    crop.id,
                                                                    pest.id,
                                                                    solution.id,
                                                                    dose.id,
                                                                    {
                                                                      waterAmount:
                                                                        event
                                                                          .target
                                                                          .value,
                                                                    },
                                                                  )
                                                                }
                                                                placeholder="যেমন: ১০"
                                                                className="h-10"
                                                              />
                                                            </div>
                                                          </div>

                                                          <div className="space-y-2">
                                                            <FieldLabel required compact={mode === "create"}>
                                                              কখন ব্যবহার করবেন?
                                                            </FieldLabel>
                                                            {mode === "create" ? (
                                                              <select
                                                                value={dose.frequency}
                                                                onChange={(event) =>
                                                                  updateDose(
                                                                    crop.id,
                                                                    pest.id,
                                                                    solution.id,
                                                                    dose.id,
                                                                    {
                                                                      frequency: event.target.value,
                                                                      frequencyOther: "",
                                                                    },
                                                                  )
                                                                }
                                                                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10"
                                                              >
                                                                <option value="" disabled>
                                                                  ব্যবহারের সময় বাছুন
                                                                </option>
                                                                {FREQUENCY_OPTIONS.map((value) => (
                                                                  <option key={value} value={value}>
                                                                    {value}
                                                                  </option>
                                                                ))}
                                                                <option value={OTHER}>অন্যান্য</option>
                                                              </select>
                                                            ) : (
                                                              <div className="flex flex-wrap gap-1.5">
                                                                {[
                                                                  ...FREQUENCY_OPTIONS,
                                                                  OTHER,
                                                                ].map((value) => (
                                                                  <button
                                                                    key={value}
                                                                    type="button"
                                                                    onClick={() =>
                                                                      updateDose(
                                                                        crop.id,
                                                                        pest.id,
                                                                        solution.id,
                                                                        dose.id,
                                                                        {
                                                                          frequency: value,
                                                                          frequencyOther: "",
                                                                        },
                                                                      )
                                                                    }
                                                                    className={cn(
                                                                      "rounded-lg border px-3 py-2 text-xs font-medium",
                                                                      dose.frequency ===
                                                                        value
                                                                        ? "border-emerald-600 bg-emerald-600 text-white"
                                                                        : "border-slate-200 bg-white hover:bg-slate-50",
                                                                    )}
                                                                  >
                                                                    {value === OTHER
                                                                      ? "অন্যান্য"
                                                                      : value}
                                                                  </button>
                                                                ))}
                                                              </div>
                                                            )}
                                                            {dose.frequency ===
                                                              OTHER && (
                                                              <OtherField
                                                                value={
                                                                  dose.frequencyOther
                                                                }
                                                                onChange={(
                                                                  value,
                                                                ) =>
                                                                  updateDose(
                                                                    crop.id,
                                                                    pest.id,
                                                                    solution.id,
                                                                    dose.id,
                                                                    {
                                                                      frequencyOther:
                                                                        value,
                                                                    },
                                                                  )
                                                                }
                                                                placeholder="ব্যবহারের সময় লিখুন"
                                                              />
                                                            )}
                                                          </div>

                                                          <div className="space-y-2">
                                                            <FieldLabel required compact={mode === "create"}>
                                                              কতদিন ব্যবহার করবেন?
                                                            </FieldLabel>
                                                            {mode === "create" ? (
                                                              <select
                                                                value={dose.duration}
                                                                onChange={(event) =>
                                                                  updateDose(
                                                                    crop.id,
                                                                    pest.id,
                                                                    solution.id,
                                                                    dose.id,
                                                                    {
                                                                      duration: event.target.value,
                                                                      durationOther: "",
                                                                    },
                                                                  )
                                                                }
                                                                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10"
                                                              >
                                                                <option value="" disabled>
                                                                  ব্যবহারের সময়কাল বাছুন
                                                                </option>
                                                                {DURATION_OPTIONS.map((value) => (
                                                                  <option key={value} value={value}>
                                                                    {value}
                                                                  </option>
                                                                ))}
                                                                <option value={OTHER}>অন্যান্য</option>
                                                              </select>
                                                            ) : (
                                                              <div className="flex flex-wrap gap-1.5">
                                                                {[
                                                                  ...DURATION_OPTIONS,
                                                                  OTHER,
                                                                ].map((value) => (
                                                                  <button
                                                                    key={value}
                                                                    type="button"
                                                                    onClick={() =>
                                                                      updateDose(
                                                                        crop.id,
                                                                        pest.id,
                                                                        solution.id,
                                                                        dose.id,
                                                                        {
                                                                          duration: value,
                                                                          durationOther: "",
                                                                        },
                                                                      )
                                                                    }
                                                                    className={cn(
                                                                      "rounded-lg border px-3 py-2 text-xs font-medium",
                                                                      dose.duration ===
                                                                        value
                                                                        ? "border-emerald-600 bg-emerald-600 text-white"
                                                                        : "border-slate-200 bg-white hover:bg-slate-50",
                                                                    )}
                                                                  >
                                                                    {value === OTHER
                                                                      ? "অন্যান্য"
                                                                      : value}
                                                                  </button>
                                                                ))}
                                                              </div>
                                                            )}
                                                            {dose.duration ===
                                                              OTHER && (
                                                              <OtherField
                                                                value={
                                                                  dose.durationOther
                                                                }
                                                                onChange={(
                                                                  value,
                                                                ) =>
                                                                  updateDose(
                                                                    crop.id,
                                                                    pest.id,
                                                                    solution.id,
                                                                    dose.id,
                                                                    {
                                                                      durationOther:
                                                                        value,
                                                                    },
                                                                  )
                                                                }
                                                                placeholder="যেমন: ১২ দিন"
                                                              />
                                                            )}
                                                          </div>
                                                        </div>
                                                        )}
                                                      </div>
                                                    );
                                                  },
                                                )}

                                                <Button
                                                  type="button"
                                                  variant="outline"
                                                  size="sm"
                                                  className={cn(
                                                    "w-full border-dashed",
                                                    mode === "create"
                                                      ? "border-violet-300 text-violet-800 hover:bg-violet-50"
                                                      : "border-sky-300 text-sky-800",
                                                  )}
                                                  onClick={() =>
                                                    addDose(crop, pest, solution)
                                                  }
                                                >
                                                  <Plus
                                                    className={
                                                      mode === "create"
                                                        ? "mr-2 h-3.5 w-3.5"
                                                        : "mr-2 h-4 w-4"
                                                    }
                                                  />
                                                  {mode === "create" &&
                                                  !solution.doses.length
                                                    ? "ব্যবহারের নিয়ম যোগ করুন"
                                                    : mode === "create"
                                                      ? "আরেকটি ব্যবহারের নিয়ম যোগ করুন"
                                                      : "আরেকটি ডোজ যোগ করুন"}
                                                </Button>
                                              </div>
                                            )}
                                          </div>
                                          )}
                                        </div>
                                      );
                                    },
                                  )}

                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className={cn(
                                      "w-full border-dashed",
                                      mode === "create"
                                        ? "border-sky-300 text-sky-800 hover:bg-sky-50"
                                        : "border-violet-300 text-violet-800",
                                    )}
                                    onClick={() => addSolution(crop, pest)}
                                  >
                                    <Plus
                                      className={
                                        mode === "create"
                                          ? "mr-2 h-3.5 w-3.5"
                                          : "mr-2 h-4 w-4"
                                      }
                                    />
                                    {mode === "create" && !pest.solutions.length
                                      ? "এই সমস্যার জন্য পণ্য যোগ করুন"
                                      : mode === "create"
                                        ? "আরেকটি পণ্য যোগ করুন"
                                        : "আরেকটি সমাধান যোগ করুন"}
                                  </Button>
                                </div>
                              )}
                            </div>
                            )}
                          </div>
                        );
                      })}

                      <Button
                        type="button"
                        variant="outline"
                        className={cn(
                          "w-full border-dashed",
                          mode === "create"
                            ? "border-amber-300 text-amber-800 hover:bg-amber-50"
                            : "border-amber-300 text-amber-800",
                        )}
                        onClick={() => addPest(crop)}
                      >
                        <Plus
                          className={
                            mode === "create"
                              ? "mr-2 h-3.5 w-3.5"
                              : "mr-2 h-4 w-4"
                          }
                        />
                        {mode === "create" && !crop.pests.length
                          ? "এই ফসলের সমস্যা যোগ করুন"
                          : "আরেকটি সমস্যা যোগ করুন"}
                      </Button>
                    </div>
                  )}
                </div>
                )}
              </div>
            );
          })}

          {!!form.crops.length && (
            <Button
              type="button"
              variant="outline"
              className={cn(
                "w-full border-dashed border-emerald-300 text-emerald-800",
                mode === "create" ? "py-4 text-xs" : "py-6",
              )}
              onClick={addCrop}
            >
              <Plus className="mr-2 h-4 w-4" />
              {form.crops.length ? "আরেকটি ফসল যোগ করুন" : "ফসল যোগ করুন"}
            </Button>
          )}
        </CardContent>
      </Card>
        {mode === "create" && (
          <aside className="hidden lg:sticky lg:top-4 lg:order-3 lg:block lg:self-start">
            <Card className="overflow-hidden rounded-2xl border-emerald-100 shadow-sm">
              <CardHeader className="border-b border-emerald-100 bg-gradient-to-r from-emerald-50 to-white px-4 py-3">
                <CardTitle className="flex items-center gap-2 text-sm text-emerald-950">
                  <ClipboardCheck className="h-4 w-4 text-emerald-600" />
                  কৃষকের বার্তার প্রিভিউ
                </CardTitle>
                <p className="text-[11px] leading-5 text-slate-500">
                  আপনার দেওয়া তথ্য অনুযায়ী বার্তাটি তৈরি হচ্ছে।
                </p>
              </CardHeader>
              <CardContent className="space-y-3 p-4">
                {preview ? (
                  <p className="whitespace-pre-wrap text-xs leading-6 text-slate-700">
                    {preview}
                  </p>
                ) : (
                  <p className="text-xs leading-5 text-slate-500">
                    ফসল ও ডোজ বাছাই করলে বার্তাটি এখানে দেখা যাবে।
                  </p>
                )}
                <div className="flex items-center gap-2 border-t border-slate-100 pt-3 text-[10px] text-slate-500">
                  <UserRound className="h-3.5 w-3.5 text-emerald-600" />
                  {form.farmerName.trim() || "কৃষকের নাম"}
                  <span className="ml-auto">
                    {form.crops.length}টি ফসল
                  </span>
                </div>
              </CardContent>
            </Card>
          </aside>
        )}
      </div>
      )}

      {mode === "create" && createStep === 3 && (
        <Card className="overflow-hidden rounded-2xl border-slate-200 shadow-sm">
          <CardHeader className="border-b bg-slate-50/80 px-4 py-3">
            <SectionHeading
              icon={<UserRound className="h-4 w-4" />}
              title="কৃষকের তথ্য"
              description="সংরক্ষণের আগে তথ্যগুলো মিলিয়ে নিন।"
              compact
            />
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="space-y-1 text-xs">
              <p className="font-semibold text-slate-900">
                {form.salutation === "MS" ? "বোন" : "ভাই"} {form.farmerName}
              </p>
              {form.farmerMobile && (
                <p className="text-muted-foreground">{form.farmerMobile}</p>
              )}
              {form.territoryName && (
                <p className="flex items-center gap-1 text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" />
                  {form.territoryName}
                </p>
              )}
              {form.whatsappAvailable && (
                <Badge variant="secondary">
                  <MessageCircle className="mr-1 h-3 w-3" />
                  WhatsApp
                </Badge>
              )}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 rounded-xl text-xs"
              onClick={() => setCreateStep(1)}
            >
              তথ্য সম্পাদনা
            </Button>
          </CardContent>
        </Card>
      )}

      {(mode === "edit" || createStep === 3) && (
      <Card
        className={cn(
          "overflow-hidden border-emerald-200",
          mode === "create" && "rounded-2xl shadow-sm",
        )}
      >
        <CardHeader
          className={cn(
            "border-b bg-emerald-50/70 pb-3",
            mode === "create" && "px-4 py-3",
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle
              className={cn(
                "flex items-center gap-2 text-emerald-950",
                mode === "create" ? "text-sm" : "text-base",
              )}
            >
              <ClipboardCheck
                className={mode === "create" ? "h-4 w-4" : "h-5 w-5"}
              />
              কৃষককে পাঠানোর নির্দেশনা
            </CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={mode === "create" ? "h-8 text-xs" : undefined}
              disabled={!preview}
              onClick={copyPreview}
            >
              {copied ? (
                <Check className="mr-2 h-4 w-4" />
              ) : (
                <Copy className="mr-2 h-4 w-4" />
              )}
              {copied ? "কপি হয়েছে" : "কপি করুন"}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            সংরক্ষণের আগে তৈরি হওয়া নির্দেশনাটি দেখে নিন।
          </p>
        </CardHeader>
        <CardContent className={mode === "create" ? "p-4" : "p-4 sm:p-5"}>
          {preview ? (
            <p
              className={cn(
                "whitespace-pre-wrap text-slate-800",
                mode === "create"
                  ? "text-xs leading-6"
                  : "text-sm leading-8",
              )}
            >
              {preview}
            </p>
          ) : (
            <p className={mode === "create" ? "text-xs text-muted-foreground" : "text-sm text-muted-foreground"}>
              ফসল, সমস্যা, সমাধান এবং ডোজ যোগ করলে এখানে নির্দেশনা দেখা যাবে।
            </p>
          )}
          {mode === "edit" && (
            <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs leading-6 text-muted-foreground">
              <strong>এবং:</strong> সবগুলো প্রযোজ্য।{" "}
              <strong>অথবা:</strong> বিকল্প।{" "}
              <strong>যেকোনো একটি:</strong> তালিকা থেকে একটি বেছে নিতে হবে।
            </div>
          )}
        </CardContent>
      </Card>
      )}

      {(mode === "edit" || createStep === 3) && validationError && (
        <p
          className={cn(
            "rounded-xl border border-amber-200 bg-amber-50 text-amber-800",
            mode === "create" ? "p-2.5 text-xs" : "p-3 text-sm",
          )}
        >
          সংরক্ষণের আগে: {validationError}
        </p>
      )}

      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-white/95 p-3 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] backdrop-blur">
        {mode === "edit" ? (
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <div className="hidden text-xs text-muted-foreground sm:block">
              {form.crops.length}টি ফসল · {validationError ? "তথ্য অসম্পূর্ণ" : "সংরক্ষণের জন্য প্রস্তুত"}
            </div>
            <Button
              className="ml-auto h-11 w-full bg-emerald-600 px-6 hover:bg-emerald-700 sm:w-auto"
              disabled={saving || Boolean(validationError)}
              onClick={() => {
                setError("");
                setConfirmOpen(true);
              }}
            >
              <Save className="mr-2 h-4 w-4" />
              পরিবর্তন সংরক্ষণ করুন
            </Button>
          </div>
        ) : (
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            {createStep > 1 ? (
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-xl px-3 text-xs sm:h-11 sm:px-4 sm:text-sm"
                onClick={() =>
                  setCreateStep(createStep === 3 ? 2 : 1)
                }
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                পেছনে
              </Button>
            ) : (
              <span className="hidden text-xs text-muted-foreground sm:block">
                * চিহ্নিত তথ্যগুলো দিতে হবে
              </span>
            )}
            {createStep === 1 ? (
              <Button
                type="button"
                className="ml-auto h-10 w-full rounded-xl bg-emerald-600 px-4 text-xs hover:bg-emerald-700 sm:h-11 sm:w-auto sm:px-6 sm:text-sm"
                onClick={continueFromFarmer}
              >
                চিকিৎসার নির্দেশনা
                <ArrowLeft className="ml-2 h-4 w-4 rotate-180" />
              </Button>
            ) : createStep === 2 ? (
              <Button
                type="button"
                className="ml-auto h-10 w-full rounded-xl bg-emerald-600 px-4 text-xs hover:bg-emerald-700 sm:h-11 sm:w-auto sm:px-6 sm:text-sm"
                onClick={continueToReview}
              >
                যাচাই করুন
                <ArrowLeft className="ml-2 h-4 w-4 rotate-180" />
              </Button>
            ) : (
              <Button
                type="button"
                className="ml-auto h-10 w-full rounded-xl bg-emerald-600 px-4 text-xs hover:bg-emerald-700 sm:h-11 sm:w-auto sm:px-6 sm:text-sm"
                disabled={saving || Boolean(validationError)}
                onClick={() => {
                  setError("");
                  setConfirmOpen(true);
                }}
              >
                <Save className="mr-2 h-4 w-4" />
                প্রেসক্রিপশন তৈরি করুন
              </Button>
            )}
          </div>
        )}
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>প্রেসক্রিপশন সংরক্ষণ করবেন?</DialogTitle>
            <DialogDescription>
              সংরক্ষণের আগে কৃষকের তথ্য ও নির্দেশনাটি আরেকবার দেখে নিন।
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[55vh] space-y-3 overflow-y-auto">
            <div className="rounded-xl bg-slate-50 p-3 text-sm">
              <p className="font-semibold">
                {form.salutation === "MS" ? "বোন" : "ভাই"} {form.farmerName}
              </p>
              {form.farmerMobile && (
                <p className="mt-1 text-muted-foreground">
                  {form.farmerMobile}
                </p>
              )}
              {form.territoryName && (
                <p className="mt-1 flex items-center gap-1 text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" />
                  {form.territoryName}
                </p>
              )}
              {form.whatsappAvailable && (
                <Badge variant="secondary" className="mt-2">
                  <MessageCircle className="mr-1 h-3 w-3" />
                  WhatsApp
                </Badge>
              )}
            </div>
            <div className="rounded-xl bg-emerald-50 p-4 text-sm leading-8">
              {preview}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setConfirmOpen(false)}
            >
              ফিরে যান
            </Button>
            <Button
              type="button"
              className="bg-emerald-600 hover:bg-emerald-700"
              disabled={saving}
              onClick={save}
            >
              {saving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              {saving ? "সংরক্ষণ হচ্ছে..." : "হ্যাঁ, সংরক্ষণ করুন"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}