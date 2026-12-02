/**
 * Marketing & Sales Admin → Prescription
 * Shared types, helpers, validation, payload and hydration.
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

export const makeId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const BN_DIGITS: Record<string, string> = {
  "0": "০", "1": "১", "2": "২", "3": "৩", "4": "৪",
  "5": "৫", "6": "৬", "7": "৭", "8": "৮", "9": "৯",
};

const EN_DIGITS: Record<string, string> = {
  "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4",
  "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9",
};

export const bnNumber = (value: string | number) =>
  String(value).replace(/[0-9]/g, (digit) => BN_DIGITS[digit]);

export const enNumber = (value: string) =>
  String(value).replace(/[০-৯]/g, (digit) => EN_DIGITS[digit]);

export const joinLabel = (value: JoinType) =>
  value === "AND" ? "এবং" : value === "OR" ? "অথবা" : "যেকোনো একটি";

export const joinSentence = (value: JoinType) =>
  value === "AND" ? "এবং" : "অথবা";

export function extractArray(response: any): any[] {
  const candidates = [
    response?.data,
    response?.data?.data,
    response?.data?.items,
    response?.data?.results,
    response?.data?.docs,
    response?.data?.data?.items,
    response?.data?.data?.results,
    response?.data?.data?.docs,
  ];

  return candidates.find(Array.isArray) || [];
}

export function extractRecord(response: any): any {
  const body = response?.data;
  return body?.data?.prescription ||
    body?.data?.item ||
    body?.data ||
    body?.prescription ||
    body?.item ||
    body;
}

function getNestedValue(source: any, path: string) {
  return path.split(".").reduce((value, key) => value?.[key], source);
}

function optionLabel(item: any, fields: string[]): string {
  if (typeof item === "string") return item;

  for (const field of fields) {
    const value = getNestedValue(item, field);
    if (value !== undefined && value !== null && String(value).trim()) {
      return String(value).trim();
    }
  }

  return "";
}

export function normalizeOptions(
  items: any[],
  type: "crop" | "pest" | "solution" | "dose" | "territory",
): Option[] {
  const fields: Record<typeof type, string[]> = {
    crop: ["cropName", "name", "title", "label", "crop"],
    pest: ["pestTypeName", "name", "title", "label", "pestName", "pestType"],
    solution: ["solutionName", "name", "title", "label", "solution"],
    dose: ["doseName", "name", "title", "label", "dose", "doseValue", "value", "amount"],
    territory: ["territoryName", "name", "title", "label", "territory"],
  };

  const seen = new Set<string>();
  const result: Option[] = [];

  for (const item of items || []) {
    if (typeof item === "string") {
      const label = item.trim();
      if (!label || seen.has(label)) continue;
      seen.add(label);
      result.push({ id: label, label });
      continue;
    }

    const nestedKey = type === "pest" ? "pestType" : type;
    const nested =
      item?.[nestedKey] && typeof item[nestedKey] === "object"
        ? item[nestedKey]
        : null;

    const source = nested || item;
    const id = String(
      source?._id ||
      source?.id ||
      item?.[`${type}Id`] ||
      item?._id ||
      item?.id ||
      "",
    );

    const label =
      type === "dose" &&
      source?.amount !== undefined &&
      source?.amount !== null
        ? [
            bnNumber(source.amount),
            source.unit,
            source.frequency,
            source.duration,
          ]
            .filter(Boolean)
            .join(" · ")
        : optionLabel(source, fields[type]) ||
          optionLabel(item, fields[type]);

    if (!id || !label || seen.has(id)) continue;
    if (["other", "অন্যান্য"].includes(label.toLowerCase())) continue;

    seen.add(id);
    result.push({ id, label, raw: item });
  }

  return result;
}

export const withOther = (options: Option[]): Option[] => [
  ...options.filter((option) => option.id !== OTHER),
  { id: OTHER, label: "অন্যান্য" },
];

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
  row.doseId === OTHER ? row.doseOther || "অন্যান্য ডোজ" : row.doseName || "ডোজ";

export const salutationLabel = (value: Salutation) =>
  value === "MS" ? "বোন" : "ভাই";

/**
 * Joins siblings in order. ANY groups adjacent alternatives and clearly
 * explains that only one item in that group should be selected.
 */
