import { createContext } from "react";
import type { LoadState } from "../data/loadExplorerData";

export const ExplorerDataContext = createContext<LoadState | null>(null);
