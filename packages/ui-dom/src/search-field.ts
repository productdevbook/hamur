import {
  REASONS,
  SEARCH_FIELD_CLEAR_IN_LABEL_WARNING,
  createSearchFieldChangeDetails,
  createSearchFieldSearchDetails,
  getSearchFieldKeyAction,
  getSearchFieldLabels,
  isSearchFieldClearVisible,
  toNativeEvent,
} from '@hamur/ui-core'
import type {
  SearchFieldChangeEventDetails,
  SearchFieldLabels,
  SearchFieldSearchEventDetails,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  linked,
  opt,
  pressable,
  ref,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  FieldControlApi,
  Linked,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { NativeControl } from './primitive/fieldControl'
import type { FieldLike, FieldControlInput } from './primitive/fieldControl'
import { getOrCreate, registerInputIdFromApi, registerInputIdFromPart } from './root-input'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { platform } from '@hamur/ui-utils/platform'
import { activeElement, closest } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { FormReset } from './form-reset'
import { Timeout } from './popups/timeout'
import type { PartTree } from '@hamur/ui-core/primitive/index'

/**
 * The DOM glue of Search Field, on core's `search-field` decisions: Escape and Enter on the
 * Input, the IME composition, the Clear's press and focus, and the form's `reset`. The adapters
 * hold the value and the composing value and render the parts.
 */

export interface SearchFieldControllerParams {
  /** The Root's committed value: controlled, or the adapter's state. */
  value: string
  /** The Root's `defaultValue`, the value a form reset requests. */
  defaultValue: string
  /** The Root's `disabled` merged with the Field's. */
  disabled: boolean
  readOnly: boolean
  /** Asks for another value: the adapter calls `onValueChange` and sets it unless canceled. */
  change(value: string, details: SearchFieldChangeEventDetails): void
  /** The Root's `onSearch`; given, the component owns Enter. */
  onSearch: ((value: string, details: SearchFieldSearchEventDetails) => void) | undefined
  /** Holds the value an IME composition shows, `null` when it ends. */
  setComposingValue(value: string | null): void
}

/** The parts of a `keydown` the controller reads; a native event or a framework's wrapper of one. */
export interface SearchFieldKeyboardEvent {
  key: string
  keyCode?: number | undefined
  nativeEvent?: Event | undefined
  isComposing?: boolean | undefined
  preventDefault(): void
  stopPropagation(): void
}

function isFocused(element: Element) {
  return activeElement(ownerDocument(element)) === element
}

/**
 * Holds the Input and Clear elements of one Search Field and the form the Input belongs to. Every
 * listener is on one `AbortController`, renewed when an element or the form changes.
 */
export class SearchFieldController {
  private input: HTMLInputElement | null = null
  private clear: HTMLElement | null = null
  private listeners: AbortController | null = null
  private connected = false
  /** The input a composition runs in: a removed one ends without `compositionend` in Chromium. */
  private composingInput: HTMLInputElement | null = null
  private compositionEndPending = false
  private compositionTimeout = new Timeout()
  private readonly formReset = new FormReset((event) => this.handleReset(event))
  private writeBackTimeout = new Timeout()

  constructor(private getParams: () => SearchFieldControllerParams) {}

  /** Attaches the listeners. Call on mount; `dispose()` detaches them and keeps the elements. */
  connect() {
    if (this.connected) {
      return
    }
    this.connected = true
    this.bind()
    this.checkClearInLabel()
  }

  private get composing() {
    return this.composingInput !== null && this.composingInput === this.input
  }

  setInputElement(element: HTMLInputElement | null) {
    if (element === this.input) {
      return
    }
    this.input = element
    if (this.composingInput && element && element !== this.composingInput) {
      this.composingInput = null
      this.getParams().setComposingValue(null)
    }
    if (this.connected) {
      this.bind()
    }
  }

  setClearElement(element: HTMLElement | null) {
    if (element === this.clear) {
      return
    }
    this.clear = element
    if (this.connected) {
      this.bind()
      this.checkClearInLabel()
    }
  }

  /** Re-binds the reset listener when `input.form` changed (the `form` attribute, a move). */
  update() {
    if (this.connected) {
      this.formReset.sync(this.input)
    }
  }

  private bind() {
    this.listeners?.abort()
    this.listeners = null
    const { input, clear } = this
    if (!this.connected) {
      return
    }
    const listeners = new AbortController()
    const { signal } = listeners
    this.listeners = listeners
    if (input) {
      input.addEventListener('compositionstart', this.handleCompositionStart, { signal })
      input.addEventListener('compositionend', this.handleCompositionEnd, { signal })
    }
    if (clear) {
      clear.addEventListener('pointerdown', this.handleClearPress, { signal })
      clear.addEventListener('mousedown', this.handleClearPress, { signal })
    }
    this.formReset.sync(input)
  }

  // -------------------------------------------------------------------------------------------
  // Requests
  // -------------------------------------------------------------------------------------------

  /** Reports the change. Returns whether it was kept (not canceled). */
  request(value: string, details: SearchFieldChangeEventDetails) {
    this.getParams().change(value, details)
    return !details.isCanceled
  }

  /** Whether an IME composition is in progress (never on Android). */
  isComposing() {
    return this.composing
  }

  /**
   * The Input's value changed (typing, paste): held as the composing value during a composition,
   * requested with `none` otherwise. The adapter calls it from its Input's change handler.
   */
  handleInputChange(value: string, event?: Event | undefined) {
    const params = this.getParams()
    if (this.composing) {
      params.setComposingValue(value)
      return
    }
    if (value === params.value) {
      return
    }
    this.request(value, createSearchFieldChangeDetails(REASONS.none, event))
  }

  /**
   * Escape and Enter on the Input. The adapter calls it from its Input's `keydown` handler, so a
   * framework's own `stopPropagation()` (React's synthetic one) stops its own ancestors too.
   */
  handleKeyDown(event: SearchFieldKeyboardEvent) {
    const params = this.getParams()
    const action = getSearchFieldKeyAction({
      key: event.key,
      composing: this.isComposingKey(event),
      value: params.value,
      readOnly: params.readOnly,
      disabled: params.disabled,
      hasOnSearch: params.onSearch !== undefined,
    })
    const nativeEvent = toNativeEvent(event)
    if (action === 'clear') {
      const details = createSearchFieldChangeDetails(REASONS.escapeKey, nativeEvent)
      const kept = this.request('', details)
      event.preventDefault()
      if (kept && !details.isPropagationAllowed) {
        event.stopPropagation()
      }
    } else if (action === 'search') {
      params.onSearch?.(params.value, createSearchFieldSearchDetails(nativeEvent))
      event.preventDefault()
    }
  }

  /** A click on the Clear (core's `getSearchFieldClearProps` filters disabled and read-only). */
  handleClearClick(event: Event | { nativeEvent?: Event; currentTarget?: EventTarget | null }) {
    const nativeEvent = toNativeEvent(event)
    const trigger = ((event as Event).currentTarget ?? this.clear ?? undefined) as
      | Element
      | undefined
    const kept = this.request(
      '',
      createSearchFieldChangeDetails(REASONS.clearPress, nativeEvent, trigger),
    )
    const { input } = this
    if (kept && input && !isFocused(input)) {
      input.focus({ preventScroll: true })
    }
  }

  private isComposingKey(event: SearchFieldKeyboardEvent) {
    if (platform.os.android) {
      return false
    }
    const nativeEvent = toNativeEvent(event) as KeyboardEvent
    return (
      this.composing ||
      this.compositionEndPending ||
      nativeEvent.isComposing === true ||
      (event.keyCode ?? nativeEvent.keyCode) === 229
    )
  }

  // -------------------------------------------------------------------------------------------
  // Listeners
  // -------------------------------------------------------------------------------------------

  private handleCompositionStart = () => {
    const { input } = this
    if (platform.os.android || !input) {
      return
    }
    this.composingInput = input
    this.compositionTimeout.clear()
    this.compositionEndPending = false
    this.getParams().setComposingValue(input.value)
  }

  private handleCompositionEnd = (event: CompositionEvent) => {
    const { input } = this
    if (!this.composing || !input) {
      return
    }
    this.composingInput = null
    // WebKit fires `compositionend` before the `keydown` that ended it.
    // https://bugs.webkit.org/show_bug.cgi?id=165004
    this.compositionEndPending = true
    this.compositionTimeout.start(platform.engine.webkit ? 5 : 0, () => {
      this.compositionEndPending = false
    })
    // Read before the composing value clears: a renderer may write the shown value at once.
    const next = input.value
    const params = this.getParams()
    params.setComposingValue(null)
    if (next === params.value) {
      return
    }
    if (!this.request(next, createSearchFieldChangeDetails(REASONS.none, event))) {
      input.value = params.value
    }
  }

  private handleClearPress = (event: Event) => {
    const { input } = this
    if (input && isFocused(input)) {
      event.preventDefault()
    }
  }

  private handleReset(event: Event) {
    const { value, defaultValue } = this.getParams()
    if (value !== defaultValue) {
      this.request(defaultValue, createSearchFieldChangeDetails(REASONS.formReset, event))
    }
    if (!this.connected) return
    // The write-back reads the value the adapter renders, which can come after this task.
    this.writeBackTimeout.start(0, () => this.writeValueBack())
  }

  private writeValueBack() {
    const { input } = this
    if (!input || this.composing) {
      return
    }
    const { value } = this.getParams()
    if (input.value !== value) {
      input.value = value
    }
  }

  // -------------------------------------------------------------------------------------------
  // Development warnings
  // -------------------------------------------------------------------------------------------

  private checkClearInLabel() {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    if (this.clear && closest(this.clear, 'label')) {
      warn(SEARCH_FIELD_CLEAR_IN_LABEL_WARNING)
    }
  }

  dispose() {
    this.connected = false
    this.listeners?.abort()
    this.listeners = null
    this.formReset.dispose()
    if (this.composingInput) {
      this.composingInput = null
      this.getParams().setComposingValue(null)
    }
    this.compositionEndPending = false
    this.compositionTimeout.clear()
    this.writeBackTimeout.clear()
  }
}

// ---------------------------------------------------------------------------------------------
// The primitives
// ---------------------------------------------------------------------------------------------

const on = (flag: unknown) => (flag ? '' : undefined)
const controllers = new WeakMap<object, SearchFieldController>()
/** What a renderer runs a value change in, so a controlled input shows it before its own event ends. */
export interface SearchFieldRenderer {
  flushSync(fn: () => void): void
}

const searchFieldOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.string({
    controlled: true,
    default: '',
    reasons: [REASONS.none, REASONS.clearPress, REASONS.escapeKey, REASONS.formReset],
    doc: 'The value of the field.',
  }),
  onSearch: /* @__PURE__ */ opt.callback<
    (value: string, details: SearchFieldSearchEventDetails) => void
  >({ doc: 'Callback fired when Enter is pressed in the input, also with an empty value.' }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the input and the clear button should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to change the value.',
  }),
  loading: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the application is loading results.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<SearchFieldLabels>>({
    doc: 'The texts of the search field.',
  }),
  /** The enclosing Field's `disabled`, which the renderer reads. */
  fieldDisabled: /* @__PURE__ */ opt.boolean({ internal: true }),
  renderer: /* @__PURE__ */ opt.value<SearchFieldRenderer | undefined>({ internal: true }),
})

