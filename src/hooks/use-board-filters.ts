"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  applyBoardFiltersToSearchParams,
  DEFAULT_BOARD_FILTERS,
  parseBoardFiltersFromSearchParams,
  type BoardFilterState,
} from "@/lib/board/filters";

export const BOARD_FILTERS_SYNC_EVENT = "taskflow:url-filters-sync";

function areFiltersEqual(a: BoardFilterState, b: BoardFilterState): boolean {
  return (
    a.search === b.search &&
    a.assigneeId === b.assigneeId &&
    a.priority === b.priority &&
    a.tagId === b.tagId &&
    a.onlyOverdue === b.onlyOverdue &&
    a.onlyMine === b.onlyMine
  );
}

function syncUrlWithoutNavigation(pathname: string, params: URLSearchParams) {
  if (typeof window === "undefined") {
    return;
  }
  const query = params.toString();
  const nextUrl = query ? `${pathname}?${query}` : pathname;
  window.history.replaceState(null, "", nextUrl);
  window.dispatchEvent(new CustomEvent(BOARD_FILTERS_SYNC_EVENT));
}

export function useBoardFilters() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchKey = searchParams.toString();

  const [filters, setFiltersState] = useState<BoardFilterState>(() =>
    parseBoardFiltersFromSearchParams(searchParams)
  );

  useEffect(() => {
    const parsed = parseBoardFiltersFromSearchParams(
      new URLSearchParams(searchKey)
    );
    setFiltersState((prev) => (areFiltersEqual(prev, parsed) ? prev : parsed));
  }, [searchKey]);

  useEffect(() => {
    const handleSync = () => {
      if (typeof window === "undefined") return;
      const parsed = parseBoardFiltersFromSearchParams(
        new URLSearchParams(window.location.search)
      );
      setFiltersState((prev) =>
        areFiltersEqual(prev, parsed) ? prev : parsed
      );
    };

    window.addEventListener(BOARD_FILTERS_SYNC_EVENT, handleSync);
    window.addEventListener("popstate", handleSync);
    return () => {
      window.removeEventListener(BOARD_FILTERS_SYNC_EVENT, handleSync);
      window.removeEventListener("popstate", handleSync);
    };
  }, []);

  const setFilters = useCallback(
    (next: BoardFilterState) => {
      setFiltersState(next);
      const current = new URLSearchParams(
        typeof window !== "undefined" ? window.location.search : searchKey
      );
      const updated = applyBoardFiltersToSearchParams(current, next);
      syncUrlWithoutNavigation(pathname, updated);
    },
    [pathname, searchKey]
  );

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_BOARD_FILTERS);
  }, [setFilters]);

  return {
    filters,
    setFilters,
    resetFilters,
  };
}
