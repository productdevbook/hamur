import { onMount } from "svelte"
import { useApp } from "@hamur/adapter-svelte"
import { onPageRendered } from "../runtime/page-event.ts"
import type { ScriptPage } from "../types.ts"

/** Runs `callback({ title, path })` after each client navigation, once the new head is applied; never on the first load, and it ends when the component is destroyed. A no-op on the server. */
export function useScriptEventPage(callback: (page: ScriptPage) => void): void {
  const app = useApp()
  onMount(() => onPageRendered(app, callback))
}
