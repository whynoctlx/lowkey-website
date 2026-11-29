import { remember } from "./settings";

/** The player's keyboard shortcuts (Settings › Player › Shortcuts), working anywhere in the window: kept as the ones
 *  changed from the defaults (`keys`, a setting in `KEEP`), so a new action starts on its default. */
export const ACTIONS = ["play", "prev", "next", "back", "fwd", "volUp", "volDown", "mute", "shuffle", "repeat", "viz", "queue"] as const;
export type Action = (typeof ACTIONS)[number];
export const KEYS_DEFAULT: Record<Action, string> = {
  play: "Space",
  prev: "Mod+ArrowLeft",
  next: "Mod+ArrowRight",
  back: "ArrowLeft",
  fwd: "ArrowRight",
  volUp: "ArrowUp",
  volDown: "ArrowDown",
  mute: "KeyM",
  shuffle: "Mod+KeyS",
  repeat: "Mod+KeyR",
  viz: "Mod+Shift+KeyV",
  queue: "KeyQ",
};

const read = (): Record<Action, string> => {
  const map = { ...KEYS_DEFAULT };
  try {
    const saved = JSON.parse(localStorage.getItem("keys") ?? "{}");
    for (const a of ACTIONS) if (typeof saved?.[a] === "string") map[a] = saved[a];
  } catch {}
  return map;
};
export const keys = $state<{ map: Record<Action, string> }>({ map: read() });

/** Binds a shortcut ("" clears it); one already held by another action leaves it. */
export function setKey(a: Action, c: string) {
  const map = { ...keys.map };
  if (c) for (const b of ACTIONS) if (map[b] === c) map[b] = "";
  map[a] = c;
  keys.map = map;
  const changed = Object.fromEntries(ACTIONS.filter((b) => map[b] !== KEYS_DEFAULT[b]).map((b) => [b, map[b]]));
  remember("keys", Object.keys(changed).length ? JSON.stringify(changed) : null);
}

export const actionOf = (c: string) => ACTIONS.find((a) => keys.map[a] === c);
