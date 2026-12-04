import { onMount } from "svelte"
import { useServerHead } from "@hamur/adapter-svelte"
import { facadeHead } from "../runtime/facade.ts"
import {
  elementTrigger,
  idleTrigger,
  interactionTrigger,
  wantsFacade,
  type TriggerHandle,
} from "../runtime/triggers.ts"
import type {
  ScriptTriggerElementOptions,
  ScriptTriggerIdleTimeoutOptions,
  ScriptTriggerInteractionOptions,
} from "../types.ts"

function armed(handle: TriggerHandle): Promise<void> {
  onMount(() => handle.arm())
  return handle.promise
}

/** A promise for `trigger` that resolves after `requestIdleCallback`, or `timeout` ms (default 3000); on the server it never settles. */
export function useScriptTriggerIdleTimeout(options: ScriptTriggerIdleTimeoutOptions = {}): Promise<void> {
  return armed(idleTrigger(options))
}

/** Resolves on the first of `events` on `target` (default `window`); the passive listeners go when one fires or the component is destroyed. */
export function useScriptTriggerInteraction({ events, target }: ScriptTriggerInteractionOptions = {}): Promise<void> {
  return armed(interactionTrigger(events, () => target ?? window))
}

/** Resolves when `el()` is visible, on `"mouseover"` or on the listed events; a facade's click from before hydration counts. */
export function useScriptTriggerElement({
  trigger,
  el,
}: ScriptTriggerElementOptions<() => Element | undefined>): Promise<void> {
  if (wantsFacade(trigger)) useServerHead(facadeHead())
  return armed(elementTrigger(trigger, el))
}
