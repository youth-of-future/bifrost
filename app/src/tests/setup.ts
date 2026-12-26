import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";

// AP-07: since jsdom 29 (upgraded to clear the parse5 advisory) the first render of a lazily loaded route can
// exceed Testing Library's 1 s default when 18 files run in parallel. findBy* may wait up to 3 s; no
// assertion is weakened.
configure({ asyncUtilTimeout: 3000 });

// jsdom does not implement File.prototype.text() (a standard browser API that readPrivateOverlayFile
// relies on) - polyfill it via FileReader so the real production code can be exercised unmodified.
if (typeof File !== "undefined" && !File.prototype.text) {
  File.prototype.text = function (this: File) {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(this);
    });
  };
}

// AP-04: jsdom has no IndexedDB. fake-indexeddb provides a spec-compliant in-memory implementation; a fresh
// factory per test keeps every test's personal planner isolated (like separate browser profiles).
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach } from "vitest";

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});
