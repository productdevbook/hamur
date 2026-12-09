<script lang="ts">
  import {
    calendarHiddenInputs,
    calendarStatus,
  } from '@hamur/ui-dom/calendar-primitive'
  import type { AnyInstance } from '@hamur/ui-core/primitive/index'
  import Part from '../internals/Part.svelte'
  import { useFieldContext } from '../internals/internals.svelte'
  import { usePart, useSelect } from '../internals/primitive.svelte'
  import { assignRef, getHiddenInputType } from '../internals/valuePopup.svelte'
  import CalendarHiddenInput from './CalendarHiddenInput.svelte'

  let {
    instance,
    options,
    rest,
  }: {
    instance: AnyInstance
    uid: string
    options: () => Record<string, any>
    rest: () => Record<string, any>
  } = $props()

  const field = useFieldContext()
  const { validation } = field
  // svelte-ignore state_referenced_locally
  const name = instance.primitive.name
  type Inputs = ReturnType<typeof calendarHiddenInputs>
  const selectInputs = <T>(pick: (inputs: Inputs) => T) =>
    // svelte-ignore state_referenced_locally
    useSelect(instance, (state, config) => pick(calendarHiddenInputs(state, config)))
  // svelte-ignore state_referenced_locally
  const status = useSelect(instance, calendarStatus)
  const entries = selectInputs((inputs) => inputs.entries.map((entry) => entry.key).join('\n'))
  const nativeType = selectInputs((inputs) => inputs.input.type)
  const startValue = selectInputs((inputs) => inputs.input.value)
  const endValue = selectInputs((inputs) => inputs.endInput?.value)
  // A `multiple` calendar has no native type: it is `hidden` unless the Field or a name needs the input.
  const type = $derived(
    nativeType.value === undefined
      ? getHiddenInputType(
          field.provided,
          field.name ?? options().name,
          undefined,
          Boolean(options().required),
          rest().inputRef,
        )
      : undefined,
  )
  function ref(node: HTMLElement | null) {
    validation.inputRef.current = node as HTMLInputElement | null
    assignRef(rest().inputRef, node)
  }
  const statusPart = usePart(
    name,
    'status',
    () => ({}),
    () => ({ children: statusText }),
    { presence: false },
  )
</script>

{#snippet statusText()}{status.value}{/snippet}

<CalendarHiddenInput {name} slot="hiddenInput" {type} defaultValue={startValue.value} {ref} /><CalendarHiddenInput {name} slot="endInput" defaultValue={endValue.value} />{#each entries.value ? entries.value.split('\n') : [] as entry (entry)}<CalendarHiddenInput {name} slot="entry" {entry} />{/each}<Part part={statusPart} tag="span" />
