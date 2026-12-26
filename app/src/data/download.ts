/** Saves text as a file on the user's device (user-initiated only; nothing leaves the browser). Returns false
 * where the browser cannot create object URLs (e.g. the test environment). */
export function downloadText(filename: string, text: string, mime: string): boolean {
  if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function") return false;
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
  return true;
}
