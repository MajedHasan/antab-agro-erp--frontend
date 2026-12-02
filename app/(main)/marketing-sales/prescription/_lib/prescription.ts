/**
 * Prescription module — shared types & helpers.
 * Scope: Marketing & Sales Admin → Prescription ONLY.
 *
 * Structure:
 *   crops[] → pests[] → solutions[] → doses[]
 * Every level supports AND / OR / ANY joins with the previous sibling.
 */

export type JoinType = "AND" | "OR" | "ANY";
export type Salutation = "MR" | "MS";

export type Option = {
  id: string;
  label: string;
  raw?: any;
};

export type DoseRow = {
  id: string;
  doseId: string;
  doseName: string;
  doseOther: string;
  unit: string;
  waterAmount: string;
  frequency: string;
  frequencyOther: string;
  duration: string;
  durationOther: string;
  joinWithPrevious: JoinType;
};

export type SolutionRow = {
  id: string;
  solutionId: string;
  solutionName: string;
  solutionOther: string;
  joinWithPrevious: JoinType;
  doses: DoseRow[];
  doseOptions: Option[];
  loadingDoses: boolean;
};

export type PestRow = {
  id: string;
  pestTypeId: string;
  pestTypeName: string;
  pestTypeOther: string;
  joinWithPrevious: JoinType;
  solutions: SolutionRow[];
  solutionOptions: Option[];
  loadingSolutions: boolean;
};

export type CropRow = {
  id: string;
  cropId: string;
  cropName: string;
  cropOther: string;
  joinWithPrevious: JoinType;
  pests: PestRow[];
  pestOptions: Option[];
  loadingPests: boolean;
};

export type PrescriptionForm = {
  salutation: Salutation;
  farmerName: string;
  farmerMobile: string;
  whatsappAvailable: boolean;
  territoryId: string;
  territoryName: string;
  crops: CropRow[];
};

export const OTHER = "__OTHER__";
export const PRESCRIPTION_LIST_PATH = "/marketing-sales/prescription";
export const PRESCRIPTION_API = "/prescriptions";

export const UNIT_OPTIONS = [
  { value: "ml/L", label: "মিলি/লিটার" },
  { value: "g/L", label: "গ্রাম/লিটার" },
  { value: "ml", label: "মিলি" },
  { value: "g", label: "গ্রাম" },
];

export const FREQUENCY_OPTIONS = [
  "প্রতিদিন সকালে",
  "প্রতিদিন",
  "সকালে",
  "বিকেলে",
  "প্রতি ৩ দিন পরপর",
  "প্রতি ৭ দিন পরপর",
];

export const DURATION_OPTIONS = ["৩ দিন", "৫ দিন", "৭ দিন", "১০ দিন", "১৫ দিন"];

/* -------------------------------------------------------------------------- */
/* Small utilities                                                             */
/* -------------------------------------------------------------------------- */

export const makeId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const BN_DIGITS: Record<string, string> = {
  "0": "০",
  "1": "১",
  "2": "২",
  "3": "৩",
  "4": "৪",
  "5": "৫",
  "6": "৬",
  "7": "৭",
  "8": "৮",
  "9": "৯",
};

export const bnNumber = (value: string | number) =>
  String(value).replace(/[0-9]/g, (n) => BN_DIGITS[n]);

export const enNumber = (value: string) => {
  const map: Record<string, string> = {
    "০": "0",
    "১": "1",
    "২": "2",
    "৩": "3",
    "৪": "4",
    "৫": "5",
    "৬": "6",
    "৭": "7",
    "৮": "8",
    "৯": "9",
  };
  return String(value).replace(/[০-৯]/g, (n) => map[n]);
};

export const joinLabel = (value: JoinType) =>
  value === "AND" ? "এবং" : value === "OR" ? "অথবা" : "যেকোনো একটি";

/** Word used inside the generated prescription sentence. */
export const joinSentence = (value: JoinType) =>
  value === "AND" ? "এবং" : "অথবা";

/** ANY is rendered as an alternative in the sentence; the UI explains “pick one”. */

