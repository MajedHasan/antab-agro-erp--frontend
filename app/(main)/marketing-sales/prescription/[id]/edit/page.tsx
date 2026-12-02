"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import api from "@/lib/api";
import PrescriptionBuilder from "../../_components/PrescriptionBuilder";
import { PRESCRIPTION_API, PRESCRIPTION_LIST_PATH } from "../../_lib/prescription";

export default function EditPrescriptionPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id;
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    api.get(`${PRESCRIPTION_API}/${encodeURIComponent(String(id))}`)
      .then((response) => {
        const body = response?.data;
        const record = body?.data || body?.prescription || body?.item || body;
        if (active) setData(record);
      })
      .catch((err: any) => {
        if (active) setError(err?.response?.data?.message || "প্রেসক্রিপশনটি লোড করা যায়নি।");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  if (loading) return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-slate-400">
      <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
      <p className="text-sm font-bold">প্রেসক্রিপশন লোড হচ্ছে...</p>
    </div>
  );

  if (error || !data) return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
      <p className="text-sm font-bold text-rose-600">{error || "প্রেসক্রিপশন পাওয়া যায়নি।"}</p>
      <button type="button" onClick={() => router.push(PRESCRIPTION_LIST_PATH)} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-black text-white"><ArrowLeft className="h-4 w-4" />তালিকায় ফিরুন</button>
    </div>
  );

  return <PrescriptionBuilder mode="edit" initialData={data} />;
}
