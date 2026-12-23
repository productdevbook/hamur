import type { PartTree } from '@hamur/ui-core/primitive/index'
import {
  REASONS,
  createChangeEventDetails,
  getMentionInputInsertion,
  getMentionInputQuery,
  getMentionInputTriggerError,
  getMentionInputTriggerText,
  getMentionInputInputAria,
  getMentionInputLabels,
  normalizeMentionInputTriggers,
  stringifyAsLabel,
  warnControlledSwitch,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  MentionInputActions,
  MentionInputChangeReason,
  MentionInputLabels,
  MentionInputNormalizedTrigger,
  MentionInputQuery,
  MentionInputTriggerProp,
} from '@hamur/ui-core'
import { definePrimitive, defineOptions, opt } from '@hamur/ui-core/primitive/index'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { activeElement } from '@hamur/ui-utils/shadowDom'
import { autocompleteKind, autocompleteTags } from './autocomplete'
import { comboboxApi, comboboxSlots, comboboxState, comboboxUses } from './combobox-primitive'
import type { ComboboxKind, ComboboxView } from './combobox-primitive'
import { FormReset } from './form-reset'
import type { ComboboxRuntime } from './popups/comboboxRuntime'
import { createTextControlAnchor } from './popups/textControlAnchor'
import type { TextControlAnchor, TextControlElement } from './popups/textControlAnchor'
import {
  SuggestionController,
  createSuggestionStore,
  followSuggestionPopup,
  getSuggestionKindAria,
  suggestionKeyGate,
  suggestionSharedOptions,
} from './text-suggestions'
import type {
  SuggestionEdit,
  SuggestionKeyEvent,
  SuggestionParams,
  SuggestionStore,
} from './text-suggestions'

export { measureTextControlRange } from './popups/textControlAnchor'

export type MentionInputElement = TextControlElement

/** The parts of the Combobox store the Mention Input drives. */
export type MentionInputComboboxStore = SuggestionStore

export type MentionInputVirtualAnchor = TextControlAnchor

/** A virtual anchor at the trigger character at `start` (`createTextControlAnchor`). */
export const createMentionInputAnchor = createTextControlAnchor

/** The store a `MentionInputController` drives over a Combobox or Autocomplete instance. */
export const mentionInputComboboxStore = createSuggestionStore

export interface MentionInputControllerParams extends SuggestionParams {
  triggers: readonly MentionInputNormalizedTrigger[]
  invalidTriggers: readonly string[]
  insertSuffix: string
  defaultValue: string
  getInsertText: (item: any, trigger: string) => string
  /** The text changed: the app's `onValueChange` and the uncontrolled state. */
  setValue: (value: string, eventDetails: ChangeEventDetails<MentionInputChangeReason>) => void
  /** Without it, the popup's anchor is the Combobox runtime's (its `caretAnchor` option). */
  setAnchor?: ((anchor: MentionInputVirtualAnchor | null) => void) | undefined
  onItemInsert?: ((item: any, eventDetails: any) => void) | undefined
}

export type MentionInputKeyEvent = SuggestionKeyEvent

const NO_INPUT_MESSAGE =
  'Base UI: MentionInput.Root has no MentionInput.Input. The mentions have no field to read ' +
  'from. Render one MentionInput.Input inside MentionInput.Root.'
const TWO_INPUTS_MESSAGE =
  'Base UI: MentionInput.Root has more than one MentionInput.Input. Only the first is read, ' +
  'so the others open no suggestions. Render one MentionInput.Input per MentionInput.Root.'
const NO_NAME_MESSAGE =
  'Base UI: MentionInput.Input has no accessible name. A screen reader announces the field ' +
  'without saying what it is for. Label it with Field.Label, a label element, aria-label or ' +
  'aria-labelledby.'

function isNamed(element: Element) {
  return (
    element.hasAttribute('aria-label') ||
    element.hasAttribute('aria-labelledby') ||
    element.hasAttribute('title') ||
    ((element as MentionInputElement).labels?.length ?? 0) > 0
  )
}

/**
 * The Mention Input over a Combobox store without a selection: the query the caret is in, what
 * opens and closes the popup, the insertion, the anchor at the trigger and the status region.
 */
