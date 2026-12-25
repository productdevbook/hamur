/**
 * What the Field, Fieldset and Form parts do on web: each root provides the context its controls
 * read (`provide`, by key, found with `contextOf`) and takes the contexts it sits in as options;
 * the Field's parts take the labelable scope they sit in (the Field's or a Field.Item's), a key and
 * an id as slot props. The web counterpart of a framework's Field, Fieldset and Form contexts.
 */
import { mergeDescribedBy, pickControlId } from '@hamur/ui-core'
import type { FormApi, FormContextValue } from '@hamur/ui-core/form'
import type { FieldsetApi } from '@hamur/ui-core/fieldset'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { DEFAULT_FORM } from '@hamur/ui-dom/field'
import type { FieldApi, FieldErrorMatch, FieldScope } from '@hamur/ui-dom/field'
import {
  DEFAULT_FIELD,
  DEFAULT_LABELABLE,
  FIELD,
  FIELDSET,
  FORM,
  LABELABLE,
  contextOf,
  followContext,
  provide,
} from './form'
import type { Provided } from './form'
import { hasChildren } from './primitive'
import type { PartHooks } from './primitive'

type Props = Record<string, unknown>
type Listeners = Set<() => void>

export const ITEM = 'fieldItem'

let sequence = 0
/** A key or an id's base, as a framework's `useId` gives (the ids are `base-ui-<key>`). */
const generated = () => `w${(sequence += 1)}`

