import type { PartTree } from '@hamur/ui-core/primitive/index'
import {
  createFieldFocusTracker,
  defaultItemEquality,
  findItemIndex,
  getComboboxFieldStringValue,
  getComboboxGroupRole,
  getComboboxItemAria,
  getComboboxListAria,
  getComboboxPopupId,
  getComboboxReferenceProps,
  hasComboboxValue,
  isComboboxFilled,
  isComboboxItemSelected,
  isSelectedValueDirty,
  REASONS,
  stringifyAsValue,
} from '@hamur/ui-core'
import {
  definePrimitive,
  defineOptions,
  fieldControl,
  opt,
  pressable,
  ref,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  ChangeAction,
  ChangeDetails,
  FieldState,
  Keyed,
  Tracker,
} from '@hamur/ui-core/primitive/index'
import { listboxRoot } from './listbox-engine'
import type { ListboxRootApi } from './listbox-engine'
import { createComboboxRuntime } from './popups/comboboxRuntime'
import type { ComboboxAria, ComboboxField, ComboboxRuntime } from './popups/comboboxRuntime'
import { fieldStateOf } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldInput } from './primitive/groupField'
import { retainedRuntime } from './popups/popupRuntime'
import type { PopupKernel } from './popups/popupRuntime'
import {
  on,
  openAttrs,
  popupPrimitiveAsleep,
  popupRuntimeState,
  positionerProps,
  starting,
  transitionAttrs,
} from './popups/popupSlots'

type Mode = 'single' | 'multiple' | 'none'
type Flags = Record<string, any>
type Part = { api: unknown; el: Element; props: Record<string, any> }
type Preventable = Event & { preventBaseUIHandler(): void }
/** The kernel keys every combobox renders from (`createComboboxRuntime`'s mirror). */
export interface ComboboxView {
  readonly value?: unknown
  readonly pending?: boolean
  readonly actionError?: unknown
  readonly inputValue?: unknown
  readonly open: boolean
  readonly mounted: boolean
  readonly forceMounted: boolean
  readonly openMethod: string | null
  readonly reason: string | null
  readonly inputInsidePopup: boolean
  /** Whether a part has mounted (the first commit). */
  readonly connected: boolean
  readonly inputText: string
  readonly filteredItems: readonly unknown[]
  readonly flatFilteredValues: readonly unknown[]
  readonly empty: boolean
  readonly activeIndex: number | null
  readonly activeDescendant: string | undefined
  readonly labelId: string | undefined
  readonly popupId: string | undefined
  readonly listId: string | undefined
  readonly popupSide: string | null
  readonly hostActive: boolean
  readonly clearVisible: boolean
  /** The input element's tag name, once bound. */
  readonly inputTag: string | undefined
  readonly side: string
  readonly align: string
  readonly anchorHidden: boolean
  readonly arrowStyle: string
  readonly arrowUncentered: boolean
  readonly positionerStyle: string
  readonly transitionStatus: 'starting' | 'ending' | 'idle' | undefined
  readonly highlighted: Keyed<unknown>
  readonly field: FieldState
  readonly fieldDisabled: boolean
}

/** How a kind of combobox reads its value and its input from its options and state. */
export interface ComboboxKind {
  readonly selectionMode: (options: Flags) => Mode
  /** The selected value: `null`, or an empty list when multiple, while unset. */
  readonly selected: (state: ComboboxView, options: Flags) => unknown
  /** The value the input shows. */
  readonly input: (state: ComboboxView, options: Flags) => string
  /** The Root's props as the runtime reads them. */
  readonly aria: (state: ComboboxView, options: Flags) => Partial<ComboboxAria>
  /** Whether the kind has a `valueChangeAction`: its input and trigger carry the pending state. */
  readonly pending?: boolean
  readonly changeSelected: (kernel: PopupKernel, value: unknown, details: any) => void
  readonly changeInput: (kernel: PopupKernel, value: string, details: any) => void
  readonly itemHighlighted?: (kernel: PopupKernel, value: unknown, details: any) => void
  /** What the kind follows beside the runtime; returns its cleanup. */
  readonly setup?: (kernel: PopupKernel, runtime: ComboboxRuntime) => () => void
  /**
   * The input is the kind's own (MentionInput): the query the list filters by and the input's
   * character the popup anchors to, in place of the `inputQuery` and `caretAnchor` options.
   */
  readonly detached?: (
    state: ComboboxView,
    options: Flags,
  ) => { query: string; caretAnchor: number | undefined }
  /** The Field the runtime touches and validates, when the kind's Field is not the selection's. */
  readonly field?: (kernel: PopupKernel) => ComboboxField | undefined
}

/** The options both kinds share. */
export const comboboxSharedOptions = {
  open: /* @__PURE__ */ opt.value<boolean | undefined>(),
  defaultOpen: /* @__PURE__ */ opt.boolean({ default: false }),
  onOpenChange: /* @__PURE__ */ opt.callback<(open: boolean, details: any) => void>(),
  onOpenChangeComplete: /* @__PURE__ */ opt.callback<(open: boolean) => void>(),
  onItemHighlighted: /* @__PURE__ */ opt.callback<(value: any, details: any) => void>(),
  actionsRef: /* @__PURE__ */ opt.value<{ current: unknown } | undefined>(),
  items: /* @__PURE__ */ opt.value<unknown>(),
  filteredItems: /* @__PURE__ */ opt.value<readonly unknown[] | undefined>(),
  filter: /* @__PURE__ */ opt.value<
    ((item: any, query: string, toString?: any) => boolean) | null
  >(),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument>(),
  limit: /* @__PURE__ */ opt.number({ default: -1 }),
  highlightItemOnHover: /* @__PURE__ */ opt.boolean({
    default: true,
  }),
  loopFocus: /* @__PURE__ */ opt.boolean({ default: true }),
  inline: /* @__PURE__ */ opt.boolean({ default: false }),
  modal: /* @__PURE__ */ opt.boolean({ default: false }),
  grid: /* @__PURE__ */ opt.boolean({ default: false }),
  virtualized: /* @__PURE__ */ opt.boolean({ default: false }),
  disabled: /* @__PURE__ */ opt.boolean({ default: false }),
  readOnly: /* @__PURE__ */ opt.boolean({ default: false }),
  required: /* @__PURE__ */ opt.boolean({ default: false }),
  name: /* @__PURE__ */ opt.string(),
  form: /* @__PURE__ */ opt.string(),
  autoComplete: /* @__PURE__ */ opt.string(),
  id: /* @__PURE__ */ opt.string({ doc: 'The id of the combobox.' }),
  isItemEqualToValue: /* @__PURE__ */ opt.callback<(item: any, value: any) => boolean>(),
  isItemDisabled: /* @__PURE__ */ opt.callback<(item: any, index: number) => boolean>(),
  renderer: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
  // A component built on the combobox (MentionInput, BN-566); each is off while unset.
  /**
   * The query the list is filtered by when the input does not own the value: the input is the
   * caller's, which renders it, writes its text and forwards its list keys and presses
   * (`bindDetachedInput`, `detachedInputEvent`); the runtime never writes the input value.
   */
  inputQuery: /* @__PURE__ */ opt.string({ internal: true }),
  /** The input's character the popup anchors to, measured on the client while open. */
  caretAnchor: /* @__PURE__ */ opt.number({ internal: true }),
  /** Called with an item's value and event when it is pressed, in place of selecting it. */
  onItemPress: /* @__PURE__ */ opt.callback<(value: any, event: Event) => void>({
    internal: true,
  }),
}

