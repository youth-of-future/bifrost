import { useCallback, useState } from "react";
import { readPrivateOverlayFile } from "../data/privateOverlay";
import type { PrivateLoadResult } from "../data/privateOverlay";

export interface PrivateOverlayState {
  result: PrivateLoadResult;
  importFile: (file: File) => Promise<void>;
  clear: () => void;
}

/** In-memory only: nothing here is written to disk, local storage, or any external service.
 * Persistent personal progress is reserved for CP7B.4. */
export function usePrivateOverlay(): PrivateOverlayState {
  const [result, setResult] = useState<PrivateLoadResult>({ status: "empty" });

  const importFile = useCallback(async (file: File) => {
    const loaded = await readPrivateOverlayFile(file);
    setResult(loaded);
  }, []);

  const clear = useCallback(() => setResult({ status: "empty" }), []);

  return { result, importFile, clear };
}
