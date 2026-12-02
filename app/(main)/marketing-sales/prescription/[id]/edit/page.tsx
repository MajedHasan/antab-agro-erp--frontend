"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Loader2, RefreshCcw } from "lucide-react";

import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  PRESCRIPTION_API,
  PRESCRIPTION_LIST_PATH,
  extractRecord,
  prescriptionFarmer,
} from "../../_lib/prescription";
import PrescriptionBuilder from "../../_components/PrescriptionBuilder";

export default function EditPrescriptionPage() {
  const params = useParams();
  const router = useRouter();
  const id = String(params.id || "");

  const [record, setRecord] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) {
      setError("প্রেসক্রিপশন আইডি পাওয়া যায়নি।");
      setLoading(false);
      return;
    }

    let active = true;

    const load = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await api.get(
          `${PRESCRIPTION_API}/${encodeURIComponent(id)}`,
        );

        const data = extractRecord(response);

        if (!data || !(data._id || data.id)) {
          throw new Error("প্রেসক্রিপশনটি পাওয়া যায়নি।");
        }

        if (active) setRecord(data);
      } catch (err: any) {
        if (active) {
          setError(
            err?.response?.data?.message ||
              err?.message ||
              "প্রেসক্রিপশন লোড করা যায়নি।",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    load();

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[55vh] max-w-3xl flex-col items-center justify-center gap-3 px-4 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
        <p className="text-sm text-muted-foreground">
          প্রেসক্রিপশন লোড হচ্ছে...
        </p>
      </div>
    );
  }

  if (error || !record) {
    return (
      <div className="mx-auto flex min-h-[55vh] max-w-lg flex-col items-center justify-center px-4 text-center">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
          <h1 className="font-semibold text-red-800">
            প্রেসক্রিপশন খুঁজে পাওয়া যায়নি
          </h1>
          <p className="mt-2 text-sm text-red-700">
            {error || "এই প্রেসক্রিপশনটি পাওয়া যায়নি।"}
          </p>
        </div>

        <div className="mt-5 flex gap-2">
          <Button
            variant="outline"
            onClick={() => router.push(PRESCRIPTION_LIST_PATH)}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            তালিকায় ফিরুন
          </Button>
          <Button onClick={() => window.location.reload()}>
            <RefreshCcw className="mr-2 h-4 w-4" />
            আবার চেষ্টা করুন
          </Button>
        </div>
      </div>
    );
  }

  return (
    <PrescriptionBuilder
      key={String(record._id || record.id)}
      mode="edit"
      initialData={record}
    />
  );
}