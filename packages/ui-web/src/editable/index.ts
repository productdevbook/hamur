import {
  EditableFieldLink,
  editablePrimitive,
  editableTags,
  warnEditableInputProps,
} from '@hamur/ui-dom/editable'
import { groupRoot } from '../internals/field'
import { defineControl } from '../internals/form'
import { authorLabels, authorNamed } from '../internals/labels'
import { listForm } from '../internals/list-form'
import { ELEMENT_PREFIX } from '../internals/prefix'
import type { PartHooks } from '../internals/primitive'
import { fallbackText, textControl } from '../internals/text'

const group = groupRoot(EditableFieldLink, { scoped: false, labelableId: true, groupField: true })
const STATUS = `${ELEMENT_PREFIX}-editable-status`

/** The status region as the Root's next sibling, as the five render it, kept when the markup has it. */
function statusAfter(element: HTMLElement) {
  if (element.nextElementSibling?.localName === STATUS) return undefined
  const made = element.ownerDocument.createElement(STATUS)
  element.after(made)
  return () => made.remove()
}

const placeholders = new WeakMap<Element, string | undefined>()

/** The author's `placeholder` on the Input's control, read before the part writes the Root's. */
const placeholderOf = (control: Element) => {
  if (!placeholders.has(control))
    placeholders.set(control, control.getAttribute('placeholder') ?? undefined)
  return placeholders.get(control)
}

const checked = new WeakSet<Element>()

/** The control stays in the document between edits, so it shows the draft by property (`textControl`). */
const input: PartHooks = {
  ...textControl,
  options(host) {
    const control = host.firstElementChild
    if (!control) return {}
    return { placeholder: placeholderOf(control), multiline: control.localName === 'textarea' }
  },
  // The Root's value and name the author wrote on the control, before the part writes the draft.
  attrs(attrs, _, target) {
    if (!checked.has(target)) {
      checked.add(target)
      const control = target as HTMLInputElement
      warnEditableInputProps({
        value: control.value || undefined,
        name: control.getAttribute('name') ?? undefined,
      })
      control.removeAttribute('name')
    }
    return attrs
  },
}

const parts = defineControl(editablePrimitive, editableTags, {
  formAssociated: true,
  form: listForm({ slots: ['hiddenInput', 'nameInput'], main: 'hiddenInput' }),
  parts: {
    root: {
      ...group,
      bind(element, instance, part) {
        const stops = [group.bind!(element, instance, part), statusAfter(element)]
        return () => {
          for (const stop of stops) stop?.()
        }
      },
    },
    // The value, or the placeholder while it is empty, unless the author wrote the content.
    preview: {
      ...fallbackText(({ state, options }) => {
        const { value } = state as { value: string }
        return value === '' ? ((options as { placeholder?: string }).placeholder ?? null) : value
      }),
      options: (host) => ({ 'aria-label': authorLabels(host)['aria-label'] }),
      // The author's `aria-labelledby` wins over the Field label's, as an app's prop does.
      attrs(attrs, _, target) {
        const labelledBy = authorLabels(target)['aria-labelledby']
        return labelledBy ? { ...attrs, 'aria-labelledby': labelledBy } : attrs
      },
    },
    input,
    editTrigger: authorNamed,
    submitTrigger: authorNamed,
    cancelTrigger: authorNamed,
    status: { rootOf: (host) => host.previousElementSibling },
  },
})

/**
 * A text shown as a button that turns into a text field to edit it in place:
 * `<hamur-editable>` around `<hamur-editable-preview>`, `<hamur-editable-input>` (your `<input>`
 * or `<textarea>`) and the trigger buttons. The root is the form control: it submits the value
 * under its `name`, and adds its status region as its next sibling.
 */
export const Editable = {
  Root: parts.Root,
  Preview: parts.Preview,
  Input: parts.Input,
  EditTrigger: parts.EditTrigger,
  SubmitTrigger: parts.SubmitTrigger,
  CancelTrigger: parts.CancelTrigger,
}