const comboboxOptions = /* @__PURE__ */ defineOptions({
  ...comboboxSharedOptions,
  value: /* @__PURE__ */ opt.lazyAction(
    /* @__PURE__ */ opt.value<any, string>({
      controlled: true,
      reasons: [REASONS.itemPress, REASONS.clearPress, REASONS.chipRemovePress, REASONS.none],
      doc: 'The selected value of the combobox. Use when controlled.',
    }),
  ),
  valueChangeAction: /* @__PURE__ */ opt.value<
    ChangeAction<
      any,
      ChangeDetails<
        | typeof REASONS.itemPress
        | typeof REASONS.clearPress
        | typeof REASONS.chipRemovePress
        | typeof REASONS.none
      >
    >
  >({
    action: true,
    doc: 'An async function run after `onValueChange` with the new value and its details, which carry a `signal`. While its promise is pending, the combobox shows the new value and its parts have `data-pending`; when it rejects, the combobox shows the last confirmed value again.',
  }),
  onActionError: /* @__PURE__ */ opt.value<
    (
      error: unknown,
      details: ChangeDetails<
        | typeof REASONS.itemPress
        | typeof REASONS.clearPress
        | typeof REASONS.chipRemovePress
        | typeof REASONS.none
      >,
    ) => void
  >({
    doc: 'Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`.',
  }),
  inputValue: /* @__PURE__ */ opt.value<string | number | readonly string[], string, {}, string>({
    controlled: true,
    doc: 'The input value of the combobox. Use when controlled.',
  }),
  multiple: /* @__PURE__ */ opt.boolean({ default: false }),
  autoHighlight: /* @__PURE__ */ opt.value<boolean | 'always' | 'input-change'>({
    default: false,
  }),
  openOnInputClick: /* @__PURE__ */ opt.boolean({ default: true }),
  itemToStringLabel: /* @__PURE__ */ opt.callback<(item: any) => string>(),
  itemToStringValue: /* @__PURE__ */ opt.callback<(item: any) => string>(),
})

const NO_VALUES: readonly unknown[] = []
const runtimeOf = (api: unknown) => api as ComboboxRuntime & ListboxRootApi
const aria = (value: boolean) => (value ? 'true' : undefined)
const comparerOf = (options: Flags) => options.isItemEqualToValue ?? defaultItemEquality
/** Finds an item among the items: itself first, as `isItemEqualToValue` compares an item to a value. */
const itemComparerOf = (options: Flags) => {
  const comparer = comparerOf(options)
  return (item: unknown, other: unknown) => Object.is(item, other) || comparer(item, other)
}
const disabledOf = (state: ComboboxView, options: Flags) =>
  Boolean(state.field?.disabled || options.disabled)

/** A combobox's autoHighlight as the runtime reads it: `true` highlights on input change. */
export const autoHighlightMode = (value: unknown): false | 'always' | 'input-change' =>
  value === true ? 'input-change' : value === 'always' || value === 'input-change' ? value : false

export const comboboxKind: ComboboxKind = {
  pending: true,
  selectionMode: (options) => (options.multiple ? 'multiple' : 'single'),
  selected: (state, options) => state.value ?? (options.multiple ? NO_VALUES : null),
  input: (state) => String(state.inputValue ?? ''),
  aria: (_, options) => ({
    autoHighlight: autoHighlightMode(options.autoHighlight),
    keepHighlight: false,
    openOnInputClick: options.openOnInputClick,
    itemToStringLabel: options.itemToStringLabel,
    itemToStringValue: options.itemToStringValue,
    controlledSelectedValue: options.value,
    hasInputValue: options.inputValue !== undefined || options.defaultInputValue !== undefined,
    fillInputOnItemPress: true,
    submitOnItemClick: false,
    autoComplete: 'list',
    filterQuery: undefined,
  }),
  changeSelected: (kernel, value, details) =>
    void kernel.change('value', value, {
      reason: details.reason,
      event: details.event,
      shared: details,
    }),
  changeInput: (kernel, value, details) =>
    void kernel.change('inputValue', value, {
      reason: details.reason,
      event: details.event,
      shared: details,
    }),
}

/**
 * A detached input (`inputQuery`): the list filters by the caller's query, a press fills nothing
 * and the popup does not hold the focus that stays in the input.
 */
const detachedAria = (query: string | undefined): Partial<ComboboxAria> =>
  query === undefined
    ? { detachedInput: false }
    : {
        detachedInput: true,
        filterQuery: query,
        fillInputOnItemPress: false,
        popupFocusModal: false,
        // The value is the caller's text, not an item.
        itemToStringValue: undefined,
      }

