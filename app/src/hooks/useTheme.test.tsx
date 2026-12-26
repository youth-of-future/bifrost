import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useTheme } from "./useTheme";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useTheme", () => {
  it("defaults a new viewer to dark even when the system prefers light, without writing the default to storage", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const { result } = renderHook(() => useTheme());
    expect(result.current.preference).toBe("dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(localStorage.getItem("ioe-theme-preference")).toBeNull();
  });

  it("preserves an explicitly saved light or system preference", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    localStorage.setItem("ioe-theme-preference", "light");
    const a = renderHook(() => useTheme());
    expect(a.result.current.preference).toBe("light");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    a.unmount();
    localStorage.setItem("ioe-theme-preference", "system");
    const b = renderHook(() => useTheme());
    expect(b.result.current.preference).toBe("system");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  });

  it("switching to light updates the DOM attribute and persists the choice", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const { result } = renderHook(() => useTheme());
    act(() => result.current.setPreference("light"));
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(localStorage.getItem("ioe-theme-preference")).toBe("light");
  });

  it("switching to dark updates the DOM attribute", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const { result } = renderHook(() => useTheme());
    act(() => result.current.setPreference("dark"));
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  });

  it("reads a previously saved preference from localStorage on mount", () => {
    localStorage.setItem("ioe-theme-preference", "dark");
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const { result } = renderHook(() => useTheme());
    expect(result.current.preference).toBe("dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  });
});
