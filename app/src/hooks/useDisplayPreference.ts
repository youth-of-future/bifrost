import { useCallback, useState } from "react";
import type { useQueryState } from "./useQueryState";

/** Keys of the remembered display preferences (sort order and results view). They hold only option names such as
 * "deadline" or "table" - never personal data - and stay in this browser. Listed on the Data & privacy page. */
export const DISPLAY_PREFERENCE_KEYS = {
  programmeSort: "ioe-sort-programmes",
  programmeView: "ioe-view-programmes",
  scholarshipSort: "ioe-sort-scholarships",
} as const;

function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** A display choice resolved as: the URL (so a link reproduces a view) > the viewer's explicitly saved choice > the
 * default. Only an explicit change is saved; the default is never written, so a later change of default still
 * reaches viewers who never chose. */
export function useDisplayPreference<T extends string>(
  qs: ReturnType<typeof useQueryState>,
  param: string,
  storageKey: string,
  allowed: readonly T[],
  fallback: T,
): [T, (value: T) => void] {
  const [stored, setStored] = useState<T | null>(() => {
    const s = readStored(storageKey);
    return s !== null && (allowed as readonly string[]).includes(s) ? (s as T) : null;
  });
  const fromUrl = qs.text(param);
  const value: T = (allowed as readonly string[]).includes(fromUrl) ? (fromUrl as T) : (stored ?? fallback);
  const { update } = qs;
  const set = useCallback(
    (v: T) => {
      setStored(v);
      try {
        localStorage.setItem(storageKey, v);
      } catch {
        /* storage blocked: the choice still applies through the URL for this visit */
      }
      update({ [param]: v === fallback ? null : v });
    },
    [storageKey, update, param, fallback],
  );
  return [value, set];
}
