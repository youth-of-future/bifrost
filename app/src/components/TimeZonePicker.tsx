import { useId, useMemo } from "react";
import { Globe } from "lucide-react";
import { browserTimeZone } from "../data/deadlines";
import { COMMON_ZONES, setDisplayTimeZone, useDisplayTimeZone } from "../hooks/useDisplayTimeZone";

const pretty = (z: string) => z.replace(/_/g, " ");

/** Chooses the zone for "Your time" in deadline details. Published times and date-only deadlines are unaffected. */
export function TimeZonePicker() {
  const id = useId();
  const { preference } = useDisplayTimeZone();
  const device = browserTimeZone();
  const zones = useMemo(() => {
    let all: string[] = [];
    try {
      all = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? [];
    } catch {
      all = [];
    }
    const common = COMMON_ZONES.filter((z) => z !== device);
    const rest = all.filter((z) => !common.includes(z) && z !== device);
    if (preference && preference !== device && !common.includes(preference) && !rest.includes(preference)) rest.unshift(preference);
    return { common, rest };
  }, [device, preference]);
  return (
    <div className="ap-tzpicker">
      <label htmlFor={id} className="ap-tzpicker__label">
        <Globe size={16} aria-hidden="true" />
        Show “Your time” in
      </label>
      <select id={id} className="ap-select" value={preference ?? ""} onChange={(e) => setDisplayTimeZone(e.target.value || null)} aria-describedby={`${id}-note`}>
        <option value="">This device{device ? ` (${pretty(device)})` : ""}</option>
        <optgroup label="Common zones">
          {zones.common.map((z) => (
            <option key={z} value={z}>
              {pretty(z)}
            </option>
          ))}
        </optgroup>
        {zones.rest.length > 0 && (
          <optgroup label="All zones">
            {zones.rest.map((z) => (
              <option key={z} value={z}>
                {pretty(z)}
              </option>
            ))}
          </optgroup>
        )}
      </select>
      <p id={`${id}-note`} className="ap-tzpicker__note">
        Times as published, with their own zone, never change. A deadline with a date only is never given a time.
      </p>
    </div>
  );
}
