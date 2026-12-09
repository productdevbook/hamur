<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePopupTrigger } from '../internals/primitive-popup.svelte'
  import type { SelectTriggerProps } from './types'
  import { selectPrimitive as primitive } from '@hamur/ui-dom/select'
  import { useSelectTrigger } from './selectParts.svelte'

  let { id, disabled, nativeButton, ref = $bindable(null), ...rest }: SelectTriggerProps = $props()
  const uid = $props.id()
  useSelectTrigger(() => id)
  const part = usePopupTrigger(
    primitive,
    () => undefined,
    () => ({ key: id ?? `base-ui-${uid}`, disabled, nativeButton }),
    () => ({ ...rest, id }),
    { ref: (node) => (ref = node as typeof ref) },
  )
</script>

<Part {part} tag="button" />