export function extractArray(response: any): any[] {
  const body = response?.data;
  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.data)) return body.data;
  if (Array.isArray(body?.items)) return body.items;
  if (Array.isArray(body?.results)) return body.results;
  if (Array.isArray(body?.docs)) return body.docs;
  return [];
}

function optionLabel(item: any, fields: string[]) {
  if (typeof item === "string") return item;
  for (const field of fields) {
    const value = field.split(".").reduce((acc, key) => acc?.[key], item);
    if (value !== undefined && value !== null && String(value).trim()) {
      return String(value);
    }
  }
  return "";
}

export function normalizeOptions(
  items: any[],
  type: "crop" | "pest" | "solution" | "dose" | "territory",
): Option[] {
  const seen = new Set<string>();
  const output: Option[] = [];

  const fieldsByType: Record<string, string[]> = {
    crop: ["cropName", "name", "title", "label", "crop"],
    pest: ["pestTypeName", "name", "title", "label", "pestName", "pestType"],
    solution: ["solutionName", "name", "title", "label", "solution"],
    dose: ["doseName", "name", "title", "label", "dose", "doseValue", "value"],
    territory: ["territoryName", "name", "title", "label", "territory"],
  };

  for (const item of items) {
    if (typeof item === "string") {
      const label = item.trim();
      if (!label || seen.has(label)) continue;
      seen.add(label);
      output.push({ id: label, label });
      continue;
    }

    const nestedKey = type === "pest" ? "pestType" : type;
    const nested =
      item?.[nestedKey] && typeof item[nestedKey] === "object"
        ? item[nestedKey]
        : null;
    const source = nested || item;

    let id =
      source?._id || source?.id || item?.[`${type}Id`] || item?.id || item?._id;
    if (!id) continue;
    id = String(id);
    if (seen.has(id)) continue;

    const label =
      optionLabel(source, fieldsByType[type]) ||
      optionLabel(item, fieldsByType[type]);
    if (!label.trim()) continue;
    if (label.trim().toLowerCase() === "other" || label.trim() === "অন্যান্য")
      continue;

    seen.add(id);
    output.push({ id, label: label.trim(), raw: item });
  }

  return output;
}

export const withOther = (options: Option[]): Option[] => [
  ...options,
  { id: OTHER, label: "অন্যান্য" },
];

/* -------------------------------------------------------------------------- */
/* Row factories                                                               */
/* -------------------------------------------------------------------------- */

export const emptyDose = (): DoseRow => ({
  id: makeId(),
  doseId: "",
  doseName: "",
  doseOther: "",
  unit: "ml/L",
  waterAmount: "",
  frequency: "",
  frequencyOther: "",
  duration: "",
  durationOther: "",
  joinWithPrevious: "AND",
});

export const emptySolution = (): SolutionRow => ({
  id: makeId(),
  solutionId: "",
  solutionName: "",
  solutionOther: "",
  joinWithPrevious: "AND",
  doses: [],
  doseOptions: [],
  loadingDoses: false,
});

export const emptyPest = (): PestRow => ({
  id: makeId(),
  pestTypeId: "",
  pestTypeName: "",
  pestTypeOther: "",
  joinWithPrevious: "AND",
  solutions: [],
  solutionOptions: [],
  loadingSolutions: false,
});

export const emptyCrop = (): CropRow => ({
  id: makeId(),
  cropId: "",
  cropName: "",
  cropOther: "",
  joinWithPrevious: "AND",
  pests: [],
  pestOptions: [],
  loadingPests: false,
});

export const emptyForm = (): PrescriptionForm => ({
  salutation: "MR",
  farmerName: "",
  farmerMobile: "",
  whatsappAvailable: false,
  territoryId: "",
  territoryName: "",
  crops: [],
});

/* -------------------------------------------------------------------------- */
/* Display names                                                               */
/* -------------------------------------------------------------------------- */

export const cropName = (row: CropRow) =>
  row.cropId === OTHER ? row.cropOther || "অন্যান্য ফসল" : row.cropName || "ফসল";