type RootFlags = ResolvedOptions<typeof searchFieldOptions> & { readonly defaultValue?: string }
export interface SearchFieldRootView {
  readonly value: string
  readonly composingValue: string | null
  readonly hydrated: boolean
}
interface ClearProps {
  nativeButton?: boolean | undefined
  keepMounted?: boolean | undefined
  disabled?: boolean | undefined
  'aria-labelledby'?: string | undefined
}

const isRootDisabled = (options: RootFlags) => Boolean(options.disabled || options.fieldDisabled)
const isClearVisible = (state: SearchFieldRootView, options: RootFlags) =>
  isSearchFieldClearVisible({
    value: state.value,
    composingValue: state.composingValue,
    readOnly: options.readOnly,
  })
const isClearDisabled = (options: RootFlags, props: ClearProps) =>
  isRootDisabled(options) || Boolean(props.disabled)
const sharedAttrs = {
  'data-disabled': (_: SearchFieldRootView, options: RootFlags) => on(isRootDisabled(options)),
  'data-loading': (_: SearchFieldRootView, options: RootFlags) => on(options.loading),
}

export interface SearchFieldApi {
  readonly controller: SearchFieldController
  attachRoot(): () => void
  attachInput(element: HTMLInputElement): () => void
  attachClear(element: HTMLElement): () => void
  /** A Clear press that has something to clear. */
  clear(event: Event, props: ClearProps): void
}

