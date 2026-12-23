import { getFormValues, realm } from '@hamur/ui-core'
import type { AnyInstance, FormApi, FormErrors, FormFollower, FormStateInit } from '@hamur/ui-core'

export type FormPhase = 'start' | 'success' | 'failure' | 'abort' | 'errors'
export type FormPhaseListener = (phase: FormPhase, hasErrors: boolean) => void

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  value != null && typeof (value as { then?: unknown }).then === 'function'

/** A Form as the Save Bars that watch it use it. The Form knows it only while one subscribes. */
export class FormOwner implements FormFollower {
  private readonly listeners = new Set<FormPhaseListener>()
  private holds = 0
  /** The errors an action returned: a reset clears them, never the ones the app gives. */
  private returned: FormErrors | undefined
  private readonly kept = new Map<string, () => boolean>()

  constructor(private readonly instance: AnyInstance) {}

  private get api() {
    return this.instance.api as unknown as FormApi
  }

  get context() {
    return this.api.context(this.instance.state, this.instance.options)
  }

  get registry() {
    return this.context.formRef.current
  }

  validate() {
    // As a submit: from now on the fields validate as they change.
    this.context.submitCountRef.current += 1
    this.api.validate()
  }

  values() {
    return getFormValues(this.registry)
  }

  applyErrors(errors: FormErrors) {
    this.returned = errors
    this.api.setErrors(errors)
  }

  clearReturned() {
    const { returned } = this
    this.returned = undefined
    if (!returned) return
    const { errors, errorsFrom } = this.instance.state as unknown as FormStateInit
    if (errorsFrom !== (this.instance.options as { errors?: FormErrors }).errors) return
    // By their texts: the rows of a Repeater may have moved to other names since.
    const texts = new Set(Object.values(returned))
    const isReturned = Object.values(errors ?? {}).every((value) => texts.has(value))
    if (isReturned) this.api.setErrors(undefined)
  }

  holdFocus() {
    this.holds += 1
    let held = true
    return () => {
      if (held) this.holds -= 1
      held = false
    }
  }

  subscribe(listener: FormPhaseListener) {
    this.listeners.add(listener)
    this.api.follow(this)
    return () => {
      this.listeners.delete(listener)
      if (this.listeners.size === 0) this.api.follow(undefined)
    }
  }

  /** The errors of `name` stay through its next change when `isReset` says a reset made it. */
  keepErrors(name: string, isReset: () => boolean) {
    this.kept.set(name, isReset)
  }

  keeps(name: string) {
    const isReset = this.kept.get(name)
    this.kept.delete(name)
    return isReset?.() ?? false
  }

  focuses() {
    if (this.holds === 0) return false
    // After the fields that render with the Form, or right after it (Solid), show their errors.
    queueMicrotask(() => this.emit('errors', true))
    return true
  }

  run(action: (...args: any[]) => unknown, values: object, details: object) {
    const { signal } = details as { signal?: AbortSignal }
    const succeed = (result: unknown) => {
      const errors = (result as { errors?: FormErrors } | null | undefined)?.errors
      const hasErrors = Boolean(errors) && Object.keys(errors as FormErrors).length > 0
      if (hasErrors) this.returned = errors
      if (!signal?.aborted) this.emit(hasErrors ? 'failure' : 'success', hasErrors)
      return result
    }
    const fail = (error: unknown): never => {
      if (!signal?.aborted) this.emit('failure')
      throw error
    }
    signal?.addEventListener('abort', () => this.emit('abort'), { once: true })
    this.emit('start')
    let result: unknown
    try {
      result = action(values, details)
    } catch (error) {
      return fail(error)
    }
    return isThenable(result) ? Promise.resolve(result).then(succeed, fail) : succeed(result)
  }

  private emit(phase: FormPhase, hasErrors = false) {
    for (const listener of Array.from(this.listeners)) listener(phase, hasErrors)
  }
}

const owners = new WeakMap<AnyInstance, FormOwner>()

/** The Form that renders `form`, if one does. */
export function getFormOwner(form: Element): FormOwner | undefined {
  for (const instance of realm.kept) {
    if (instance.primitive.name !== 'form') continue
    let owner = owners.get(instance)
    if (!owner) owners.set(instance, (owner = new FormOwner(instance)))
    if (owner.context.elementRef.current === form) return owner
  }
  return undefined
}
