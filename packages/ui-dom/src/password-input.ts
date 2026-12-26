import {
  PASSWORD_INPUT_TOGGLE_IN_LABEL_WARNING,
  REASONS,
  createPasswordInputChangeDetails,
  getPasswordInputLabels,
  getPasswordInputType,
} from '@hamur/ui-core'
import type { PasswordInputChangeEventDetails, PasswordInputLabels } from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  linked,
  opt,
  pressable,
  ref,
} from '@hamur/ui-core/primitive/index'
import type { AnyInstance, Linked, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { FormReset } from './form-reset'
import { getOrCreate, registerInputIdFromApi, registerInputIdFromPart } from './root-input'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import type { PartTree } from '@hamur/ui-core/primitive/index'

/**
 * The DOM glue of Password Input, on core's `password-input` props: the Toggle's pointer focus
 * rule, the selection kept across a type switch, and the hide on the form's `submit` and `reset`
 * and on a `pageshow` from the back-forward cache. The adapters hold the visibility and render
 * the first type; the controller writes every later one.
 */

export interface PasswordInputControllerParams {
  /** The current visibility: controlled, or the adapter's state. */
  visible: boolean
  /** The Root's `disabled` merged with the Field's. */
  disabled: boolean
  /** Asks for another visibility: the adapter calls `onVisibleChange` and sets it unless canceled. */
  change(visible: boolean, details: PasswordInputChangeEventDetails): void
}

interface SavedSelection {
  start: number | null
  end: number | null
  direction: 'forward' | 'backward' | 'none' | null
}

function readSelection(input: HTMLInputElement): SavedSelection {
  return {
    start: input.selectionStart,
    end: input.selectionEnd,
    direction: input.selectionDirection,
  }
}

function isHTMLElement(element: Element | null): element is HTMLElement {
  return element != null && typeof (element as HTMLElement).focus === 'function'
}

function isFocused(element: Element) {
  return activeElement(ownerDocument(element)) === element
}

/**
 * Holds the Input and Toggle elements of one Password Input, the form the Input belongs to, and
 * whether the Toggle's click follows a pointer press. Every listener is on one `AbortController`, renewed when an element or the form changes.
 */
export class PasswordInputController {
  private input: HTMLInputElement | null = null
  private toggle: HTMLElement | null = null
  private form: HTMLFormElement | null = null
  private readonly formReset = new FormReset((event) => this.hide(REASONS.formReset, event))
  private listeners: AbortController | null = null
  private connected = false
  private pointerPress = false

  constructor(private getParams: () => PasswordInputControllerParams) {}

  /** Attaches the listeners. Call on mount; `dispose()` detaches them and keeps the elements. */
  connect() {
    if (this.connected) {
      return
    }
    this.connected = true
    this.bind()
    this.checkToggleInLabel()
  }

  setInputElement(element: HTMLInputElement | null) {
    if (element === this.input) {
      return
    }
    this.input = element
    if (this.connected) {
      this.bind()
    }
  }

  setToggleElement(element: HTMLElement | null) {
    if (element === this.toggle) {
      return
    }
    this.toggle = element
    this.pointerPress = false
    if (this.connected) {
      this.bind()
      this.checkToggleInLabel()
    }
  }

  /** Re-binds the form listeners when `input.form` changed (the `form` attribute, a move). */
  update() {
    if (this.connected && (this.input?.form ?? null) !== this.form) {
      this.bind()
    }
  }

  private bind() {
    this.listeners?.abort()
    this.listeners = null
    const { input, toggle } = this
    this.form = input?.form ?? null
    if (!this.connected) {
      return
    }
    const listeners = new AbortController()
    const { signal } = listeners
    this.listeners = listeners
    if (toggle) {
      toggle.addEventListener('pointerdown', this.handlePointerDown, { signal })
      toggle.addEventListener('keydown', this.handleKeyDown, { signal })
      toggle.addEventListener('click', this.handleClick, { signal })
    }
    if (input?.hasAttribute('form')) {
      input.getRootNode().addEventListener('submit', this.handleSubmit, { signal, capture: true })
    } else {
      this.form?.addEventListener('submit', this.handleSubmit, { signal })
    }
    this.formReset.sync(input)
    if (input) {
      ownerWindow(input).addEventListener('pageshow', this.handlePageShow, { signal })
    }
  }

  // -------------------------------------------------------------------------------------------
  // Requests
  // -------------------------------------------------------------------------------------------

  /** Reports the change. Returns whether it was kept (not canceled). */
  request(visible: boolean, details: PasswordInputChangeEventDetails) {
    this.getParams().change(visible, details)
    return !details.isCanceled
  }

  /**
   * Writes the Input's type when it differs, saving the selection just before and restoring it in
   * the same call, focused or not. The adapter renders the type only on its first render and calls
   * this after every render, before paint, so the selection is read before any type switch.
   */
  applyVisible(visible: boolean) {
    const { input } = this
    if (!input) {
      return
    }
    const type = getPasswordInputType(visible)
    if (input.type === type) {
      return
    }
    const selection = readSelection(input)
    const doc = ownerDocument(input)
    const focused = activeElement(doc)
    input.type = type
    if (selection.start == null || selection.end == null) {
      return
    }
    input.setSelectionRange(selection.start, selection.end, selection.direction ?? undefined)
    const after = activeElement(doc)
    if (after !== focused && isHTMLElement(focused)) {
      focused.focus({ preventScroll: true })
    }
  }

  private hide(reason: PasswordInputChangeEventDetails['reason'], event: Event) {
    if (!this.getParams().visible) {
      return false
    }
    return this.request(false, createPasswordInputChangeDetails(reason, event))
  }

  // -------------------------------------------------------------------------------------------
  // Listeners
  // -------------------------------------------------------------------------------------------

  private handlePointerDown = (event: PointerEvent) => {
    const { input } = this
    if (!input || this.getParams().disabled) {
      return
    }
    this.pointerPress = true
    if (isFocused(input)) {
      event.preventDefault()
    }
  }

  private handleKeyDown = () => {
    this.pointerPress = false
  }

  private handleClick = (event: MouseEvent) => {
    const pointer = this.pointerPress || event.detail > 0
    this.pointerPress = false
    const { input } = this
    if (!pointer || !input || this.getParams().disabled || isFocused(input)) {
      return
    }
    input.focus()
  }

  private handleSubmit = (event: Event) => {
    if (event.target !== this.input?.form) return
    if (this.hide(REASONS.formSubmit, event)) {
      this.applyVisible(false)
    }
  }

  private handlePageShow = (event: PageTransitionEvent) => {
    if (event.persisted) {
      this.hide(REASONS.pageRestore, event)
    }
  }

  // -------------------------------------------------------------------------------------------
  // Development warnings
  // -------------------------------------------------------------------------------------------

  private checkToggleInLabel() {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    if (this.toggle && closest(this.toggle, 'label')) {
      warn(PASSWORD_INPUT_TOGGLE_IN_LABEL_WARNING)
    }
  }

  dispose() {
    this.connected = false
    this.listeners?.abort()
    this.listeners = null
    this.form = null
    this.formReset.dispose()
    this.pointerPress = false
  }
}

// ---------------------------------------------------------------------------------------------
// The primitives
// ---------------------------------------------------------------------------------------------

const on = (flag: unknown) => (flag ? '' : undefined)
const controllers = new WeakMap<object, PasswordInputController>()

const passwordInputOptions = /* @__PURE__ */ defineOptions({
  visible: /* @__PURE__ */ opt.boolean({
    controlled: true,
    default: false,
    reasons: [REASONS.triggerPress, REASONS.formSubmit, REASONS.formReset, REASONS.pageRestore],
    doc: 'Whether the password is shown as text.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the input and the toggle should ignore user interaction.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<PasswordInputLabels>>({
    doc: 'The texts of the password input.',
  }),
  /** The enclosing Field's `disabled`, which the renderer reads. */
  fieldDisabled: /* @__PURE__ */ opt.boolean({ internal: true }),
})

type RootFlags = ResolvedOptions<typeof passwordInputOptions>
export interface PasswordInputRootView {
  readonly visible: boolean
  readonly hydrated: boolean
}
interface ToggleProps {
  nativeButton?: boolean | undefined
  'aria-labelledby'?: string | undefined
}

const isRootDisabled = (options: RootFlags) => Boolean(options.disabled || options.fieldDisabled)
const rootPartState = (state: PasswordInputRootView, options: RootFlags) => ({
  visible: state.visible,
  disabled: isRootDisabled(options),
})
const visibleAttrs = {
  'data-visible': (state: PasswordInputRootView) => on(state.visible),
  'data-disabled': (state: PasswordInputRootView, options: RootFlags) =>
    on(isRootDisabled(options)),
}

export interface PasswordInputApi {
  readonly controller: PasswordInputController
  /** The Root's element: the listeners attach; returns the detach. */
  attachRoot(): () => void
  attachInput(element: HTMLInputElement): () => void
  attachToggle(element: HTMLElement): () => void
  /** A Toggle press: requests the other visibility with `trigger-press`. */
  toggle(event: Event, trigger: Element): void
}

/**
 * PasswordInput as a primitive (01 · The primitive): the Root (`root`), the Toggle, the Indicator
 * and `input`, the target of the Toggle's `aria-controls`, whose id the Input's instance
 * (`passwordInputInputPrimitive`) registers. The runtime is `PasswordInputController`: the Toggle's
 * pointer focus rule, the selection kept across a type switch, and the hide on the form's submit
 * and reset and on a back-forward cache restore.
 */
export const passwordInputPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'password-input',
  options: passwordInputOptions,
  uses: [
    /* @__PURE__ */ pressable({
      slot: 'toggle',
      disabled: (_: unknown, options: RootFlags) => isRootDisabled(options),
      native: (_: RootFlags, props: ToggleProps) => props.nativeButton ?? true,
    }),
  ],
  state: () => ({ hydrated: false }),
  client: () => ({ hydrated: true }),
  api: (context): PasswordInputApi => {
    // Per instance, not per api: an api built again (a kept instance's) keeps the bound elements.
    const controller = getOrCreate(
      controllers,
      context.instance,
      () =>
        new PasswordInputController(() => ({
          visible: context.state.visible,
          disabled: isRootDisabled(context.options),
          change: (visible, details) => {
            context.change('visible', visible, { reason: details.reason, shared: details as never })
          },
        })),
    )
    context.own(() => controller.dispose())
    return {
      controller,
      attachRoot() {
        controller.connect()
        return () => controller.dispose()
      },
      attachInput(element) {
        controller.setInputElement(element)
        return () => controller.setInputElement(null)
      },
      attachToggle(element) {
        controller.setToggleElement(element)
        return () => controller.setToggleElement(null)
      },
      toggle(event, trigger) {
        if (isRootDisabled(context.options)) return
        controller.request(
          !context.state.visible,
          createPasswordInputChangeDetails(REASONS.triggerPress, event, trigger),
        )
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: visibleAttrs,
      bind: (_, { api }) => api.attachRoot(),
      state: rootPartState,
    }),
    input: slot({ present: () => false }),
    toggle: slot({
      props: {
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
        }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        ...visibleAttrs,
        'aria-pressed': (state) => String(state.visible),
        'aria-controls': ref('input'),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'aria-label': (_, options, props) =>
          props['aria-labelledby'] == null
            ? getPasswordInputLabels(options.labels).toggle
            : undefined,
        // A native button is in the tab order by itself.
        tabindex: (_, options, props) =>
          props.nativeButton ? undefined : isRootDisabled(options) ? '-1' : '0',
        style: (state) => (state.hydrated ? undefined : 'visibility:hidden'),
      },
      press: ({ api, el }, event) => api.toggle(event, el),
      bind: (el, { api }) => api.attachToggle(el as HTMLElement),
      state: rootPartState,
    }),
    indicator: slot({
      attrs: { 'aria-hidden': 'true', 'data-visible': (state) => on(state.visible) },
      state: (state) => ({ visible: state.visible }),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const passwordInputTags = { root: 'div', toggle: 'button', indicator: 'span' } as const

const passwordInputInputOptions = /* @__PURE__ */ defineOptions({
  id: /* @__PURE__ */ opt.id({ doc: 'The id of the input element.' }),
  value: /* @__PURE__ */ opt.value<string | number | readonly string[], typeof REASONS.none>({
    controlled: true,
    reasons: [REASONS.none],
    doc: 'The value of the input. Use when controlled.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  autoComplete: /* @__PURE__ */ opt.string({
    default: 'current-password',
    doc: "The `autocomplete` token list. Use `'new-password'` on sign-up and password change forms.",
  }),
  autoCapitalize: /* @__PURE__ */ opt.string({
    default: 'off',
    doc: 'The `autocapitalize` hint for virtual keyboards.',
  }),
  spellCheck: /* @__PURE__ */ opt.value<boolean | 'true' | 'false'>({
    default: false,
    doc: 'Whether the browser checks the spelling of the value.',
  }),
  /** The enclosing PasswordInput.Root's instance. */
  root: /* @__PURE__ */ opt.value<AnyInstance | undefined>({ internal: true }),
})

type InputFlags = ResolvedOptions<typeof passwordInputInputOptions> & {
  readonly defaultValue?: string | number | readonly string[]
}
type RootLink = Linked<typeof passwordInputPrimitive>
interface InputView {
  readonly root: RootLink | undefined
  readonly type: string
  readonly field: { readonly disabled: boolean; readonly controlId: string | undefined }
}

const text = (value: unknown) => (value == null ? undefined : String(value))
const rootVisible = (root: RootLink | undefined) => Boolean(root?.state.visible)
const inputDisabled = (state: InputView) =>
  Boolean(state.field.disabled || (state.root && isRootDisabled(state.root.options)))

/**
 * PasswordInput.Input as a primitive: a native `<input>` that is its Field's control as Input is
 * (`fieldControl` with `nativeValue`), linked to its Root's instance (`root`). Its `type` is the
 * one its first evaluation saw; the Root's controller writes every later one, keeping the
 * selection. Its id is registered with the Root for the Toggle's `aria-controls`.
 */
export const passwordInputInputPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'password-input-input',
  options: passwordInputInputOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      nativeValue: 'value',
      ariaLabelWins: false,
      value: (_: unknown, options: InputFlags) => text(options.value),
      disabled: (state: InputView) => inputDisabled(state),
    }),
  ],
  state: (options) => ({
    root: {
      ...linked<typeof passwordInputPrimitive>(),
      initial: options.root,
    } as unknown as ReturnType<typeof linked<typeof passwordInputPrimitive>>,
    type: getPasswordInputType(
      Boolean((options.root?.state as PasswordInputRootView | undefined)?.visible),
    ),
  }),
  api: (context) => {
    registerInputIdFromApi(context.instance)
    return {}
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        type: (state) => state.type,
        value: (_, options: InputFlags) => text(options.value ?? options.defaultValue),
        name: (state, options) => state.field.name ?? options.name,
        disabled: (state) => on(inputDisabled(state)),
        autocomplete: (_, options) => options.autoComplete,
        autocapitalize: (_, options) => options.autoCapitalize,
        spellcheck: (_, options) => String(options.spellCheck),
        'data-disabled': (state) => on(inputDisabled(state)),
        'data-visible': (state) => on(rootVisible(state.root)),
      },
      bind: (el, part) => {
        const api = part.state.root?.instance.api as PasswordInputApi | undefined
        if (!api) return undefined
        const detach = api.attachInput(el as HTMLInputElement)
        const release = registerInputIdFromPart(part, () => {
          api.controller.update()
          api.controller.applyVisible(Boolean(part.state.root?.state.visible))
        })
        return () => {
          release()
          detach()
        }
      },
      state: (state) => ({ disabled: inputDisabled(state), visible: rootVisible(state.root) }),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const passwordInputInputTags = { root: 'input' } as const

