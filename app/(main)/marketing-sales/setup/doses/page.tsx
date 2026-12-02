"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import api from "@/lib/api";
import {
  Search,
  Plus,
  MoreHorizontal,
  Pencil,
  Trash2,
  X,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Droplets,
  AlertCircle,
  Check,
  Filter,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Status = "active" | "inactive";

interface Solution {
  _id: string;
  name: string;
  status?: Status;
}

interface Dose {
  _id: string;
  solutionId: string;
  solutionName: string;
  amount: number;
  unit: "ml/L" | "g/L";
  frequency: string;
  duration: string;
  status?: Status;
  createdAt?: string;
  updatedAt?: string;
}

interface ListResponse<T> {
  success: boolean;
  data: T[];
  total: number;
  page: number;
  limit: number;
}

const PAGE_LIMIT = 15;

const emptyDoseForm = {
  solutionId: "",
  amount: "",
  unit: "ml/L" as "ml/L" | "g/L",
  frequency: "",
  duration: "",
  status: "active" as Status,
};

export default function DosesPage() {
  const [doses, setDoses] = useState<Dose[]>([]);
  const [solutions, setSolutions] = useState<Solution[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [solutionFilter, setSolutionFilter] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const [doseDialog, setDoseDialog] = useState(false);
  const [editingDose, setEditingDose] = useState<Dose | null>(null);
  const [doseForm, setDoseForm] = useState(emptyDoseForm);

  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name?: string;
  } | null>(null);

  const [actionLoading, setActionLoading] = useState(false);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  const getErrorMessage = (error: any) => {
    return (
      error?.response?.data?.message ||
      error?.response?.data?.error ||
      "Something went wrong. Please try again."
    );
  };

  const formatDate = (date?: string) => {
    if (!date) return "—";
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const loadDoses = useCallback(async () => {
    try {
      setLoading(true);

      const params: Record<string, any> = {
        page,
        limit: PAGE_LIMIT,
        sort: "-createdAt",
      };

      if (search.trim()) {
        params.q = search.trim();
      }
      if (solutionFilter && solutionFilter !== "all") {
        params.solutionId = solutionFilter;
      }

      const response = await api.get<ListResponse<Dose>>(
        "/marketing/solution-doses",
        { params },
      );

      setDoses(response.data.data || []);
      setTotal(response.data.total || 0);
    } catch (error) {
      console.error("Failed to load doses:", error);
      alert(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [page, search, solutionFilter]);

  const loadSolutions = useCallback(async () => {
    try {
      const response = await api.get<ListResponse<Solution>>(
        "/marketing/solutions",
        {
          params: {
            page: 1,
            limit: 500,
            sort: "name",
            status: "active",
          },
        },
      );
      setSolutions(response.data.data || []);
    } catch (error) {
      console.error("Failed to load solutions:", error);
    }
  }, []);

  useEffect(() => {
    loadDoses();
  }, [loadDoses]);

  useEffect(() => {
    loadSolutions();
  }, [loadSolutions]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (page === 1) {
        loadDoses();
      } else {
        setPage(1);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [search, solutionFilter]);

  const openCreateDose = () => {
    setEditingDose(null);
    setDoseForm(emptyDoseForm);
    setDoseDialog(true);
  };

  const openEditDose = (dose: Dose) => {
    setEditingDose(dose);
    setDoseForm({
      solutionId: dose.solutionId,
      amount: String(dose.amount),
      unit: dose.unit,
      frequency: dose.frequency || "",
      duration: dose.duration || "",
      status: dose.status || "active",
    });
    setDoseDialog(true);
  };

  const saveDose = async () => {
    if (!doseForm.solutionId.trim()) {
      alert("Solution is required.");
      return;
    }
    if (!doseForm.amount.trim()) {
      alert("Dose amount is required.");
      return;
    }
    const amount = Number(doseForm.amount);
    if (Number.isNaN(amount) || amount <= 0) {
      alert("Dose amount must be a valid number greater than 0.");
      return;
    }
    if (!doseForm.frequency.trim()) {
      alert("Frequency is required.");
      return;
    }
    if (!doseForm.duration.trim()) {
      alert("Duration is required.");
      return;
    }

    try {
      setSaving(true);

      const payload = {
        solutionId: doseForm.solutionId,
        amount,
        unit: doseForm.unit,
        frequency: doseForm.frequency.trim(),
        duration: doseForm.duration.trim(),
        status: doseForm.status,
      };

      if (editingDose) {
        await api.patch(
          `/marketing/solution-doses/${editingDose._id}`,
          payload,
        );
      } else {
        await api.post("/marketing/solution-doses", payload);
      }

      setDoseDialog(false);
      setEditingDose(null);
      setDoseForm(emptyDoseForm);
      await loadDoses();
    } catch (error) {
      console.error("Failed to save dose:", error);
      alert(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteDose = (dose: Dose) => {
    setDeleteTarget({ id: dose._id, name: `${dose.amount} ${dose.unit}` });
  };

  const executeDelete = async () => {
    if (!deleteTarget) return;
    try {
      setActionLoading(true);
      await api.delete(`/marketing/solution-doses/${deleteTarget.id}`);
      setDeleteTarget(null);
      await loadDoses();
    } catch (error) {
      console.error("Failed to delete:", error);
      alert(getErrorMessage(error));
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-[1500px] space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
                <Droplets className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                  Doses
                </h1>
                <p className="mt-0.5 text-sm text-slate-500">
                  Manage treatment doses for all solutions.
                </p>
              </div>
            </div>
          </div>
          <Button onClick={openCreateDose}>
            <Plus className="mr-2 h-4 w-4" />
            Add Dose
          </Button>
        </div>

        {/* Filters */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-4">
          <div className="flex flex-wrap gap-4">
            <div className="relative max-w-md flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search doses..."
                className="pl-9"
              />
            </div>
            <div className="min-w-[200px]">
              <Select value={solutionFilter} onValueChange={setSolutionFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All Solutions" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Solutions</SelectItem>
                  {solutions.map((s) => (
                    <SelectItem key={s._id} value={s._id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70">
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Dose
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Solution
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Frequency
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Duration
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Status
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Created
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-16">
                      <div className="flex items-center justify-center gap-2 text-sm text-slate-500">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Loading doses...
                      </div>
                    </td>
                  </tr>
                ) : doses.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-16">
                      <div className="flex flex-col items-center justify-center text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                          <Droplets className="h-5 w-5 text-slate-400" />
                        </div>
                        <p className="mt-3 text-sm font-medium text-slate-900">
                          No doses found
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                          {search || solutionFilter
                            ? "Try changing your search or filter."
                            : "Add your first dose to get started."}
                        </p>
                        {!search && !solutionFilter && (
                          <Button className="mt-5" onClick={openCreateDose}>
                            <Plus className="mr-2 h-4 w-4" />
                            Add Dose
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  doses.map((dose) => (
                    <tr key={dose._id} className="transition hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-50 text-cyan-600">
                            <Droplets className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {dose.amount} {dose.unit}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-400">
                              ID: {dose._id}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-sm font-medium text-slate-900">
                          {dose.solutionName}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-sm text-slate-700">
                        {dose.frequency}
                      </td>
                      <td className="px-5 py-4 text-sm text-slate-700">
                        {dose.duration}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${
                            dose.status === "inactive"
                              ? "bg-slate-100 text-slate-600"
                              : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          <span
                            className={`mr-1.5 h-1.5 w-1.5 rounded-full ${
                              dose.status === "inactive"
                                ? "bg-slate-400"
                                : "bg-emerald-500"
                            }`}
                          />
                          {dose.status === "inactive" ? "Inactive" : "Active"}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-sm text-slate-500">
                        {formatDate(dose.createdAt)}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditDose(dose)}
                          >
                            <Pencil className="mr-1.5 h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => confirmDeleteDose(dose)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-600" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {!loading && total > 0 && (
            <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3">
              <p className="text-sm text-slate-500">
                Showing{" "}
                <span className="font-medium text-slate-700">
                  {(page - 1) * PAGE_LIMIT + 1}
                </span>{" "}
                to{" "}
                <span className="font-medium text-slate-700">
                  {Math.min(page * PAGE_LIMIT, total)}
                </span>{" "}
                of{" "}
                <span className="font-medium text-slate-700">{total}</span>
              </p>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  <ChevronLeft className="mr-1 h-4 w-4" />
                  Previous
                </Button>
                <div className="flex h-8 min-w-8 items-center justify-center rounded-md bg-slate-900 px-2 text-xs font-medium text-white">
                  {page}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                >
                  Next
                  <ChevronRight className="ml-1 h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit Dose Dialog */}
      {doseDialog && (
        <Dialog open={doseDialog} onOpenChange={setDoseDialog}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>
                {editingDose ? "Edit Dose" : "Add Dose"}
              </DialogTitle>
              <DialogDescription>
                {editingDose
                  ? "Update dose information."
                  : "Create a new treatment dose."}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-5 p-6">
              <div>
                <Label htmlFor="dose-solution">Solution <span className="text-red-500">*</span></Label>
                <Select
                  value={doseForm.solutionId}
                  onValueChange={(value) =>
                    setDoseForm((current) => ({ ...current, solutionId: value }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select solution..." />
                  </SelectTrigger>
                  <SelectContent>
                    {solutions.map((s) => (
                      <SelectItem key={s._id} value={s._id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="dose-amount">Amount <span className="text-red-500">*</span></Label>
                  <Input
                    id="dose-amount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={doseForm.amount}
                    onChange={(e) =>
                      setDoseForm((current) => ({ ...current, amount: e.target.value }))
                    }
                    placeholder="e.g. 5"
                    autoFocus
                  />
                </div>
                <div>
                  <Label htmlFor="dose-unit">Unit <span className="text-red-500">*</span></Label>
                  <Select
                    value={doseForm.unit}
                    onValueChange={(value) =>
                      setDoseForm((current) => ({ ...current, unit: value as "ml/L" | "g/L" }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ml/L">ml/L</SelectItem>
                      <SelectItem value="g/L">g/L</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label htmlFor="dose-frequency">Frequency <span className="text-red-500">*</span></Label>
                <Input
                  id="dose-frequency"
                  value={doseForm.frequency}
                  onChange={(e) =>
                    setDoseForm((current) => ({ ...current, frequency: e.target.value }))
                  }
                  placeholder="e.g. Once every 7 days"
                />
              </div>
              <div>
                <Label htmlFor="dose-duration">Duration <span className="text-red-500">*</span></Label>
                <Input
                  id="dose-duration"
                  value={doseForm.duration}
                  onChange={(e) =>
                    setDoseForm((current) => ({ ...current, duration: e.target.value }))
                  }
                  placeholder="e.g. 3 applications"
                />
              </div>
              <div>
                <Label htmlFor="dose-status">Status</Label>
                <Select
                  value={doseForm.status}
                  onValueChange={(value) =>
                    setDoseForm((current) => ({ ...current, status: value as Status }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="rounded-lg border border-blue-100 bg-blue-50/60 px-3 py-2.5">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  <p className="text-xs leading-5 text-blue-700">
                    The unit is restricted to <strong>ml/L</strong> or{" "}
                    <strong>g/L</strong> to keep prescription data consistent.
                  </p>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDoseDialog(false)}>
                Cancel
              </Button>
              <Button disabled={saving} onClick={saveDose}>
                {saving ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <Check className="mr-2 h-4 w-4" />
                  </>
                )}
                {editingDose ? "Save Changes" : "Add Dose"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
          <DialogContent className="sm:max-w-[420px]">
            <DialogHeader>
              <DialogTitle>Confirm Deletion</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete dose <span className="font-medium">{deleteTarget.name}</span>? This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button variant="destructive" disabled={actionLoading} onClick={executeDelete}>
                {actionLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Delete
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}