export class MentionInputController extends SuggestionController<MentionInputControllerParams> {
  private element: MentionInputElement | null = null
  private inputCount = 0
  private abort: AbortController | null = null
  private resizeObserver: ResizeObserver | null = null
  private checked = false

  private readonly formReset = new FormReset((event) => this.handleReset(event))

  constructor(getParams: () => MentionInputControllerParams) {
    super(getParams, {
      element: () => this.element,
      query: () =>
        this.element &&
        getMentionInputQuery({
          value: this.element.value,
          selectionStart: this.element.selectionStart,
          selectionEnd: this.element.selectionEnd,
          triggers: this.getParams().triggers,
        }),
      editable: () => this.element !== null && !this.element.disabled && !this.element.readOnly,
    })
  }

  readonly actions: Pick<MentionInputActions, 'close' | 'insertTrigger'> = {
    close: () => this.setOpen(false, REASONS.imperativeAction),
    insertTrigger: (trigger) => this.insertTrigger(trigger),
  }

  /** Registers an Input; the first one is read. Returns its cleanup. */
  registerInput(element: MentionInputElement) {
    this.inputCount += 1
    if (this.element !== null) {
      return () => {
        this.inputCount -= 1
      }
    }
    this.element = element
    const abort = new AbortController()
    this.abort = abort
    const options = { signal: abort.signal }
    ownerDocument(element).addEventListener(
      'selectionchange',
      (event) => this.handleSelectionChange(event),
      options,
    )
    element.addEventListener('scroll', () => this.updateAnchor(), options)
    this.formReset.sync(element)
    ownerWindow(element).addEventListener('resize', () => this.updateAnchor(), options)
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.updateAnchor())
      this.resizeObserver.observe(element)
    }
    return () => {
      this.inputCount -= 1
      if (this.element === element) {
        abort.abort()
        this.formReset.dispose()
        this.resizeObserver?.disconnect()
        this.resizeObserver = null
        this.abort = null
        this.element = null
      }
    }
  }

  override dispose() {
    super.dispose()
    this.abort?.abort()
    this.abort = null
    this.formReset.dispose()
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
  }

  /** The dev checks, once per Root after it mounted. */
  check() {
    if (this.checked || process.env.NODE_ENV === 'production') {
      return
    }
    this.checked = true
    if (this.inputCount === 0) {
      console.error(NO_INPUT_MESSAGE)
    } else if (this.inputCount > 1) {
      console.error(TWO_INPUTS_MESSAGE)
    }
    for (const char of this.getParams().invalidTriggers) {
      console.error(getMentionInputTriggerError(char))
    }
    if (this.element && !isNamed(this.element)) {
      console.warn(NO_NAME_MESSAGE)
    }
  }

  /** The element's `input` event: the text, the query and the popup. */
  handleInput(event: Event) {
    const element = this.element
    if (!element) {
      return
    }
    const reason = this.inserting?.reason ?? REASONS.inputChange
    this.getParams().setValue(element.value, createChangeEventDetails(reason, event))
    this.handleTextChange(event)
  }

  private handleReset(event: Event) {
    const params = this.getParams()
    params.setValue(params.defaultValue, createChangeEventDetails(REASONS.none, event))
    this.reset(event)
  }

  /** Replaces the query with the item's text (rows 26 to 29). */
  insertItem(item: any, event?: Event) {
    const element = this.element
    const query = this.query
    if (!element || !query) {
      return
    }
    this.composing = false
    const params = this.getParams()
    const insertion = getMentionInputInsertion({
      value: element.value,
      query,
      text: params.getInsertText(item, query.trigger),
      suffix: params.insertSuffix,
      maxLength: element.maxLength,
    })
    const details = createChangeEventDetails(REASONS.itemPress, event, undefined, {
      trigger: query.trigger,
      start: insertion.start,
      end: insertion.end,
      text: insertion.text,
    })
    params.onItemInsert?.(item, details)
    if (details.isCanceled || !insertion.fits) {
      this.dismissInsertion(query, event)
      return
    }
    this.endQuery(query)
    this.insertText(element, insertion.text, insertion.start, insertion.end, {
      reason: REASONS.itemPress,
      open: false,
    })
    this.announceInsertion(insertion.inserted)
  }

  /** Focuses the Input and inserts a trigger at the caret, which opens the popup (row 33). */
  insertTrigger(trigger?: string) {
    const element = this.element
    if (!element || !this.canOpen()) {
      return
    }
    const { triggers } = this.getParams()
    element.focus()
    const caret = element.selectionStart ?? element.value.length
    const text = getMentionInputTriggerText({
      value: element.value,
      caret,
      trigger: trigger ?? triggers[0]?.char ?? '@',
      triggers,
    })
    this.insertText(element, text, caret, element.selectionEnd ?? caret, {
      reason: REASONS.imperativeAction,
      open: true,
    })
  }

  private insertText(
    element: MentionInputElement,
    text: string,
    start: number,
    end: number,
    inserting: SuggestionEdit,
  ) {
    this.inserting = inserting
    try {
      if (activeElement(ownerDocument(element)) !== element) {
        element.focus()
      }
      element.setSelectionRange(start, end)
      const doc = ownerDocument(element) as Document & { execCommand?: Document['execCommand'] }
      let inserted = false
      if (typeof doc.execCommand === 'function') {
        try {
          inserted = doc.execCommand('insertText', false, text)
        } catch {
          inserted = false
        }
      }
      if (!inserted) {
        element.setRangeText(text, start, end, 'end')
        const EventConstructor = ownerWindow(element).InputEvent ?? InputEvent
        element.dispatchEvent(
          new EventConstructor('input', {
            bubbles: true,
            inputType: 'insertReplacementText',
            data: text,
          }),
        )
      }
    } finally {
      this.inserting = null
    }
  }

  /** Passes a new anchor at the trigger while the popup is open. */
  updateAnchor() {
    const element = this.element
    const query = this.query
    const setAnchor = this.getParams().setAnchor
    if (!setAnchor || !element || !query || !this.isOpen()) {
      return
    }
    setAnchor(createMentionInputAnchor(element, query.start))
  }
}

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------

