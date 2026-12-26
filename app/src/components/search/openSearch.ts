/** Opens the global search from anywhere (the shell owns the palette and listens for this event). */
export const OPEN_SEARCH_EVENT = "bifrost:open-search";
export function openSearch(): void {
  window.dispatchEvent(new Event(OPEN_SEARCH_EVENT));
}
