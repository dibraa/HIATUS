"use client";

import { RetryButton } from "@/components/ui/retry-button";

export default function AppError() {
  return (
    <section className="mx-auto max-w-lg py-12" aria-labelledby="error-heading">
      <h1 id="error-heading" className="display text-4xl text-ink">Connection interrupted</h1>
      <p className="mt-4 text-ink-soft">
        Something went wrong while loading this page. Try again to reload.
      </p>
      <RetryButton variant="primary" className="mt-6" />
    </section>
  );
}
