"use client";

import React from "react";
import { SubjectColorKey } from "@/types/school";

export const ORB_PALETTE: Record<SubjectColorKey, { light: string; dark: string }> = {
  mathematics: { light: "#C4B5FD", dark: "#6D4AE0" },
  physics: { light: "#A5F3FC", dark: "#0E8FA8" },
  english: { light: "#FBCFE8", dark: "#C2328A" },
  chemistry: { light: "#A7F3D0", dark: "#0F9D6B" },
  biology: { light: "#FDE68A", dark: "#D18A0B" },
  history: { light: "#FECACA", dark: "#D64545" },
};

export function SubjectOrb({
  color,
  size = 42,
}: {
  color: SubjectColorKey;
  size?: number;
}) {
  const { light, dark } = ORB_PALETTE[color] ?? ORB_PALETTE.mathematics;
  return (
    <div
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 30% 28%, ${light}, ${dark})`,
        boxShadow: `0 0 18px ${dark}77`,
      }}
      className="rounded-full shrink-0"
    />
  );
}

export function Avatar({
  name,
  size = 40,
}: {
  name: string;
  size?: number;
}) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <div
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        background: "linear-gradient(135deg, #9AA4BF, #5A6580)",
      }}
      className="rounded-full flex items-center justify-center font-display font-bold text-white text-xs shrink-0"
    >
      {initials}
    </div>
  );
}

export function ProgressBar({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div
      className="w-full overflow-hidden rounded-[3px]"
      style={{ height: 6, background: "rgba(255,255,255,0.14)" }}
    >
      <div
        style={{
          width: `${clamped}%`,
          height: "100%",
          borderRadius: 3,
          background: "var(--gradient-primary)",
        }}
        className="transition-all duration-300"
      />
    </div>
  );
}

export function DailyGoalRing({
  completed,
  target,
}: {
  completed: number;
  target: number;
}) {
  const pct = target > 0 ? Math.min(100, Math.round((completed / target) * 100)) : 0;
  const radius = 31;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  return (
    <div className="relative w-[76px] h-[76px] shrink-0 flex items-center justify-center">
      <svg aria-hidden="true" className="w-[76px] h-[76px] -rotate-90" viewBox="0 0 76 76">
        <circle
          cx="38"
          cy="38"
          r={radius}
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="6"
          fill="none"
        />
        <circle
          cx="38"
          cy="38"
          r={radius}
          stroke="#5EE1F5"
          strokeWidth="6"
          strokeLinecap="round"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute font-display text-[18px] font-bold text-[var(--text)]">
        {completed}/{target}
      </span>
    </div>
  );
}

export function PdfPageIcon({ label = "PDF" }: { label?: string }) {
  return (
    <div
      aria-hidden="true"
      className="w-[42px] h-[54px] rounded-[10px] bg-white p-1.5 flex flex-col justify-between shrink-0 shadow-sm"
    >
      <div className="space-y-1">
        <div className="h-1.5 w-6 rounded-full bg-[#EC4899]" />
        <div className="h-1 w-full rounded-full bg-[#CBD5E1]" />
        <div className="h-1 w-5 rounded-full bg-[#CBD5E1]" />
      </div>
      <span className="text-[9px] font-extrabold text-[#EC4899] tracking-tight leading-none">
        {label}
      </span>
    </div>
  );
}

export function LevelTag({ difficulty }: { difficulty?: string }) {
  const label =
    difficulty === "easy"
      ? "Beginner"
      : difficulty === "hard"
      ? "Advanced"
      : "Medium";

  const style =
    label === "Beginner"
      ? { color: "#6EE7B7", background: "rgba(110,231,183,0.16)" }
      : label === "Advanced"
      ? { color: "#C4B5FD", background: "rgba(196,181,253,0.2)" }
      : { color: "#FCD34D", background: "rgba(252,211,77,0.16)" };

  return (
    <span
      style={style}
      className="inline-block text-[11px] font-bold rounded-[10px] px-[9px] py-[3px]"
    >
      {label}
    </span>
  );
}

export function PageCountTag({ text }: { text: string }) {
  return (
    <span
      style={{ color: "#F4F6FF", background: "rgba(255,255,255,0.12)" }}
      className="inline-block text-[11px] font-bold rounded-[10px] px-[9px] py-[3px]"
    >
      {text}
    </span>
  );
}

export function StatusChip({ status }: { status: "not_started" | "opened" | "completed" }) {
  if (status === "completed") {
    return (
      <span
        style={{ color: "#6EE7B7", background: "rgba(110,231,183,0.16)" }}
        className="inline-flex items-center text-[11px] font-bold rounded-[10px] px-[9px] py-[3px]"
      >
        Completed
      </span>
    );
  }
  if (status === "opened") {
    return (
      <span
        style={{ color: "#5EE1F5", background: "rgba(94,225,245,0.16)" }}
        className="inline-flex items-center text-[11px] font-bold rounded-[10px] px-[9px] py-[3px]"
      >
        Opened
      </span>
    );
  }
  return (
    <span
      style={{ color: "#B4BCDD", background: "rgba(255,255,255,0.1)" }}
      className="inline-flex items-center text-[11px] font-bold rounded-[10px] px-[9px] py-[3px]"
    >
      Not started
    </span>
  );
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      style={{
        width: 42,
        height: 24,
        background: checked ? "var(--gradient-primary)" : "rgba(255,255,255,0.16)",
      }}
      className="rounded-full p-0.5 flex items-center transition-colors shrink-0"
    >
      <span
        className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-[18px]" : "translate-x-0"
        }`}
      />
    </button>
  );
}