export const pestName = (row: PestRow) =>
  row.pestTypeId === OTHER
    ? row.pestTypeOther || "অন্যান্য সমস্যা"
    : row.pestTypeName || "সমস্যা";

export const solutionName = (row: SolutionRow) =>
  row.solutionId === OTHER
    ? row.solutionOther || "অন্যান্য সমাধান"
    : row.solutionName || "সমাধান";

export const doseName = (row: DoseRow) =>
  row.doseId === OTHER ? row.doseOther || "প্রয়োজনমতো" : row.doseName || "";

export const salutationLabel = (value: Salutation) =>
  value === "MS" ? "বোন" : "ভাই";

/* -------------------------------------------------------------------------- */
/* Preview text                                                                */
/* -------------------------------------------------------------------------- */

function joinTexts(texts: string[], joins: JoinType[]): string {
  if (!texts.length) return "";
  const parts: { text: string; join?: JoinType }[] = [{ text: texts[0] }];
  for (let i = 1; i < texts.length; i++) {
    if (joins[i] === "ANY") {
      const last = parts[parts.length - 1];
      const group = [last.text, texts[i]];
      while (i + 1 < texts.length && joins[i + 1] === "ANY") group.push(texts[++i]);
      last.text = `${group.join(" / ")} (এর মধ্যে যেকোনো একটি)`;
    } else {
      parts.push({ text: texts[i], join: joins[i] || "AND" });
    }
  }
  return parts.map((part, index) => index === 0 ? part.text : `${joinSentence(part.join || "AND")} ${part.text}`).join(" ");
}

function doseText(dose: DoseRow): string {
  let text = doseName(dose);
  if (dose.unit) text += ` ${dose.unit}`;
  if (dose.waterAmount.trim())
    text += ` ${bnNumber(enNumber(dose.waterAmount))} লিটার পানিতে`;

  const frequency =
    dose.frequency === OTHER ? dose.frequencyOther : dose.frequency;
  if (frequency.trim()) text += ` ${frequency.trim()}`;

  const duration = dose.duration === OTHER ? dose.durationOther : dose.duration;
  if (duration.trim()) text += ` ${duration.trim()}`;

  return text.trim();
}

function solutionText(solution: SolutionRow): string {
  const doses = solution.doses
    .filter((dose) => dose.doseId)
    .map((dose) => doseText(dose));
  let text = solutionName(solution);
  if (doses.length) {
    text += ` — ${joinTexts(
      doses,
      solution.doses.map((d) => d.joinWithPrevious),
    )}`;
  }
  return text;
}

function pestText(pest: PestRow): string {
  const solutions = pest.solutions
    .filter((solution) => solution.solutionId)
    .map((solution) => solutionText(solution));
  let text = `${pestName(pest)} সমস্যার জন্য`;
  if (solutions.length) {
    text += ` ${joinTexts(
      solutions,
      pest.solutions.map((s) => s.joinWithPrevious),
    )} ব্যবহার করুন`;
  }
  return text;
}

export function buildPreviewBody(form: PrescriptionForm): string {
  const crops = form.crops.filter((crop) => crop.cropId && crop.pests.length);
  if (!crops.length) return "";

  const cropTexts = crops.map((crop) => {
    const pests = crop.pests.filter((pest) => pest.pestTypeId);
    return `${cropName(crop)} জমিতে ${joinTexts(
      pests.map((pest) => pestText(pest)),
      crop.pests.map((p) => p.joinWithPrevious),
    )}`;
  });

  return joinTexts(
    cropTexts,
    form.crops.map((c) => c.joinWithPrevious),
  );
}

export function buildFullPreview(form: PrescriptionForm): string {
  const body = buildPreviewBody(form);
  const greeting = `প্রিয় ${form.farmerName.trim() || "কৃষক"} ${salutationLabel(
    form.salutation,
  )}`;
  if (!body) return "";
  return `${greeting}, আপনার ${body}।`;
}

