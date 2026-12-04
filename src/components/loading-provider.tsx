"use client";

import { createContext, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";

export const LOADING_DURATION = 7_000;

const LoadingContext = createContext({
  enabled: false,
  showLoading: () => {},
  withLoading: <T,>(operation: () => Promise<T>) => operation(),
  withRedirectLoading: <T,>(operation: () => Promise<T>) => operation(),
  navigate: (operation: () => void) => operation(),
});

export function useLoading() {
  return useContext(LoadingContext);
}

export function useLoadingFetch() {
  const { withLoading } = useLoading();
  return useCallback(
    (input: RequestInfo | URL, init?: RequestInit) => withLoading(() => fetch(input, init)),
    [withLoading],
  );
}

function PendingPage({ beginLoading }: { beginLoading: () => () => void }) {
  useEffect(() => beginLoading(), [beginLoading]);
  return null;
}

export function LoadingProvider({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
  const [minimumVisible, setMinimumVisible] = useState(enabled);
  const [pendingOperations, setPendingOperations] = useState(0);
  const [navigationPending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const showLoading = useCallback(() => {
    if (!enabled) return;

    setMinimumVisible(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMinimumVisible(false), LOADING_DURATION);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;

    showLoading();
    function showOnHistoryNavigation(event: PopStateEvent | PageTransitionEvent) {
      if (event.type === "popstate" || (event as PageTransitionEvent).persisted) showLoading();
    }

    window.addEventListener("popstate", showOnHistoryNavigation);
    window.addEventListener("pageshow", showOnHistoryNavigation);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("popstate", showOnHistoryNavigation);
      window.removeEventListener("pageshow", showOnHistoryNavigation);
    };
  }, [enabled, showLoading]);

  const beginLoading = useCallback(() => {
    showLoading();
    setPendingOperations((count) => count + 1);
    return () => setPendingOperations((count) => count - 1);
  }, [showLoading]);

  const withLoading = useCallback(async <T,>(operation: () => Promise<T>): Promise<T> => {
    if (!enabled) return operation();

    const finish = beginLoading();
    try {
      return await operation();
    } finally {
      finish();
    }
  }, [beginLoading, enabled]);

  const withRedirectLoading = useCallback(<T,>(operation: () => Promise<T>) => {
    if (!enabled) return operation();

    // A full-page redirect would remove the indicator before the minimum elapsed.
    return withLoading(async () => {
      await new Promise<void>((resolve) => setTimeout(resolve, LOADING_DURATION));
      return operation();
    });
  }, [enabled, withLoading]);

  const navigate = useCallback((operation: () => void) => {
    if (!enabled) return operation();

    showLoading();
    startTransition(operation);
  }, [enabled, showLoading]);

  const context = useMemo(
    () => ({ enabled, showLoading, withLoading, withRedirectLoading, navigate }),
    [enabled, showLoading, withLoading, withRedirectLoading, navigate],
  );

  return (
    <LoadingContext.Provider value={context}>
      {enabled ? <Suspense fallback={<PendingPage beginLoading={beginLoading} />}>{children}</Suspense> : children}
      {enabled && (minimumVisible || pendingOperations > 0 || navigationPending) && (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex justify-center px-4" role="status">
          <div className="flex items-center gap-2 rounded-full border bg-background px-4 py-2 text-sm font-medium text-foreground shadow-md">
            <Loader2 aria-hidden="true" className="h-4 w-4 text-primary motion-safe:animate-spin" />
            Đang tải...
          </div>
        </div>
      )}
    </LoadingContext.Provider>
  );
}
