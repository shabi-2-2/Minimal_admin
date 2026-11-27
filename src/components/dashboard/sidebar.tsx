"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  LayoutDashboard,
  ShieldCheck,
  Upload,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { GOOGLE_SHEETS_SHORTCUTS } from "@/lib/google-sheets-config";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  {
    href: "/dashboard",
    label: "Overview",
    icon: LayoutDashboard,
    exact: true,
  },
  {
    href: "/dashboard/registrations",
    label: "Registrations",
    icon: Users,
  },
  {
    href: "/dashboard/teacher-attendance",
    label: "Teacher Attendance",
    icon: Upload,
  },
  {
    href: "/dashboard/check-ins",
    label: "Event Check-ins",
    icon: CheckCircle2,
  },
];

interface SidebarContentProps {
  username: string;
  onNavigate?: () => void;
  showCloseButton?: boolean;
}

function SidebarContent({
  username,
  onNavigate,
  showCloseButton = false,
}: SidebarContentProps) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col bg-card text-foreground">
      {/* Brand header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-5">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-3"
        >
          <span className="flex size-8 items-center justify-center rounded-md border border-border bg-background text-xs font-semibold tracking-wider text-accent">
            EC
          </span>
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-semibold tracking-tight text-foreground">
              ECLIPSE
            </span>
            <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
              FRESHERS&apos; NIGHT
            </span>
          </div>
        </Link>

        {showCloseButton ? (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close navigation menu"
            className="inline-flex size-8 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:hidden"
          >
            <X className="size-4" />
          </button>
        ) : null}
      </div>

      {/* Main navigation and Google Sheets shortcuts */}
      <div className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        <nav aria-label="Dashboard navigation" className="space-y-1">
          <p className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Administration
          </p>
          {NAV_ITEMS.map((item) => {
            const isActive = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors",
                  isActive
                    ? "border border-border bg-background font-medium text-foreground"
                    : "border border-transparent text-muted-foreground hover:bg-background/70 hover:text-foreground"
                )}
              >
                <Icon
                  className={cn(
                    "size-4 shrink-0",
                    isActive ? "text-accent" : "text-muted-foreground"
                  )}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-1 border-t border-border pt-5">
          <div className="flex items-center justify-between px-2.5 pb-1.5">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
              Google Sheets
            </p>
            <span className="text-[10px] font-medium uppercase tracking-wider text-accent">
              Placeholder
            </span>
          </div>

          {GOOGLE_SHEETS_SHORTCUTS.map((sheet) => (
            <a
              key={sheet.id}
              href={sheet.href}
              target="_blank"
              rel="noopener noreferrer"
              title={`${sheet.label} — ${sheet.description} (Placeholder URL for Phase 3)`}
              className="group flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-background/70 hover:text-foreground"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <FileSpreadsheet className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-accent" />
                <span className="truncate">{sheet.label}</span>
              </span>
              <ExternalLink className="size-3 shrink-0 opacity-60 transition-opacity group-hover:opacity-100" />
            </a>
          ))}
        </div>
      </div>

      {/* Authenticated administrator footer */}
      <div className="shrink-0 space-y-3 border-t border-border bg-background/40 p-4">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-card text-accent">
            <ShieldCheck className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-foreground">
              {username}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Authorized Admin
            </p>
          </div>
        </div>
        <div className="[&>button]:w-full">
          <LogoutButton />
        </div>
      </div>
    </div>
  );
}

interface SidebarProps {
  username: string;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export function Sidebar({
  username,
  mobileOpen,
  onMobileClose,
}: SidebarProps) {
  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-border bg-card lg:block xl:w-72">
        <div className="sticky top-0 h-screen">
          <SidebarContent username={username} />
        </div>
      </aside>

      {/* Mobile collapsible drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-foreground/25 backdrop-blur-[1px]"
            onClick={onMobileClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-card shadow-lg">
            <SidebarContent
              username={username}
              onNavigate={onMobileClose}
              showCloseButton
            />
          </aside>
        </div>
      ) : null}
    </>
  );
}