/** The runtime for a kind of combobox, on the instance's options and state. */
export function comboboxApi(kind: ComboboxKind) {
  return retainedRuntime((kernel) => {
    const view = (tracker?: Tracker) => {
      const read = tracker ? kernel.instance.view(tracker) : kernel.instance
      return {
        state: read.state as unknown as ComboboxView,
        options: read.options as Flags,
      }
    }
    let textBefore: string | undefined
    let failed: unknown
    // Read untracked by every effect of every flush: built again only after a write.
    let cached: ComboboxAria | undefined
    let cachedAt = -1
    const runtime = createComboboxRuntime(kernel, {
      aria(tracker) {
        if (!tracker && cachedAt === kernel.instance.version) return cached!
        const { state, options } = view(tracker)
        const detached = kind.detached?.(state, options)
        cachedAt = kernel.instance.version
        return (cached = {
          selectionMode: kind.selectionMode(options),
          selectedValue: kind.selected(state, options),
          inputValue: kind.input(state, options),
          items: options.items,
          filteredItems: options.filteredItems,
          filter: options.filter,
          locale: options.locale,
          limit: options.limit,
          highlightItemOnHover: options.highlightItemOnHover,
          loopFocus: options.loopFocus,
          inline: options.inline,
          modal: options.modal,
          grid: options.grid,
          virtualized: options.virtualized,
          disabled: disabledOf(state, options),
          readOnly: options.readOnly,
          required: options.required,
          name: options.name,
          form: options.form,
          id: options.id,
          isItemEqualToValue: comparerOf(options),
          isItemDisabled: options.isItemDisabled,
          popupFocusModal: undefined,
          onItemHighlighted: options.onItemHighlighted,
          caretAnchor: detached ? detached.caretAnchor : options.caretAnchor,
          ...kind.aria(state, options),
          ...detachedAria(detached ? detached.query : options.inputQuery),
        } as ComboboxAria)
      },
      listbox: () => (kernel.instance.api as unknown as ListboxRootApi).listbox,
      field: () =>
        kind.field
          ? kind.field(kernel)
          : ((kernel.instance.api as unknown as { fieldScope(): unknown }).fieldScope() as
              | ComboboxField
              | undefined),
      changeSelectedValue: (value, details) => {
        const state = kernel.instance.state as ComboboxView
        if (kind.pending && !state.pending) textBefore = String(state.inputValue ?? '')
        kind.changeSelected(kernel, value, details)
      },
      changeInputValue: (value, details) => kind.changeInput(kernel, value, details),
      itemHighlighted: kind.itemHighlighted
        ? (value, details) => kind.itemHighlighted!(kernel, value, details)
        : undefined,
    })
    const stopField = kernel.instance.watch((tracker) => {
      const { field } = kernel.instance.view(tracker).state as ComboboxView
      const disabled = Boolean(field?.disabled)
      if (disabled !== (kernel.instance.state as ComboboxView).fieldDisabled) {
        kernel.set('fieldDisabled', disabled)
      }
    })
    // A failed action rolls the value back; the input text goes back with it (the label sync
    // does the same when it owns the text, a free-form `defaultInputValue` text it does not).
    const stopAction = kind.pending
      ? kernel.instance.watch((tracker) => {
          const { state, options } = view(tracker)
          const error = state.actionError
          if (error === failed) return
          failed = error
          if (error !== undefined && textBefore !== undefined && options.inputValue === undefined) {
            void kernel.change('inputValue', textBefore, {
              reason: REASONS.none,
              event: undefined,
              shared: undefined,
            })
          }
        })
      : undefined
    // A renderer may build the api outside a render: the setup's first effects wait for a commit.
    let stop: (() => void) | undefined
    runtime.holdEffects(() => (stop = kind.setup?.(kernel, runtime)))
    const destroy = runtime.destroy
    return Object.assign(runtime, {
      destroy: () => (stopField(), stopAction?.(), stop?.(), destroy()),
    })
  })
}

export const comboboxState = (options: Flags) => ({
  ...popupRuntimeState(Boolean(options.open ?? options.defaultOpen), {}),
  openMethod: null as string | null,
  forceMounted: false,
  inputInsidePopup: true,
  connected: false,
  fieldDisabled: false,
  inputText: '',
  inputTag: undefined as string | undefined,
  filteredItems: NO_VALUES,
  flatFilteredValues: NO_VALUES,
  empty: false,
  activeIndex: null as number | null,
  clearVisible: false,
  selectedIndex: null as number | null,
  activeDescendant: undefined as string | undefined,
  labelId: undefined as string | undefined,
  popupId: undefined as string | undefined,
  listId: undefined as string | undefined,
  popupSide: null as string | null,
  hostActive: false,
})

// Before the engine's handlers: the input's own keys, the item's press and hover.
const gate = {
  name: 'comboboxGate',
  slots: {
    input: {
      on: {
        keydown(event: Preventable, part: Part) {
          const api = runtimeOf(part.api)
          if (!api.inputEvent('keydown', event, part.el as HTMLInputElement)) {
            event.preventBaseUIHandler()
          }
        },
      },
    },
    item: {
      on: {
        click(event: Preventable, part: Part) {
          runtimeOf(part.api).itemEvent('click', event, part.el as HTMLElement, part.props)
          event.preventBaseUIHandler()
        },
        mousemove(event: Preventable, part: Part) {
          const api = runtimeOf(part.api)
          if (!api.itemEvent('mousemove', event, part.el as HTMLElement, part.props)) {
            event.preventBaseUIHandler()
          }
        },
      },
    },
  },
}

const inputEvent = (type: string) => (event: Event, part: Part) =>
  void runtimeOf(part.api).inputEvent(type, event, part.el as HTMLInputElement)
const itemEvent = (type: string) => (event: Event, part: Part) =>
  void runtimeOf(part.api).itemEvent(type, event, part.el as HTMLElement, part.props)
const triggerEvent = (type: string) => (event: Event, part: Part) =>
  runtimeOf(part.api).triggerEvent(
    type,
    event,
    part.el as HTMLElement,
    Boolean(part.props.disabled),
  )

