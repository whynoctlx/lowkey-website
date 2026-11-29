/** A name edited in place (a new or renamed playlist or folder, a playlist's title): the field opens focused, its text
 *  selected. Enter or leaving it saves (an unchanged name changes nothing, nor a blank one unless `blank`, as a
 *  description may be), Esc gives up. A description edits in a textarea, one paragraph (Enter still saves). While the save runs
 *  the field stays, read-only, so the old name never flashes back; then `done`. */
export function edits(node: HTMLInputElement | HTMLTextAreaElement, o: { name: string; save: (name: string) => Promise<unknown>; done: () => void; blank?: boolean }) {
  let over = false;
  node.value = o.name;
  if (!document.documentElement.classList.contains("embed")) {
    node.focus({ preventScroll: true });
    node.select();
  }
  const end = async (keep: boolean) => {
    if (over) return;
    over = true;
    const name = node.value.trim();
    if (keep && (name || o.blank) && name !== o.name) {
      node.readOnly = true;
      await o.save(name).catch(() => {}); // the page shows the error; the name stays as it was
    }
    o.done();
  };
  const key = (e: Event) => {
    if (!(e instanceof KeyboardEvent)) return;
    if (e.key !== "Enter" && e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    end(e.key === "Enter");
  };
  const blur = () => end(true);
  node.addEventListener("keydown", key);
  node.addEventListener("blur", blur);
  return {
    destroy() {
      over = true;
      node.removeEventListener("keydown", key);
      node.removeEventListener("blur", blur);
    },
  };
}
