import { flushSync, untrack } from 'svelte'
import { createAttachmentKey } from 'svelte/attachments'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  EditableFieldLink,
  editablePrimitive,
  warnEditableInputProps,
} from '@hamur/ui-dom/editable'
import {
  useFieldContext,
  useFormContext,
  useIdScope,
  useLabelableContext,
  useLabelableId,
} from '../internals/internals.svelte'
import {
  detachedInstance,
  nameComponent,
  provideInstance,
  useInstance,
  useSelect,
} from '../internals/primitive.svelte'
import { useView } from '../internals/primitive-form.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

nameComponent('editable', 'Editable')

/** The Root's `flush` option: a change renders before the handler that made it returns. */
export function useEditableRootOptions(_uid: string) {
  return () => ({ flush: (fn: () => void) => flushSync(fn) })
}

/** The Root is its Field's control: the link registers the value and follows the part that holds the tab stop. */
export function useEditableRoot(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  useIdScope(uid)
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const link = new EditableFieldLink(instance)
  const value = useView(instance, (view) => view.state.value)
  const input = $derived({
    id: labelable.controlId ?? `base-ui-${uid}`,
    field,
    form,
    labelable,
    scope: undefined,
  })
  if (instance.host.env === 'server') link.write(untrack(() => input))
  else {
    $effect.pre(() => link.write(input))
    $effect(() => {
      void [value.value, options()]
      link.sync(input)
    })
  }
  return restProps
}

function rootInstance() {
  const instance = useInstance('editable')
  if (!instance) {
    throw new Error(
      'Base UI: EditableRootContext is missing. Editable parts must be placed within <Editable.Root>.',
    )
  }
  return instance
}

/** The Preview is named by the author's `aria-label`, and carries the Field label's control id while not editing. */
export function useEditablePreview(
  slotProps: () => Props,
  restProps: () => Props,
  uid: string,
): Hooked {
  useIdScope(uid)
  const editing = useSelect(rootInstance(), (state) => state.editing)
  const nativeButton = () => slotProps().nativeButton ?? false
  // A native button is labelable: the label's `for` would name it and press it.
  const labelableId = useLabelableId({
    id: () => (nativeButton() ? null : restProps().id),
    enabled: () => !editing.value,
  })
  return {
    slot: () => ({ ...slotProps(), 'aria-label': restProps()['aria-label'] }),
    rest: () => ({
      ...restProps(),
      id: nativeButton() ? (restProps().id ?? labelableId.value) : labelableId.value,
    }),
  }
}

/** The Input drops what the Root owns, takes the Field label's control id while editing, and knows a `<textarea>`. */
export function useEditableInput(
  slotProps: () => Props,
  restProps: () => Props,
  uid: string,
): Hooked {
  useIdScope(uid)
  const editing = useSelect(rootInstance(), (state) => state.editing)
  const id = useLabelableId({ id: () => restProps().id, enabled: () => editing.value })
  let multiline = $state.raw(false)
  const key = createAttachmentKey()
  $effect(() => {
    const { value, defaultValue, name } = restProps()
    untrack(() => warnEditableInputProps({ value, defaultValue, name }))
  })
  return {
    slot: () => ({ ...slotProps(), placeholder: restProps().placeholder, multiline }),
    rest: () => {
      const {
        value: _value,
        defaultValue: _default,
        name: _name,
        placeholder: _placeholder,
        ...rest
      } = restProps()
      return {
        ...rest,
        id: id.value,
        [key]: (node: HTMLElement) => {
          multiline = node.tagName === 'TEXTAREA'
        },
      }
    },
  }
}

let outside: AnyInstance | undefined

/** A trigger outside a Root renders on an instance of its own: disabled, and it warns. */
function outsideInstance() {
  if (!outside) {
    const instance = detachedInstance(editablePrimitive) as AnyInstance
    instance.update({ outside: true } as never)
    outside = instance
  }
  return outside
}

export function useEditableTrigger(
  slotProps: () => Props,
  restProps: () => Props,
  uid: string,
): Hooked {
  useIdScope(uid)
  if (!useInstance('editable')) provideInstance(outsideInstance())
  return {
    slot: slotProps,
    rest: () => ({ ...restProps(), id: restProps().id ?? `base-ui-${uid}` }),
  }
}
