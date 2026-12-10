import { createMemo, For, merge, omit, Show, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FieldSegment } from '@hamur/ui-core'
import { getSegmentFieldSegment } from '@hamur/ui-dom/segment-field'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { selectSegmentFieldModel, useSegmentFieldInstance } from './segmentField'

/** Whether two segment lists render the same parts: only the config changes these. */
const sameStructure = (a: FieldSegment[], b: FieldSegment[]) =>
  a.length === b.length &&
  a.every(
    (segment, i) =>
      segment.index === b[i].index &&
      segment.type === b[i].type &&
      segment.editable === b[i].editable &&
      (segment.editable || segment.text === b[i].text),
  )

// ---------------------------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------------------------
export interface DateFieldInputState {
  /** Whether focus is inside the field. */
  focused: boolean
  /** Whether the field is invalid. */
  invalid: boolean
}

export interface DateFieldInputProps extends Omit<PartProps<DateFieldInputState>, 'children'> {
  /**
   * The segments, or a function of them: `({ segments }) => ...`. Each segment is
   * `{ index, type, text, placeholder, value, min, max, editable }`. The function is called again
   * only when the segments themselves change (the locale, the hour cycle, the granularity); each
   * `Segment` follows its own text.
   */
  children?: JSX.Element | ((context: { segments: FieldSegment[] }) => JSX.Element) | undefined
  [attribute: string]: any
}

/**
 * The visual control: it wraps the segments. Its children are a function of the segments, since
 * their order depends on the locale; without children it renders every segment.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Date Field](https://base-ui.com/react/components/date-field)
 */
export function DateFieldInput(props: DateFieldInputProps) {
  const instance = useSegmentFieldInstance()
  const model = useSelect(instance, selectSegmentFieldModel)
  // New only when the segments change, not on every keystroke, so their inputs keep focus.
  const segments = createMemo(() => model().segments, { equals: sameStructure })
  const children = createMemo(() => props.children)
  const part = merge(omit(props, 'children'), {
    get children() {
      const child = children()
      const list = segments()
      // A function without parameters is an accessor of JSX (as Solid's `children` helper reads
      // it), not a function of the segments.
      if (typeof child === 'function' && child.length > 0) {
        return untrack(() =>
          (child as (context: { segments: FieldSegment[] }) => JSX.Element)({ segments: list }),
        )
      }
      if (child === undefined) {
        return <For each={list}>{(segment) => <DateFieldSegment segment={segment} />}</For>
      }
      return child
    },
  })
  return usePart(instance, 'input', part as UsePartProps, 'div')
}

// ---------------------------------------------------------------------------------------------
// Segment
// ---------------------------------------------------------------------------------------------

export interface DateFieldSegmentState {
  /** The kind of segment. */
  type: FieldSegment['type']
  /** Whether the segment is empty and shows its placeholder. */
  placeholder: boolean
  /** Whether the segment has focus. */
  focused: boolean
  /** Whether the field is invalid. */
  invalid: boolean
  /** Whether the field is disabled. */
  disabled: boolean
  /** Whether the field is read-only. */
  readOnly: boolean
}

export interface DateFieldSegmentProps extends PartProps<DateFieldSegmentState> {
  /** The segment to render, one of the `segments` the `Input` gives its children. */
  segment: FieldSegment
  [attribute: string]: any
}

/**
 * One segment of the value. An editable segment (year, month, day, hour, minute, second,
 * millisecond, day period) is a real `<input>` with the spinbutton role; a literal (`/`, `:`)
 * is a `<span>` hidden from assistive technology.
 * Renders an `<input>` element, or a `<span>` for a literal.
 *
 * Documentation: [Base UI Date Field](https://base-ui.com/react/components/date-field)
 */
export function DateFieldSegment(props: DateFieldSegmentProps) {
  const instance = useSegmentFieldInstance()
  const model = useSelect(instance, selectSegmentFieldModel)
  // Always the current segment: the one given may be from an earlier update.
  const segment = createMemo(() => getSegmentFieldSegment(model(), props.segment))
  const editable = createMemo(() => segment().editable)
  const literal = merge(props, {
    get children() {
      return props.children ?? segment().text
    },
  })
  return (
    <Show
      when={editable()}
      fallback={usePart(instance, 'segment', literal as UsePartProps, 'span')}
    >
      {usePart(instance, 'segment', props as UsePartProps, 'input')}
    </Show>
  )
}

// ---------------------------------------------------------------------------------------------
// Clear
// ---------------------------------------------------------------------------------------------

export interface DateFieldClearState {
  /** Whether no segment has a value. */
  empty: boolean
  /** Whether the field is disabled. */
  disabled: boolean
}

export interface DateFieldClearProps extends PartProps<DateFieldClearState> {
  [attribute: string]: any
}

/**
 * Clears the whole value, including a partly typed one. It is out of the tab order: Backspace
 * clears a segment from the keyboard.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Date Field](https://base-ui.com/react/components/date-field)
 */
export function DateFieldClear(props: DateFieldClearProps) {
  return usePart(useSegmentFieldInstance(), 'clear', props as UsePartProps, 'button')
}
