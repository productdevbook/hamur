<script lang="ts">
  import type { Snippet } from 'svelte'
  import { autocompleteKind } from '@hamur/ui-dom/autocomplete'
  import {
    createSpotlightCommandOptions,
    spotlightCommandPrimitive,
    spotlightPrimitive,
  } from '@hamur/ui-dom/spotlight'
  import ComboboxInputs from '../combobox/ComboboxInputs.svelte'
  import { useRootLink, useRootOptions } from '../combobox/comboboxParts.svelte'
  import { requireRoot } from '../internals/options.svelte'
  import { usePopupRoot } from '../internals/primitive-popup.svelte'
  import { familyOf, useSelect } from '../internals/primitive.svelte'

  // The command instance the Popup makes: Autocomplete's, with the options the Root gives it.
  let { children }: { children?: Snippet | undefined } = $props()
  const uid = $props.id()
  const root = requireRoot(familyOf(spotlightPrimitive))
  const given = useSelect(root, createSpotlightCommandOptions(root))
  const options = () => given.value
  const supplied = useRootOptions(options, uid)
  const popup = usePopupRoot(spotlightCommandPrimitive, () => ({ ...options(), ...supplied() }), uid)
  useRootLink(autocompleteKind, popup.instance, options)
</script>

{@render children?.()}<ComboboxInputs instance={popup.instance} {uid} {options} />
