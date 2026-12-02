"use client";

/** Marketing & Sales Admin → Prescription list (shadcn/ui). */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Check, ChevronLeft, ChevronRight, ClipboardList, Copy, Eye, Loader2,
  MessageCircle, Pencil, Plus, RefreshCcw, Search, Trash2, X,
} from "lucide-react";
import api from "@/lib/api";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  PRESCRIPTION_API, PRESCRIPTION_LIST_PATH, extractArray, formatDate,
  prescriptionCrops, prescriptionFarmer, prescriptionId,
} from "./_lib/prescription";

type Meta = { page: number; limit: number; total: number; totalPages: number };

function extractMeta(response: any, count: number): Meta {
  const body = response?.data;
  const meta = body?.meta || body?.pagination || body?.data?.meta || {};
  const page = Number(meta.page || body?.page || 1);
  const limit = Number(meta.limit || body?.limit || 20);
  const total = Number(meta.total ?? meta.totalItems ?? body?.total ?? count);
  const totalPages = Number(meta.totalPages || meta.pages || Math.max(1, Math.ceil(total / limit)));
  return { page, limit, total, totalPages };
}

function creatorName(item: any): string {
  const creator = item?.createdBy || item?.creator || item?.createdByUser;
  if (!creator) return "";
  if (typeof creator === "string") return creator;
  return creator.name || creator.fullName || creator.email || "";
}

function territoryLabel(item: any): string {
  return item?.territoryName || (typeof item?.territory === "object" ? item.territory?.territoryName || item.territory?.name : item.territory) || "—";
}