export function hasAnyJoin(form: PrescriptionForm): boolean {
  const check = (join: JoinType) => join === "ANY";
  return form.crops.some(
    (crop) =>
      check(crop.joinWithPrevious) ||
      crop.pests.some(
        (pest) =>
          check(pest.joinWithPrevious) ||
          pest.solutions.some(
            (solution) =>
              check(solution.joinWithPrevious) ||
              solution.doses.some((dose) => check(dose.joinWithPrevious)),
          ),
      ),
  );
}

/* -------------------------------------------------------------------------- */
/* Validation                                                                  */
/* -------------------------------------------------------------------------- */

export function validateForm(form: PrescriptionForm): string {
  if (!form.farmerName.trim()) return "কৃষকের নাম দিন।";

  const mobile = enNumber(form.farmerMobile).replace(/[\s-]/g, "");
  if (form.whatsappAvailable && !mobile)
    return "হোয়াটসঅ্যাপ আছে চিহ্নিত করতে মোবাইল নম্বর দিন।";
  if (mobile && !/^01[3-9]\d{8}$/.test(mobile))
    return "সঠিক মোবাইল নম্বর দিন (যেমন: 01XXXXXXXXX)।";

  if (!form.crops.length) return "কমপক্ষে একটি ফসল যোগ করুন।";

  for (const crop of form.crops) {
    if (!crop.cropId) return "সব ফসল নির্বাচন করুন।";
    if (crop.cropId === OTHER && !crop.cropOther.trim())
      return "অন্যান্য ফসলের নাম লিখুন।";
    if (!crop.pests.length)
      return `${cropName(crop)} ফসলের জন্য কমপক্ষে একটি সমস্যা যোগ করুন।`;

    for (const pest of crop.pests) {
      if (!pest.pestTypeId) return "সব সমস্যা নির্বাচন করুন।";
      if (pest.pestTypeId === OTHER && !pest.pestTypeOther.trim())
        return "অন্যান্য সমস্যার নাম লিখুন।";
      if (!pest.solutions.length)
        return `${pestName(pest)} সমস্যার জন্য কমপক্ষে একটি সমাধান দিন।`;

      for (const solution of pest.solutions) {
        if (!solution.solutionId) return "সব সমাধান নির্বাচন করুন।";
        if (solution.solutionId === OTHER && !solution.solutionOther.trim())
          return "অন্যান্য সমাধানের নাম লিখুন।";
        if (!solution.doses.length)
          return `${solutionName(solution)} সমাধানের জন্য কমপক্ষে একটি ডোজ দিন।`;

        for (const dose of solution.doses) {
          if (!dose.doseId) return "সব ডোজ নির্বাচন করুন।";
          if (dose.doseId === OTHER && !dose.doseOther.trim())
            return "অন্যান্য ডোজ লিখুন।";
          if (
            dose.waterAmount.trim() &&
            (isNaN(Number(enNumber(dose.waterAmount))) ||
              Number(enNumber(dose.waterAmount)) <= 0)
          )
            return "পানির পরিমাণ সঠিকভাবে লিখুন।";
          if (!dose.frequency)
            return "প্রতিটি ডোজের কখন ব্যবহার করতে হবে তা দিন।";
          if (dose.frequency === OTHER && !dose.frequencyOther.trim())
            return "ব্যবহারের সময় লিখুন।";
          if (!dose.duration)
            return "প্রতিটি ডোজের কতদিন ব্যবহার করতে হবে তা দিন।";
          if (dose.duration === OTHER && !dose.durationOther.trim())
            return "ব্যবহারের সময়কাল লিখুন।";
        }
      }
    }
  }

  return "";
}

/* -------------------------------------------------------------------------- */
/* Payload                                                                     */
/* -------------------------------------------------------------------------- */

function serializeDose(dose: DoseRow) {
  return {
    doseId: dose.doseId === OTHER ? null : dose.doseId,
    doseName: dose.doseId === OTHER ? dose.doseOther : dose.doseName,
    doseOther: dose.doseOther,
    unit: dose.unit,
    waterAmount: dose.waterAmount ? enNumber(dose.waterAmount) : "",
    frequency: dose.frequency === OTHER ? dose.frequencyOther : dose.frequency,
    frequencyOther: dose.frequencyOther,
    duration: dose.duration === OTHER ? dose.durationOther : dose.duration,
    durationOther: dose.durationOther,
    joinWithPrevious: dose.joinWithPrevious,
  };
}