function joinTexts(texts: string[], joins: JoinType[]): string {
  if (!texts.length) return "";

  const output: string[] = [];
  let index = 0;

  while (index < texts.length) {
    const current = texts[index];
    if (!current) {
      index++;
      continue;
    }

    if (index > 0 && joins[index] === "ANY") {
      const group: string[] = [output.pop() || texts[index - 1], current];
      while (index + 1 < texts.length && joins[index + 1] === "ANY") {
        index++;
        group.push(texts[index]);
      }
      output.push(`${group.join(" / ")} (এর মধ্যে যেকোনো একটি)`);
    } else if (index === 0) {
      output.push(current);
    } else {
      output.push(`${joinSentence(joins[index] || "AND")} ${current}`);
    }

    index++;
  }

  return output.join(" ");
}

function doseText(dose: DoseRow): string {
  let text = doseName(dose);

  if (dose.unit) text += ` ${dose.unit}`;
  if (dose.waterAmount.trim()) {
    text += ` ${bnNumber(enNumber(dose.waterAmount))} লিটার পানিতে`;
  }

  const frequency =
    dose.frequency === OTHER ? dose.frequencyOther : dose.frequency;
  const duration =
    dose.duration === OTHER ? dose.durationOther : dose.duration;

  if (frequency?.trim()) text += ` ${frequency.trim()}`;
  if (duration?.trim()) text += ` ${duration.trim()}`;

  return text.trim();
}

function solutionText(solution: SolutionRow): string {
  const doses = solution.doses.filter((dose) => dose.doseId);
  if (!doses.length) return solutionName(solution);

  return `${solutionName(solution)} — ${joinTexts(
    doses.map(doseText),
    doses.map((dose) => dose.joinWithPrevious),
  )}`;
}

function pestText(pest: PestRow): string {
  const solutions = pest.solutions.filter((solution) => solution.solutionId);
  if (!solutions.length) return `${pestName(pest)} সমস্যার জন্য`;

  return `${pestName(pest)} সমস্যার জন্য ${joinTexts(
    solutions.map(solutionText),
    solutions.map((solution) => solution.joinWithPrevious),
  )} ব্যবহার করুন`;
}

export function buildPreviewBody(form: PrescriptionForm): string {
  const crops = form.crops.filter((crop) => crop.cropId);
  if (!crops.length) return "";

  return joinTexts(
    crops.map((crop) => {
      const pests = crop.pests.filter((pest) => pest.pestTypeId);
      return `${cropName(crop)} জমিতে ${joinTexts(
        pests.map(pestText),
        pests.map((pest) => pest.joinWithPrevious),
      )}`;
    }),
    crops.map((crop) => crop.joinWithPrevious),
  );
}

export function buildFullPreview(form: PrescriptionForm): string {
  const body = buildPreviewBody(form);
  if (!body) return "";

  return `প্রিয় ${form.farmerName.trim() || "কৃষক"} ${salutationLabel(
    form.salutation,
  )}, আপনার ${body}।`;
}

export function hasAnyJoin(form: PrescriptionForm): boolean {
  return form.crops.some(
    (crop) =>
      crop.joinWithPrevious === "ANY" ||
      crop.pests.some(
        (pest) =>
          pest.joinWithPrevious === "ANY" ||
          pest.solutions.some(
            (solution) =>
              solution.joinWithPrevious === "ANY" ||
              solution.doses.some((dose) => dose.joinWithPrevious === "ANY"),
          ),
      ),
  );
}

