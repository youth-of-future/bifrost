import { useContext } from "react";
import type { LoadState } from "../data/loadExplorerData";
import { ExplorerDataContext } from "./explorerDataContext";

export function useExplorerData(): LoadState {
  const state = useContext(ExplorerDataContext);
  if (!state) throw new Error("useExplorerData must be used inside <ExplorerDataProvider>");
  return state;
}
