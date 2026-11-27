import Link from "next/link";
import { ArrowLeft, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

export function LoginShell() {
  return (
    <div className="w-full max-w-md space-y-6">
      <div className="space-y-1.5 text-center">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-accent">
          ECLIPSE — FRESHERS&apos; NIGHT
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Administrator Sign In
        </h1>
        <p className="text-sm text-muted-foreground">
          Authorized event staff portal.
        </p>
      </div>

      <Card className="border border-border ring-0">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-base font-medium">
            <Lock className="size-4 text-accent" />
            Credentials
          </CardTitle>
          <CardDescription>
            Authentication endpoints will be enabled in Phase 2.
          </CardDescription>
        </CardHeader>

        <Separator />

        <CardContent className="space-y-4 pt-5">
          <div className="space-y-2">
            <Label htmlFor="admin-email">Email</Label>
            <Input
              id="admin-email"
              type="email"
              placeholder="admin@eclipse-event.org"
              disabled
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="admin-password">Password</Label>
            <Input
              id="admin-password"
              type="password"
              placeholder="••••••••••••"
              disabled
            />
          </div>
          <Button type="button" className="w-full h-10" disabled>
            Sign In (Phase 2)
          </Button>
        </CardContent>

        <CardFooter className="justify-center bg-transparent border-t border-border py-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            Back to portal home
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
