"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LOADING_DURATION, useLoading } from "@/components/loading-provider";
import type { Product } from "@/lib/types";

export const ALL_CATEGORY_ID = "all";
export const ALL_SERIES_ID = "";

const SYT_SERIES_GROUPS = [
  {
    id: "group:cardio-pilates",
    name: "Cardio - Pilates",
    series: new Set(["ZF", "ZFYLJ", "WG", "T", "SYT-QX", "SYT-QB", "SYT-PL", "SL"]),
  },
  {
    id: "group:home-accessories",
    name: "Home phụ kiện",
    series: new Set(["Q", "SQ", "HC", "F"]),
  },
];

function getSeriesFilterOption(product: Product, hasFactoryFilter: boolean) {
  const { series, factoryName } = product;
  if (!series) return null;

  if (hasFactoryFilter && factoryName.trim().toUpperCase() === "SYT") {
    const normalizedSeries = series.trim().toUpperCase();
    const group = SYT_SERIES_GROUPS.find((group) => group.series.has(normalizedSeries));
    if (group) return group;
  }

  return { id: `series:${series}`, name: series };
}

export function useProductFilters(
  products: Product[],
  { waitForResults = false }: { waitForResults?: boolean } = {},
) {
  const { enabled, showLoading } = useLoading();
  const shouldWait = enabled && waitForResults;
  const [productsLoading, setProductsLoading] = useState(shouldWait);
  const resultsTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [factoryId, setFactoryId] = useState("");
  const [category, setCategory] = useState(ALL_CATEGORY_ID);
  const [seriesFilterId, setSeries] = useState(ALL_SERIES_ID);
  const [search, setSearch] = useState("");

  const startResultsLoading = useCallback(() => {
    if (!shouldWait) return;

    setProductsLoading(true);
    clearTimeout(resultsTimer.current);
    resultsTimer.current = setTimeout(() => setProductsLoading(false), LOADING_DURATION);
  }, [shouldWait]);

  useEffect(() => {
    startResultsLoading();
    return () => clearTimeout(resultsTimer.current);
  }, [startResultsLoading]);

  const productsInFactory = useMemo(
    () => (factoryId ? products.filter((p) => p.factoryId === factoryId) : products),
    [products, factoryId],
  );
  const productsInCategory = useMemo(
    () =>
      category === ALL_CATEGORY_ID
        ? productsInFactory
        : productsInFactory.filter((p) => p.categoryId === category),
    [productsInFactory, category],
  );

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of productsInFactory) {
      counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1);
    }
    return counts;
  }, [productsInFactory]);

  const seriesOptions = useMemo(() => {
    const options = new Map<string, { id: string; name: string; count: number }>();
    for (const product of productsInCategory) {
      const option = getSeriesFilterOption(product, !!factoryId);
      if (!option) continue;
      const existing = options.get(option.id);
      if (existing) existing.count += 1;
      else options.set(option.id, { id: option.id, name: option.name, count: 1 });
    }
    return Array.from(options.values()).sort(
      (a, b) =>
        Number(b.id.startsWith("group:")) - Number(a.id.startsWith("group:")) ||
        a.name.localeCompare(b.name),
    );
  }, [productsInCategory, factoryId]);

  const normalizedSearch = search.trim().toLowerCase();
  const displayedProducts = useMemo(() => {
    const list =
      seriesFilterId === ALL_SERIES_ID
        ? productsInCategory
        : productsInCategory.filter((p) => getSeriesFilterOption(p, !!factoryId)?.id === seriesFilterId);
    if (!normalizedSearch) return list;
    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(normalizedSearch) ||
        p.model.toLowerCase().includes(normalizedSearch),
    );
  }, [productsInCategory, factoryId, seriesFilterId, normalizedSearch]);

  function startFilterLoading() {
    showLoading();
    startResultsLoading();
  }

  function handleFactoryChange(nextFactoryId: string) {
    if (nextFactoryId !== factoryId) startFilterLoading();
    setFactoryId(nextFactoryId);
    if (seriesFilterId === ALL_SERIES_ID) return;
    const hasSeries = nextFactoryId !== "" && products.some(
      (p) =>
        p.factoryId === nextFactoryId &&
        (category === ALL_CATEGORY_ID || p.categoryId === category) &&
        getSeriesFilterOption(p, true)?.id === seriesFilterId,
    );
    if (!hasSeries) setSeries(ALL_SERIES_ID);
  }

  function handleCategoryChange(nextCategory: string) {
    if (nextCategory !== category || seriesFilterId !== ALL_SERIES_ID) startFilterLoading();
    setCategory(nextCategory);
    setSeries(ALL_SERIES_ID);
  }

  function handleSeriesChange(nextSeries: string) {
    if (nextSeries !== seriesFilterId) startFilterLoading();
    setSeries(nextSeries);
  }

  function handleSearchChange(nextSearch: string) {
    if (nextSearch.trim().toLowerCase() !== normalizedSearch) startFilterLoading();
    setSearch(nextSearch);
  }

  return {
    factoryId,
    category,
    series: seriesFilterId,
    search,
    factoryProductCount: productsInFactory.length,
    categoryProductCount: productsInCategory.length,
    categoryCounts,
    seriesOptions,
    productsLoading: shouldWait && productsLoading,
    startResultsLoading,
    displayedProducts,
    handleFactoryChange,
    handleCategoryChange,
    setSeries: handleSeriesChange,
    setSearch: handleSearchChange,
  };
}
