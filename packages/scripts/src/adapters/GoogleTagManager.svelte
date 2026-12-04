<script lang="ts">
  import { untrack } from "svelte"
  import type { ScriptTrigger } from "../types.ts"
  import { googleTagManagerPageView, triggerOption } from "./svelte-facades.ts"
  import { useScriptGoogleTagManager } from "./svelte-script.ts"
  import { useScriptEventPage } from "./svelte-page.ts"

  let { id, trigger }: { id: string; trigger?: ScriptTrigger } = $props()
  useScriptGoogleTagManager({ id: untrack(() => id) }, triggerOption(untrack(() => trigger)))
  useScriptEventPage(googleTagManagerPageView)
</script>