type Flags = Record<string, any>
const mentionInputOptions = /* @__PURE__ */ defineOptions({
  ...suggestionSharedOptions,
  /** The text. Use when controlled; uncontrolled from `defaultValue`, read once. */
  value: /* @__PURE__ */ opt.string(),
  defaultValue: /* @__PURE__ */ opt.string(),
  onValueChange:
    /* @__PURE__ */ opt.callback<
      (value: string, details: ChangeEventDetails<MentionInputChangeReason>) => void
    >(),
  trigger: /* @__PURE__ */ opt.value<MentionInputTriggerProp>({ default: '@' }),
  insertSuffix: /* @__PURE__ */ opt.string({ default: ' ' }),
  autoHighlight: /* @__PURE__ */ opt.boolean({ default: true }),
  keepHighlight: /* @__PURE__ */ opt.boolean({ default: false }),
  highlightItemOnHover: /* @__PURE__ */ opt.boolean({ default: true }),
  loopFocus: /* @__PURE__ */ opt.boolean({ default: true }),
  grid: /* @__PURE__ */ opt.boolean({ default: false }),
  limit: /* @__PURE__ */ opt.number({ default: -1 }),
  virtualized: /* @__PURE__ */ opt.boolean({ default: false }),
  disabled: /* @__PURE__ */ opt.boolean({ default: false }),
  readOnly: /* @__PURE__ */ opt.boolean({ default: false }),
  required: /* @__PURE__ */ opt.boolean({ default: false }),
  itemToStringValue: /* @__PURE__ */ opt.callback<(item: any) => string>(),
  itemToInsertText: /* @__PURE__ */ opt.callback<(item: any, trigger: string) => string>(),
  labels: /* @__PURE__ */ opt.value<Partial<MentionInputLabels> | undefined>(),
  onQueryChange:
    /* @__PURE__ */ opt.callback<
      (
        query: MentionInputQuery | null,
        details: ChangeEventDetails<MentionInputChangeReason>,
      ) => void
    >(),
  onItemInsert: /* @__PURE__ */ opt.callback<(item: any, details: any) => void>(),
})

