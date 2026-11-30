"use client";

import { IntegrationRuntime } from "@/components/shared/integration-runtime";
import { CartProvider } from "@/lib/cart-context";
import { AppToaster } from "./app-toaster";
import { ClickLimit } from "@/components/shared/click-limit";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <IntegrationRuntime />
      <ClickLimit />
      {children}
      <AppToaster />
    </CartProvider>
  );
}
