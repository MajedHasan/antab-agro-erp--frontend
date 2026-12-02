"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Check, ChevronLeft, ChevronRight, ClipboardList, Copy, Eye,
  Loader2, MapPin, MessageCircle, Pencil, Plus, RefreshCcw,
  Search, Trash2, UserRound, X,
} from "lucide-react";

import api from "@/lib/api";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";

import {
  PRESCRIPTION_API, PRESCRIPTION_LIST_PATH, extractArray,
  formatDate, prescriptionCrops, prescriptionFarmer, prescriptionId,
} from "./_lib/prescription";

type Meta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

function extractMeta(response: any, count: number): Meta {
  const body = response?.data;
  const meta = body?.meta || body?.pagination || body?.data?.meta || {};

  const page = Number(meta.page || body?.page || 1);
  const limit = Number(meta.limit || body?.limit || 20);
  const total = Number(meta.total ?? meta.totalItems ?? body?.total ?? count);
  const totalPages = Number(
    meta.totalPages || meta.pages || Math.max(1, Math.ceil(total / limit)),
  );

  return { page, limit, total, totalPages };
}

function territoryLabel(item: any): string {
  const territory = item?.territory;

  return (
    item?.territoryName ||
    (typeof territory === "object"
      ? territory?.territoryName || territory?.name
      : territory) ||
    "—"
  );
}

function creatorName(item: any): string {
  const creator = item?.createdBy || item?.creator || item?.createdByUser;

  if (!creator) return "";
  if (typeof creator === "string") return creator;

  return creator.name || creator.fullName || creator.email || "";
}

function salutation(item: any): string {
  return item?.title === "MS" || item?.gender === "FEMALE" ? "বোন" : "ভাই";
}

