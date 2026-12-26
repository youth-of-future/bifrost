// AP-09.1: which time zone "Your time" is shown in. A browser-local UI preference (not planner data, not exported):
// null means "this device's zone". It changes only the converted "Your time" line; the time as published, its source
// zone and date-only deadlines are never altered.
import { useSyncExternalStore } from "react";
import { browserTimeZone } from "../data/deadlines";

export const DISPLAY_TZ_KEY = "bifrost-display-timezone";
const EVENT = "bifrost:display-timezone";

function read(): string | null {
  try {
    const v = localStorage.getItem(DISPLAY_TZ_KEY);
    return v && isValidTimeZone(v) ? v : null;
  } catch {
    return null;
  }
}

export function isValidTimeZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function setDisplayTimeZone(zone: string | null): void {
  try {
    if (zone) localStorage.setItem(DISPLAY_TZ_KEY, zone);
    else localStorage.removeItem(DISPLAY_TZ_KEY);
  } catch {
    /* UI preference only */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** The chosen zone (or null for the device's own) and the zone actually used for "Your time". */
export function useDisplayTimeZone(): { preference: string | null; zone: string | null } {
  const preference = useSyncExternalStore(subscribe, read, () => null);
  return { preference, zone: preference ?? browserTimeZone() };
}

/** Zones offered first: the device's (added by the picker) and the zones of study destinations. */
export const COMMON_ZONES = [
  "Europe/London",
  "Europe/Dublin",
  "Europe/Lisbon",
  "Europe/Madrid",
  "Europe/Paris",
  "Europe/Brussels",
  "Europe/Amsterdam",
  "Europe/Berlin",
  "Europe/Copenhagen",
  "Europe/Oslo",
  "Europe/Stockholm",
  "Europe/Helsinki",
  "Europe/Rome",
  "Europe/Vienna",
  "Europe/Prague",
  "Europe/Warsaw",
  "Europe/Budapest",
  "Europe/Athens",
  "Europe/Istanbul",
  "America/Toronto",
  "America/New_York",
  "Asia/Dubai",
  "Asia/Tokyo",
  "Australia/Sydney",
  "UTC",
];