export function validateForm(form: PrescriptionForm): string {
  if (!form.farmerName.trim()) return "কৃষকের নাম লিখুন।";

  const mobile = enNumber(form.farmerMobile).replace(/[\s-]/g, "");
  if (form.whatsappAvailable && !mobile) {
    return "হোয়াটসঅ্যাপ আছে চিহ্নিত করতে মোবাইল নম্বর দিন।";
  }
  if (mobile && !/^01[3-9]\d{8}$/.test(mobile)) {
    return "সঠিক মোবাইল নম্বর দিন (যেমন: 01XXXXXXXXX)।";
  }

  if (!form.crops.length) return "কমপক্ষে একটি ফসল যোগ করুন।";

  for (const crop of form.crops) {
    if (!crop.cropId) return "সব ফসল নির্বাচন করুন।";
    if (crop.cropId === OTHER && !crop.cropOther.trim()) {
      return "অন্যান্য ফসলের নাম লিখুন।";
    }
    if (!crop.pests.length) {
      return `${cropName(crop)} ফসলের জন্য কমপক্ষে একটি সমস্যা যোগ করুন।`;
    }

    for (const pest of crop.pests) {
      if (!pest.pestTypeId) return "সব সমস্যা নির্বাচন করুন।";
      if (pest.pestTypeId === OTHER && !pest.pestTypeOther.trim()) {
        return "অন্যান্য সমস্যার নাম লিখুন।";
      }
      if (!pest.solutions.length) {
        return `${pestName(pest)} সমস্যার জন্য কমপক্ষে একটি সমাধান দিন।`;
      }

      for (const solution of pest.solutions) {
        if (!solution.solutionId) return "সব সমাধান নির্বাচন করুন।";
        if (solution.solutionId === OTHER && !solution.solutionOther.trim()) {
          return "অন্যান্য সমাধানের নাম লিখুন।";
        }
        if (!solution.doses.length) {
          return `${solutionName(solution)}-এর জন্য কমপক্ষে একটি ডোজ দিন।`;
        }

        for (const dose of solution.doses) {
          if (!dose.doseId) return "সব ডোজ নির্বাচন করুন।";
          if (dose.doseId === OTHER && !dose.doseOther.trim()) {
            return "অন্যান্য ডোজের নাম লিখুন।";
          }

          if (dose.waterAmount.trim()) {
            const amount = Number(enNumber(dose.waterAmount));
            if (!Number.isFinite(amount) || amount <= 0) {
              return "পানির পরিমাণ সঠিকভাবে লিখুন।";
            }
          }

          if (!dose.frequency) return "প্রতিটি ডোজ কখন ব্যবহার করতে হবে তা দিন।";
          if (dose.frequency === OTHER && !dose.frequencyOther.trim()) {
            return "ব্যবহারের সময় লিখুন।";
          }
          if (!dose.duration) return "প্রতিটি ডোজ কতদিন ব্যবহার করতে হবে তা দিন।";
          if (dose.duration === OTHER && !dose.durationOther.trim()) {
            return "ব্যবহারের সময়কাল লিখুন।";
          }
        }
      }
    }
  }

  return "";
}

/* ------------------------------- Payload -------------------------------- */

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
      solution.solutionId === OTHER
        ? solution.solutionOther
        : solution.solutionName,
    solutionOther: solution.solutionOther,
    joinWithPrevious: solution.joinWithPrevious,
    doses: solution.doses.map(serializeDose),
  };
}

function serializePest(pest: PestRow) {
  return {
    pestTypeId: pest.pestTypeId === OTHER ? null : pest.pestTypeId,
    pestTypeName:
      pest.pestTypeId === OTHER ? pest.pestTypeOther : pest.pestTypeName,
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

    // Legacy compatibility: first crop is mirrored into the old fields.
    cropId: firstCrop?.cropId ?? null,
    cropName: firstCrop?.cropName ?? "",
    cropOther: firstCrop?.cropOther ?? "",
    pests: firstCrop?.pests ?? [],
  };
}

/* ------------------------------- Hydration ------------------------------ */

const asJoin = (value: unknown): JoinType =>
  value === "OR" || value === "ANY" ? value : "AND";

