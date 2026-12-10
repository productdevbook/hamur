import { createTextVNode, normalizeStyle } from 'vue'
import type { VNode } from 'vue'
import type { FieldRootState, ChangeEventDetails, TextareaAutosizeActions } from '@hamur/ui-core'
import { textareaAutosizePrimitive, textareaAutosizeTags } from '@hamur/ui-dom/textarea-autosize'
import { createParts } from '../primitive'
import type { RootCapability } from '../primitive'
import { nativeFormControl, withoutAttrs } from '../primitive-form'

export type { TextareaAutosizeActions }
export type TextareaAutosizeState = FieldRootState
export type TextareaAutosizeChangeEventDetails = ChangeEventDetails

/** The author's style object is checked for the properties the sizing owns; `rows` is ignored with a warning. */
const textareaAutosize: RootCapability = {
  ...nativeFormControl,
  props: { autoFocus: Boolean },
  before(props, attrs) {
    return () => {
      const style = typeof props.style === 'function' ? undefined : normalizeStyle(props.style)
      return {
        authorStyle: style && typeof style === 'object' ? style : undefined,
        rows: attrs.rows,
      }
    }
  },
  setup(instance, props, attrs, expose, sync) {
    const control = nativeFormControl.setup(instance, props, attrs, expose, sync)
    return {
      ...control,
      // The text is the textarea's content, so the server markup, hydration and a reset carry it.
      wrap(children: ((slot: any) => VNode[]) | undefined) {
        const text =
          props.value === undefined && props.defaultValue != null ? String(props.defaultValue) : ''
        return (
          text ? (slot: any) => [...(children?.(slot) ?? []), createTextVNode(text)] : children
        ) as (slot: any) => VNode[]
      },
      attrs: (rest) =>
        control.attrs(
          withoutAttrs(rest, ['rows'], props.autoFocus ? { autoFocus: true } : {}) as never,
        ),
    }
  },
}

/**
 * A native textarea that grows with its text between `minRows` and `maxRows` and works with
 * Field. Renders a `<textarea>` element.
 */
export const TextareaAutosize = createParts(
  textareaAutosizePrimitive,
  textareaAutosizeTags,
  textareaAutosize,
).Root