/** The behaviors both kinds share: the popup, the gate, the engine, the presses, the Field. */
export function comboboxUses(kind: ComboboxKind) {
  return [
    {
      name: 'popup',
      // `nest`: Combobox and Autocomplete share one family, so the parts render either root.
      capability: {
        name: 'popup',
        slots: ['portal'],
        portal: 'portal',
        portalOptional: true,
        nest: 'combobox',
      },
    },
    gate,
    /* @__PURE__ */ listboxRoot({
      slot: 'input',
      params: (state: ComboboxView, options: Flags, api: ComboboxRuntime) => ({
        multiple: kind.selectionMode(options) === 'multiple',
        readOnly: options.readOnly,
        disabled: disabledOf(state, options),
        orientation: options.grid ? 'horizontal' : 'vertical',
        loopFocus: options.loopFocus,
        direction: 'ltr',
        focus: 'virtual',
        ranges: false,
        allowEscape: options.loopFocus && !autoHighlightMode(options.autoHighlight),
        leaveOnBlur: false,
        isItemEqualToValue: itemComparerOf(options),
        ...api.engineCollection(),
        onItemsChange: () => api.itemsChanged(),
        onHighlightCause: (value: unknown, cause: any) => api.onHighlightCause(value, cause),
        commit: (value: unknown, reason: string, event: Event) =>
          api.commitPress(value, reason, event),
      }),
      // A single combobox commits every press, the selected item's too: it closes the list.
      value: (state: ComboboxView, options: Flags) =>
        kind.selectionMode(options) === 'multiple' ? kind.selected(state, options) : null,
      meta: (_: ComboboxView, options: Flags, props: Flags) => ({
        value: props.value ?? null,
        disabled: Boolean(options.isItemDisabled?.(props.value ?? null, props.index ?? -1)),
        index: props.index,
      }),
    }),
    /* @__PURE__ */ pressable({
      slot: 'trigger',
      native: (_: Flags, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
      disabled: (state: ComboboxView, options: Flags, props: { disabled?: boolean }) =>
        disabledOf(state, options) || Boolean(props.disabled),
    }),
    /* @__PURE__ */ fieldControl({
      slot: 'input',
      parts: ['label', 'trigger'],
      formReset: 'hiddenInput',
      value: kind.selected as never,
      disabled: disabledOf,
      focusParts: true,
      filled: false,
    }),
  ] as const
}

/** A Field attribute of the input, which the popup's own input does not carry. */
const outsideField =
  (test: (field: FieldState) => boolean) => (state: ComboboxView, _: Flags, props: Flags) =>
    on(!props.insidePopup && state.field != null && test(state.field))
const outsideFlag = (key: 'touched' | 'dirty' | 'filled' | 'focused') =>
  outsideField((field) => Boolean(field[key]))

const selectedOf = (kind: ComboboxKind, state: ComboboxView, options: Flags, value: unknown) =>
  kind.selectionMode(options) !== 'none' &&
  isComboboxItemSelected(kind.selected(state, options), value ?? null, comparerOf(options))

/** An item's position in the filtered values while the root has `items` or `filteredItems`. */
const dataIndexOf = (state: ComboboxView, options: Flags, value: unknown) =>
  options.items !== undefined || options.filteredItems !== undefined
    ? findItemIndex(state.flatFilteredValues as unknown[], value ?? null, itemComparerOf(options))
    : undefined

/** Whether a Combobox item's value is selected (its indicator's state). */
export const isComboboxValueSelected = (state: ComboboxView, options: Flags, value: unknown) =>
  selectedOf(comboboxKind, state, options, value)

// The Field's `disabled` alone: its focus and validity change while the items do not.
const itemDisabled = (state: ComboboxView, options: Flags, props: Flags) =>
  Boolean(state.fieldDisabled || options.disabled || props.disabled)

/** The slots both kinds share; the Combobox adds its chips and its value. */
export function comboboxSlots(slot: (def: any) => any, kind: ComboboxKind) {
  const expanded = (state: ComboboxView, options: Flags) => state.open || Boolean(options.inline)
  const reference = (state: ComboboxView, options: Flags, autoComplete: string, tag?: string) =>
    getComboboxReferenceProps({
      inputTagName: tag,
      expanded: expanded(state, options),
      grid: Boolean(options.grid),
      listId: state.listId,
      readOnly: Boolean(options.readOnly),
      autoComplete,
    })
  const autoCompleteOf = (state: ComboboxView, options: Flags) =>
    String(kind.aria(state, options).autoComplete ?? 'list')
  /** The input's reference props: a non-input control is a combobox only while expanded. */
  const inputAria = (key: string) => (state: ComboboxView, options: Flags) =>
    reference(state, options, autoCompleteOf(state, options), state.inputTag)[key]
  const formValue = (state: ComboboxView, options: Flags) => {
    const mode = kind.selectionMode(options)
    const raw = mode === 'none' ? kind.input(state, options) : kind.selected(state, options)
    const toString =
      options.inputQuery === undefined && !kind.detached ? options.itemToStringValue : undefined
    return Array.isArray(raw) ? '' : stringifyAsValue(raw, toString)
  }
  const triggerAttrs = {
    'data-popup-open': (state: ComboboxView) => on(state.open),
    'data-popup-side': (state: ComboboxView) => state.popupSide ?? undefined,
    'data-list-empty': (state: ComboboxView) => on(state.empty),
    'data-disabled': (state: ComboboxView, options: Flags, props: Flags) =>
      on(disabledOf(state, options) || Boolean(props.disabled)),
    'data-readonly': (_: ComboboxView, options: Flags) => on(options.readOnly),
    'data-required': (_: ComboboxView, options: Flags) => on(options.required),
    ...(kind.pending && { 'data-pending': (state: ComboboxView) => on(state.pending === true) }),
  }
  const pendingState = (state: ComboboxView) =>
    kind.pending ? { pending: state.pending === true, actionError: state.actionError } : {}
  return {
    input: slot({
      props: {
        disabled: /* @__PURE__ */ opt.boolean({ default: false }),
        insidePopup: /* @__PURE__ */ opt.boolean({ internal: true }),
        fieldLabelId: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        ...triggerAttrs,
        autocomplete: inputAria('autoComplete'),
        spellcheck: inputAria('spellCheck'),
        autocorrect: inputAria('autoCorrect'),
        autocapitalize: inputAria('autoCapitalize'),
        role: inputAria('role'),
        'aria-expanded': inputAria('aria-expanded'),
        'aria-haspopup': inputAria('aria-haspopup'),
        'aria-controls': inputAria('aria-controls'),
        'aria-autocomplete': inputAria('aria-autocomplete'),
        'aria-activedescendant': (state: ComboboxView) => state.activeDescendant,
        'aria-readonly': (_: ComboboxView, options: Flags) => aria(options.readOnly),
        'aria-required': (_: ComboboxView, options: Flags) => aria(options.required),
        'aria-labelledby': (_: ComboboxView, __: Flags, props: Flags) => props.fieldLabelId,
        // The popup's own input is not the Field's control: the trigger carries its validity.
        'aria-invalid': (state: ComboboxView, options: Flags, props: Flags) =>
          !props.insidePopup &&
          state.field?.valid === false &&
          !state.field.disabled &&
          !disabledOf(state, options)
            ? 'true'
            : undefined,
        'aria-describedby': /* @__PURE__ */ ref(
          'fieldDescription',
          undefined,
          (_: ComboboxView, __: Flags, props: Flags) => !props.insidePopup,
        ),
        'data-touched': outsideFlag('touched'),
        'data-dirty': outsideFlag('dirty'),
        'data-filled': outsideFlag('filled'),
        'data-focused': outsideFlag('focused'),
        'data-valid': outsideField((field) => field.valid === true),
        'data-invalid': outsideField((field) => field.valid === false),
        value: (state: ComboboxView) => state.inputText,
        disabled: (state: ComboboxView, options: Flags, props: Flags) =>
          on(disabledOf(state, options) || Boolean(props.disabled)),
        readonly: (_: ComboboxView, options: Flags) => on(options.readOnly),
        required: (_: ComboboxView, options: Flags) =>
          on(kind.selectionMode(options) === 'none' && options.required),
        form: (_: ComboboxView, options: Flags) => options.form,
        name: (_: ComboboxView, options: Flags, props: Flags) =>
          kind.selectionMode(options) === 'none' && (options.inline || !props.insidePopup)
            ? options.name
            : undefined,
      },
      on: {
        focus: inputEvent('focus'),
        blur: inputEvent('blur'),
        compositionstart: inputEvent('compositionstart'),
        compositionend: inputEvent('compositionend'),
        input: inputEvent('input'),
        change: inputEvent('change'),
        pointerdown: inputEvent('pointerdown'),
        mousedown: inputEvent('mousedown'),
        click: inputEvent('click'),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindInput(el as HTMLInputElement, part),
      state: (state: ComboboxView, options: Flags, props: Flags) => ({
        open: state.open,
        disabled: disabledOf(state, options) || Boolean(props.disabled),
        readOnly: options.readOnly,
        popupSide: state.popupSide,
        listEmpty: state.empty,
        ...pendingState(state),
      }),
    }),
    trigger: slot({
      props: {
        // The key a renderer's Trigger gives its trigger (a handle's), which is no attribute.
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        nativeButton: /* @__PURE__ */ opt.boolean({ default: true }),
        disabled: /* @__PURE__ */ opt.boolean({ default: false }),
        fieldLabelId: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        ...triggerAttrs,
        type: (_: ComboboxView, __: Flags, props: Flags) =>
          props.nativeButton ? 'button' : undefined,
        tabindex: (state: ComboboxView) => (state.inputInsidePopup ? '0' : '-1'),
        role: (state: ComboboxView) => (state.inputInsidePopup ? 'combobox' : undefined),
        'aria-expanded': (state: ComboboxView) => (state.open ? 'true' : 'false'),
        'aria-haspopup': (state: ComboboxView) => (state.inputInsidePopup ? 'dialog' : 'listbox'),
        'aria-controls': (state: ComboboxView) =>
          state.open ? (state.inputInsidePopup ? state.popupId : state.listId) : undefined,
        'aria-readonly': (state: ComboboxView, options: Flags) =>
          aria(state.inputInsidePopup && options.readOnly),
        'aria-required': (state: ComboboxView, options: Flags) =>
          aria(state.inputInsidePopup && options.required),
        'aria-labelledby': (state: ComboboxView, _: Flags, props: Flags) =>
          props.fieldLabelId ?? state.labelId,
        // The control of the Field when the input is inside the popup: the trigger carries its
        // description and its validity.
        'aria-describedby': /* @__PURE__ */ ref(
          'fieldDescription',
          undefined,
          (state: ComboboxView) => state.inputInsidePopup,
        ),
        'aria-invalid': (state: ComboboxView, options: Flags, props: Flags) =>
          state.inputInsidePopup &&
          state.field?.valid === false &&
          !state.field.disabled &&
          !disabledOf(state, options) &&
          !props.disabled
            ? 'true'
            : undefined,
        'data-pressed': (state: ComboboxView) =>
          on(state.open && state.reason === REASONS.triggerPress),
        'data-placeholder': (state: ComboboxView, options: Flags) =>
          on(
            kind.selectionMode(options) !== 'none' &&
              !hasComboboxValue(kind.selected(state, options), kind.selectionMode(options)),
          ),
      },
      on: {
        pointerdown: triggerEvent('pointerdown'),
        pointerenter: triggerEvent('pointerenter'),
        mousedown: triggerEvent('mousedown'),
        keydown: triggerEvent('keydown'),
        focus: triggerEvent('focus'),
        blur: triggerEvent('blur'),
      },
      press: (part: Part, event: Event) => triggerEvent('click')(event, part),
      bind: (el: Element, part: any) => runtimeOf(part.api).bindTrigger(el as HTMLElement, part),
      state: (state: ComboboxView, options: Flags, props: Flags) => ({
        open: state.open,
        disabled: disabledOf(state, options) || Boolean(props.disabled),
        readOnly: options.readOnly,
        popupSide: state.popupSide,
        listEmpty: state.empty,
        ...pendingState(state),
      }),
    }),
    inputGroup: slot({
      attrs: {
        role: 'group',
        'data-popup-open': (state: ComboboxView) => on(state.open),
        'data-popup-side': (state: ComboboxView) => state.popupSide ?? undefined,
        'data-list-empty': (state: ComboboxView) => on(state.empty),
        'data-disabled': (state: ComboboxView, options: Flags) => on(disabledOf(state, options)),
        'data-readonly': (_: ComboboxView, options: Flags) => on(options.readOnly),
      },
      on: {
        mousedown: (event: Event, part: Part) =>
          runtimeOf(part.api).inputGroupEvent(event as MouseEvent, part.el as HTMLElement),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindInputGroup(el as HTMLElement),
    }),
    clear: slot({
      props: {
        nativeButton: /* @__PURE__ */ opt.boolean({ default: true }),
        disabled: /* @__PURE__ */ opt.boolean({ default: false }),
        keepMounted: /* @__PURE__ */ opt.boolean({ default: false }),
        transitionStatus: /* @__PURE__ */ opt.value<'starting' | 'ending' | 'idle' | undefined>({
          internal: true,
        }),
      },
      attrs: {
        type: (_: ComboboxView, __: Flags, props: Flags) =>
          props.nativeButton ? 'button' : undefined,
        tabindex: '-1',
        disabled: (state: ComboboxView, options: Flags, props: Flags) =>
          on(props.nativeButton && (disabledOf(state, options) || Boolean(props.disabled))),
        'data-popup-open': (state: ComboboxView) => on(state.open),
        'data-disabled': (state: ComboboxView, options: Flags, props: Flags) =>
          on(disabledOf(state, options) || Boolean(props.disabled)),
        'data-visible': (state: ComboboxView) => on(state.clearVisible),
        'data-starting-style': (_: ComboboxView, __: Flags, props: Flags) =>
          on(props.transitionStatus === 'starting'),
        'data-ending-style': (_: ComboboxView, __: Flags, props: Flags) =>
          on(props.transitionStatus === 'ending'),
      },
      present: (state: ComboboxView, _: Flags, props: Flags) =>
        props.keepMounted || state.clearVisible,
      on: {
        mousedown: (event: Event, part: Part) =>
          runtimeOf(part.api).clearEvent('mousedown', event, Boolean(part.props.disabled)),
        click: (event: Event, part: Part) =>
          runtimeOf(part.api).clearEvent('click', event, Boolean(part.props.disabled)),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindClear(el as HTMLElement),
      state: (state: ComboboxView, options: Flags, props: Flags) => ({
        open: state.open,
        disabled: disabledOf(state, options) || Boolean(props.disabled),
        visible: state.clearVisible,
        transitionStatus: props.transitionStatus,
      }),
    }),
    status: slot({ attrs: { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' } }),
    empty: slot({
      attrs: { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindEmpty(el as HTMLElement),
    }),
    label: slot({
      bind: (el: Element, part: any) => {
        const api = runtimeOf(part.api)
        api.setLabelId(el.id || undefined)
        return () => api.setLabelId(undefined)
      },
      on: {
        click: (_: Event, part: Part) => runtimeOf(part.api).focusControl(),
      },
    }),
    icon: slot({
      attrs: { 'aria-hidden': 'true', 'data-popup-open': (state: ComboboxView) => on(state.open) },
      state: (state: ComboboxView) => ({ open: state.open }),
    }),
    portal: slot({
      props: {
        container: /* @__PURE__ */ opt.value(),
        keepMounted: /* @__PURE__ */ opt.boolean({ default: false }),
      },
      attrs: { 'data-base-ui-portal': '' },
      present: (state: ComboboxView, _: Flags, props: Flags) =>
        state.mounted || props.keepMounted || state.forceMounted,
      bind: (el: Element, part: any) => runtimeOf(part.api).bindPortal(el as HTMLElement, part),
    }),
    backdrop: slot({
      attrs: {
        role: 'presentation',
        hidden: (state: ComboboxView) => on(!state.mounted),
        style: 'user-select: none;-webkit-user-select: none;',
        ...openAttrs,
        ...transitionAttrs,
      },
      state: (state: ComboboxView) => ({
        open: state.open,
        transitionStatus: state.transitionStatus,
      }),
    }),
    positioner: slot({
      props: positionerProps(),
      attrs: {
        role: 'presentation',
        hidden: (state: ComboboxView) => on(!state.mounted),
        style: (state: ComboboxView) =>
          `${state.positionerStyle}${state.open ? '' : 'pointer-events: none;'}${starting(state as never)}`,
        ...openAttrs,
        'data-side': (state: ComboboxView) => state.side,
        'data-align': (state: ComboboxView) => state.align,
        'data-anchor-hidden': (state: ComboboxView) => on(state.anchorHidden),
        'data-empty': (state: ComboboxView) => on(state.empty),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindPositioner(el as HTMLElement, part),
      state: (state: ComboboxView) => ({
        open: state.open,
        side: state.side,
        align: state.align,
        anchorHidden: state.anchorHidden,
        empty: state.empty,
      }),
    }),
    popup: slot({
      props: {
        initialFocus: /* @__PURE__ */ opt.value(),
        finalFocus: /* @__PURE__ */ opt.value(),
      },
      attrs: {
        role: (state: ComboboxView) => (state.inputInsidePopup ? 'dialog' : 'presentation'),
        id: (_: ComboboxView, options: Flags, props: Flags) =>
          props.id ?? getComboboxPopupId(options.id),
        tabindex: '-1',
        'data-base-ui-focusable': '',
        style: (state: ComboboxView) => starting(state as never) || undefined,
        ...openAttrs,
        ...transitionAttrs,
        'data-side': (state: ComboboxView) => state.side,
        'data-align': (state: ComboboxView) => state.align,
        'data-empty': (state: ComboboxView) => on(state.empty),
      },
      on: {
        keydown: (event: Event, part: Part) =>
          runtimeOf(part.api).popupEvent('keydown', event, part.el as HTMLElement),
        pointerdown: (event: Event, part: Part) =>
          runtimeOf(part.api).popupEvent('pointerdown', event, part.el as HTMLElement),
        mousedown: (event: Event, part: Part) =>
          runtimeOf(part.api).popupEvent('mousedown', event, part.el as HTMLElement),
        focusin: (event: Event, part: Part) =>
          runtimeOf(part.api).popupEvent('focusin', event, part.el as HTMLElement),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindPopup(el as HTMLElement, part),
      state: (state: ComboboxView) => ({
        open: state.open,
        side: state.side,
        align: state.align,
        transitionStatus: state.transitionStatus,
        empty: state.empty,
      }),
    }),
    list: slot({
      attrs: {
        role: (_: ComboboxView, options: Flags) =>
          getComboboxListAria({ grid: options.grid, multiple: false, readOnly: false }).role,
        'aria-multiselectable': (_: ComboboxView, options: Flags) =>
          aria(!options.grid && kind.selectionMode(options) === 'multiple'),
        'aria-readonly': (_: ComboboxView, options: Flags) =>
          aria(!options.grid && options.readOnly),
        'data-empty': (state: ComboboxView) => on(state.empty),
        tabindex: '-1',
        id: (_: ComboboxView, options: Flags, props: Flags) =>
          props.id ?? (options.id ? `${options.id}-list` : undefined),
      },
      on: {
        keydown: (event: Event, part: Part) =>
          runtimeOf(part.api).listKeyDown(event as KeyboardEvent),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindList(el as HTMLElement),
      state: (state: ComboboxView) => ({ empty: state.empty }),
    }),
    item: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        value: /* @__PURE__ */ opt.value<any>({ default: null }),
        index: /* @__PURE__ */ opt.number({ internal: true }),
        disabled: /* @__PURE__ */ opt.boolean({ default: false }),
        nativeButton: /* @__PURE__ */ opt.boolean({ default: false }),
        isRow: /* @__PURE__ */ opt.boolean({ internal: true }),
      },
      attrs: {
        id: (state: ComboboxView, options: Flags, props: Flags) => {
          if (props.id != null) return props.id
          const index = props.index ?? dataIndexOf(state, options, props.value)
          return index != null && index >= 0 && options.id != null
            ? `${options.id}-${index}`
            : undefined
        },
        role: (_: ComboboxView, __: Flags, props: Flags) =>
          getComboboxItemAria({
            isRow: Boolean(props.isRow),
            selectionMode: 'none',
            selected: false,
          }).role,
        'aria-selected': (state: ComboboxView, options: Flags, props: Flags) =>
          kind.selectionMode(options) === 'none'
            ? undefined
            : String(selectedOf(kind, state, options, props.value)),
        'aria-disabled': (state: ComboboxView, options: Flags, props: Flags) =>
          aria(itemDisabled(state, options, props)),
        tabindex: '-1',
        'data-selected': (state: ComboboxView, options: Flags, props: Flags) =>
          on(selectedOf(kind, state, options, props.value)),
        'data-highlighted': (state: ComboboxView, _: Flags, props: Flags) =>
          on(state.highlighted.is(props.value ?? null)),
        'data-disabled': (state: ComboboxView, options: Flags, props: Flags) =>
          on(itemDisabled(state, options, props)),
      },
      on: {
        pointerdown: itemEvent('pointerdown'),
        mousedown: itemEvent('mousedown'),
        // React's `onPointerLeave` comes from `pointerout`: a leave is an out to outside the item.
        pointerout: itemEvent('pointerout'),
        mouseup: itemEvent('mouseup'),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindItem(part),
      press: (
        { state, options, props }: { state: ComboboxView; options: Flags; props: Flags },
        event: Event,
      ) => {
        if (itemDisabled(state, options, props)) event.preventDefault()
      },
      state: (state: ComboboxView, options: Flags, props: Flags) => ({
        disabled: itemDisabled(state, options, props),
        selected: selectedOf(kind, state, options, props.value),
        highlighted: state.highlighted.is(props.value ?? null),
      }),
    }),
    itemIndicator: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        value: /* @__PURE__ */ opt.value<any>({ internal: true }),
        keepMounted: /* @__PURE__ */ opt.boolean({ default: false }),
        transitionStatus: /* @__PURE__ */ opt.value<'starting' | 'ending' | 'idle' | undefined>({
          internal: true,
        }),
      },
      attrs: {
        'aria-hidden': 'true',
        'data-selected': (state: ComboboxView, options: Flags, props: Flags) =>
          on(selectedOf(kind, state, options, props.value)),
        'data-starting-style': (_: ComboboxView, __: Flags, props: Flags) =>
          on(props.transitionStatus === 'starting'),
        'data-ending-style': (_: ComboboxView, __: Flags, props: Flags) =>
          on(props.transitionStatus === 'ending'),
      },
      present: (state: ComboboxView, options: Flags, props: Flags) =>
        props.keepMounted || selectedOf(kind, state, options, props.value),
      state: (state: ComboboxView, options: Flags, props: Flags) => ({
        selected: selectedOf(kind, state, options, props.value),
        transitionStatus: props.transitionStatus,
      }),
    }),
    group: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        labelId: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: (_: ComboboxView, options: Flags) => getComboboxGroupRole(Boolean(options.grid)),
        'aria-labelledby': (_: ComboboxView, __: Flags, props: Flags) => props.labelId,
      },
    }),
    groupLabel: slot({
      props: { key: /* @__PURE__ */ opt.value<unknown>({ internal: true }) },
      attrs: { 'aria-hidden': 'true' },
    }),
    row: slot({
      props: { key: /* @__PURE__ */ opt.value<unknown>({ internal: true }) },
      attrs: { role: 'row' },
    }),
    separator: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'], {
          default: 'horizontal',
        }),
      },
      attrs: {
        role: 'presentation',
        'data-orientation': (_: ComboboxView, __: Flags, props: Flags) => props.orientation,
      },
      state: (_: ComboboxView, __: Flags, props: Flags) => ({ orientation: props.orientation }),
    }),
    arrow: slot({
      attrs: {
        'aria-hidden': 'true',
        style: (state: ComboboxView) => state.arrowStyle,
        ...openAttrs,
        'data-side': (state: ComboboxView) => state.side,
        'data-align': (state: ComboboxView) => state.align,
        'data-uncentered': (state: ComboboxView) => on(state.arrowUncentered),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindArrow(el, part),
    }),
    hiddenInput: slot({
      attrs: {
        id: (_: ComboboxView, options: Flags) =>
          options.id && !hiddenName(kind, _, options) ? `${options.id}-hidden-input` : undefined,
        name: (state: ComboboxView, options: Flags) => hiddenName(kind, state, options),
        form: (_: ComboboxView, options: Flags) => options.form,
        autocomplete: (_: ComboboxView, options: Flags) => options.autoComplete,
        value: formValue,
        disabled: (state: ComboboxView, options: Flags) => on(disabledOf(state, options)),
        required: (state: ComboboxView, options: Flags) =>
          on(
            options.required &&
              !(
                kind.selectionMode(options) === 'multiple' &&
                hasComboboxValue(kind.selected(state, options), 'multiple')
              ),
          ),
        readonly: (_: ComboboxView, options: Flags) => on(options.readOnly),
        tabindex: '-1',
        'aria-hidden': 'true',
      },
      on: {
        input: (event: Event, part: Part) =>
          runtimeOf(part.api).rootController.handleAutofill(event),
        change: (event: Event, part: Part) =>
          runtimeOf(part.api).rootController.handleAutofill(event),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindHiddenInput(el as HTMLInputElement),
    }),
  }
}