/** The state as the attributes read it: the Combobox's, with the text's query. */
export interface MentionInputView extends ComboboxView {
  /** The text while uncontrolled. */
  readonly ownValue: string
  readonly query: MentionInputQuery | null
  /** The text after the trigger character, which the list filters by. */
  readonly filterText: string
  readonly box: { instance?: AnyInstance }
}

const controllers = new WeakMap<AnyInstance, MentionInputController>()

const disabledOf = (state: MentionInputView, options: Flags) =>
  Boolean(state.field?.disabled || options.disabled)

/** The text: `value`, else the uncontrolled one. */
export const getMentionInputValue = (state: MentionInputView, options: Flags): string =>
  options.value ?? state.ownValue

/** The Root's state, which every part's state carries under its own. */
export const getMentionInputRootState = (state: MentionInputView, options: Flags) => ({
  value: getMentionInputValue(state, options),
  query: state.query,
  trigger: state.query?.trigger ?? null,
  open: Boolean(state.open),
  disabled: disabledOf(state, options),
  readOnly: Boolean(options.readOnly),
  required: Boolean(options.required),
})

const memoBy = <K, V>(make: (key: K) => V) => {
  let last: [K, V] | undefined
  return (key: K) => {
    if (!last || !Object.is(last[0], key)) last = [key, make(key)]
    return last[1]
  }
}

/**
 * MentionInput's kind of combobox: no selection, the text is the value, the list filters by the
 * query after a trigger character (`detached`), the popup anchors to that character, and a press
 * inserts the item through the controller.
 */
export const mentionInputKind: ComboboxKind = {
  ...autocompleteKind,
  input: (state, options) => getMentionInputValue(state as MentionInputView, options),
  aria: (state, options) => {
    const { instance } = (state as MentionInputView).box
    return getSuggestionKindAria(options, () => (instance ? controllers.get(instance) : undefined))
  },
  changeInput: () => {},
  itemHighlighted: undefined,
  setup: (kernel, runtime) => {
    const { instance } = kernel
    const view = () => instance.state as unknown as MentionInputView
    const triggersOf = memoBy((trigger: MentionInputTriggerProp) =>
      normalizeMentionInputTriggers(trigger),
    )
    const labelsOf = memoBy((labels: Partial<MentionInputLabels> | undefined) =>
      getMentionInputLabels(labels),
    )
    const store = createSuggestionStore(instance)
    const controller = new MentionInputController(() => {
      const current = instance.options as Flags
      const { triggers, invalid } = triggersOf(current.trigger)
      return {
        triggers,
        invalidTriggers: invalid,
        disabled: disabledOf(view(), current),
        readOnly: current.readOnly,
        autoHighlight: current.autoHighlight,
        grid: current.grid,
        insertSuffix: current.insertSuffix,
        defaultValue: current.defaultValue ?? '',
        labels: labelsOf(current.labels),
        store,
        getInsertText: (item, char) =>
          current.itemToInsertText
            ? current.itemToInsertText(item, char)
            : `${char}${stringifyAsLabel(item, current.itemToStringValue)}`,
        setValue: (next, details) => {
          current.onValueChange?.(next, details)
          if (current.value !== undefined) return
          // At once: React restores a controlled element's text when the event ends.
          const renderer = current.renderer as { flushSync(fn: () => void): void } | undefined
          const write = () => {
            kernel.set('ownValue', next)
            instance.settle()
          }
          if (renderer) renderer.flushSync(write)
          else write()
        },
        setQuery: (query) => kernel.set('query', query),
        setFilterText: (text) => kernel.set('filterText', text),
        onQueryChange: current.onQueryChange,
        onItemInsert: current.onItemInsert,
      }
    })
    controllers.set(instance, controller)
    view().box.instance = instance
    // The store reads the instance's api, which is still being made: the controller follows the
    // state from the first commit on.
    let ready = false
    const stopOpen = followSuggestionPopup(instance, controller, () => ready)
    const stopLock = instance.watch((tracker) => {
      const read = instance.view(tracker)
      void disabledOf(read.state as unknown as MentionInputView, read.options as Flags)
      void (read.options as Flags).readOnly
      if (ready) controller.sync()
    })
    // The actions of `actionsRef` once the runtime wrote its own: `close` and `insertTrigger`
    // are the controller's.
    const stopActions = instance.watch((tracker) => {
      const ref = (instance.view(tracker).options as Flags).actionsRef as
        | { current: Record<string, unknown> | null }
        | undefined
      runtime.afterEffects(() => {
        if (ref?.current) ref.current = { ...ref.current, ...controller.actions }
      })
    })
    // A text that switches between controlled and uncontrolled warns once.
    let wasControlled = (instance.options as Flags).value !== undefined
    let switched = false
    const stopSwitch =
      process.env.NODE_ENV !== 'production'
        ? instance.watch((tracker) => {
            const controlled = (instance.view(tracker).options as Flags).value !== undefined
            if (controlled !== wasControlled && !switched) {
              switched = true
              warnControlledSwitch('MentionInput', 'value', wasControlled)
            }
            wasControlled = controlled
          })
        : undefined
    runtime.afterEffects(() => {
      ready = true
      controller.check()
      controller.sync()
      controller.syncList(view().open, view().flatFilteredValues)
    })
    return () => {
      stopOpen()
      stopLock()
      stopActions()
      stopSwitch?.()
      controller.dispose()
      if (controllers.get(instance) === controller) controllers.delete(instance)
    }
  },
  detached: (state) => {
    const view = state as MentionInputView
    return { query: view.filterText, caretAnchor: view.query?.start }
  },
}

