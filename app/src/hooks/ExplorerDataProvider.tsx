import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { loadExplorerData } from "../data/loadExplorerData";
import type { LoadState } from "../data/loadExplorerData";
import { ExplorerDataContext } from "./explorerDataContext";

/** Loads the public catalogue once for the whole app (header snapshot date and every page share it). The
 * path is relative to Vite's BASE_URL, so the build works from any static sub-path. */
export function ExplorerDataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    loadExplorerData(`${import.meta.env.BASE_URL}data/explorer-data.json`).then((result) => {
      if (!cancelled) setState(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return <ExplorerDataContext.Provider value={state}>{children}</ExplorerDataContext.Provider>;
}