const viewOf = (instance: AnyInstance) => ({
  state: instance.state as unknown as ComboboxView,
  options: instance.options as Flags,
})

/**
 * A combobox's side of its Field (`GroupFieldLink`): the selection, or the input value without
 * one, registered, submitted and validated, with the input as the control, or the trigger when the
 * input is inside the popup.
 */
export class ComboboxFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance, kind: ComboboxKind) {
    const view = () => viewOf(instance)
    const mode = () => kind.selectionMode(view().options)
    const value = () =>
      mode() === 'none'
        ? kind.input(view().state, view().options)
        : kind.selected(view().state, view().options)
    super(instance, {
      value,
      registration: (_, __, disabled) => ({ enabled: !disabled, name: view().options.name }),
      formValue: () =>
        getComboboxFieldStringValue(
          mode(),
          kind.input(view().state, view().options),
          kind.selected(view().state, view().options),
          (entry) => stringifyAsValue(entry, view().options.itemToStringValue),
        ),
      filled: () =>
        isComboboxFilled(
          mode(),
          kind.input(view().state, view().options),
          kind.selected(view().state, view().options),
        ),
      dirty: (current, initial) =>
        mode() === 'none'
          ? current !== initial
          : isSelectedValueDirty(current, initial, comparerOf(view().options)),
      fillsOnMount: true,
      clearsControlId: false,
      errorsName: (_, field) => field.name ?? view().options.name,
      control: () => {
        const api = runtimeOf(instance.api)
        return api.controlElement()
      },
    })
  }

  private track: ((focused: boolean) => void) | undefined
  private disabled = false

  protected override writeField(input: GroupFieldInput & { disabled?: boolean | undefined }) {
    super.writeField(input)
    const { field } = input
    const own = 'disabled' in input ? input.disabled : viewOf(this.instance).options.disabled
    const disabled = Boolean(field.disabled || own)
    if (disabled && !this.disabled) this.track?.(false)
    this.disabled = disabled
    if (!this.track) this.instance.own(() => this.track?.(false))
    this.track ??= createFieldFocusTracker(
      () => this.disabled,
      field.focusOwnerRef,
      (focused) => input.field.setFocused(focused),
    )
    const tracked = Object.create(field, { setFocused: { value: this.track } })
    const api = this.instance.api as unknown as { setField(...args: unknown[]): void }
    api.setField(fieldStateOf(field, input.id, input.id), tracked, input.form)
  }
}

