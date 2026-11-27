"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Menu, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface RouteMeta {
  title: string;
  breadcrumb: string;
  description: string;
}

function getRouteMeta(pathname: string): RouteMeta {
  if (pathname.startsWith("/dashboard/registrations")) {
    return {
      title: "Registrations",
      breadcrumb: "Registrations",
      description:
        "Review Final List submissions, QR email status, and check-in state.",
    };
  }
  if (pathname.startsWith("/dashboard/scanner")) {
    return {
      title: "QR Scanner",
      breadcrumb: "QR Scanner",
      description:
        "Scan student QR passes and record entry check-ins in Final List.",
    };
  }
  if (pathname.startsWith("/dashboard/teacher-attendance")) {
    return {
      title: "Teacher Attendance",
      breadcrumb: "Teacher Attendance",
      description: "Inspect faculty attendance records from Google Sheets.",
    };
  }
  if (pathname.startsWith("/dashboard/check-ins")) {
    return {
      title: "Event Check-ins",
      breadcrumb: "Event Check-ins",
      description: "Monitor gate check-in timestamps and Final List statuses.",
    };
  }
  return {
    title: "Overview",
    breadcrumb: "Overview",
    description: "ECLIPSE — Freshers' Night event administration summary.",
  };
}

interface HeaderProps {
  username: string;
  onOpenMobileNav: () => void;
}

export function Header({ username, onOpenMobileNav }: HeaderProps) {
  const pathname = usePathname();
  const meta = getRouteMeta(pathname);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-xs">
      <div className="mx-auto flex min-h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-foreground transition-colors hover:bg-muted lg:hidden"
          >
            <Menu className="size-4" />
          </button>

          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Link
                href="/dashboard"
                className="transition-colors hover:text-foreground"
              >
                Dashboard
              </Link>
              <ChevronRight className="size-3 shrink-0 text-border" />
              <span className="truncate text-accent">{meta.breadcrumb}</span>
            </div>
            <h1 className="truncate text-base font-semibold tracking-tight text-foreground sm:text-lg">
              {meta.title}
            </h1>
            <p className="hidden truncate text-xs text-muted-foreground sm:block">
              {meta.description}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center">
          <Badge
            variant="outline"
            className="gap-1.5 border-border bg-background px-2.5 py-1 text-xs font-normal text-foreground"
          >
            <ShieldCheck className="size-3.5 text-accent" />
            <span className="max-w-28 truncate sm:max-w-none">{username}</span>
          </Badge>
        </div>
      </div>
    </header>
  );
}