export default function PrescriptionListPage() {
  const [items, setItems] = useState<any[]>([]);
  const [meta, setMeta] = useState<Meta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [viewing, setViewing] = useState<any>(null);
  const [deleting, setDeleting] = useState<any>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [copiedId, setCopiedId] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 350);

    return () => window.clearTimeout(timer);
  }, [search]);

  const load = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);

      setError("");

      try {
        const response = await api.get(PRESCRIPTION_API, {
          params: {
            page,
            limit: 20,
            ...(query ? { q: query } : {}),
          },
        });

        const rows = extractArray(response);
        setItems(rows);
        setMeta(extractMeta(response, rows.length));
      } catch (err: any) {
        setError(
          err?.response?.data?.message ||
            "প্রেসক্রিপশনের তালিকা লোড করা যায়নি। আবার চেষ্টা করুন।",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [page, query],
  );

  useEffect(() => {
    load();
  }, [load]);

  const copyText = async (item: any) => {
    if (!item?.prescriptionText) {
      setError("এই প্রেসক্রিপশনে কপি করার মতো নির্দেশনা নেই।");
      return;
    }

    try {
      await navigator.clipboard.writeText(item.prescriptionText);
      setCopiedId(prescriptionId(item));
      window.setTimeout(() => setCopiedId(""), 1800);
    } catch {
      setError("কপি করা যায়নি।");
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;

    setDeleteBusy(true);
    setError("");

    try {
      await api.delete(
        `${PRESCRIPTION_API}/${encodeURIComponent(prescriptionId(deleting))}`,
      );

      setDeleting(null);

      if (items.length === 1 && page > 1) {
        setPage((previous) => previous - 1);
      } else {
        await load(true);
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.message || "প্রেসক্রিপশন মুছে ফেলা যায়নি।",
      );
    } finally {
      setDeleteBusy(false);
    }
  };

  const editUrl = (item: any) =>
    `${PRESCRIPTION_LIST_PATH}/${encodeURIComponent(prescriptionId(item))}/edit`;

  const actions = (item: any) => {
    const id = prescriptionId(item);

    return (
      <div className="flex items-center justify-end gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-9 w-9"
          title="দেখুন"
          onClick={() => setViewing(item)}
        >
          <Eye className="h-4 w-4" />
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-9 w-9"
          title="কপি করুন"
          onClick={() => copyText(item)}
        >
          {copiedId === id ? (
            <Check className="h-4 w-4 text-emerald-600" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-9 w-9"
          title="সম্পাদনা"
          asChild
        >
          <Link href={editUrl(item)}>
            <Pencil className="h-4 w-4" />
          </Link>
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-9 w-9 text-red-600 hover:bg-red-50 hover:text-red-700"
          title="মুছুন"
          onClick={() => setDeleting(item)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    );
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <ClipboardList className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              প্রেসক্রিপশন
            </h1>
            <p className="text-xs text-muted-foreground">
              কৃষকদের জন্য তৈরি করা নির্দেশনা
            </p>
          </div>
        </div>

        <Button className="h-11 bg-emerald-600 hover:bg-emerald-700" asChild>
          <Link href={`${PRESCRIPTION_LIST_PATH}/new`}>
            <Plus className="mr-2 h-4 w-4" />
            নতুন প্রেসক্রিপশন
          </Link>
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="বার্তা বন্ধ করুন"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-3 sm:p-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="কৃষকের নাম, ফসল বা মোবাইল নম্বর দিয়ে খুঁজুন..."
                className="h-11 pl-10"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => load(true)}
              disabled={refreshing}
            >
              <RefreshCcw
                className={cn(
                  "mr-2 h-4 w-4",
                  refreshing && "animate-spin",
                )}
              />
              রিফ্রেশ
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden border-slate-200 shadow-sm">
        {loading ? (
          <div className="flex flex-col items-center gap-3 py-20 text-muted-foreground">
            <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
            <span className="text-sm">তালিকা লোড হচ্ছে...</span>
          </div>
        ) : !items.length ? (
          <div className="flex flex-col items-center px-6 py-20 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-2xl">
              🌾
            </div>
            <h3 className="mt-4 font-semibold text-slate-900">
              {query
                ? "কোনো প্রেসক্রিপশন পাওয়া যায়নি"
                : "এখনো কোনো প্রেসক্রিপশন নেই"}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {query
                ? "অন্য নাম বা মোবাইল নম্বর দিয়ে খুঁজুন।"
                : "প্রথম প্রেসক্রিপশন তৈরি করে শুরু করুন।"}
            </p>
            {!query && (
              <Button
                className="mt-5 bg-emerald-600 hover:bg-emerald-700"
                asChild
              >
                <Link href={`${PRESCRIPTION_LIST_PATH}/new`}>
                  <Plus className="mr-2 h-4 w-4" />
                  নতুন প্রেসক্রিপশন
                </Link>
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className="hidden lg:block">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>কৃষক</TableHead>
                    <TableHead>ফসল</TableHead>
                    <TableHead>যোগাযোগ</TableHead>
                    <TableHead>এলাকা</TableHead>
                    <TableHead>তৈরির তারিখ</TableHead>
                    <TableHead className="text-right">কাজ</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {items.map((item) => (
                    <TableRow key={prescriptionId(item)}>
                      <TableCell>
                        <div className="font-semibold text-slate-900">
                          {salutation(item)} {prescriptionFarmer(item)}
                        </div>
                        {creatorName(item) && (
                          <div className="mt-1 text-xs text-muted-foreground">
                            তৈরি করেছেন: {creatorName(item)}
                          </div>
                        )}
                      </TableCell>

                      <TableCell className="max-w-[240px]">
                        <span className="line-clamp-2 text-sm">
                          {prescriptionCrops(item)}
                        </span>
                      </TableCell>

                      <TableCell>
                        <div className="text-sm">
                          {item.farmerMobile || "—"}
                        </div>
                        {item.whatsappAvailable && (
                          <Badge variant="secondary" className="mt-1">
                            <MessageCircle className="mr-1 h-3 w-3" />
                            WhatsApp
                          </Badge>
                        )}
                      </TableCell>

                      <TableCell className="text-sm">
                        {territoryLabel(item)}
                      </TableCell>

                      <TableCell className="text-sm text-muted-foreground">
                        {formatDate(item.createdAt)}
                      </TableCell>

                      <TableCell>{actions(item)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="divide-y lg:hidden">
              {items.map((item) => (
                <div
                  key={prescriptionId(item)}
                  className="space-y-3 p-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <UserRound className="h-5 w-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-slate-900">
                        {salutation(item)} {prescriptionFarmer(item)}
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatDate(item.createdAt)}
                      </p>
                    </div>

                    {item.whatsappAvailable && (
                      <Badge variant="secondary">
                        <MessageCircle className="mr-1 h-3 w-3" />
                        WhatsApp
                      </Badge>
                    )}
                  </div>

                  <div className="rounded-lg bg-emerald-50/70 p-3">
                    <p className="text-[11px] font-semibold text-emerald-800">
                      ফসল
                    </p>
                    <p className="mt-1 text-sm text-emerald-950">
                      {prescriptionCrops(item)}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">মোবাইল</p>
                      <p className="mt-1 font-medium">
                        {item.farmerMobile || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">এলাকা</p>
                      <p className="mt-1 flex items-center gap-1 font-medium">
                        <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="truncate">{territoryLabel(item)}</span>
                      </p>
                    </div>
                  </div>

                  {creatorName(item) && (
                    <p className="text-xs text-muted-foreground">
                      তৈরি করেছেন: {creatorName(item)}
                    </p>
                  )}

                  <div className="flex justify-end border-t pt-2">
                    {actions(item)}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
              <span className="text-xs text-muted-foreground">
                পৃষ্ঠা {meta.page} / {meta.totalPages} · মোট {meta.total}টি
              </span>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-9 w-9"
                  disabled={page <= 1 || refreshing}
                  onClick={() => setPage((previous) => previous - 1)}
                  aria-label="আগের পৃষ্ঠা"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-9 w-9"
                  disabled={page >= meta.totalPages || refreshing}
                  onClick={() => setPage((previous) => previous + 1)}
                  aria-label="পরের পৃষ্ঠা"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <Dialog
        open={Boolean(viewing)}
        onOpenChange={(open) => !open && setViewing(null)}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {viewing
                ? `${salutation(viewing)} ${prescriptionFarmer(viewing)}`
                : ""}
            </DialogTitle>
            <DialogDescription>
              {viewing ? prescriptionCrops(viewing) : ""}
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[55vh] overflow-y-auto whitespace-pre-wrap rounded-xl bg-emerald-50 p-4 text-sm leading-8 text-slate-800">
            {viewing?.prescriptionText || "কোনো নির্দেশনা পাওয়া যায়নি।"}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => viewing && copyText(viewing)}
            >
              <Copy className="mr-2 h-4 w-4" />
              কপি করুন
            </Button>
            {viewing && (
              <Button className="bg-emerald-600 hover:bg-emerald-700" asChild>
                <Link href={editUrl(viewing)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  সম্পাদনা
                </Link>
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deleting)}
        onOpenChange={(open) =>
          !open && !deleteBusy && setDeleting(null)
        }
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>প্রেসক্রিপশন মুছে ফেলবেন?</DialogTitle>
            <DialogDescription>
              <strong>
                {deleting ? prescriptionFarmer(deleting) : ""}
              </strong>
              -এর প্রেসক্রিপশন স্থায়ীভাবে মুছে যাবে। এটি ফিরিয়ে আনা যাবে না।
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              disabled={deleteBusy}
              onClick={() => setDeleting(null)}
            >
              বাতিল
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteBusy}
              onClick={confirmDelete}
            >
              {deleteBusy && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              হ্যাঁ, মুছুন
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}