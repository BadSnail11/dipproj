"use client";

import { fixtureCompareRows } from "@/lib/fixtures/compare";
import type { CompareRow } from "@/lib/types";

export type CompareQuery = {
  aStart: string;
  aEnd: string;
  bStart: string;
  bEnd: string;
};

/** STUB-COMPARE → GET /compare?aStart&aEnd&bStart&bEnd */
export function getCompare(_query: CompareQuery): CompareRow[] {
  void _query;
  return fixtureCompareRows;
}
