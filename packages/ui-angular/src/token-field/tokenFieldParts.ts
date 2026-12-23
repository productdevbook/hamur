import {
  DestroyRef,
  ElementRef,
  Renderer2,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core'
import { getHiddenInputStyle, handleHiddenInputInvalid } from '@hamur/ui-core'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
import {
  getTokenFieldHTML,
  getTokenFieldRootState,
  getTokenFieldValue,
  tokenFieldKind,
  tokenFieldPrimitive,
} from '@hamur/ui-dom/token-field'
import type { TokenFieldView } from '@hamur/ui-dom/token-field'
import { injectKindRoot } from '../combobox/comboboxParts'
import { applyProps, createAppliedProps, removeListeners } from '../internals/applyProps'
import { injectFieldContext } from '../internals/fieldContext'
import { createBaseUiId } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import { bindSlot, evaluation, injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { injectSlotElement } from '../internals/slotElement'
import { markAdded } from '../internals/ssr'
import { placeAfter } from '../tree/hiddenInputs'

export { provideComboboxRoot } from '../combobox/comboboxParts'

interface Owner {
  [member: string]: any
}

type Props = Record<string, any>

const none = computed(() => ({}))

/** The form's control: a textarea, so that line breaks reach the form. */
function injectTokenFieldControl(root: Root, owner: Owner) {
  const field = injectFieldContext()
  const element = markAdded(inject(Renderer2).createElement('textarea') as HTMLTextAreaElement)
  const hidden = evaluation(root, 'hiddenInput', none)
  const applied = createAppliedProps()
  bindSlot(root, 'hiddenInput', () => (hidden.present() ? element : null), none, undefined, {
    presence: false,
  })
  effect(() => {
    const attrs = hidden.attrs() as Record<string, string | undefined>
    const name = field.name() ?? (owner.name() as string | undefined)
    const disabled = Boolean(field.disabled()) || Boolean((root.options!() as Props)['disabled'])
    const own: Props = {}
    for (const [key, value] of Object.entries(attrs)) {
      if (key !== 'value') own[key] = value === '' ? true : value
    }
    const props: Props = {
      ...field.validation.getValidationProps(disabled, {
        onFocus: () => (instanceOf(root).api as unknown as ComboboxRuntime).focusControl(),
      }),
      ...own,
      style: getHiddenInputStyle(name),
      onInvalid: handleHiddenInputInvalid,
    }
    const value = attrs['value'] ?? ''
    untracked(() => {
      applyProps(element, props, applied)
      // The server's markup holds the text, and a form's reset restores it.
      if (element.textContent !== value) element.textContent = value
      if (element.value !== value) element.value = value
      field.validation.inputRef.current = element as unknown as HTMLInputElement
    })
  })
  inject(DestroyRef).onDestroy(() => {
    removeListeners(element, applied)
    element.remove()
    if (field.validation.inputRef.current === (element as unknown)) {
      field.validation.inputRef.current = null
    }
  })
  return element
}

/**
 * The Combobox's root over the Token Field's kind, with the form's textarea and the two status
 * regions after its content.
 */
export function injectTokenFieldRoot(owner: Owner): PartHooks {
  const root = injectRoot(tokenFieldPrimitive)
  const host = inject<ElementRef<Node>>(ElementRef).nativeElement as HTMLElement
  const control = injectTokenFieldControl(root, owner)
  const status = injectSlotElement(root, 'status', 'div')
  const tokenStatus = injectSlotElement(root, 'tokenStatus', 'div')
  effect(() =>
    untracked(() => {
      placeAfter(host, control)
      placeAfter(host, status.element, control)
      placeAfter(host, tokenStatus.element, status.element)
    }),
  )
  return injectKindRoot(
    owner,
    tokenFieldKind,
    () => ({
      itemToStringLabel: owner['itemToStringValue'](),
      itemToStringValue: owner['itemToStringValue'](),
      itemToToken: owner['itemToToken'](),
      tokenize: owner['tokenize'](),
      getTokenProps: owner['getTokenProps'](),
      getFormValue: owner['getFormValue'](),
      onSubmit: owner['onSubmit'](),
      onQueryChange: (query: unknown, details: unknown) =>
        owner['queryChange'].emit({ query, details }),
    }),
    () => undefined,
    true,
    false,
    false,
  )
}

/** The Root's state: the content, the query the caret is in, and what the Root's options say. */
export function injectTokenFieldRootState(_owner: Owner) {
  const root = injectRoot(tokenFieldPrimitive)
  const state = injectModel(root, (view: TokenFieldView, options: Props) =>
    getTokenFieldRootState(view, options),
  )
  return computed(() => state().value)
}

/** The editing host's content is made once: the controller patches it from then on. */
export function injectTokenFieldInput(owner: Owner): PartHooks {
  const root = injectRoot(tokenFieldPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const labelable = injectLabelable()
  const generated = createBaseUiId()
  const id = computed(() => owner['id']() ?? (root.options!() as Props)['id'] ?? generated)
  const content = injectModel(root, (view: TokenFieldView, options: Props) =>
    getTokenFieldHTML(getTokenFieldValue(view, options), options['getTokenProps']),
  )
  effect(() => {
    untracked(() => {
      const html = content().value
      // A hydrating client keeps what the server rendered.
      if (!host.hasChildNodes()) host.innerHTML = html
    })
  })
  return {
    props: () => ({ fieldLabelId: labelable.labelId() }),
    attrs: () => ({ id: id() }),
  }
}

/** The Positioner aligns to the start of the query, as React's Positioner does. */
export function injectTokenFieldPositioner(_owner: Owner): PartHooks {
  return { defaults: { align: 'start' } }
}