type Part = { api: unknown; el: Element; props: Record<string, any>; state: any; options: any }
// The api makes the controller: read it first.
const controllerOf = (part: Part) =>
  part.api
    ? controllers.get((part.state as MentionInputView).box.instance as AnyInstance)
    : undefined
const runtimeOf = (part: Part) => part.api as ComboboxRuntime
const multilineOf = (state: MentionInputView, props: Flags) =>
  state.inputTag ? state.inputTag !== 'INPUT' : props.multiline !== false
const inputAria = (key: string) => (state: MentionInputView, _: Flags, props: Flags) =>
  getMentionInputInputAria({
    multiline: multilineOf(state, props),
    open: Boolean(state.open),
    listId: state.listId,
  })[key] as string | undefined

const mentionInputGate = /* @__PURE__ */ suggestionKeyGate('mentionInputGate', (part) =>
  controllerOf(part as Part),
)

const flag = (value: unknown) => (value ? '' : undefined)
const statusStyle = /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>)
const withRootState =
  (own: ((state: any, options: any, props: any) => object) | undefined) =>
  (state: MentionInputView, options: Flags, props: Flags) => ({
    ...getMentionInputRootState(state, options),
    ...own?.(state, options, props),
  })

function mentionInputSlots(slot: (def: any) => any) {
  const base = comboboxSlots((def: any) => def, mentionInputKind) as Record<string, any>
  const input = base.input
  const slots: Record<string, any> = {}
  for (const [name, def] of Object.entries(base)) {
    slots[name] = slot({ ...def, state: withRootState(def.state) })
  }
  slots.input = slot({
    ...input,
    props: {
      ...input.props,
      /** Whether the element is a `<textarea>`, before it is bound (React: `render`'s type). */
      multiline: /* @__PURE__ */ opt.boolean({ internal: true, default: true }),
    },
    attrs: {
      ...input.attrs,
      role: inputAria('role'),
      'aria-expanded': inputAria('aria-expanded'),
      'aria-haspopup': inputAria('aria-haspopup'),
      'aria-controls': inputAria('aria-controls'),
      'aria-autocomplete': inputAria('aria-autocomplete'),
      autocomplete: 'off',
      spellcheck: () => undefined,
      autocorrect: () => undefined,
      autocapitalize: () => undefined,
      'aria-readonly': () => undefined,
      'aria-required': () => undefined,
      value: (state: MentionInputView, options: Flags) => getMentionInputValue(state, options),
      name: (_: MentionInputView, options: Flags) => options.name || undefined,
      'data-trigger': (state: MentionInputView) => state.query?.trigger ?? undefined,
      'data-list-empty': (state: MentionInputView) => flag(state.empty),
    },
    on: {
      ...input.on,
      focus(_: Event, part: Part) {
        fieldOf(part)?.setFocused(true)
      },
      blur(event: FocusEvent, part: Part) {
        const field = fieldOf(part)
        field?.setTouched(true)
        field?.setFocused(false)
        if (field?.validationMode === 'onBlur') {
          field.validation.commit(getMentionInputValue(part.state, part.options))
        }
        controllerOf(part)?.handleBlur(event)
      },
      compositionstart: (_: Event, part: Part) => controllerOf(part)?.handleCompositionStart(),
      compositionend: (event: Event, part: Part) => controllerOf(part)?.handleCompositionEnd(event),
      input: (event: Event, part: Part) => controllerOf(part)?.handleInput(event),
      change: () => {},
    },
    bind(el: Element, part: Part) {
      const controller = controllerOf(part)
      const unregister = controller?.registerInput(el as MentionInputElement)
      const unbind = runtimeOf(part).bindDetachedInput(el as HTMLTextAreaElement)
      return () => {
        unbind()
        unregister?.()
      }
    },
    state: (state: MentionInputView, options: Flags, props: Flags) => ({
      ...withRootState(input.state)(state, options, props),
      popupSide: state.popupSide,
      listEmpty: Boolean(state.empty),
    }),
  })
  slots.status = slot({
    attrs: {
      role: 'status',
      'aria-live': 'polite',
      'aria-atomic': 'true',
      style: statusStyle,
    },
    bind: (el: Element, part: Part) => {
      const controller = controllerOf(part)
      controller?.setStatusElement(el as HTMLElement)
      return () => controller?.setStatusElement(null)
    },
  })
  return slots
}

