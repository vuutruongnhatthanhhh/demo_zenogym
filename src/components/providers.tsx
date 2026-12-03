"use client";

import { Toaster } from "sonner";
import { LoadingProvider } from "@/components/loading-provider";

export function Providers({ children, loadingEnabled }: { children: React.ReactNode; loadingEnabled: boolean }) {
  return (
    <>
      <LoadingProvider enabled={loadingEnabled}>{children}</LoadingProvider>
      <Toaster richColors position="top-right" />
    </>
  );
}