export default function PrescriptionListPage() {
  const [items, setItems] = useState<any[]>([]);
  const [meta, setMeta] = useState<Meta>({ page: 1, limit: 20, total: 0, totalPages: 1 });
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
    const timer = setTimeout(() => { setQuery(search.trim()); setPage(1); }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true); else setLoading(true);
    setError("");
    try {
      const response = await api.get(PRESCRIPTION_API, { params: { page, limit: 20, ...(query ? { search: query } : {}) } });
      const rows = extractArray(response);
      setItems(rows);
      setMeta(extractMeta(response, rows.length));
    } catch (err: any) {
      setError(err?.response?.data?.message || "তালিকা লোড করা যায়নি। আবার চেষ্টা করুন।");
    } finally { setLoading(false); setRefreshing(false); }
  }, [page, query]);

  useEffect(() => { load(); }, [load]);

  const copyText = async (item: any) => {
    if (!item?.prescriptionText) return;
    try {
      await navigator.clipboard.writeText(item.prescriptionText);
      setCopiedId(prescriptionId(item));
      setTimeout(() => setCopiedId(""), 1800);
    } catch { setError("কপি করা যায়নি।"); }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await api.delete(`${PRESCRIPTION_API}/${encodeURIComponent(prescriptionId(deleting))}`);
      setDeleting(null);
      await load(true);
    } catch (err: any) {
      setError(err?.response?.data?.message || "মুছে ফেলা যায়নি।");
      setDeleting(null);
    } finally { setDeleteBusy(false); }
  };

  const actions = (item: any) => {
    const id = prescriptionId(item);
    return (
      <div className="flex items-center justify-end gap-1">
        <Button variant="ghost" size="icon" className="h-8 w-8" title="দেখুন" onClick={() => setViewing(item)}><Eye className="h-4 w-4" /></Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" title="কপি" onClick={() => copyText(item)}>{copiedId === id ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}</Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" title="সম্পাদনা" asChild><Link href={`${PRESCRIPTION_LIST_PATH}/${id}/edit`}><Pencil className="h-4 w-4" /></Link></Button>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" title="মুছুন" onClick={() => setDeleting(item)}><Trash2 className="h-4 w-4" /></Button>
      </div>
    );
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white"><ClipboardList className="h-5 w-5" /></div>
          <div><h1 className="text-xl font-bold tracking-tight">প্রেসক্রিপশন</h1><p className="text-xs text-muted-foreground">কৃষকদের জন্য তৈরি করা নির্দেশনা</p></div>
        </div>
        <Button className="h-11 bg-emerald-600 hover:bg-emerald-700" asChild><Link href={`${PRESCRIPTION_LIST_PATH}/new`}><Plus className="mr-2 h-4 w-4" />নতুন প্রেসক্রিপশন</Link></Button>
      </div>

      {error && <div role="alert" className="flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"><span className="flex-1">{error}</span><Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setError("")}><X className="h-4 w-4" /></Button></div>}

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="কৃষক, ফসল বা মোবাইল নম্বর খুঁজুন..." className="h-11 pl-10" />
            </div>
            <Button variant="outline" className="h-11" onClick={() => load(true)} disabled={refreshing}><RefreshCcw className={cn("mr-2 h-4 w-4", refreshing && "animate-spin")} />রিফ্রেশ</Button>
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center gap-3 py-20 text-muted-foreground"><Loader2 className="h-7 w-7 animate-spin text-emerald-600" /><span className="text-sm">তালিকা লোড হচ্ছে...</span></div>
        ) : !items.length ? (
          <div className="flex flex-col items-center px-6 py-20 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-2xl">🌾</div>
            <h3 className="mt-4 font-semibold">{query ? "কোনো ফলাফল পাওয়া যায়নি" : "এখনো কোনো প্রেসক্রিপশন নেই"}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{query ? "অন্য নাম বা নম্বর দিয়ে খুঁজুন" : "প্রথম প্রেসক্রিপশন তৈরি করে শুরু করুন"}</p>
            {!query && <Button className="mt-5 bg-emerald-600 hover:bg-emerald-700" asChild><Link href={`${PRESCRIPTION_LIST_PATH}/new`}><Plus className="mr-2 h-4 w-4" />নতুন প্রেসক্রিপশন</Link></Button>}
          </div>
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader><TableRow className="bg-muted/40"><TableHead>কৃষক</TableHead><TableHead>ফসল</TableHead><TableHead>যোগাযোগ</TableHead><TableHead>এলাকা</TableHead><TableHead>তারিখ</TableHead><TableHead className="text-right">কাজ</TableHead></TableRow></TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={prescriptionId(item)}>
                      <TableCell><div className="font-semibold">{item.title === "MS" || item.gender === "FEMALE" ? "বোন" : "ভাই"} {prescriptionFarmer(item)}</div>{creatorName(item) && <div className="text-xs text-muted-foreground">তৈরি: {creatorName(item)}</div>}</TableCell>
                      <TableCell className="max-w-[200px] truncate text-sm">{prescriptionCrops(item)}</TableCell>
                      <TableCell><div className="text-sm">{item.farmerMobile || "—"}</div>{item.whatsappAvailable && <Badge variant="secondary" className="mt-1 text-[10px]"><MessageCircle className="mr-1 h-3 w-3" />WhatsApp</Badge>}</TableCell>
                      <TableCell className="text-sm">{territoryLabel(item)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{formatDate(item.createdAt)}</TableCell>
                      <TableCell>{actions(item)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="divide-y md:hidden">
              {items.map((item) => (
                <div key={prescriptionId(item)} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2"><div><div className="font-semibold">{prescriptionFarmer(item)}</div><div className="text-xs text-muted-foreground">{formatDate(item.createdAt)}</div></div>{item.whatsappAvailable && <Badge variant="secondary">WA</Badge>}</div>
                  <div className="text-sm text-emerald-700">{prescriptionCrops(item)}</div>
                  {item.farmerMobile && <div className="text-sm text-muted-foreground">{item.farmerMobile}</div>}
                  {actions(item)}
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between border-t px-4 py-3">
              <span className="text-xs text-muted-foreground">পাতা {meta.page} / {meta.totalPages} · মোট {meta.total}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="icon" className="h-8 w-8" disabled={page <= 1 || refreshing} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-4 w-4" /></Button>
                <Button variant="outline" size="icon" className="h-8 w-8" disabled={page >= meta.totalPages || refreshing} onClick={() => setPage((p) => p + 1)}><ChevronRight className="h-4 w-4" /></Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <Dialog open={Boolean(viewing)} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{viewing ? prescriptionFarmer(viewing) : ""}</DialogTitle><DialogDescription>{viewing ? prescriptionCrops(viewing) : ""}</DialogDescription></DialogHeader>
          <div className="max-h-[55vh] overflow-y-auto rounded-xl bg-emerald-50 p-4 text-sm leading-8">{viewing?.prescriptionText || "কোনো নির্দেশনা নেই।"}</div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => viewing && copyText(viewing)}><Copy className="mr-2 h-4 w-4" />কপি</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" asChild><Link href={`${PRESCRIPTION_LIST_PATH}/${prescriptionId(viewing)}/edit`}><Pencil className="mr-2 h-4 w-4" />সম্পাদনা</Link></Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleting)} onOpenChange={(open) => !open && !deleteBusy && setDeleting(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>মুছে ফেলবেন?</DialogTitle><DialogDescription><strong>{deleting ? prescriptionFarmer(deleting) : ""}</strong>-এর প্রেসক্রিপশনটি স্থায়ীভাবে মুছে যাবে। এটি ফিরিয়ে আনা যাবে না।</DialogDescription></DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" disabled={deleteBusy} onClick={() => setDeleting(null)}>না, থাক</Button>
            <Button variant="destructive" disabled={deleteBusy} onClick={confirmDelete}>{deleteBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}হ্যাঁ, মুছুন</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
