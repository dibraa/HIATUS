import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthTicket } from "@/components/auth/auth-ticket";
import { TextLink } from "@/components/ui/text-link";
import { ControlSkeleton, FieldSkeleton } from "@/components/ui/skeleton";
import { LoginForm } from "./login-form";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { firstAllowed } from "@/lib/permissions";
import { getAuthenticationOptions } from "@/lib/authentication-options";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "customer" ? "/" : firstAllowed(user.role, user.permissions));
  const authentication = await getAuthenticationOptions();
  return (
    <AuthTicket
      collage
      label="Log in"
      title="Welcome back."

      footer={
        <>
          No account yet? <TextLink href="/signup">Create one</TextLink>
        </>
      }
    >
      {/* Suspense: LoginForm reads the `next` search param, which opts the
          subtree into client-side rendering. */}
      <Suspense fallback={<FormSkeleton />}>
        <LoginForm authentication={authentication} />
      </Suspense>
    </AuthTicket>
  );
}

/** The real form's shape — two fields and the submit — so nothing jumps when
 *  it swaps in. */
function FormSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <FieldSkeleton />
      <FieldSkeleton />
      <ControlSkeleton className="mt-1" />
    </div>
  );
}