function serializeSolution(solution: SolutionRow) {
  return {
    solutionId: solution.solutionId === OTHER ? null : solution.solutionId,
    solutionName:
      solution.solutionId === OTHER ? solution.solutionOther : solution.solutionName,
    solutionOther: solution.solutionOther,
    joinWithPrevious: solution.joinWithPrevious,
    doses: solution.doses.map(serializeDose),
  };
}

function serializePest(pest: PestRow) {
  return {
    pestTypeId: pest.pestTypeId === OTHER ? null : pest.pestTypeId,
    pestTypeName: pest.pestTypeId === OTHER ? pest.pestTypeOther : pest.pestTypeName,
    pestTypeOther: pest.pestTypeOther,
    joinWithPrevious: pest.joinWithPrevious,
    solutions: pest.solutions.map(serializeSolution),
  };
}

function serializeCrop(crop: CropRow) {
  return {
    cropId: crop.cropId === OTHER ? null : crop.cropId,
    cropName: crop.cropId === OTHER ? crop.cropOther : crop.cropName,
    cropOther: crop.cropOther,
    joinWithPrevious: crop.joinWithPrevious,
    pests: crop.pests.map(serializePest),
  };
}

export function buildPayload(form: PrescriptionForm) {
  const crops = form.crops.map(serializeCrop);
  const firstCrop = crops[0];

  return {
    title: form.salutation,
    gender: form.salutation === "MS" ? "FEMALE" : "MALE",
    farmerName: form.farmerName.trim(),
    farmerMobile: enNumber(form.farmerMobile).replace(/[\s-]/g, ""),
    whatsappAvailable: form.whatsappAvailable,
    territoryId: form.territoryId || null,
    territory: form.territoryName || null,
    crops,
    prescriptionText: buildFullPreview(form),

    /*
     * Backward compatibility with the existing single-crop backend contract:
     * the first crop is mirrored into the legacy top-level fields.
     * New multi-crop data lives in `crops`.
     */
    cropId: firstCrop?.cropId ?? null,
    cropName: firstCrop?.cropName ?? "",
    cropOther: firstCrop?.cropOther ?? "",
    pests: firstCrop?.pests ?? [],
  };
}

/* -------------------------------------------------------------------------- */
/* Hydration (edit page)                                                       */
/* -------------------------------------------------------------------------- */

const asJoin = (value: unknown): JoinType =>
  value === "OR" || value === "ANY" ? value : "AND";

function refId(value: unknown): string {
  if (!value) return "";
  if (typeof value === "object") {
    const obj = value as any;
    return String(obj._id || obj.id || "");
  }
  return String(value);
}

function hydrateDose(raw: any): DoseRow {
  const doseId = refId(raw?.doseId || raw?.dose);
  const name = raw?.doseName || raw?.dose?.doseName || raw?.dose?.name || "";
  const custom = !doseId && Boolean(name);
  const frequencyRaw = raw?.frequency || "";
  const frequencyKnown = FREQUENCY_OPTIONS.includes(frequencyRaw);
  const durationRaw = raw?.duration || "";
  const durationKnown = DURATION_OPTIONS.includes(durationRaw);
  return {
    id: makeId(),
    doseId: doseId || (custom ? OTHER : ""),
    doseName: custom ? "" : name,
    doseOther: custom ? name : raw?.doseOther || "",
    unit: raw?.unit || "ml/L",
    waterAmount: raw?.waterAmount ? String(raw.waterAmount) : "",
    frequency: frequencyRaw ? (frequencyKnown ? frequencyRaw : OTHER) : "",
    frequencyOther: frequencyKnown ? raw?.frequencyOther || "" : frequencyRaw,
    duration: durationRaw ? (durationKnown ? durationRaw : OTHER) : "",
    durationOther: durationKnown ? raw?.durationOther || "" : durationRaw,
    joinWithPrevious: asJoin(raw?.joinWithPrevious),
  };
}

