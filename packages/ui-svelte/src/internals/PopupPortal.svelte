<script lang="ts">
  import {
    ownerVisuallyHidden,
    placeAfterPortalNode,
    placeTriggerGuardAfterPortalNode,
  } from '@hamur/ui-dom/popups/portalOwner'
  import { styleToString } from '@hamur/ui-core'
  import FocusGuard from './FocusGuard.svelte'
  import Part from './Part.svelte'
  import type { PopupPortal } from './primitive-popup.svelte'

  let { portal, tag }: { portal: PopupPortal; tag: string } = $props()

  // The guards and the owner render where the Portal is declared; when a portal node follows them
  // in the same parent, they move after it, as React places them.
  let owner = $state.raw<HTMLElement | null>(null)
  $effect(() => {
    const guards = portal.guards
    const node = portal.node
    if (guards && node) {
      placeTriggerGuardAfterPortalNode(portal.triggerGuard, node)
      placeAfterPortalNode(node, [portal.refs?.beforeOutsideRef.current ?? null, owner, portal.refs?.afterOutsideRef.current ?? null])
    }
  })
  // A node moved after the portal node is outside the range Svelte removes with this component.
  const removeWhenDestroyed = (node: Element) => () => node.remove()
</script>

{#if portal.guards}
  <FocusGuard
    data-type="outside"
    onElement={(value: HTMLElement | null) => portal.refs && (portal.refs.beforeOutsideRef.current = value)}
    onfocus={(event: FocusEvent) => portal.guards?.beforeOutside(event)}
  />
{/if}<!--
-->{#if portal.guards}
  <span
    bind:this={owner}
    {@attach removeWhenDestroyed}
    role={portal.guards.ownerRole} aria-owns={portal.node!.id || undefined}
    style={styleToString(ownerVisuallyHidden as Record<string, unknown>)}
  ></span>
{/if}<!--
-->{#if portal.target}<Part part={portal.part} {tag} />{/if}<!--
-->{#if portal.guards}
  <FocusGuard
    data-type="outside"
    onElement={(value: HTMLElement | null) => portal.refs && (portal.refs.afterOutsideRef.current = value)}
    onfocus={(event: FocusEvent) => portal.guards?.afterOutside(event)}
  />
{/if}
