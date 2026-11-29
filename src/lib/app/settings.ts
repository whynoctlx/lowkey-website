/** Web shim for Lowkey's settings storage: reads & writes localStorage (in-memory under /demo?embed). */
/** Settings › Themes: each card's html class for its light mode (`light-pal`) and its dark one (`dark-pal`), by index. */
export const LIGHT_PALS = ["", "paper", "snow", "latte", "mint", "mauve"];
export const DARK_PALS = ["", "black", "pine", "mocha", "frappe", "macchiato"];
export function remember(k: string, v: string | null) {
  try {
    if (v == null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {}
}
