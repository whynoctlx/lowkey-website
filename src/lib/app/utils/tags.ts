/** A name cut into its plain text and its bracketed parts ("[Gym] Hip hop" → tag "Gym", text "Hip hop"), in order;
 *  [...], (...) and <...>, unnested, not empty. A name without any comes back as one text part. */
export type Part = { text: string; tag?: true };

const TAG = /\[([^\[\]]+)\]|\(([^()]+)\)|<([^<>]+)>/g;

export function tagged(name: string): Part[] {
  const out: Part[] = [];
  let at = 0;
  for (const m of name.matchAll(TAG)) {
    const inner = (m[1] ?? m[2] ?? m[3]).trim();
    if (!inner) continue;
    const before = name.slice(at, m.index).trim();
    if (before) out.push({ text: before });
    out.push({ text: inner, tag: true });
    at = m.index + m[0].length;
  }
  const rest = name.slice(at).trim();
  if (rest || !out.length) out.push({ text: out.length ? rest : name });
  return out;
}