function hydrateSolution(raw: any): SolutionRow {
  const solutionId = refId(raw?.solutionId || raw?.solution);
  const name = raw?.solutionName || raw?.solution?.solutionName || raw?.solution?.name || "";
  const custom = !solutionId && Boolean(name);
  return {
    id: makeId(),
    solutionId: solutionId || (custom ? OTHER : ""),
    solutionName: custom ? "" : name,
    solutionOther: custom ? name : raw?.solutionOther || "",
    joinWithPrevious: asJoin(raw?.joinWithPrevious),
    doses: Array.isArray(raw?.doses) ? raw.doses.map(hydrateDose) : [],
    doseOptions: [],
    loadingDoses: false,
  };
}

function hydratePest(raw: any): PestRow {
  const pestTypeId = refId(raw?.pestTypeId || raw?.pestType);
  const name = raw?.pestTypeName || raw?.pestType?.pestTypeName || raw?.pestType?.name || "";
  const custom = !pestTypeId && Boolean(name);
  return {
    id: makeId(),
    pestTypeId: pestTypeId || (custom ? OTHER : ""),
    pestTypeName: custom ? "" : name,
    pestTypeOther: custom ? name : raw?.pestTypeOther || "",
    joinWithPrevious: asJoin(raw?.joinWithPrevious),
    solutions: Array.isArray(raw?.solutions)
      ? raw.solutions.map(hydrateSolution)
      : [],
    solutionOptions: [],
    loadingSolutions: false,
  };
}

function hydrateCrop(raw: any): CropRow {
  const cropId = refId(raw?.cropId || raw?.crop);
  const name = raw?.cropName || raw?.crop?.cropName || raw?.crop?.name || "";
  const custom = !cropId && Boolean(name);
  return {
    id: makeId(),
    cropId: cropId || (custom ? OTHER : ""),
    cropName: custom ? "" : name,
    cropOther: custom ? name : raw?.cropOther || "",
    joinWithPrevious: asJoin(raw?.joinWithPrevious),
    pests: Array.isArray(raw?.pests) ? raw.pests.map(hydratePest) : [],
    pestOptions: [],
    loadingPests: false,
  };
}

export function hydrateForm(raw: any): PrescriptionForm {
  const crops = Array.isArray(raw?.crops)
    ? raw.crops.map(hydrateCrop)
    : raw?.cropId || raw?.cropName || Array.isArray(raw?.pests)
      ? [
          hydrateCrop({
            cropId: raw?.cropId,
            cropName: raw?.cropName,
            cropOther: raw?.cropOther,
            pests: raw?.pests,
          }),
        ]
      : [];

  const territory = raw?.territory;
  const territoryId = refId(raw?.territoryId || territory);
  const territoryName =
    raw?.territoryName ||
    (territory && typeof territory === "object"
      ? territory.territoryName || territory.name || ""
      : typeof territory === "string"
        ? territory
        : "") ||
    "";

  return {
    salutation: raw?.title === "MS" || raw?.gender === "FEMALE" ? "MS" : "MR",
    farmerName: raw?.farmerName || "",
    farmerMobile: raw?.farmerMobile || raw?.farmerPhone || "",
    whatsappAvailable: Boolean(raw?.whatsappAvailable),
    territoryId: territoryId ? String(territoryId) : "",
    territoryName,
    crops,
  };
}

/* -------------------------------------------------------------------------- */
/* List helpers                                                                */
/* -------------------------------------------------------------------------- */

export function prescriptionCrops(item: any): string {
  if (Array.isArray(item?.crops) && item.crops.length) {
    return item.crops
      .map((crop: any) => crop?.cropName || crop?.cropOther || "ফসল")
      .join(", ");
  }
  return item?.cropName || item?.cropOther || "—";
}

export function prescriptionId(item: any): string {
  return String(item?._id || item?.id || "");
}

export function prescriptionFarmer(item: any): string {
  return item?.farmerName || "—";
}

export function formatDate(value: unknown): string {
  if (!value) return "—";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("bn-BD", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
