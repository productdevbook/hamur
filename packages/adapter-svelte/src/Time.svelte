<script lang="ts">
  import type { HTMLAttributes } from "svelte/elements"
  import { timeAttributes, timeView, watchTime, type TimeInput } from "hamur/adapter"
  import { useHeldApp } from "./hooks/held-app.ts"
  import { useRoute } from "./hooks/route.ts"

  type Props = TimeInput & Omit<HTMLAttributes<HTMLElement>, keyof TimeInput | "children">

  let props: Props = $props()
  const app = useHeldApp()
  const route = useRoute()
  let now: number | undefined = $state()
  const view = $derived(timeView(app, route.path, props, now))
  const attributes = $derived(timeAttributes(props))
  const interval = $derived(view.interval)
  $effect(() => {
    if (interval === undefined) return
    return watchTime(interval, (next) => {
      now = next
    })
  })
</script>

<time {...attributes} datetime={view.iso} data-locale={view.locale} data-time-zone={view.timeZone}>{view.text}</time>