const notify = (listeners: Listeners) => {
  for (const listener of Array.from(listeners)) listener()
}
const subscriber = (listeners: Listeners) => (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** A context that follows an instance: `read` evaluated again on each change it tracked. */
function follow(instance: AnyInstance, read: (state: unknown, options: unknown) => unknown) {
  const listeners: Listeners = new Set()
  let first = true
  const stop = instance.watch((tracker) => {
    const view = instance.view(tracker)
    read(view.state, view.options)
    if (!first) notify(listeners)
    first = false
  })
  const provided: Provided = {
    get value() {
      return read(instance.state, instance.options)
    },
    subscribe: subscriber(listeners),
  }
  return { provided, stop }
}

/** Calls `refresh` when any of the contexts of `keys` around `host` changes. */
const following = (host: Element, keys: readonly string[], refresh: () => void) =>
  keys.map((key) => followContext(host, key, refresh))

/**
 * A labelable scope (a Field's or a Field.Item's): the control id the controls in it register,
 * the label's id and the messages' ids, as a framework's labelable context holds them.
 */
export class Labelable {
  private readonly registrations = new Map<symbol, string | null>()
  private current: string | null | undefined
  private last: FieldScope | undefined
  private resetPending = false
  private readonly listeners: Listeners = new Set()
  labelId: string | undefined
  messageIds: string[] = []
  readonly subscribe = subscriber(this.listeners)

  constructor(
    private readonly defaultId: string,
    private readonly parent: Labelable | undefined,
  ) {
    this.current = defaultId
  }

  get controlId() {
    return this.current === undefined ? this.defaultId : this.current
  }

  readonly registerControlId = (source: symbol, id: string | null | undefined) => {
    if (id === undefined) this.registrations.delete(source)
    else {
      this.registrations.set(source, id)
      this.resetPending = false
    }
    if (this.resetPending && this.registrations.size === 0) {
      this.resetPending = false
      this.set(this.defaultId)
      return
    }
    this.set(pickControlId(this.registrations, this.current))
  }

  /**
   * An id-less control claims the default id. A control it replaced unregisters when its element
   * is destroyed, a microtask after it left, so the claim waits for that.
   */
  readonly resetControlId = () => {
    if (this.registrations.size === 0) this.set(this.defaultId)
    else this.resetPending = true
  }

  readonly getDescriptionProps = (props: Props) =>
    mergeDescribedBy(props, this.parent?.messageIds ?? [], this.messageIds)

  private set(id: string | null | undefined) {
    if (Object.is(id, this.current)) return
    this.current = id
    notify(this.listeners)
  }

  /** The scope as the Field primitive reads it: the same object while its values are. */
  scope(): FieldScope {
    const { controlId, labelId, last } = this
    if (last && last.controlId === controlId && last.labelId === labelId) return last
    const scope: FieldScope = {
      controlId,
      labelId,
      forAttribute: 'for',
      setLabelId: (update) => {
        const next = typeof update === 'function' ? update(this.labelId) : update
        if (next === this.labelId) return
        this.labelId = next
        notify(this.listeners)
      },
      setMessageIds: (update) => {
        const next = update(this.messageIds)
        if (
          next.length === this.messageIds.length &&
          next.every((id, i) => id === this.messageIds[i])
        )
          return
        this.messageIds = next
        notify(this.listeners)
      },
      getDescriptionProps: this.getDescriptionProps,
    }
    this.last = scope
    return scope
  }
}

const labelables = new WeakMap<Element, Labelable>()

/** The labelable scope `host` (a Field or a Field.Item) opens; made on first use. */
function labelableOf(host: Element) {
  let labelable = labelables.get(host)
  if (!labelable) {
    const parent = contextOf(host, LABELABLE)?.value as Labelable | undefined
    labelables.set(host, (labelable = new Labelable(`base-ui-${generated()}`, parent)))
  }
  return labelable
}

const provideLabelable = (host: Element) => {
  const labelable = labelableOf(host)
  return provide(host, LABELABLE, {
    value: labelable,
    subscribe: labelable.subscribe,
  })
}

const keys = new WeakMap<Element, string>()
const keyOf = (host: Element) => {
  let key = keys.get(host)
  if (!key) keys.set(host, (key = generated()))
  return key
}

type ValidationActions = Pick<FormApi, 'validate'>
type ValidationRef = { current: ValidationActions | null }
const refs = new WeakMap<Element, ValidationRef | undefined>()
const actions = new WeakMap<Element, ValidationActions>()

export function validationRoot<T extends HTMLElement>(Root: { new (): T; prototype: T }) {
  Object.defineProperty(Root.prototype, 'actionsRef', {
    configurable: true,
    get(this: Element) {
      return refs.get(this)
    },
    set(this: Element, ref: ValidationRef | undefined) {
      const previous = refs.get(this)
      if (previous && previous.current === actions.get(this)) previous.current = null
      refs.set(this, ref)
      if (ref) ref.current = actions.get(this) ?? null
    },
  })
  type Actions = Pick<'validate' extends keyof T ? FieldApi : FormApi, 'validate'>
  type RootWithActions = T & { actionsRef?: { current: Actions | null } }
  return Root as { new (): RootWithActions; prototype: RootWithActions }
}

function bindValidation(
  host: HTMLElement & { actionsRef?: ValidationRef },
  api: FieldApi | FormApi,
) {
  const ref = host.actionsRef
  if (Object.hasOwn(host, 'actionsRef')) delete host.actionsRef
  const current = { validate: api.validate }
  actions.set(host, current)
  host.actionsRef = ref
  return () => {
    const active = refs.get(host)
    if (active?.current === current) active.current = null
    actions.delete(host)
  }
}

/** The Field's root: its Form, its Fieldset's `disabled` and its scope; provides the Field. */
export const fieldRoot: PartHooks = {
  options: (host) => ({
    form: (contextOf(host, FORM)?.value as FormContextValue | undefined) ?? DEFAULT_FORM,
    fieldsetDisabled: (contextOf(host, FIELDSET)?.value as { disabled?: boolean } | undefined)
      ?.disabled,
    labelable: labelableOf(host).scope(),
  }),
  bind(_, instance, { host, refresh }) {
    const api = instance.api as FieldApi
    const field = follow(instance, api.context)
    const value = new Proxy({} as Props, {
      get: (_target, key) => (field.provided.value as Props)[key as string],
    })
    const cleanups = [
      bindValidation(host, api),
      field.stop,
      provide(host, FIELD, { value, subscribe: field.provided.subscribe }),
      provideLabelable(host),
      labelableOf(host).subscribe(refresh),
      ...following(host, [FORM, FIELDSET], refresh),
    ]
    return () => {
      for (const cleanup of cleanups) cleanup()
    }
  },
}

/** A Field.Item: its own labelable scope, and its `disabled` for the controls in it. */
export const fieldItem: PartHooks = {
  options: (host) => ({ key: keyOf(host) }),
  bind(_, instance, { host }) {
    const api = instance.api as FieldApi
    const listeners: Listeners = new Set()
    const item = follow(instance, (state, options) => api.isDisabled(state, options))
    const stop = item.provided.subscribe(() => notify(listeners))
    const cleanups = [
      item.stop,
      stop,
      provideLabelable(host),
      provide(host, ITEM, {
        get value() {
          return {
            disabled:
              Boolean(item.provided.value) || (host as { disabled?: boolean }).disabled === true,
          }
        },
        subscribe: subscriber(listeners),
      }),
    ]
    return () => {
      for (const cleanup of cleanups) cleanup()
    }
  },
}

/**
 * A Field part (Label, Description, Error): its key, the scope it sits in, its Item's `disabled`,
 * and its id (a label's is its scope's label id while one is registered).
 */
const fieldPart = (label: boolean): PartHooks => ({
  options(host) {
    const labelable = contextOf(host, LABELABLE)?.value as Labelable | undefined
    const item = contextOf(host, ITEM)?.value as { disabled: boolean } | undefined
    const key = keyOf(host)
    const element = label ? (host.firstElementChild ?? host) : host
    const own = element.hasAttribute('id') ? element.id : `base-ui-${key}`
    return {
      key,
      scope: labelable?.scope(),
      itemDisabled: item?.disabled ?? false,
      id: label ? (labelable?.labelId ?? own) : own,
    }
  },
  bind: (_, __, { host, refresh }) => {
    const stops = following(host, [LABELABLE, ITEM], refresh)
    return () => {
      for (const stop of stops) stop()
    }
  },
})

export const fieldLabel = fieldPart(true)
export const fieldDescription = fieldPart(false)

/** A Field.Error with no children shows the error's messages: a list when there are several. */
export const fieldError: PartHooks = {
  ...fieldPart(false),
  bind(element, instance, part) {
    const stop = fieldPart(false).bind!(element, instance, part) as () => void
    if (hasChildren(element)) return stop
    const api = instance.api as FieldApi
    const key = keyOf(part.host)
    const stopText = instance.watch((tracker) => {
      const view = instance.view(tracker)
      api.validity(view.state, view.options)
      void (view.options as { form?: unknown }).form
      const match = (part.host as { match?: FieldErrorMatch }).match
      const error = api.errorMessage(key, match)
      const messages = Array.isArray(error) ? error : error ? [error] : []
      if (messages.length > 1) {
        const list = element.ownerDocument.createElement('ul')
        for (const message of messages) {
          const item = element.ownerDocument.createElement('li')
          item.textContent = message
          list.append(item)
        }
        element.replaceChildren(list)
      } else if (element.textContent !== (messages[0] ?? '')) {
        element.textContent = messages[0] ?? ''
      }
    })
    return () => {
      stopText()
      stop()
      element.replaceChildren()
    }
  },
}

/** A Fieldset's root: its parent's `disabled`; provides its own and its legend's id. */
export const fieldsetRoot: PartHooks = {
  options: (host) => ({
    parentDisabled: Boolean(
      (contextOf(host, FIELDSET)?.value as { disabled?: boolean } | undefined)?.disabled,
    ),
  }),
  bind(_, instance, { host, refresh }) {
    const fieldset = follow(instance, (instance.api as FieldsetApi).context)
    const cleanups = [
      fieldset.stop,
      provide(host, FIELDSET, fieldset.provided),
      ...following(host, [FIELDSET], refresh),
    ]
    return () => {
      for (const cleanup of cleanups) cleanup()
    }
  },
}

/**
 * A Form's root, around the author's `<form>`: provides the Form, turns native validation off
 * (unless the markup has `novalidate`), and validates on submit. A submit with an invalid field
 * is prevented before the author's listeners on the form run.
 */
export const formRoot: PartHooks = {
  lateCommit: true,
  bind(element, instance, { host }) {
    const api = instance.api as FormApi
    const form = follow(instance, api.context)
    const target = element as HTMLFormElement
    if (!target.hasAttribute('novalidate')) target.noValidate = true
    const begin = (event: Event) => {
      target.removeEventListener('submit', begin, true)
      if (!api.begin(event)) event.stopImmediatePropagation()
    }
    // Added as the submit passes the root, after the form's other capture listeners (a Stepper's
    // submit reveal), which the five run before the Form's handler.
    const arm = () => target.addEventListener('submit', begin, true)
    const finish = (event: Event) => api.finish(event)
    host.addEventListener('submit', arm, true)
    target.addEventListener('submit', finish)
    const cleanups = [bindValidation(host, api), form.stop, provide(host, FORM, form.provided)]
    return () => {
      host.removeEventListener('submit', arm, true)
      target.removeEventListener('submit', begin, true)
      target.removeEventListener('submit', finish)
      for (const cleanup of cleanups) cleanup()
    }
  },
}

/** The roots that follow a label of their own: the label tells them when it binds. */
export const labelRuns = new WeakMap<AnyInstance, () => void>()

/** The key a group root provides its instance under, for the controls in it (`groupOf`). */
const groupKey = (name: string) => `group:${name}`

/** The instance of the nearest group of `name` around `host` (a CheckboxGroup, a RadioGroup). */
export const groupOf = (host: Element, name: string) =>
  contextOf(host, groupKey(name))?.value as AnyInstance | undefined

/** The nearest Field.Item's `disabled`. */
export const itemDisabledOf = (host: Element) =>
  Boolean((contextOf(host, ITEM)?.value as { disabled?: boolean } | undefined)?.disabled)

/** A link of a group that is its Field's control (`GroupFieldLink`). */
interface GroupLink {
  write(input: never): void
  sync(input: never): void
}

/**
 * The root of a group that is its Field's control (CheckboxGroup, RadioGroup): it provides its
 * instance to its controls and runs its link after each change of its value or of the Field,
 * Form, Fieldset and labelable scope around it. `legend` names it by a Fieldset's legend; `scoped`
 * passes its labelable scope, so a control in it does not own the scope's control id;
 * `groupField` leaves the link the only one, as the five have it (the root's form side links no
 * control of its own).
 */
export function groupRoot(
  Link: new (instance: AnyInstance) => GroupLink,
  {
    legend = false,
    scoped = true,
    labelableId = false,
    roving = false,
    groupField = false,
    label = '',
  } = {},
): PartHooks {
  return {
    groupField,
    bind(_, instance, { host }) {
      const link = new Link(instance)
      const ownId = `base-ui-${generated()}`
      const listeners: Listeners = new Set()
      let queued = false
      const run = () => {
        queued = false
        if (instance.destroyed) return
        const found =
          (contextOf(host, LABELABLE)?.value as Labelable | undefined) ?? DEFAULT_LABELABLE
        // A label of the root's own names it when no Field does (`labelRuns` tells the root it is there).
        const own = label ? host.querySelector(label)?.id : undefined
        const labelable =
          own && !found.labelId ? Object.create(found, { labelId: { value: own } }) : found
        const input = {
          id: (labelableId ? labelable.controlId : undefined) ?? (host.id || ownId),
          field: contextOf(host, FIELD)?.value ?? DEFAULT_FIELD,
          form: contextOf(host, FORM)?.value ?? DEFAULT_FORM,
          labelable,
          scope: scoped ? labelable.registerControlId : undefined,
          legendId: legend
            ? (contextOf(host, FIELDSET)?.value as { legendId?: string } | undefined)?.legendId
            : undefined,
        }
        if (roving) (instance.api as unknown as { setRtl(rtl: boolean): void }).setRtl(isRtl(host))
        link.write(input as never)
        link.sync(input as never)
        notify(listeners)
      }
      const schedule = () => {
        if (queued) return
        queued = true
        queueMicrotask(run)
      }
      const stop = instance.watch((tracker) => {
        const view = instance.view(tracker)
        void (view.state as { value?: unknown }).value
        void (view.options as { disabled?: unknown }).disabled
        schedule()
      })
      run()
      labelRuns.set(instance, schedule)
      const cleanups = [
        stop,
        () => labelRuns.delete(instance),
        provide(host, groupKey(instance.primitive.name), {
          value: instance,
          subscribe: subscriber(listeners),
        }),
        ...following(host, [FIELD, FORM, LABELABLE, FIELDSET], schedule),
      ]
      return () => {
        for (const cleanup of cleanups) cleanup()
      }
    },
  }
}

/**
 * A control's root that reads its group and Field.Item (`write`, run when it binds and when they
 * change), before its Field side reads its state.
 */
export const controlRoot = (
  group: string,
  write: (instance: AnyInstance, host: HTMLElement) => void,
): PartHooks => ({
  bind(_, instance, { host }) {
    const run = () => write(instance, host)
    run()
    const stops = following(host, [groupKey(group), ITEM], run)
    return () => {
      for (const stop of stops) stop()
    }
  },
})

/** Whether the parts around `host` are right to left (a DirectionProvider, or `dir`). */
export const isRtl = (host: Element) =>
  (host.closest('[direction]')?.getAttribute('direction') ??
    host.closest('[dir]')?.getAttribute('dir')) === 'rtl'

/** The Field around `host`, or the default one. */
export const fieldOf = (host: Element) =>
  (contextOf(host, FIELD)?.value as typeof DEFAULT_FIELD | undefined) ?? DEFAULT_FIELD