/**
 * SearchField as a primitive (01 · The primitive): the Root (`root`), which holds the value and
 * the value an IME composition shows, the Clear, the Icon and `input`, the target of the Clear's
 * `aria-controls`, whose id the Input's instance (`searchFieldInputPrimitive`) registers. The
 * runtime is `SearchFieldController`: Escape and Enter, the composition, the Clear's press and
 * focus, and the form's reset.
 */
export const searchFieldPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'search-field',
  options: searchFieldOptions,
  uses: [
    /* @__PURE__ */ pressable({
      slot: 'clear',
      disabled: (_: unknown, options: RootFlags, props: ClearProps) =>
        isClearDisabled(options, props),
      native: (_: RootFlags, props: ClearProps) => props.nativeButton ?? true,
    }),
  ],
  state: () => ({ composingValue: null as string | null, hydrated: false }),
  client: () => ({ hydrated: true }),
  api: (context): SearchFieldApi => {
    const options = context.options as RootFlags
    const flush = (fn: () => void) => {
      const flushSync = options.renderer?.flushSync
      if (flushSync) flushSync(fn)
      else fn()
    }
    // Per instance, not per api: an api built again (a kept instance's) keeps the bound elements.
    const controller = getOrCreate(
      controllers,
      context.instance,
      () =>
        new SearchFieldController(() => ({
          value: context.state.value,
          defaultValue: options.defaultValue ?? '',
          disabled: isRootDisabled(options),
          readOnly: options.readOnly,
          change: (value, details) =>
            flush(() => {
              context.change('value', value, { reason: details.reason, shared: details as never })
            }),
          onSearch: options.onSearch && ((value, details) => options.onSearch?.(value, details)),
          setComposingValue: (value) => context.set('composingValue', value),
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
      attachClear(element) {
        controller.setClearElement(element)
        return () => controller.setClearElement(null)
      },
      clear(event, props) {
        const state = context.state as unknown as SearchFieldRootView
        if (
          isClearDisabled(options, props) ||
          options.readOnly ||
          !isClearVisible(state, options)
        ) {
          return
        }
        controller.handleClearClick(event)
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-filled': (state) => on(state.value !== ''),
        ...sharedAttrs,
        'data-readonly': (_, options) => on(options.readOnly),
      },
      bind: (_, { api }) => api.attachRoot(),
      state: (state, options) => ({
        filled: state.value !== '',
        disabled: isRootDisabled(options),
        readOnly: options.readOnly,
        loading: options.loading,
      }),
    }),
    input: slot({ present: () => false }),
    clear: slot({
      props: {
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
        }),
        keepMounted: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the clear button stays mounted while there is nothing to clear.',
        }),
        disabled: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the clear button should ignore user interaction.',
        }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      present: (state, options, props) => isClearVisible(state, options) || props.keepMounted,
      attrs: {
        'data-visible': (state, options) => on(isClearVisible(state, options)),
        'data-disabled': (_, options, props) => on(isClearDisabled(options, props)),
        'data-loading': (_, options) => on(options.loading),
        tabindex: '-1',
        'aria-controls': ref('input'),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'aria-label': (_, options, props) =>
          props['aria-labelledby'] == null ? getSearchFieldLabels(options.labels).clear : undefined,
        style: (state) => (state.hydrated ? undefined : 'visibility:hidden'),
      },
      press: ({ api, props }, event) => api.clear(event, props),
      bind: (el, { api }) => api.attachClear(el as HTMLElement),
      state: (state, options, props) => ({
        visible: isClearVisible(state, options),
        disabled: isClearDisabled(options, props),
        loading: options.loading,
      }),
    }),
    icon: slot({
      attrs: { 'aria-hidden': 'true', ...sharedAttrs },
      state: (_, options) => ({ disabled: isRootDisabled(options), loading: options.loading }),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const searchFieldTags = { root: 'div', clear: 'button', icon: 'span' } as const

const searchFieldInputOptions = /* @__PURE__ */ defineOptions({
  id: /* @__PURE__ */ opt.id({ doc: 'The id of the input element.' }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  type: /* @__PURE__ */ opt.enum(['text', 'search'] as const, {
    default: 'text',
    doc: "The input's type.",
  }),
  inputMode: /* @__PURE__ */ opt.string({
    default: 'search',
    doc: 'The virtual keyboard to show.',
  }),
  enterKeyHint: /* @__PURE__ */ opt.string({
    default: 'search',
    doc: "The label of the virtual keyboard's Enter key.",
  }),
  autoComplete: /* @__PURE__ */ opt.string({
    default: 'off',
    doc: 'The `autocomplete` token list.',
  }),
  autoCapitalize: /* @__PURE__ */ opt.string({
    default: 'off',
    doc: 'The `autocapitalize` hint for virtual keyboards.',
  }),
  autoCorrect: /* @__PURE__ */ opt.string({
    default: 'off',
    doc: 'The `autocorrect` hint for virtual keyboards.',
  }),
  spellCheck: /* @__PURE__ */ opt.value<boolean | 'true' | 'false'>({
    default: false,
    doc: 'Whether the browser checks the spelling of the value.',
  }),
  dirName: /* @__PURE__ */ opt.string({
    doc: 'The name under which the form submits the text direction of the value.',
  }),
  /** The enclosing SearchField.Root's instance. */
  root: /* @__PURE__ */ opt.value<AnyInstance | undefined>({ internal: true }),
})

type InputFlags = ResolvedOptions<typeof searchFieldInputOptions>
type RootLink = Linked<typeof searchFieldPrimitive>
interface InputView {
  readonly root: RootLink | undefined
  readonly field: { readonly disabled: boolean }
}

const rootOf = (state: InputView) => state.root
const committed = (state: InputView) => rootOf(state)?.state.value ?? ''
const rootFlags = (state: InputView) => rootOf(state)?.options as RootFlags | undefined
const inputDisabled = (state: InputView) => {
  const flags = rootFlags(state)
  return Boolean(state.field.disabled || (flags && isRootDisabled(flags)))
}

type InputApi = FieldControlApi & {
  native: NativeControl
  /** Links the Input to a Root that comes after it (the web renderer). */
  setRoot(root: AnyInstance | undefined): void
  /** The element, as the Field's control and Enter's input; returns the release. */
  attachElement(element: HTMLInputElement): () => void
}

/**
 * SearchField.Input as a primitive: a native `<input>` that is its Field's control, linked to its
 * Root's instance (`root`), whose value and composing value it shows. Its `input` and `keydown`
 * are the Root's controller's; Enter then commits the Field's validation as Input's does. Its id
 * is registered with the Root for the Clear's `aria-controls`.
 */
export const searchFieldInputPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'search-field-input',
  options: searchFieldInputOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      ariaLabelWins: false,
      value: (state: InputView) => committed(state),
      disabled: (state: InputView) => inputDisabled(state),
    }),
  ],
  state: (options) => ({
    root: {
      ...linked<typeof searchFieldPrimitive>(),
      initial: options.root,
    } as unknown as ReturnType<typeof linked<typeof searchFieldPrimitive>>,
    inputElement: undefined as HTMLInputElement | undefined,
    controlElement: undefined as HTMLElement | undefined,
  }),
  api: (context) => {
    registerInputIdFromApi(context.instance)
    const api = () => context.instance.api as unknown as InputApi
    const native = new NativeControl(context.instance, () => {
      const field = api().fieldScope() as FieldLike | undefined
      const form = api().fieldForm() as FieldControlInput['form'] | undefined
      return field && form ? { field, form } : undefined
    })
    return {
      native,
      setRoot(root: AnyInstance | undefined) {
        context.set('root', root as never)
      },
      attachElement(element: HTMLInputElement) {
        context.set('inputElement', element)
        context.set('controlElement', element)
        return () => {
          if (context.state.inputElement !== element) return
          context.set('inputElement', undefined)
          context.set('controlElement', undefined)
        }
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        type: (_, options: InputFlags) => options.type,
        role: (_, options: InputFlags) => (options.type === 'search' ? undefined : 'searchbox'),
        inputmode: (_, options: InputFlags) => options.inputMode,
        enterkeyhint: (_, options: InputFlags) => options.enterKeyHint,
        autocomplete: (_, options: InputFlags) => options.autoComplete,
        autocapitalize: (_, options: InputFlags) => options.autoCapitalize,
        autocorrect: (_, options: InputFlags) => options.autoCorrect,
        spellcheck: (_, options: InputFlags) => String(options.spellCheck),
        dirname: (_, options: InputFlags) => options.dirName,
        name: (state, options: InputFlags) =>
          (state.field as { name?: string }).name ?? options.name,
        value: (state) => rootOf(state)?.state.composingValue ?? committed(state),
        disabled: (state) => on(inputDisabled(state)),
        readonly: (state) => on(rootFlags(state)?.readOnly),
        'data-disabled': (state) => on(inputDisabled(state)),
        'data-filled': (state) => on(committed(state) !== ''),
        'data-readonly': (state) => on(rootFlags(state)?.readOnly),
        'data-loading': (state) => on(rootFlags(state)?.loading),
      },
      on: {
        input(event, { el, state }) {
          const api = rootOf(state)?.instance.api as SearchFieldApi | undefined
          api?.controller.handleInputChange((el as HTMLInputElement).value, event)
        },
        keydown(event, { state, api }) {
          const root = rootOf(state)?.instance.api as SearchFieldApi | undefined
          root?.controller.handleKeyDown(event)
          api.native.keydown(event)
        },
      },
      bind: (el, part) => {
        const input = el as HTMLInputElement
        const api = part.api as unknown as InputApi
        let root: SearchFieldApi | undefined
        let detach: (() => void) | undefined
        const unset = api.attachElement(input)
        const release = registerInputIdFromPart(part, () => {
          const next = rootOf(part.state)?.instance.api as SearchFieldApi | undefined
          if (next !== root) {
            detach?.()
            root = next
            detach = root?.attachInput(input)
          }
          root?.controller.update()
        })
        const field = api.fieldScope() as FieldLike | undefined
        const inputRef = field?.validation.inputRef
        if (inputRef) inputRef.current = input
        return () => {
          if (inputRef?.current === input) inputRef.current = null
          release()
          unset()
          detach?.()
        }
      },
      state: (state) => ({
        disabled: inputDisabled(state),
        filled: committed(state) !== '',
        readOnly: Boolean(rootFlags(state)?.readOnly),
        loading: Boolean(rootFlags(state)?.loading),
      }),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const searchFieldInputTags = { root: 'input' } as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const searchFieldSamples = {
  value: ['', 'cats'],
  defaultValue: [undefined, 'cats'],
}

export const searchFieldTree: PartTree = {
  component: 'SearchField',
  root: {
    part: 'Field.Root',
    props: { name: 'query' },
    when: 'field',
    children: [
      { part: 'Field.Label', children: ['Search'] },
      {
        part: 'Root',
        keep: true,
        options: true,
        children: [
          { part: 'Icon' },
          { part: 'Input', bind: { 'aria-label': { when: '!field', value: 'Search' } } },
          { part: 'Clear', bind: { keepMounted: 'keepMounted' } },
        ],
      },
      { part: 'Field.Description', children: ['Titles and authors'] },
    ],
  },
}
