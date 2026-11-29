/** Keyboard shortcuts as strings: modifiers then the key's physical code (layout independent), e.g. "Mod+Shift+KeyM".
 *  Mod is ⌘ on macOS, Ctrl elsewhere; Ctrl is the Control key on macOS only. "" is no shortcut. */
type Press = { code: string; key: string; metaKey: boolean; ctrlKey: boolean; altKey: boolean; shiftKey: boolean };

/** The shortcut a key press makes; null while only modifiers are down. */
export function combo(e: Press, mac: boolean): string | null {
  if (!e.code || ["Meta", "Control", "Alt", "Shift", "OS"].includes(e.key) || /^(Meta|Control|Alt|Shift|OS)/.test(e.code)) return null;
  const m: string[] = [];
  if (mac ? e.metaKey : e.ctrlKey) m.push("Mod");
  if (mac && e.ctrlKey) m.push("Ctrl");
  if (e.altKey) m.push("Alt");
  if (e.shiftKey) m.push("Shift");
  return [...m, e.code].join("+");
}

const GLYPH: Record<string, string> = {
  ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]",
  Backslash: "\\", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/", Backquote: "`",
};
const MAC_MOD: Record<string, string> = { Ctrl: "⌃", Alt: "⌥", Shift: "⇧", Mod: "⌘" };
const PC_MOD: Record<string, string> = { Mod: "Ctrl", Alt: "Alt", Shift: "Shift" };

/** How a shortcut reads: "⌥⇧⌘M" on macOS, "Ctrl+Alt+Shift+M" elsewhere; `names` words keys like Space. */
export function label(c: string, mac: boolean, names: Record<string, string> = {}): string {
  if (!c) return "";
  const parts = c.split("+");
  const code = parts.pop()!;
  const key = names[code] ?? GLYPH[code] ?? code.replace(/^(Key|Digit)/, "").replace(/^Numpad/, "Num ");
  if (mac) return ["Ctrl", "Alt", "Shift", "Mod"].filter((m) => parts.includes(m)).map((m) => MAC_MOD[m]).join("") + key;
  return [...["Mod", "Alt", "Shift"].filter((m) => parts.includes(m)).map((m) => PC_MOD[m]), key].join("+");
}

/** Taken by Lowkey itself, the system or text editing: never a player shortcut. */
const RESERVED = [
  "Mod+KeyF", "Mod+Shift+KeyF", "Mod+BracketLeft", "Mod+BracketRight", "Mod+Comma", "Mod+KeyQ", "Mod+KeyW", "Mod+KeyH", "Mod+KeyM",
  "Mod+KeyA", "Mod+KeyC", "Mod+KeyV", "Mod+KeyX", "Mod+KeyZ", "Mod+Shift+KeyZ", "Mod+KeyY",
  "Escape", "Tab", "Shift+Tab", "Enter", "Backspace", "Delete",
];
export const reserved = (c: string, mac: boolean) => RESERVED.includes(c) || (!mac && (c === "Alt+ArrowLeft" || c === "Alt+ArrowRight" || c === "Alt+F4"));

/** Where a key press lands: a text field, a slider, another control, or elsewhere (null). */
export type Target = "text" | "slider" | "button" | null;
/** A shortcut the focused element needs itself: typing (and moving the caret) in a field, arrows on a slider, a bare
 *  key on a button (Space presses it). */
export function blocked(c: string, at: Target): boolean {
  const parts = c.split("+");
  const code = parts[parts.length - 1];
  const mod = parts.includes("Mod") || parts.includes("Ctrl");
  if (at === "text") return !mod || /^(Arrow|Home|End|Page|Backspace|Delete)/.test(code);
  if (at === "slider") return parts.length === 1 || code.startsWith("Arrow");
  if (at === "button") return parts.length === 1;
  return false;
}
