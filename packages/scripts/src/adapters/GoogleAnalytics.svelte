<script lang="ts">
  import { untrack } from "svelte"
  import type { ScriptTrigger } from "../types.ts"
  import { googleAnalyticsPageView, triggerOption } from "./svelte-facades.ts"
  import { useScriptGoogleAnalytics } from "./svelte-script.ts"
  import { useScriptEventPage } from "./svelte-page.ts"

  let { id, trigger }: { id: string; trigger?: ScriptTrigger } = $props()
  useScriptGoogleAnalytics({ id: untrack(() => id) }, triggerOption(untrack(() => trigger)))
  useScriptEventPage(googleAnalyticsPageView)
</script>
