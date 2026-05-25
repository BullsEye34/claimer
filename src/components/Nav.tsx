"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useUser } from "./UserContext";

const STAFF_LINKS = [
  { href: "/",          label: "Dashboard"  },
  { href: "/claims",    label: "Claims"     },
  { href: "/fraud",     label: "Fraud"      },
  { href: "/analytics", label: "Analytics"  },
  { href: "/settings",  label: "Settings"   },
];

const CUSTOMER_LINKS = [
  { href: "/claims",     label: "My Claims" },
  { href: "/claims/new", label: "New Claim" },
  { href: "/settings",   label: "Settings"  },
];

const ROLE_BADGE: Record<string, string> = {
  CUSTOMER: "bg-blue-100 text-blue-700",
  AGENT:    "bg-green-100 text-green-700",
  MANAGER:  "bg-amber-100 text-amber-800",
  ADMIN:    "bg-red-100 text-red-700",
};

export function Nav() {
  const pathname = usePathname();
  const router   = useRouter();
  const user     = useUser();

  // Don't render on login page
  if (pathname === "/login") return null;

  const links = user?.role === "CUSTOMER" ? CUSTOMER_LINKS : STAFF_LINKS;

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-0 z-50">
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="flex items-center h-14 gap-8">
          <span className="font-semibold text-gray-900 text-sm tracking-tight shrink-0">
            InsurTech POC
          </span>

          <div className="flex gap-1 flex-1">
            {links.map((link) => {
              // Active: exact match for "/" and Dashboard, prefix match for others
              const active =
                link.href === "/" || link.href === "/claims/new"
                  ? pathname === link.href
                  : pathname === link.href || pathname.startsWith(link.href + "/");
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "px-3 py-1.5 rounded text-sm font-medium transition-colors",
                    active
                      ? "bg-gray-100 text-gray-900"
                      : "text-gray-500 hover:text-gray-900 hover:bg-gray-50"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>

          {user && (
            <div className="flex items-center gap-3 shrink-0">
              <div className="text-right">
                <p className="text-xs font-medium text-gray-900 leading-none">{user.name}</p>
                <span
                  className={cn(
                    "text-[10px] font-bold px-1.5 py-0.5 rounded mt-0.5 inline-block",
                    ROLE_BADGE[user.role] ?? "bg-gray-100 text-gray-600"
                  )}
                >
                  {user.role}
                </span>
              </div>
              <button
                onClick={handleLogout}
                className="text-xs px-3 py-1.5 border border-gray-300 rounded-lg hover:bg-gray-50 text-gray-500 hover:text-gray-900 transition-colors"
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
