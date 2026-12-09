<script lang="ts">
  import type { AnyInstance } from '@hamur/ui-core/primitive/index'
  import Part from '../internals/Part.svelte'
  import { useFieldContext } from '../internals/internals.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { assignRef } from '../internals/valuePopup.svelte'
  import { isInWeekPickerCalendar } from './context'

  let {
    rest,
  }: {
    instance: AnyInstance
    uid: string
    options: () => Record<string, any>
    rest: () => Record<string, any>
  } = $props()

  const { validation } = useFieldContext()
  const renderHiddenInput = !isInWeekPickerCalendar()
  const part = usePart(
    'week-calendar',
    'hiddenInput',
    () => ({}),
    () => ({}),
    {
      presence: false,
      ref(node) {
        validation.inputRef.current = node as HTMLInputElement | null
        assignRef(rest().inputRef, node)
      },
    },
  )
</script>

{#if renderHiddenInput}<Part {part} tag="input" />{/if}
