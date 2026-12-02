"use client";

/**
 * Prescription module — shared UI primitives.
 * Bengali-first, large touch targets, high contrast.
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Loader2, Search, X } from "lucide-react";
import { JoinType, Option, joinLabel } from "../_lib/prescription";

export function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

/* -------------------------------------------------------------------------- */

export function SectionCard({
  step,
  icon,
  title,
  subtitle,
  complete,
  action,
  children,
}: {
  step: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  complete?: boolean;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm shadow-emerald-600/20">
            {icon}
            {complete && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-white">
                <Check className="h-3 w-3" strokeWidth={3} />
              </span>
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black tracking-[0.2em] text-emerald-600">
                {step}
              </span>
              <h2 className="text-[15px] font-black text-slate-900">{title}</h2>
            </div>
            <p className="mt-0.5 text-xs leading-5 text-slate-400">{subtitle}</p>
          </div>
        </div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

export function FieldLabel({
  children,
  required,
  hint,
}: {
  children: React.ReactNode;
  required?: boolean;
  hint?: string;
}) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-2">
      <label className="block text-[11px] font-black text-slate-600">
        {children}
        {required && <span className="ml-1 text-rose-500">*</span>}
      </label>
      {hint && <span className="text-[10px] text-slate-400">{hint}</span>}
    </div>
  );
}

export const inputClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10";

export function Input({
  value,
  onChange,
  placeholder,
  type = "text",
  inputMode,
  maxLength,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  inputMode?: "text" | "tel" | "numeric" | "decimal";
  maxLength?: number;
}) {
  return (
    <input
      type={type}
      inputMode={inputMode}
      maxLength={maxLength}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={inputClass}
    />
  );
}

export function Select({
  value,
  onChange,
  children,
}: {
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cx(inputClass, "appearance-none pr-10")}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Search select — single pick, type to filter                                 */
/* -------------------------------------------------------------------------- */

export function SearchSelect({
  value,
  options,
  placeholder,
  loading,
  disabled,
  clearable,
  displayLabel,
  onChange,
  onClear,
}: {
  value: string;
  options: Option[];
  placeholder: string;
  loading?: boolean;
  disabled?: boolean;
  clearable?: boolean;
  displayLabel?: string;
  onChange: (value: string) => void;
  onClear?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);

  const selected = options.find((item) => item.id === value);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter((item) => item.label.toLowerCase().includes(q));
  }, [options, search]);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <div
        className={cx(
          "flex h-11 w-full items-center rounded-xl border text-left text-sm transition",
          disabled
            ? "border-slate-200 bg-slate-50"
            : open
              ? "border-emerald-500 bg-white ring-4 ring-emerald-500/10"
              : "border-slate-200 bg-white hover:border-slate-300",
        )}
      >
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            setOpen((prev) => !prev);
            setSearch("");
          }}
          className="flex h-full min-w-0 flex-1 items-center justify-between px-3.5 disabled:cursor-not-allowed"
        >
          <span
            className={cx(
              "truncate",
              selected ? "font-semibold text-slate-800" : "text-slate-400",
              disabled && "text-slate-400",
            )}
          >
            {loading
              ? "তথ্য লোড হচ্ছে..."
              : selected?.label || displayLabel || placeholder}
          </span>
          {loading ? (
            <Loader2 className="ml-2 h-4 w-4 shrink-0 animate-spin text-emerald-600" />
          ) : (
            <ChevronDown className="ml-2 h-4 w-4 shrink-0 text-slate-400" />
          )}
        </button>

        {clearable && value && !disabled && (
          <button
            type="button"
            aria-label="মুছুন"
            onClick={() => {
              onClear?.();
              setOpen(false);
            }}
            className="mr-2 rounded-lg p-1.5 text-slate-300 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && !disabled && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_20px_60px_rgba(15,23,42,0.16)]">
          <div className="border-b border-slate-100 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="খুঁজুন..."
                className="h-10 w-full rounded-xl bg-slate-50 pl-9 pr-3 text-sm outline-none placeholder:text-slate-400 focus:bg-slate-100"
              />
            </div>
          </div>
          <div className="max-h-64 overflow-y-auto p-1.5">
            {filtered.length === 0 ? (
              <div className="px-3 py-8 text-center text-xs text-slate-400">
                কিছু পাওয়া যায়নি
              </div>
            ) : (
              filtered.map((item) => {
                const active = value === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onChange(item.id);
                      setOpen(false);
                    }}
                    className={cx(
                      "flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition",
                      active
                        ? "bg-emerald-50 font-bold text-emerald-700"
                        : "text-slate-700 hover:bg-slate-50",
                    )}
                  >
                    <span className="truncate">{item.label}</span>
                    {active && <Check className="h-4 w-4 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* AND / OR / ANY connector                                                    */
/* -------------------------------------------------------------------------- */

const JOIN_STYLES: Record<JoinType, string> = {
  AND: "bg-emerald-600 text-white shadow-sm",
  OR: "bg-amber-500 text-white shadow-sm",
  ANY: "bg-violet-600 text-white shadow-sm",
};

export function Connector({
  value,
  onChange,
  compact,
}: {
  value: JoinType;
  onChange: (value: JoinType) => void;
  compact?: boolean;
}) {
  return (
    <div className={cx("flex items-center justify-center", compact ? "py-1.5" : "py-2.5")}>
      <div className="flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-sm">
        {(["AND", "OR", "ANY"] as JoinType[]).map((join) => (
          <button
            key={join}
            type="button"
            onClick={() => onChange(join)}
            title={
              join === "AND"
                ? "সবগুলো একসাথে ব্যবহার করতে হবে"
                : join === "OR"
                  ? "যেকোনো একটি ব্যবহার করা যাবে (বিকল্প)"
                  : "তালিকা থেকে যেকোনো একটি বেছে নিন"
            }
            className={cx(
              "rounded-full px-3 py-1.5 text-[10px] font-black transition",
              value === join ? JOIN_STYLES[join] : "text-slate-400 hover:bg-slate-50",
            )}
          >
            {joinLabel(join)}
          </button>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

export function Pill({
  children,
  tone = "slate",
}: {
  children: React.ReactNode;
  tone?: "slate" | "green" | "amber" | "violet" | "sky" | "rose";
}) {
  const classes = {
    slate: "bg-slate-100 text-slate-500",
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    violet: "bg-violet-50 text-violet-700",
    sky: "bg-sky-50 text-sky-700",
    rose: "bg-rose-50 text-rose-700",
  };
  return (
    <span className={cx("whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-black", classes[tone])}>
      {children}
    </span>
  );
}

export function AddButton({
  onClick,
  children,
  tone = "emerald",
  disabled,
}: {
  onClick: () => void;
  children: React.ReactNode;
  tone?: "emerald" | "slate";
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cx(
        "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-black shadow-sm transition disabled:cursor-not-allowed disabled:opacity-40",
        tone === "emerald"
          ? "bg-emerald-600 text-white hover:bg-emerald-700"
          : "bg-slate-900 text-white hover:bg-slate-800",
      )}
    >
      {children}
    </button>
  );
}

export function EmptyAdd({
  onClick,
  emoji,
  title,
  subtitle,
}: {
  onClick: () => void;
  emoji: string;
  title: string;
  subtitle: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-slate-50 px-6 py-9 text-center transition hover:border-emerald-300 hover:bg-emerald-50/40"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-2xl shadow-sm">
        {emoji}
      </div>
      <span className="mt-3 text-sm font-black text-slate-700">{title}</span>
      <span className="mt-1 text-xs text-slate-400">{subtitle}</span>
    </button>
  );
}

export function IconButton({
  onClick,
  label,
  children,
  danger,
}: {
  onClick: () => void;
  label: string;
  children: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cx(
        "rounded-lg p-1.5 transition",
        danger
          ? "text-slate-300 hover:bg-rose-50 hover:text-rose-500"
          : "text-slate-400 hover:bg-slate-100 hover:text-slate-700",
      )}
    >
      {children}
    </button>
  );
}
