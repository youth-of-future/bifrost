import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

export type QueryValue = string | string[] | boolean | null | undefined;

/** Page state kept in the URL query (inside the HashRouter hash, e.g. #/programmes?funding=full-cost), so a
 * filtered view can be linked to, reloaded and navigated back to. No global state library is involved.
 * Lists repeat the key (?country=Italy&country=Spain); booleans are "1" when on and absent when off. Updates
 * replace the current history entry, so typing in a search box does not flood the back button. */
export function useQueryState() {
  const [params, setParams] = useSearchParams();

  const update = useCallback(
    (changes: Record<string, QueryValue>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(changes)) {
            next.delete(key);
            if (Array.isArray(value)) value.forEach((v) => next.append(key, v));
            else if (value === true) next.set(key, "1");
            else if (typeof value === "string" && value !== "") next.set(key, value);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  return {
    params,
    list: (key: string) => params.getAll(key),
    text: (key: string) => params.get(key) ?? "",
    flag: (key: string) => params.get(key) === "1",
    update,
  };
}
