/**
 * What DateField, TimeField, DateTimeField, MonthField and YearField share on web (dom's
 * `defineSegmentField` parts): the Root is form-associated with no hidden input and its Field's
 * control through `SegmentFieldLink`, and adds its value text as its next sibling; an Input with
 * no children of the author's renders one Segment per segment of the model, a wrapped `<input>`
 * or a `<span>` for a literal; a Segment's input shows the part's text as a controlled input does.
 */
import type { FieldSegment } from '@hamur/ui-core'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import {
  SegmentFieldLink,
  getSegmentFieldSegment,
  segmentFieldModel,
} from '@hamur/ui-dom/segment-field'
import type { SegmentFieldApi } from '@hamur/ui-dom/segment-field'
import { contains } from '@hamur/ui-utils/shadowDom'
import { changeEvents } from './events'
import { groupRoot, isRtl } from './field'
import { defineControl } from './form'
import { authorLabels, authorNamed } from './labels'
import { listForm } from './list-form'
import { hasChildren } from './primitive'
import type { Elements, PartHooks, Tags } from './primitive'
import { fallbackText, textControl } from './text'

type View = { state: unknown; options: unknown }

const group = groupRoot(SegmentFieldLink, { legend: true, scoped: false, groupField: true })
const modelOf = ({ state, options }: View) => segmentFieldModel(state, options)

/** The value text as the Root's next sibling, where the five render it, kept when the markup has it. */
function valueTextAfter(element: HTMLElement, name: string) {
  if (element.nextElementSibling?.localName === name) return undefined
  const made = element.ownerDocument.createElement(name)
  element.after(made)
  return () => made.remove()
}

const rootHooks = (valueText: (host: HTMLElement) => string, field: boolean): PartHooks => ({
  ...(field ? group : { groupField: true }),
  options: (host) => {
    // An `auto-complete` outside the kind's values reaches the controller, which warns of it as in the five.
    const autoComplete = host.getAttribute('auto-complete')
    return {
      ...authorLabels(host),
      ...changeEvents(host, ['incomplete']),
      ...(autoComplete !== null && { autoComplete }),
      direction: isRtl(host) ? 'rtl' : 'ltr',
    }
  },
  bind(element, instance, part) {
    // A `<label for>` clicks the root it names from outside it: the first empty segment takes the focus.
    const labelled = (event: Event) => {
      const { clientX, clientY } = event as MouseEvent
      const at = element.ownerDocument.elementFromPoint?.(clientX, clientY)
      if (event.target === element && at && !contains(element, at))
        (instance.api as SegmentFieldApi).controller.focusFirstInvalid()
    }
    element.addEventListener('click', labelled)
    const stops = [
      field ? group.bind!(element, instance, part) : undefined,
      valueTextAfter(element, valueText(part.host)),
      () => element.removeEventListener('click', labelled),
    ]
    return () => {
      for (const stop of stops) stop?.()
    }
  },
})

/** The shape of the segments: a Segment is an input or a span by its place. */
const shapeOf = (segments: readonly FieldSegment[]) =>
  segments.map((segment) => (segment.editable ? 'i' : 's')).join('')

const input: PartHooks = {
  bind(element, instance) {
    const name = element.localName.replace(/-input$/, '-segment')
    if (hasChildren(element)) {
      // A server template's segments, in the model's order, take their segment from it.
      const { segments } = modelOf(instance)
      const written = [...element.children].filter((child) => child.localName === name)
      written.forEach((child, index) => {
        const part = child as Element & { segment?: FieldSegment }
        if (!part.segment && segments[index]) part.segment = segments[index]
      })
      return
    }
    const document = element.ownerDocument
    let made: HTMLElement[] = []
    let shape = ''
    const build = () => {
      const { segments } = modelOf(instance)
      if (shapeOf(segments) === shape) return
      shape = shapeOf(segments)
      for (const old of made) old.remove()
      made = segments.map((segment) => {
        const part = document.createElement(name) as HTMLElement & { segment?: FieldSegment }
        part.segment = segment
        part.append(document.createElement(segment.editable ? 'input' : 'span'))
        return part
      })
      element.append(...made)
    }
    build()
    let queued = false
    const stop = instance.watch((tracker) => {
      if (shapeOf(modelOf(instance.view(tracker)).segments) === shape || queued) return
      queued = true
      queueMicrotask(() => {
        queued = false
        if (!instance.destroyed) build()
      })
    })
    return () => {
      stop()
      for (const old of made) old.remove()
    }
  },
}

const literal = fallbackText((view, host) => {
  const own = (host as { segment?: FieldSegment }).segment
  if (!own) return null
  const segment = getSegmentFieldSegment(modelOf(view), own)
  return segment.editable ? null : segment.text
})

const segment: PartHooks = {
  bind: (element, instance, part) =>
    (element.localName === 'input' ? textControl : literal).bind!(element, instance, part),
}

const valueText: PartHooks = {
  ...fallbackText((view) => modelOf(view).valueText),
  rootOf: (host) => host.previousElementSibling,
}

/**
 * The form side: the controller writes the hidden input's value and validity after each change
 * (`flush`), which the form reads once it did.
 */
class SegmentForm extends listForm({ slots: ['hiddenInput'], main: 'hiddenInput' }) {
  protected override also(cleanups: (() => void)[]) {
    super.also(cleanups)
    const { instance } = this
    let queued = false
    cleanups.push(
      instance.watch((tracker) => {
        void (instance.view(tracker).state as { revision: number }).revision
        if (queued) return
        queued = true
        queueMicrotask(() => {
          queued = false
          if (instance.destroyed) return
          ;(instance.api as SegmentFieldApi).controller.flush()
          this.syncForm()
        })
      }),
    )
  }
}

/** A range picker's Input: its Field validates the picker's input, not this one. */
class UnlinkedSegmentForm extends SegmentForm {
  protected override holdInputRef() {}
}

export interface SegmentFieldOptions {
  /** The element names, where they are not the primitive's (a picker's Control and its parts). */
  names?: { readonly root: string; readonly parts: string } | undefined
  /** What the Root reads and binds besides its own (a picker's field props). */
  root?: PartHooks | undefined
  /** Whether the Root is its Field's control: a range picker's Inputs are not. */
  field?: boolean | undefined
}

/** The elements of a segment field: its Root, Input, Segment, Clear and value text. */
export function defineSegmentField<P extends Primitive, const T extends Tags<P>>(
  primitive: P,
  tags: T,
  { names, root: extra, field = true }: SegmentFieldOptions = {},
): Elements<P, T> {
  const valueTextName = (host: HTMLElement) =>
    names ? `${names.parts}-value-text` : `${host.localName}-value-text`
  const base = rootHooks(valueTextName, field)
  const root: PartHooks = extra
    ? {
        ...base,
        ...extra,
        options: (host) => ({ ...base.options!(host), ...extra.options?.(host) }),
        bind(element, instance, part) {
          const stops = [base.bind!(element, instance, part), extra.bind?.(element, instance, part)]
          return () => {
            for (let index = stops.length - 1; index >= 0; index--) {
              const stop = stops[index]
              if (stop) stop()
            }
          }
        },
      }
    : base
  return defineControl(primitive, tags, {
    names,
    formAssociated: true,
    form: field ? SegmentForm : UnlinkedSegmentForm,
    parts: { root, input, segment, clear: authorNamed, valueText },
  })
}
