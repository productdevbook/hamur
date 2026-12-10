<script lang="ts">
  import { getContext } from 'svelte'
  import Part from '../internals/Part.svelte'
  import {
    provideDefaultFieldContext,
    useBaseUiId,
    useLabelableContext,
  } from '../internals/internals.svelte'
  import { requireRoot } from '../internals/options.svelte'
  import { within } from '../internals/primitive-popup.svelte'
  import { usePart, useSelect } from '../internals/primitive.svelte'
  import type { ComboboxInputProps } from './types'

  let { id, disabled, ref = $bindable(null), ...rest }: ComboboxInputProps = $props()
  const instance = requireRoot('combobox')
  const insidePopup = getContext(within('combobox')) === 'positioner'
  const rootId = useSelect(instance, (_, options) => options.id as string | undefined)
  const labelable = useLabelableContext()
  const inputId = useBaseUiId(() => id ?? (insidePopup ? undefined : rootId.value))
  // The popup's own input is not the Field's control: a Field control rendered inside sees none.
  if (insidePopup) provideDefaultFieldContext()
  const part = usePart(
    'combobox',
    'input',
    () => ({ disabled, insidePopup, fieldLabelId: labelable.labelId }),
    () => ({ ...rest, id: inputId.value }),
    {
      ref: (node) => (ref = node as HTMLInputElement | null),
      attach: (element) => {
        const parent = element.parentElement!
        const watch = new MutationObserver((records) => {
          const dismiss = parent.querySelector(':scope > span[aria-label="Dismiss"]')
          const first = dismiss && records.flatMap((record) => [...record.addedNodes]).find(
            (node) => node instanceof Element && node !== dismiss && node.compareDocumentPosition(dismiss) & 4,
          )
          if (first) parent.insertBefore(dismiss!, first)
        })
        watch.observe(parent, { childList: true })
        return () => watch.disconnect()
      },
    },
  )
</script>

<Part {part} tag="input" />
