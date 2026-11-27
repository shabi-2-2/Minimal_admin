import Link from "next/link";
import { ArrowRight, Lock, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export default function HomePage() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <Card className="w-full max-w-lg border border-border ring-0">
        <CardHeader className="space-y-2 pb-4">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-accent">
            Event Administration
          </p>
          <CardTitle className="text-2xl font-semibold tracking-tight text-foreground">
            ECLIPSE — FRESHERS&apos; NIGHT
          </CardTitle>
          <CardDescription className="text-sm leading-relaxed text-muted-foreground">
            Internal operations portal. Project foundation initialized for
            upcoming authentication and event management modules.
          </CardDescription>
        </CardHeader>

        <Separator />

        <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row">
          <Button
            nativeButton={false}
            render={<Link href="/login" />}
            className="flex-1 justify-between px-4 h-10"
          >
            <span className="inline-flex items-center gap-2">
              <Lock className="size-4" />
              Admin Sign In
            </span>
            <ArrowRight className="size-4" />
          </Button>
          <Button
            nativeButton={false}
            variant="outline"
            render={<Link href="/dashboard" />}
            className="flex-1 justify-between px-4 h-10"
          >
            <span className="inline-flex items-center gap-2">
              <LayoutDashboard className="size-4" />
              Dashboard Shell
            </span>
            <ArrowRight className="size-4 text-muted-foreground" />
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
