import type { FormRegistry, FormValidationMode } from './field'
import type { ChangeAction } from './action'
import { createGenericEventDetails, REASONS } from './events'
import { captureFormControls, onFormReset } from './form-controls'
import type { Ref } from './field'
import { defineOptions, definePrimitive, opt, registeredActions } from './primitive'
import type { Context } from './primitive'
import type { PartTree } from './primitive'

export function comesBeforeInSameTree(element: Node, reference: Node) {
  const position = element.compareDocumentPosition(reference)
  return (
    (position & Node.DOCUMENT_POSITION_DISCONNECTED) === 0 &&
    (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
  )
}

/** Focuses the first invalid control. Returns whether any field is invalid. */
export function focusFirstInvalid(form: FormRegistry) {
  let hasInvalid = false
  let firstControl: HTMLElement | null = null
  for (const field of form.fields.values()) {
    if (field.validityData.state.valid !== false) {
      continue
    }
    hasInvalid = true
    const control = field.controlRef.current
    if (control && (!firstControl || comesBeforeInSameTree(control, firstControl))) {
      firstControl = control
    }
  }
  if (firstControl) {
    firstControl.focus()
    if (firstControl instanceof HTMLInputElement) {
      firstControl.select()
    }
    return true
  }
  return hasInvalid
}

/** The control elements of the invalid fields whose control is inside `container`. */
export function getInvalidFieldsWithin(form: FormRegistry, container: Node) {
  const controls: HTMLElement[] = []
  for (const field of form.fields.values()) {
    const control = field.controlRef.current
    if (field.validityData.state.valid === false && control && container.contains(control)) {
      controls.push(control)
    }
  }
  return controls
}

/**
 * Focuses the first invalid control inside `container` in document order, from the invalid
 * fields and the `extra` controls, as `focusFirstInvalid` does. Returns the control that took
 * focus, or `null`.
 */
export function focusFirstInvalidWithin(
  form: FormRegistry,
  container: Node,
  extra: readonly HTMLElement[] = [],
) {
  let first: HTMLElement | null = null
  for (const control of [...getInvalidFieldsWithin(form, container), ...extra]) {
    if (!first || comesBeforeInSameTree(control, first)) {
      first = control
    }
  }
  if (!first) {
    return null
  }
  first.focus()
  if (first.ownerDocument.activeElement !== first) {
    return null
  }
  if (first instanceof first.ownerDocument.defaultView!.HTMLInputElement) {
    first.select()
  }
  return first
}

export function validateFormFields(form: FormRegistry, fieldName?: string) {
  if (fieldName) {
    Array.from(form.fields.values())
      .find((field) => field.name === fieldName)
      ?.validate()
  } else {
    form.fields.forEach((field) => {
      field.validate()
    })
  }
}

export function getFormValues(form: FormRegistry) {
  const values: Record<string, unknown> = {}
  form.fields.forEach((field) => {
    if (field.name) {
      values[field.name] = field.getValue()
    }
  })
  return values
}

export function omitFormError<Errors extends Record<string, unknown>>(
  errors: Errors | undefined,
  name: string,
) {
  if (!errors || !Object.hasOwn(errors, name)) {
    return errors
  }
  const next = { ...errors }
  delete next[name]
  return next
}

export interface FormSubmitEventDetails {
  reason: typeof REASONS.none
  event: Event
}

export interface FormSubmitOptions {
  form: FormRegistry
  submitCountRef: Ref<number>
  /** Called once validation passed, before `onFormSubmit`. Remembers that the next error change focuses. */
  markSubmitted(): void
  /** The user's native `submit` handler. */
  onSubmit?: ((event: Event) => void) | undefined
  /** When present the native submit is prevented and this receives the form values instead. */
  onFormSubmit?:
    | ((values: Record<string, unknown>, details: FormSubmitEventDetails) => void)
    | undefined
}

/**
 * The first half of `submit` handling: counts the submit, validates every field and focuses the
 * first invalid one. Returns false (after preventing the submit) when a field is invalid. An
 * adapter whose user `onSubmit` cannot be called from here (Angular's native `(submit)` listener
 * runs on its own) uses this and `finishFormSubmit` around it.
 */
export function beginFormSubmit(
  event: Event,
  options: Pick<FormSubmitOptions, 'form' | 'submitCountRef' | 'markSubmitted'>,
) {
  const { form, submitCountRef, markSubmitted } = options
  submitCountRef.current += 1

  // Async validation isn't supported to stop the submit event.
  validateFormFields(form)

  if (focusFirstInvalid(form)) {
    event.preventDefault()
    return false
  }

  markSubmitted()
  return true
}

/**
 * The second half: hands the values to `onFormSubmit` and prevents the native submit. Returns the
 * values and the details it passed, or `undefined` without a handler.
 */
export function finishFormSubmit(
  event: Event,
  form: FormRegistry,
  onFormSubmit: FormSubmitOptions['onFormSubmit'] | boolean,
) {
  if (onFormSubmit) {
    event.preventDefault()
    const values = getFormValues(form)
    const details: FormSubmitEventDetails = {
      ...createGenericEventDetails(REASONS.none, event),
      reason: REASONS.none,
    }
    if (typeof onFormSubmit === 'function') onFormSubmit(values, details)
    return { values, details }
  }
}

/** Shared `submit` handling of every Form adapter. */
export function handleFormSubmit(event: Event, options: FormSubmitOptions) {
  const { form, onSubmit, onFormSubmit } = options
  if (!beginFormSubmit(event, options)) {
    return
  }
  onSubmit?.(event)
  finishFormSubmit(event, form, onFormSubmit)
}

export type FormErrors = Record<string, string | string[]>

/** What a `submitAction` may return: errors, applied as the `errors` option is. */
export interface FormSubmitResult {
  errors?: FormErrors | undefined
}

/** What a Form gives its Fields: each renderer's Form context. */
export interface FormContextValue {
  readonly errors: FormErrors
  clearErrors(name: string | undefined): void
  readonly elementRef: Ref<HTMLFormElement | null>
  readonly formRef: Ref<FormRegistry>
  readonly validationMode: FormValidationMode
  readonly submitCountRef: Ref<number>
}

export type FormPhase = 'start' | 'success' | 'failure' | 'abort' | 'errors'

export interface FormOwner {
  readonly registry: FormRegistry
  readonly pending: boolean
  validate(): void
  values(): Record<string, unknown>
  applyErrors(errors: FormErrors): void
  holdFocus(): () => void
  subscribe(listener: (phase: FormPhase, hasErrors: boolean) => void): () => void
}

const owners = new WeakMap<Element, FormOwner>()

export const getFormOwner = (form: Element): FormOwner | undefined => owners.get(form)

export interface FormApi {
  /** The Form context of these state and options: the same object while they are equal. */
  context(state: unknown, options: unknown): FormContextValue
  /**
   * The `submit` handling: validates and focuses the first invalid field, then, when valid, runs
   * `onSubmit` (the user's handler, which the renderer passes) and `onFormSubmit` with the values.
   */
  submit(event: Event, onSubmit?: (event: Event) => void): void
  /** The first half of `submit` for a renderer whose handlers are separate listeners: false when a field is invalid. */
  begin(event: Event): boolean
  /** The second half: `onFormSubmit` with the values. */
  finish(event: Event): void
  /** `actionsRef`'s `validate`: every field, or the field named `fieldName`. */
  validate(fieldName?: string): void
  /** After each commit of the root (its `bind`): focuses the first invalid field when the errors changed after a submit. */
  commit(): void
  /** The root's `bind`: the element is `elementRef`'s. */
  attachForm(element: Element): () => void
}

const formOptions = /* @__PURE__ */ defineOptions({
  validationMode: /* @__PURE__ */ opt.enum(['onSubmit', 'onBlur', 'onChange'] as const, {
    default: 'onSubmit',
    doc: 'Determines when the form should be validated.',
  }),
  errors: /* @__PURE__ */ opt.value<FormErrors>({ doc: 'Validation errors returned externally.' }),
  onFormSubmit: /* @__PURE__ */ opt.callback<
    (values: Record<string, any>, details: FormSubmitEventDetails) => void
  >({ doc: 'Event handler called when the form is submitted.' }),
  submitAction: /* @__PURE__ */ opt.value<
    ChangeAction<Record<string, any>, FormSubmitEventDetails>
  >({
    action: true,
    doc: 'An async function run after `onFormSubmit` with the form values and their details, which carry a `signal`, once validation passed. It may return `{ errors }`, applied as the `errors` prop is. While its promise is pending, the form has `data-pending` and ignores further submits.',
  }),
  onActionError: /* @__PURE__ */ opt.value<
    (error: unknown, details: FormSubmitEventDetails) => void
  >({
    doc: 'Called with the reason when `submitAction` fails. Without it, the error is reported with `reportError`.',
  }),
})

export interface FormStateInit {
  /** The errors after a field cleared one, and the `errors` option they come from. */
  errors: FormErrors | undefined
  errorsFrom: FormErrors | undefined
  /** Whether a `submitAction` run is pending. */
  pending: boolean
  /** The reason the last `submitAction` run failed, until the next submit starts. */
  actionError: unknown
}

const EMPTY_ERRORS: FormErrors = {}

/** The errors in effect: the option, less what fields cleared until the option changes. */
const errorsOf = (state: FormStateInit, options: { errors?: FormErrors | undefined }) =>
  state.errorsFrom === options.errors ? state.errors : options.errors

type FormCtx = Context<typeof formOptions, FormStateInit>

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as { then?: unknown } | null)?.then === 'function'

