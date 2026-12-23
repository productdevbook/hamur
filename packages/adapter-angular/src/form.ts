import {
  DestroyRef,
  Directive,
  ElementRef,
  InjectionToken,
  assertInInjectionContext,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  type Signal,
} from "@angular/core"
import {
  IDLE_FORM_STATUS,
  assertFormMethod,
  createActionRunner,
  createFormStatus,
  formAttributes,
  functionFormAction,
  linkActionRunner,
  optimisticSource,
  restoredResult,
  runFunctionForm,
} from "hamur/adapter"
import type {
  ActionOptions,
  ActionRunner,
  ActionValue,
  FailureOf,
  FormStatus,
  FormStatusStore,
  Handler,
} from "hamur/adapter"
import { createForm, enhance } from "hamur/app"
import type {
  EnhanceOptions,
  FieldsOf,
  HamurError,
  HandlerFormInstance,
  PendingRun,
  RouteLocation,
  ViewTransitionCall,
} from "hamur/app"
import {
  HAMUR_APP,
  HAMUR_HREF,
  HAMUR_PAYLOAD,
  HAMUR_ROUTE,
  HAMUR_ROUTER,
  detachedHref,
  onServer,
  required,
} from "./context.ts"

type FormHandler = Handler<any, any>
type FormAction = string | RouteLocation | FormHandler

/** The status of the `Form` a component is created in: what `injectFormStatus` reads and `injectAction` links to. */
const FORM_STATUS = new InjectionToken<FormStatusStore>("hamur form status")

const handlerStateOf = (payload: Signal<unknown> | null) =>
  (payload?.() as { handlerState?: unknown } | undefined)?.handlerState

/**
 * `<form hamurForm>`. The host bindings write what the other adapters' `Form` writes on its
 * `<form>`; with a handler it posts to the page with `_fn=<id>` without JavaScript and calls the handler's stub with it.
 */
@Directive({
  selector: "form[hamurForm]",
  providers: [{ provide: FORM_STATUS, useFactory: createFormStatus }],
  host: {
    "data-hamur-form": "",
    "[attr.method]": "methodAttribute()",
    "[attr.action]": "target()",
    "[attr.enctype]": "encType()",
    "[attr.data-hamur-replace]": "flag(replace())",
    "[attr.data-hamur-reset]": "flag(reset())",
    "[attr.data-hamur-reload]": "flag(reloadDocument())",
    "[attr.data-hamur-refresh]": "refresh() === false ? 'false' : null",
    "[attr.data-hamur-restore]": "restore() ? null : 'false'",
    "[attr.data-hamur-scroll]": "navigation()['data-hamur-scroll']",
    "[attr.data-hamur-keepfocus]": "navigation()['data-hamur-keepfocus']",
    "[attr.data-hamur-view-transition]": "navigation()['data-hamur-view-transition']",
  },
})
export class Form {
  readonly action = input<FormAction | undefined, FormAction | "" | undefined>(undefined, {
    alias: "hamurForm",
    transform: (value) => (value === "" ? undefined : value),
  })
  readonly method = input<"get" | "post">()
  readonly encType = input<"application/x-www-form-urlencoded" | "multipart/form-data">()
  readonly replace = input(false, { transform: booleanAttribute })
  readonly reset = input(false, { transform: booleanAttribute })
  readonly reloadDocument = input(false, { transform: booleanAttribute })
  readonly refresh = input<boolean | undefined, unknown>(undefined, {
    transform: (value: unknown) => (value === undefined ? undefined : booleanAttribute(value)),
  })
  readonly restore = input(true, { transform: booleanAttribute })
  readonly instance = input<string | number>()
  readonly scroll = input<boolean | undefined, unknown>(undefined, {
    transform: (value: unknown) => (value === undefined ? undefined : booleanAttribute(value)),
  })
  readonly keepFocus = input(false, { transform: booleanAttribute })
  readonly viewTransition = input<ViewTransitionCall>()

  private readonly app = inject(HAMUR_APP, { optional: true })
  private readonly route = inject(HAMUR_ROUTE, { optional: true })
  private readonly router = inject(HAMUR_ROUTER, { optional: true })
  private readonly resolve = inject(HAMUR_HREF, { optional: true }) ?? detachedHref
  private readonly status = inject(FORM_STATUS)
  private readonly element = inject<ElementRef<HTMLFormElement>>(ElementRef).nativeElement

