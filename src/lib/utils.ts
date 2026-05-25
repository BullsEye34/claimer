import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount);
}

export function fraudScoreColor(score: number) {
  if (score < 30) return "text-green-600";
  if (score < 60) return "text-yellow-600";
  return "text-red-600";
}

export function fraudScoreBg(score: number) {
  if (score < 30) return "bg-green-100 text-green-800";
  if (score < 60) return "bg-yellow-100 text-yellow-800";
  return "bg-red-100 text-red-800";
}

export function statusColor(status: string) {
  const map: Record<string, string> = {
    PENDING:        "bg-gray-100 text-gray-700",
    ANALYZING:      "bg-blue-100 text-blue-700",
    AWAITING_INFO:  "bg-purple-100 text-purple-700",
    PENDING_REVIEW: "bg-orange-100 text-orange-800",
    APPROVED:       "bg-green-100 text-green-800",
    FLAGGED:        "bg-yellow-100 text-yellow-800",
    REJECTED:       "bg-red-100 text-red-800",
  };
  return map[status] ?? "bg-gray-100 text-gray-700";
}