type FieldScope = {
  setFocused(focused: boolean): void
  setTouched(touched: boolean): void
  validationMode: string
  validation: { commit(value: unknown): void }
}
const fieldOf = (part: Part) =>
  (part.api as unknown as { fieldScope(): unknown }).fieldScope() as FieldScope | undefined

/**
 * MentionInput as a primitive (BN-513): Autocomplete's runtime and parts on a text field the
 * Mention Input owns (`mentionInputKind`), with `MentionInputController` as its runtime beside
 * the Combobox's (made with the api, so never on a server). The `input` slot is the text field,
 * `status` the region the controller announces into, which the renderer renders after the Root's
 * children; every part's state carries the Root's (`getMentionInputRootState`).
 */
export const mentionInputPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'mention-input',
  options: mentionInputOptions,
  uses: [mentionInputGate, .../* @__PURE__ */ comboboxUses(mentionInputKind)],
  state: (options: Flags) => ({
    ...comboboxState(options),
    ownValue: (options.defaultValue as string | undefined) ?? '',
    query: null as MentionInputQuery | null,
    filterText: '',
    box: {} as { instance?: AnyInstance },
  }),
  api: /* @__PURE__ */ comboboxApi(mentionInputKind),
  slots: (slot) => mentionInputSlots(slot) as never,
})

const { value: _value, ...comboboxPartTags } = autocompleteTags

/** The element each part renders as: Autocomplete's, but its `value` (no slot here). */
export const mentionInputTags = { ...comboboxPartTags, input: 'textarea' } as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const mentionInputSamples = {
  name: [undefined, 'comment'],
  trigger: [undefined, ['@', '#']],
}

export const mentionInputTree: PartTree = {
  component: 'MentionInput',
  root: {
    part: 'Root',
    props: {
      items: [
        { id: 'alice', label: 'Alice' },
        { id: 'bob', label: 'Bob' },
        { id: 'carol', label: 'Carol' },
      ],
    },
    options: true,
    children: [
      { part: 'Input', props: { 'aria-label': 'Comment' } },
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
                  { part: 'Arrow' },
                  { part: 'Empty', children: ['None'] },
                  {
                    part: 'List',
                    fn: { args: ['$item'] },
                    children: [
                      {
                        part: 'Item',
                        bind: {
                          key: '$item.id',
                          value: '$item',
                          disabled: {
                            when: ['itemDisabled', '$item.id=bob'],
                            value: true,
                            otherwise: false,
                          },
                        },
                        children: [{ read: '$item.label' }],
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