  protected readonly methodAttribute = computed(() => (typeof this.action() === "function" ? "post" : "get"))
  protected readonly target = computed(() => {
    const action = this.action()
    assertFormMethod(action, this.method())
    const page = this.route ? this.route().fullPath.replace(/#.*$/, "") : undefined
    if (typeof action === "function") return functionFormAction(action, this.resolve(page ?? "/"), this.instance())
    return action !== undefined ? this.resolve(action) : page !== undefined ? this.resolve(page) : undefined
  })

  protected readonly navigation = computed(() =>
    formAttributes({ scroll: this.scroll(), keepFocus: this.keepFocus(), viewTransition: this.viewTransition() }),
  )

  private readonly posts = computed(() => typeof this.action() === "function")

  constructor() {
    const browser = !onServer()
    effect((onCleanup) => {
      if (!browser) return
      const posts = this.posts()
      onCleanup(untracked(() => enhance(this.element, this.enhanceOptions(posts))))
    })
  }

  private enhanceOptions(posts: boolean): EnhanceOptions {
    const { status } = this
    return {
      onSubmit: (args) => status.submitted(args.formData),
      ...(posts && this.app
        ? { call: (input: Record<string, unknown>, formData: FormData) => this.post(input, formData) }
        : {}),
    }
  }

  /** The handler, `refresh` and `instance` of the moment of the submission, as `action` and `_fn` show them. */
  private post(input: Record<string, unknown>, formData: FormData) {
    const action = this.action()
    const { app, router, status } = this
    if (typeof action !== "function" || !app) return Promise.resolve(false)
    return runFunctionForm(app, action, input, formData, () => router?.refresh() ?? Promise.resolve(), status, {
      refresh: this.refresh(),
      instance: this.instance(),
    })
  }

  protected flag(value: boolean): "" | null {
    return value ? "" : null
  }
}

/** The run of the `Form` the component is created in; idle outside one. */
export function injectFormStatus(): Signal<FormStatus> {
  assertInInjectionContext(injectFormStatus)
  const store = inject(FORM_STATUS, { optional: true })
  if (!store) return signal(IDLE_FORM_STATUS).asReadonly()
  const status = signal(store.get())
  inject(DestroyRef).onDestroy(store.subscribe(() => status.set(store.get())))
  return status.asReadonly()
}

/** What `injectForm(fn)` and its `for(key)` return: the field helpers, and the store's values as signals. */
export interface InjectFormInstance<I, O> {
  readonly fields: FieldsOf<I>
  /** True while a run of this handler and instance is in `pendingRuns`. */
  readonly pending: Signal<boolean>
  /** What the last run returned, a `fail()` included; a `redirect()` is followed and leaves it. */
  readonly result: Signal<HandlerFormInstance<I, O>["result"]>
}

export interface InjectFormResult<I, O> extends InjectFormInstance<I, O> {
  /** The store of `injectAction(fn, { instance: key })`. */
  for(key: string | number): InjectFormInstance<I, O>
}

/** The field helpers of `fn`'s input and the store of its runs; a field's reads follow the store too. */
export function injectForm<I, O>(fn: Handler<I, O>): InjectFormResult<I, O> {
  assertInInjectionContext(injectForm)
  const payload = inject(HAMUR_PAYLOAD, { optional: true })
  const version = signal(0)
  const form = createForm(fn, {
    app: inject(HAMUR_APP, { optional: true }),
    submitted: () => ({ handlerState: handlerStateOf(payload) }),
    track: () => void version(),
  })
  inject(DestroyRef).onDestroy(form.subscribe(() => version.set(form.version())))
  const signals = (instance: HandlerFormInstance<I, O>): InjectFormInstance<I, O> => ({
    fields: instance.fields,
    pending: computed(() => instance.pending),
    result: computed(() => instance.result),
  })
  const instances = new Map<string | number, InjectFormInstance<I, O>>()
  return {
    ...signals(form),
    for(key) {
      let instance = instances.get(key)
      if (!instance) instances.set(key, (instance = signals(form.for(key))))
      return instance
    },
  }
}

export interface InjectActionResult<I, O> {
  readonly run: ActionRunner<I, O>["run"]
  readonly state: Signal<ActionValue<O> | undefined>
  readonly pending: Signal<boolean>
  readonly error: Signal<HamurError | undefined>
  readonly failure: Signal<FailureOf<O> | undefined>
  reset(): void
}

/** Runs `fn` one call after another; below a `Form` of `fn` it shows that form's posts. */
export function injectAction<I, O>(
  fn: Handler<I, O>,
  options: ActionOptions<O> & { instance?: string | number } = {},
): InjectActionResult<I, O> {
  assertInInjectionContext(injectAction)
  const router = required(HAMUR_ROUTER, "injectAction")
  const app = inject(HAMUR_APP, { optional: true })
  const { instance } = options
  const runner = createActionRunner(fn, {
    app,
    instance,
    options: () => options,
    refresh: () => router.refresh(),
    restored: restoredResult<O>(handlerStateOf(inject(HAMUR_PAYLOAD, { optional: true })), fn.id, instance),
  })
  const snapshot = signal(runner.get())
  const destroy = inject(DestroyRef)
  destroy.onDestroy(runner.subscribe(() => snapshot.set(runner.get())))
  const below = inject(FORM_STATUS, { optional: true })
  if (below) destroy.onDestroy(below.owner.link(fn.id, runner, instance))
  else if (app) destroy.onDestroy(linkActionRunner(app, fn.id, runner, instance))
  return {
    run: runner.run,
    reset: runner.reset,
    state: computed(() => snapshot().state),
    pending: computed(() => snapshot().pending),
    error: computed(() => snapshot().error),
    failure: computed(() => snapshot().failure),
  }
}

/** `value` while no handler call runs, else `reduce(value, the running calls)`. */
export function injectOptimistic<T, A = PendingRun>(
  value: T | (() => T),
  reduce: (current: T, pending: A[]) => T,
): Signal<T> {
  assertInInjectionContext(injectOptimistic)
  const source = optimisticSource(inject(HAMUR_APP, { optional: true }))
  const pending = signal(source.get())
  inject(DestroyRef).onDestroy(source.subscribe(() => pending.set(source.get())))
  const read = typeof value === "function" ? (value as () => T) : () => value as T
  return computed(() => {
    const runs = pending()
    const current = read()
    return runs.length ? reduce(current, runs as unknown as A[]) : current
  })
}
