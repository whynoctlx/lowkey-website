import { remember } from "./settings";
import type { Ignored } from "./utils/ignored";

const read = (raw: string | null): Ignored => {
  try {
    const v = JSON.parse(raw ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
};

let stored: string | null = null;
try {
  stored = localStorage.getItem("ignored");
} catch {}
let pick = true;
try {
  pick = localStorage.getItem("ignored-pick") !== "off";
} catch {}

export const ignored = $state<{ by: Ignored; pick: boolean }>({ by: read(stored), pick });

export function setIgnoredPick(on: boolean) {
  ignored.pick = on;
  remember("ignored-pick", on ? "on" : "off");
}

export function setIgnored(uri: string, v: Ignored[string] | null) {
  const { [uri]: _, ...rest } = ignored.by;
  ignored.by = v ? { ...ignored.by, [uri]: v } : rest;
  remember("ignored", JSON.stringify(ignored.by));
}
