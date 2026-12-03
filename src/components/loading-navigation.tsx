"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, type ComponentProps, type MouseEventHandler } from "react";
import { useLoading } from "@/components/loading-provider";

export function useLoadingRouter() {
  const router = useRouter();
  const { enabled, navigate } = useLoading();

  return useMemo(() => enabled ? {
    ...router,
    push: (...args: Parameters<typeof router.push>) => navigate(() => router.push(...args)),
    replace: (...args: Parameters<typeof router.replace>) => navigate(() => router.replace(...args)),
    refresh: () => navigate(() => router.refresh()),
  } : router, [enabled, navigate, router]);
}

function useLoadingClick(
  onClick: MouseEventHandler<HTMLAnchorElement> | undefined,
  replace?: boolean,
  scroll?: boolean,
): MouseEventHandler<HTMLAnchorElement> | undefined {
  const { enabled, showLoading } = useLoading();
  const router = useLoadingRouter();

  if (!enabled) return onClick;

  return (event) => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const anchor = event.currentTarget;
    const url = new URL(anchor.href);
    if (url.origin !== window.location.origin) return;

    if (anchor.hasAttribute("download") || (anchor.target && anchor.target !== "_self")) {
      showLoading();
      return;
    }

    const destination = url.pathname + url.search;
    if (destination === window.location.pathname + window.location.search && url.hash) return;

    event.preventDefault();
    if (replace) router.replace(url.href, { scroll });
    else router.push(url.href, { scroll });
  };
}

export function LoadingLink({ onClick, replace, scroll, ...props }: ComponentProps<typeof Link>) {
  const handleClick = useLoadingClick(onClick, replace, scroll);
  return <Link {...props} replace={replace} scroll={scroll} onClick={handleClick} />;
}

export function LoadingAnchor({ onClick, ...props }: ComponentProps<"a">) {
  const handleClick = useLoadingClick(onClick);
  return <a {...props} onClick={handleClick} />;
}
