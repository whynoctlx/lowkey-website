import { redirect } from "@sveltejs/kit";

// The terms live at /tos; /terms stays as an old address.
export function load() {
  redirect(308, "/tos");
}
