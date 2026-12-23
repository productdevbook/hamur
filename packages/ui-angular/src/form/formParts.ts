import {
  DestroyRef,
  ElementRef,
  Renderer2,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
} from '@angular/core'
import type { Provider } from '@angular/core'
import { formPrimitive } from '@hamur/ui-core/form'
import type { FormApi } from '@hamur/ui-core/form'
import { FORM_CONTEXT } from '../internals/formContext'
import type { FormContext } from '../internals/formContext'
import { derived, injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { toRef } from '../internals/refs'

interface Owner {
  [member: string]: any
  noValidate(): boolean
  submitAction(): unknown
  actionsRef(): unknown
}

export const toNoValidate = (value: unknown) => booleanAttribute(value)

const apiOf = (root: Root) => instanceOf(root).api as FormApi

const contexts = new WeakMap<Root, FormContext>()

/** The Form's context as the Field parts read it: signals that follow the instance. */
function contextOf(root: Root) {
  let context = contexts.get(root)
  if (!context) {
    const seen = derived(root, (instance, tracker) => {
      root.options?.()
      const { state, options } = instance.view(tracker)
      return (instance.api as FormApi).context(state, options)
    })
    const value = computed(() => seen().value)
    contexts.set(
      root,
      (context = {
        errors: computed(() => value().errors),
        clearErrors: (name) => value().clearErrors(name),
        get elementRef() {
          return value().elementRef
        },
        get form() {
          return value().formRef.current
        },
        validationMode: computed(() => value().validationMode),
        get submitCountRef() {
          return value().submitCountRef
        },
        value,
      }),
    )
  }
  return context
}

export const provideFormContext: Provider = {
  provide: FORM_CONTEXT,
  useFactory: () => contextOf(injectRoot(formPrimitive)),
}

export const injectValidate = () => {
  const root = injectRoot(formPrimitive)
  return (fieldName?: string) => apiOf(root).validate(fieldName)
}

// An output has no public way to ask whether a template listens to it.
const observed = (output: object) =>
  Boolean((output as { listeners?: unknown[] | null }).listeners?.some(Boolean))

/**
 * Validation runs in a listener registered now, before the template's `(submit)`; the values go to
 * `formSubmit` from one registered after it, as upstream calls the user's `onSubmit` first.
 */
export function injectFormRoot(owner: Owner): PartHooks {
  const root = injectRoot(formPrimitive)
  const element = inject<ElementRef<HTMLFormElement>>(ElementRef).nativeElement
  const renderer = inject(Renderer2)
  effect(() =>
    owner.noValidate()
      ? renderer.setAttribute(element, 'novalidate', '')
      : renderer.removeAttribute(element, 'novalidate'),
  )
  effect(() => {
    toRef(owner.actionsRef() as never)?.set({
      validate: (name?: string) => apiOf(root).validate(name),
    })
  })
  const stops = [
    renderer.listen(element, 'submit', (event: Event) => {
      if (!apiOf(root).begin(event)) event.stopImmediatePropagation()
    }),
  ]
  afterNextRender(() =>
    stops.push(
      renderer.listen(element, 'submit', (event: Event) => {
        if (observed(owner.formSubmit) || owner.submitAction()) apiOf(root).finish(event)
      }),
    ),
  )
  inject(DestroyRef).onDestroy(() => stops.forEach((stop) => stop()))
  return {
    root,
    options: () => ({
      onFormSubmit: (values: Record<string, unknown>, details: unknown) =>
        owner.formSubmit.emit({ values, details }),
    }),
  }
}