/** The hidden input's name: none in multiple mode, or when the input submits the value itself. */
function hiddenName(kind: ComboboxKind, state: ComboboxView, options: Flags) {
  const mode = kind.selectionMode(options)
  // Until the parts mount, the input owns it: a popup's input is not in the server's HTML.
  const inputOwnsFormValue =
    mode === 'none' && (options.inline || !state.inputInsidePopup || !state.connected)
  return mode === 'multiple' || inputOwnsFormValue ? undefined : options.name
}

/**
 * Combobox as a primitive on the popup layer (01 · The primitive, Popup layer; BN-490). The runtime
 * (`popups/comboboxRuntime.ts`) keeps the store and runs the open path with `comboboxPreset`; the
 * highlight, its keys and the item registry are the listbox engine's (`listboxRoot` on the input,
 * in virtual focus), and a press commits through the engine to the root controller. The input is
 * the Field's control.
 */
export const comboboxPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'combobox',
  options: comboboxOptions,
  uses: /* @__PURE__ */ comboboxUses(comboboxKind),
  state: comboboxState,
  asleep: popupPrimitiveAsleep,
  api: /* @__PURE__ */ comboboxApi(comboboxKind),
  slots: (slot) => ({
    ...comboboxSlots(slot, comboboxKind),
    value: slot({
      state: (state: ComboboxView, options: Flags) => ({
        value: comboboxKind.selected(state, options),
      }),
    }),
    chips: slot({
      attrs: {
        role: (state: ComboboxView, options: Flags) =>
          options.multiple && hasComboboxValue(comboboxKind.selected(state, options), 'multiple')
            ? 'toolbar'
            : undefined,
      },
      on: {
        mousedown: (event: Event, part: Part) =>
          runtimeOf(part.api).chipsEvent(event as MouseEvent, part.el as HTMLElement),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindChips(el as HTMLElement),
    }),
    chip: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        disabled: /* @__PURE__ */ opt.boolean({ default: false }),
      },
      attrs: {
        tabindex: '-1',
        'aria-disabled': (state: ComboboxView, options: Flags) => aria(disabledOf(state, options)),
        'aria-readonly': (_: ComboboxView, options: Flags) => aria(options.readOnly),
        'data-disabled': (state: ComboboxView, options: Flags) => on(disabledOf(state, options)),
      },
      on: {
        mousedown: (event: Event, part: Part) =>
          runtimeOf(part.api).chipPress(event as MouseEvent, part.el as HTMLElement),
        contextmenu: () => {},
        keydown: (event: Event, part: Part) =>
          runtimeOf(part.api).chipKeyDown(event as KeyboardEvent, part.el as HTMLElement),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindChip(el as HTMLElement),
    }),
    chipRemove: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        nativeButton: /* @__PURE__ */ opt.boolean({ default: true }),
        disabled: /* @__PURE__ */ opt.boolean({ default: false }),
      },
      attrs: {
        type: (_: ComboboxView, __: Flags, props: Flags) =>
          props.nativeButton ? 'button' : undefined,
        tabindex: '-1',
        'aria-disabled': (state: ComboboxView, options: Flags, props: Flags) =>
          aria(disabledOf(state, options) || props.disabled || options.readOnly),
        'data-disabled': (state: ComboboxView, options: Flags, props: Flags) =>
          on(disabledOf(state, options) || props.disabled),
      },
      on: {
        mousedown: (event: Event, part: Part) =>
          runtimeOf(part.api).chipRemoveEvent('mousedown', event, part.el as HTMLElement),
        click: (event: Event, part: Part) =>
          runtimeOf(part.api).chipRemoveEvent(
            'click',
            event,
            part.el as HTMLElement,
            Boolean(part.props.disabled),
          ),
        keydown: (event: Event, part: Part) =>
          runtimeOf(part.api).chipRemoveEvent(
            'keydown',
            event,
            part.el as HTMLElement,
            Boolean(part.props.disabled),
          ),
      },
    }),
  }),
})

