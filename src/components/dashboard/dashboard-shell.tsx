import Link from "next/link";
import { LayoutDashboard, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { LogoutButton } from "@/components/auth/logout-button";
import { Badge } from "@/components/ui/badge";

interface DashboardShellProps {
  username: string;
  children: ReactNode;
}

export function DashboardShell({ username, children }: DashboardShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6">
          <Link href="/dashboard" className="flex items-center gap-3">
            <span className="flex size-8 items-center justify-center rounded-md border border-border bg-background text-accent">
              <LayoutDashboard className="size-4" />
            </span>
            <div className="flex flex-col">
              <span className="text-sm font-semibold tracking-tight text-foreground">
                ECLIPSE
              </span>
              <span className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                Freshers&apos; Night Admin
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Badge
              variant="outline"
              className="gap-1.5 border-border bg-background px-2.5 py-1 text-xs font-normal text-muted-foreground"
            >
              <ShieldCheck className="size-3.5 text-accent" />
              {username}
            </Badge>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        {children}
      </main>
    </div>
  );
}
