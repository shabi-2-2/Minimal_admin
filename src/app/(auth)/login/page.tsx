import { redirect } from "next/navigation";
import { LoginShell } from "@/components/auth/login-shell";
import { getSession } from "@/lib/auth";

export default async function LoginPage() {
  const session = await getSession();
  if (session) {
    redirect("/dashboard");
  }

  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <LoginShell />
    </main>
  );
}