function createFormApi(context: FormCtx): FormApi {
  const formRef: Ref<FormRegistry> = { current: { fields: new Map() } }
  const elementRef: Ref<HTMLFormElement | null> = { current: null }
  const submitCountRef: Ref<number> = { current: 0 }
  let submitted = false
  let committed: FormErrors | undefined
  let last: [FormErrors | undefined, FormContextValue] | undefined
  const listeners = new Set<Parameters<FormOwner['subscribe']>[0]>()
  let holds = 0
  const emit = (phase: FormPhase, hasErrors = false) => {
    for (const listener of Array.from(listeners)) listener(phase, hasErrors)
  }
  const capture = () => {
    // What the action is not given stays unsaved.
    const sent = Array.from(formRef.current.fields.values()).filter(({ name }) => name)
    const commits = sent.map((field) => field.capture?.())
    if (elementRef.current) {
      const names = new Set(sent.map(({ name }) => name!))
      commits.push(captureFormControls(elementRef.current, names))
    }
    return () => {
      for (const commit of commits) commit?.()
    }
  }
  // The errors an action returned: a reset clears them, never the ones the app gives.
  let returned: FormErrors | undefined
  const writeErrors = (errors: FormErrors | undefined) => {
    context.set('errors', errors)
    context.set('errorsFrom', context.options.errors)
  }
  const setErrors = (errors: FormErrors) => {
    returned = errors
    writeErrors(errors)
  }
  const clearReturned = () => {
    if (returned && errorsOf(context.state, context.options) === returned) writeErrors(undefined)
    returned = undefined
  }
  const clearErrors = (name: string | undefined) => {
    if (!name) return
    const errors = errorsOf(context.state, context.options)
    const next = omitFormError(errors, name)
    if (errors === returned) returned = next
    writeErrors(next)
  }
  const applyErrors = (result: unknown) => {
    const errors = (result as FormSubmitResult | null | undefined)?.errors
    const hasErrors = Boolean(errors) && typeof errors === 'object'
    if (hasErrors) setErrors(errors as FormErrors)
    return hasErrors && Object.keys(errors as FormErrors).length > 0
  }
  const submitAction = () => {
    const action = context.options.submitAction
    return (
      action &&
      ((values: Record<string, any>, details: FormSubmitEventDetails) => {
        const commit = capture()
        const { signal } = details as { signal?: AbortSignal }
        const succeed = (result: unknown) => {
          const hasErrors = applyErrors(result)
          if (signal?.aborted) return
          if (!hasErrors) context.instance.batch(commit)
          emit(hasErrors ? 'failure' : 'success', hasErrors)
        }
        const fail = (error: unknown): never => {
          if (!signal?.aborted) emit('failure')
          throw error
        }
        signal?.addEventListener('abort', () => emit('abort'), { once: true })
        emit('start')
        let result: unknown
        try {
          result = action(values, details as never)
        } catch (error) {
          return fail(error)
        }
        return isThenable(result) ? Promise.resolve(result).then(succeed, fail) : succeed(result)
      })
    )
  }
  const finish = (event: Event) => {
    const { onFormSubmit, submitAction: action } = context.options
    const done = finishFormSubmit(event, formRef.current, onFormSubmit ?? action !== undefined)
    if (done && action) {
      registeredActions()
        ?.state(context, 'block', submitAction)
        .request(done.values, done.details as never)
    }
  }
  const begin = (event: Event) => {
    if (context.state.pending) {
      event.preventDefault()
      return false
    }
    return beginFormSubmit(event, {
      form: formRef.current,
      submitCountRef,
      markSubmitted: () => {
        submitted = true
      },
    })
  }
  const owner: FormOwner = {
    get registry() {
      return formRef.current
    },
    get pending() {
      return context.state.pending
    },
    validate() {
      // As a submit: from now on the fields validate as they change.
      submitCountRef.current += 1
      validateFormFields(formRef.current)
    },
    values: () => getFormValues(formRef.current),
    applyErrors(errors) {
      submitted = true
      context.instance.batch(() => setErrors(errors))
    },
    holdFocus() {
      holds += 1
      let held = true
      return () => {
        if (held) holds -= 1
        held = false
      }
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
  return {
    context(state, options) {
      const errors = errorsOf(state as FormStateInit, options as typeof context.options)
      const { validationMode } = options as typeof context.options
      if (!last || last[0] !== errors || last[1].validationMode !== validationMode) {
        const value = {
          elementRef,
          formRef,
          validationMode,
          errors: errors ?? EMPTY_ERRORS,
          clearErrors,
          submitCountRef,
        }
        last = [errors, value]
      }
      return last[1]
    },
    submit(event, onSubmit) {
      if (!begin(event)) return
      onSubmit?.(event)
      finish(event)
    },
    begin,
    finish,
    validate: (fieldName) => validateFormFields(formRef.current, fieldName),
    commit() {
      const errors = errorsOf(context.state, context.options)
      if (errors === committed) return
      committed = errors
      if (!submitted) return
      submitted = false
      if (holds > 0) {
        // After the fields that render with the Form, or right after it (Solid), show their errors.
        queueMicrotask(() => emit('errors', true))
        return
      }
      // A renderer that commits a parent before its children (Angular) finds no field invalid yet.
      if (!focusFirstInvalid(formRef.current)) {
        queueMicrotask(() => focusFirstInvalid(formRef.current))
      }
    },
    attachForm(element) {
      elementRef.current = element as HTMLFormElement
      owners.set(element, owner)
      const stop = onFormReset(element, (form) => {
        if (form === element) context.instance.batch(clearReturned)
      })
      return () => {
        stop()
        if (owners.get(element) === owner) owners.delete(element)
        if (elementRef.current === element) elementRef.current = null
      }
    },
  }
}

const formApis = new WeakMap<object, FormApi>()

/**
 * Form as a primitive (01 · The primitive): a `<form>` whose submit validates its fields first.
 * The fields register in `formRef`; each renderer's Form context is `api.context`.
 */
export const formPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'form',
  options: formOptions,
  state: (options): FormStateInit => ({
    errors: options.errors,
    errorsFrom: options.errors,
    pending: false,
    actionError: undefined,
  }),
  api: (context: FormCtx): FormApi => {
    // A destroy and keep (StrictMode) builds the api again: the fields stay registered in `formRef`.
    let api = formApis.get(context.instance)
    if (!api) formApis.set(context.instance, (api = createFormApi(context)))
    return api
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-pending': (state) => (state.pending ? '' : undefined),
      },
      // The state reads the errors, so a commit that changed them reaches `commit`.
      state: (state, options) => (
        errorsOf(state, options),
        { pending: state.pending, actionError: state.actionError }
      ),
      bind: (el, { api, watchProps }) => {
        const detach = api.attachForm(el)
        api.commit()
        const stop = watchProps?.(api.commit)
        return () => {
          stop?.()
          detach()
        }
      },
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const formTags = { root: 'form' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const formDocs = {
  component: 'Form',
  source: 'packages/ui-core/src/form.ts',
  parts: {
    Form: {
      slot: 'root',
      export: 'Form',
      description:
        'A native form element with consolidated error handling.\nRenders a `<form>` element.',
      options: true,
      attributes: {
        'data-pending': 'Present while a `submitAction` run is pending.',
      },
      accepted: ['onSubmit', 'noValidate'],
      props: {
        errors: {
          type: 'Errors',
          description:
            'Validation errors returned externally, typically after submission by a server or a form action.\nThis should be an object where keys correspond to the `name` attribute on `<Field.Root>`,\nand values correspond to error(s) related to that field.',
        },
        actionsRef: {
          type: 'React.RefObject<FormActions | null>',
          default: null,
          required: false,
          description:
            'A ref to imperative actions.\n- `validate`: Validates all fields when called. Optionally pass a field name to validate a single field.',
        },
        onFormSubmit: {
          type: '((formValues: FormValues, eventDetails: { reason: "none"; event: Event; }) => void)',
          description:
            'Event handler called when the form is submitted.\n`preventDefault()` is called on the native submit event when used.',
        },
        validationMode: {
          type: 'FormValidationMode',
          description:
            'Determines when the form should be validated.\nThe `validationMode` prop on `<Field.Root>` takes precedence over this.\n\n- `onSubmit` (default): validates the field when the form is submitted, afterwards fields will re-validate on change.\n- `onBlur`: validates a field when it loses focus.\n- `onChange`: validates the field on every change to its value.',
        },
        render: {
          type: 'React.ReactElement<unknown, string | React.JSXElementConstructor<any>> | ComponentRenderFn<React.DetailedHTMLProps<React.FormHTMLAttributes<HTMLFormElement>, HTMLFormElement>, FormState>',
        },
      },
    },
  },
}

export const formTree: PartTree = {
  component: 'Form',
  root: {
    part: 'Form',
    options: true,
    bind: { noValidate: 'noValidate', errors: { when: 'errors', value: { email: 'Taken' } } },
    children: [
      {
        part: 'Field.Root',
        props: { name: 'email' },
        children: [
          { part: 'Field.Label', children: ['Email'] },
          { part: 'Field.Control' },
          { part: 'Field.Error' },
        ],
      },
      { part: 'button', props: { type: 'submit' }, children: ['Send'] },
    ],
  },
}
