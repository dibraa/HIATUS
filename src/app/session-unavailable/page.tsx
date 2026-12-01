import type { Metadata } from "next";
import { buttonClasses } from "@/components/ui/button";
import { sessionReturnTo } from "@/lib/session";

export const metadata: Metadata = { title: "Connection interrupted" };

export default async function SessionUnavailablePage({ searchParams }: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = sessionReturnTo((await searchParams).next);
  return (
    <section className="mx-auto max-w-lg py-12" aria-labelledby="session-heading">
      <h1 id="session-heading" className="display text-4xl text-ink">Connection interrupted</h1>
      <p className="mt-4 text-ink-soft">We couldn’t check your session. Try again in a moment.</p>
      {/* Full browser document load ensures session, chrome, and chunks reload cleanly after an outage. */}
      <a
        href={next}
        data-click-limit="off"
        className={buttonClasses("primary", "md", "mt-6")}
      >
        Try again
      </a>
    </section>
  );
}
