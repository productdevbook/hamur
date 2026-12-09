import { createAttachmentKey } from 'svelte/attachments'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { useFormControl } from '../internals/primitive-form.svelte'
import { nameComponent } from '../internals/primitive.svelte'
import { textarea } from './textareaRender.svelte'

type Props = Record<string | symbol, any>

nameComponent('textarea-autosize', 'TextareaAutosize')

/** A `style` string as the record the sizing checks for the properties it owns. */
function styleRecord(style: unknown): Record<string, unknown> | undefined {
  if (typeof style === 'string') {
    const record: Record<string, unknown> = {}
    for (const declaration of style.split(';')) {
      const colon = declaration.indexOf(':')
      if (colon > 0)
        record[declaration.slice(0, colon).trim()] = declaration.slice(colon + 1).trim()
    }
    return record
  }
  return style && typeof style === 'object' ? (style as Record<string, unknown>) : undefined
}

/** The author's `rows` and `style`, which the sizing checks and warns about. */
export function useTextareaAutosizeOptions(
  _uid: string,
  _authored: () => Props,
  rest: () => Props,
) {
  return () => ({ rows: rest().rows, authorStyle: styleRecord(rest().style) })
}

/** `rows` is the sizing's: the part writes it from the first text. */
export function useTextareaAutosize(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  const control = useFormControl(instance, uid, options, () => {
    const { rows: _rows, ...rest } = restProps()
    return rest
  })
  const key = createAttachmentKey()
  return () => ({
    ...control.rest(),
    render: restProps().render ?? textarea,
    [key]: (node: HTMLElement) => {
      control.ref(node)
      return () => control.ref(null)
    },
  })
}
