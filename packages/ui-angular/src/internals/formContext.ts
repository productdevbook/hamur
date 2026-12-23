import { InjectionToken, computed, inject, signal, type Signal } from '@angular/core'
import type { FormContextValue, FormRegistry, FormValidationMode, Ref } from '@hamur/ui-core'
import { DEFAULT_FORM } from '@hamur/ui-dom/field'

export type FormErrors = Record<string, string | string[]>

/** What Field parts need from the Form around them. `Form` implements it. */
export interface FormContext {
  errors: Signal<FormErrors>
  clearErrors(name: string | undefined): void
  elementRef: Ref<HTMLFormElement | null>
  form: FormRegistry
  validationMode: Signal<FormValidationMode>
  submitCountRef: Ref<number>
  /** The primitive's own context, which a Field takes as its `form` option. */
  value: Signal<FormContextValue | undefined>
}

export const FORM_CONTEXT = new InjectionToken<FormContext>('BaseUiFormContext')

export const DEFAULT_FORM_CONTEXT: FormContext = {
  errors: signal<FormErrors>({}).asReadonly(),
  clearErrors() {},
  elementRef: DEFAULT_FORM.elementRef,
  form: DEFAULT_FORM.formRef.current,
  validationMode: computed<FormValidationMode>(() => 'onSubmit'),
  submitCountRef: DEFAULT_FORM.submitCountRef,
  value: signal(undefined),
}

export function injectFormContext() {
  return inject(FORM_CONTEXT, { optional: true }) ?? DEFAULT_FORM_CONTEXT
}