function refId(value: any): string {
  if (!value) return "";
  if (typeof value === "object") {
    return String(value._id || value.id || "");
  }
  return String(value);
}

function hydrateDose(raw: any): DoseRow {
  const ref = raw?.doseId || raw?.dose;
  const id = refId(ref);
  const name =
    raw?.doseName ||
    ref?.doseName ||
    ref?.name ||
    (typeof ref === "string" && !id.includes("-") ? ref : "");

  const custom = !id && Boolean(name);
  const frequencyRaw = raw?.frequency || "";
  const durationRaw = raw?.duration || "";
  const knownFrequency = FREQUENCY_OPTIONS.includes(frequencyRaw);
  const knownDuration = DURATION_OPTIONS.includes(durationRaw);

  return {
    id: makeId(),
    doseId: id || (custom ? OTHER : ""),
    doseName: custom ? "" : name,
    doseOther: custom ? name : raw?.doseOther || "",
    unit: raw?.unit || "ml/L",
    waterAmount:
      raw?.waterAmount === undefined || raw?.waterAmount === null
        ? ""
        : String(raw.waterAmount),
    frequency: frequencyRaw
      ? knownFrequency
        ? frequencyRaw
        : OTHER
      : "",
    frequencyOther: knownFrequency ? raw?.frequencyOther || "" : frequencyRaw,
    duration: durationRaw
      ? knownDuration
        ? durationRaw
        : OTHER
      : "",
    durationOther: knownDuration ? raw?.durationOther || "" : durationRaw,
    joinWithPrevious: asJoin(raw?.joinWithPrevious),
  };
}

function hydrateSolution(raw: any): SolutionRow {
  const ref = raw?.solutionId || raw?.solution;
  const id = refId(ref);
  const name = raw?.solutionName || ref?.solutionName || ref?.name || "";
  const custom = !id && Boolean(name);

  return {
    id: makeId(),
    solutionId: id || (custom ? OTHER : ""),
    solutionName: custom ? "" : name,
    solutionOther: custom ? name : raw?.solutionOther || "",
    joinWithPrevious: asJoin(raw?.joinWithPrevious),
    doses: Array.isArray(raw?.doses) ? raw.doses.map(hydrateDose) : [],
    doseOptions: [],
    loadingDoses: false,
  };
}

function hydratePest(raw: any): PestRow {
  const ref = raw?.pestTypeId || raw?.pestType;
  const id = refId(ref);
  const name =
    raw?.pestTypeName || ref?.pestTypeName || ref?.name || "";
  const custom = !id && Boolean(name);

  return {
    id: makeId(),
    pestTypeId: id || (custom ? OTHER : ""),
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
  const ref = raw?.cropId || raw?.crop;
  const id = refId(ref);
  const name = raw?.cropName || ref?.cropName || ref?.name || "";
  const custom = !id && Boolean(name);

  return {
    id: makeId(),
    cropId: id || (custom ? OTHER : ""),
    cropName: custom ? "" : name,
    cropOther: custom ? name : raw?.cropOther || "",
    joinWithPrevious: asJoin(raw?.joinWithPrevious),
    pests: Array.isArray(raw?.pests) ? raw.pests.map(hydratePest) : [],
    pestOptions: [],
    loadingPests: false,
  };
}

export function hydrateForm(raw: any): PrescriptionForm {
  const crops = Array.isArray(raw?.crops) && raw.crops.length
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
    (typeof territory === "object"
      ? territory?.territoryName || territory?.name || ""
      : typeof territory === "string"
        ? territory
        : "");

  return {
    salutation:
      raw?.title === "MS" || raw?.gender === "FEMALE" ? "MS" : "MR",
    farmerName: raw?.farmerName || "",
    farmerMobile: raw?.farmerMobile || raw?.farmerPhone || "",
    whatsappAvailable: Boolean(raw?.whatsappAvailable),
    territoryId,
    territoryName,
    crops,
  };
}

/* -------------------------------- List ---------------------------------- */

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