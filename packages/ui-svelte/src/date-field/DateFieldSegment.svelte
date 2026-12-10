<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { useSegmentFieldSegment } from './segmentFieldParts.svelte'
  import type { DateFieldSegmentProps } from './types'

  /**
   * One segment of the value. An editable segment (year, month, day, hour, minute, second,
   * millisecond, day period) is a real `<input>` with the spinbutton role; a literal (`/`, `:`)
   * is a `<span>` hidden from assistive technology.
   * Renders an `<input>`, or a `<span>` for a literal.
   */
  let {
    segment: segmentProp,
    ref = $bindable(null),
    children,
    ...rest
  }: DateFieldSegmentProps = $props()

  const view = useSegmentFieldSegment(() => segmentProp)
  const part = usePart(
    'date-field',
    'segment',
    () => ({ segment: segmentProp }),
    () => (view.segment.editable ? rest : { ...rest, children: children ?? text }),
    { ref: (node) => (ref = node as HTMLInputElement | null) },
  )
</script>

{#snippet text()}{view.segment.text}{/snippet}
<Part {part} tag={view.segment.editable ? 'input' : 'span'} />