/** The element each part renders as. */
export const comboboxTags = {
  input: 'input',
  trigger: 'button',
  inputGroup: 'div',
  clear: 'button',
  status: 'div',
  empty: 'div',
  label: 'div',
  icon: 'span',
  portal: 'div',
  backdrop: 'div',
  positioner: 'div',
  popup: 'div',
  list: 'div',
  item: 'div',
  itemIndicator: 'span',
  group: 'div',
  groupLabel: 'div',
  row: 'div',
  separator: 'div',
  arrow: 'div',
  hiddenInput: 'input',
  value: 'span',
  chips: 'div',
  chip: 'div',
  chipRemove: 'button',
} as const

/** What `Icon` renders when it has no children of its own. */
export const comboboxIconGlyph = '▼'

export type { AnyInstance as ComboboxInstance }

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const comboboxSamples = {
  value: ['a', null],
  defaultValue: [undefined, 'b'],
  name: [undefined, 'letter'],
}

export const comboboxTree: PartTree = {
  component: 'Combobox',
  root: {
    part: 'Root',
    props: { items: ['a', 'b', 'c'] },
    options: true,
    children: [
      {
        part: 'InputGroup',
        children: [
          { part: 'Input', props: { 'aria-label': 'Letter', placeholder: 'Pick one' } },
          { part: 'Clear' },
          { part: 'Trigger', children: [{ part: 'Icon' }] },
        ],
      },
      {
        part: 'Portal',
        when: '!inPlace',
        children: [
          {
            part: 'Positioner',
            keep: true,
            children: [
              {
                part: 'Popup',
                children: [
                  { part: 'Empty', children: ['None'] },
                  {
                    part: 'List',
                    fn: { args: ['$item'] },
                    children: [
                      {
                        part: 'Item',
                        bind: {
                          key: '$item',
                          value: '$item',
                          disabled: {
                            when: ['itemDisabled', '$item=b'],
                            value: true,
                            otherwise: false,
                          },
                        },
                        children: [{ read: '$item' }, { part: 'ItemIndicator' }],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
}