export const passwordInputTree: PartTree = {
  component: 'PasswordInput',
  root: {
    part: 'Field.Root',
    props: { name: 'password' },
    when: 'field',
    children: [
      { part: 'Field.Label', children: ['Password'] },
      {
        part: 'Root',
        keep: true,
        options: true,
        children: [{ part: 'Input' }, { part: 'Toggle', children: [{ part: 'Indicator' }] }],
      },
      { part: 'Field.Description', children: ['At least 8 characters'] },
    ],
  },
}

/**
 * The browser collapses the selection of an input a moment after its `type` changed, when the
 * controller restored it at once: the selection kept before the change is written back then.
 */
export function keepPasswordSelection(input: HTMLInputElement) {
  const doc = input.ownerDocument
  let type = input.type
  let kept:
    | { type: string; start: number; end: number; direction: 'forward' | 'backward' | 'none' }
    | undefined
  let watching = false
  const onSelection = () => {
    if (doc.activeElement !== input || input.selectionStart == null) return
    const start = input.selectionStart
    const end = input.selectionEnd ?? start
    if (watching && kept && input.type !== kept.type && start === end && kept.start !== kept.end) {
      watching = false
      input.setSelectionRange(kept.start, kept.end, kept.direction)
    } else if (!watching) {
      kept = { type: input.type, start, end, direction: input.selectionDirection ?? 'none' }
    }
  }
  const observer = new MutationObserver(() => {
    if (input.type === type) return
    type = input.type
    watching = true
    setTimeout(() => {
      watching = false
    }, 300)
  })
  observer.observe(input, { attributes: true, attributeFilter: ['type'] })
  doc.addEventListener('selectionchange', onSelection)
  return () => {
    observer.disconnect()
    doc.removeEventListener('selectionchange', onSelection)
  }
}
