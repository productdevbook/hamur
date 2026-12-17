import {
  EditSession,
  REASONS,
  createEditableChangeDetails,
  createFieldFocusTracker,
  getEditKeyAction,
  getEditableAnnouncement,
  getEditableLabels,
  isEditableDirty,
  isRefusedCommit,
  shouldCommitOnBlur,
  styleToString,
  toNativeEvent,
} from '@hamur/ui-core'
import type {
  ChangeAction,
  EditableActivationMode,
  EditableEditingChangeDetails,
  EditableEditingChangeReason,
  EditableInputValueChangeDetails,
  EditableInputValueChangeReason,
  EditableLabels,
  EditableSubmitMode,
  EditableValueChangeDetails,
  EditableValueChangeReason,
  Props,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  hiddenInputStyle,
  opt,
  pressable,
  ref,
  warnOnButtonMismatch,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  FieldState,
  ResolvedOptions,
  PartTree,
} from '@hamur/ui-core/primitive/index'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { warn } from '@hamur/ui-utils/warn'
import { LiveStatus } from './live-status'
import { Timeout } from './popups/timeout'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldInput, GroupFieldKind } from './primitive/groupField'
import { supportsFieldSizing } from './textarea-autosize'

/**
 * The DOM glue of Editable: the Preview's press, double-click, focus and selection rules; the
 * Input's keys, text and blur; the triggers; the flush-and-focus start and the focus after the
 * end; the `autoResize` sizing; the label press; the form `reset`; the status region; and the
 * development warnings. The adapters hold `value`, `inputValue`, `editing` and the Field's state.
 */

export type EditableInputElement = HTMLInputElement | HTMLTextAreaElement

export interface EditableControllerParams {
  value: string
  inputValue: string
  defaultValue: string
  editing: boolean
  /** Whether the app controls `editing`. */
  editingControlled: boolean
  /** Whether the app holds `actionsRef`, which can start an edit. */
  hasActions: boolean
  activationMode: EditableActivationMode
  submitMode: EditableSubmitMode
  selectOnFocus: boolean
  autoResize: boolean
  disabled: boolean
  readOnly: boolean
  required: boolean
  labels: EditableLabels
  /** The Field label's id. */
  labelId: string | undefined
  /** Asks for a new `editing`; returns whether it was applied (not canceled). */
  setEditing(editing: boolean, details: EditableEditingChangeDetails): boolean
  /** Asks for a new value; returns whether it was applied (not canceled). */
  setValue(value: string, details: EditableValueChangeDetails): boolean
  /** Asks for a new draft; returns whether it was applied (not canceled). */
  setInputValue(text: string, details: EditableInputValueChangeDetails): boolean
  /** Root `finalFocus`: `true` the tab stop, `false` nothing, or an element. */
  getFinalFocus(): boolean | HTMLElement | null | undefined
  /** Runs a state change and renders it before returning (React's `flushSync`). */
  flush(fn: () => void): void
  /** Focus entered (`true`) or left (`false`) the Root; `value` is the value after a blur commit. */
  onFocusChange?: ((focused: boolean, value: string) => void) | undefined
  onStateChange(): void
}

interface EndOptions {
  /** Move focus after the end (Enter, Escape, a trigger, `actionsRef`). */
  focus: boolean
  /** Render the end before returning; not from an effect. */
  flush: boolean
  details?: EditableEditingChangeDetails | undefined
}

export class EditableController {
  private root: HTMLElement | null = null
  private preview: HTMLElement | null = null
  private input: EditableInputElement | null = null
  private label: HTMLElement | null = null
  private form: HTMLFormElement | null = null
  private readonly editTriggers = new Set<HTMLElement>()
  private readonly session = new EditSession()
  private readonly status = new LiveStatus()
  private rejected = false
  private focused = false
  private returningFocus = false
  private pointerFocus = false
  private endingWithFocus = false
  private inputHadFocus = false
  private sizedInput: EditableInputElement | null = null

  constructor(private readonly getParams: () => EditableControllerParams) {}

  dispose() {
    this.setRootElement(null)
    this.setLabelElement(null)
    this.form?.removeEventListener('reset', this.handleReset)
    this.form = null
  }

  private notify() {
    this.getParams().onStateChange()
  }

  // -------------------------------------------------------------------------------------------
  // Elements
  // -------------------------------------------------------------------------------------------

  /** Registers the Root: focus inside it is tracked, and leaving it is a blur. */
  setRootElement(element: HTMLElement | null) {
    if (element === this.root) {
      return
    }
    if (this.root) {
      this.root.removeEventListener('focusin', this.handleFocusIn)
      this.root.removeEventListener('focusout', this.handleFocusOut)
    }
    this.root = element
    if (element) {
      element.addEventListener('focusin', this.handleFocusIn)
      element.addEventListener('focusout', this.handleFocusOut)
    }
    this.syncForm()
  }

  setPreviewElement(element: HTMLElement | null) {
    this.preview = element
  }

  setInputElement(element: EditableInputElement | null) {
    const previous = this.input
    // Removing a focused Input fires no blur in Firefox and a late one in Chrome.
    if (!element && previous && activeElement(ownerDocument(previous)) === previous) {
      this.inputHadFocus = true
    }
    this.input = element
    if (element) {
      this.syncAutoResize()
    }
  }

  getInputElement() {
    return this.input
  }

  /** Registers a mounted EditTrigger, which takes the tab stop from the Preview. */
  registerEditTrigger(element: HTMLElement) {
    const had = this.editTriggers.size > 0
    this.editTriggers.add(element)
    if (!had) {
      this.notify()
    }
    return () => {
      this.editTriggers.delete(element)
      if (this.editTriggers.size === 0) {
        this.notify()
      }
    }
  }

  hasEditTrigger() {
    return this.editTriggers.size > 0
  }

  setStatusElement(element: HTMLElement | null) {
    this.status.setStatusElement(element)
  }

  getStatusProps(): Props {
    return this.status.getStatusProps()
  }

  /** The element the tab stop is on: the Input while editing, else the EditTrigger or Preview. */
  getFocusTarget(): HTMLElement | null {
    if (this.input) {
      return this.input
    }
    for (const trigger of this.editTriggers) {
      return trigger
    }
    return this.preview
  }

  /** Focuses the tab stop without starting an edit (a label press, `finalFocus`). */
  focusTabStop() {
    const target = this.getFocusTarget()
    if (!target) {
      return
    }
    this.returningFocus = true
    try {
      target.focus()
    } finally {
      this.returningFocus = false
    }
  }

  /** Listens for the `reset` of the form the Root belongs to. */
  private syncForm() {
    const form = this.root ? (closest(this.root, 'form') as HTMLFormElement | null) : null
    if (form === this.form) {
      return
    }
    this.form?.removeEventListener('reset', this.handleReset)
    this.form = form
    form?.addEventListener('reset', this.handleReset)
  }

  /** Follows the Field label: a press on it focuses the tab stop and starts nothing. */
  syncLabel() {
    const { labelId } = this.getParams()
    const label = labelId && this.root ? ownerDocument(this.root).getElementById(labelId) : null
    this.setLabelElement(label)
  }

  private setLabelElement(element: HTMLElement | null) {
    if (element === this.label) {
      return
    }
    this.label?.removeEventListener('click', this.handleLabelClick)
    this.label?.removeEventListener('mousedown', this.handleLabelMouseDown)
    this.label = element
    element?.addEventListener('click', this.handleLabelClick)
    element?.addEventListener('mousedown', this.handleLabelMouseDown)
  }

  /** While editing, a press on the label keeps focus in the Input, so it is not a blur. */
  private handleLabelMouseDown = (event: MouseEvent) => {
    if (this.input && this.session.isActive && event.button === 0) {
      event.preventDefault()
    }
  }

  private handleLabelClick = (event: MouseEvent) => {
    if (this.session.isActive || this.input) {
      return
    }
    const target = getTarget(event) as Element | null
    const control = target ? closest(target, 'button,input,select,textarea,a[href]') : null
    if (control && control !== this.label && contains(this.label, control)) {
      return
    }
    event.preventDefault()
    this.focusTabStop()
  }

  // -------------------------------------------------------------------------------------------
  // State
  // -------------------------------------------------------------------------------------------

  /** Whether the last commit was refused, until the Input's text changes. */
  isRejected() {
    return this.rejected
  }

  private setRejected(rejected: boolean) {
    if (this.rejected !== rejected) {
      this.rejected = rejected
      this.notify()
    }
  }

  /**
   * After each render: `editing` set by the app starts or ends the session, and becoming
   * disabled while editing cancels.
   */
  sync() {
    const params = this.getParams()
    if (params.editing && !this.session.isActive) {
      this.session.start()
      if (params.inputValue !== params.value) {
        params.setInputValue(params.value, createEditableChangeDetails('none'))
      }
    } else if (!params.editing && this.session.isActive) {
      this.session.end()
      this.setRejected(false)
    }
    if (params.disabled && this.session.isActive) {
      this.close('disabled', undefined, { focus: false, flush: false })
    }
    this.syncLabel()
    this.syncAutoResize()
    this.settleLostFocus()
  }

  /** Focus went with a removed Input and the component does not put it back: focus left. */
  private settleLostFocus() {
    if (!this.inputHadFocus || this.endingWithFocus) {
      return
    }
    this.inputHadFocus = false
    const root = this.root
    if (root && !contains(root, activeElement(ownerDocument(root)))) {
      this.leave()
    }
  }

  // -------------------------------------------------------------------------------------------
  // Starting
  // -------------------------------------------------------------------------------------------

  private canStart() {
    const params = this.getParams()
    return !params.editing && !this.session.isActive && !params.disabled && !params.readOnly
  }

  /**
   * Starts an edit: renders the Input in the same event, with the draft equal to the value, then
   * focuses it with its text selected (or the caret at the end).
   */
  start(reason: EditableEditingChangeReason, event?: Event, trigger?: Element) {
    if (!this.canStart()) {
      return false
    }
    const details = createEditableChangeDetails(reason, event, trigger)
    let applied = false
    this.getParams().flush(() => {
      const params = this.getParams()
      applied = params.setEditing(true, details)
      if (!applied) {
        return
      }
      this.session.start()
      this.rejected = false
      params.setInputValue(params.value, createEditableChangeDetails('none', event))
    })
    if (!applied) {
      return false
    }
    const input = this.input
    if (input) {
      input.focus()
      if (this.getParams().selectOnFocus) {
        input.select()
      } else {
        const end = input.value.length
        input.setSelectionRange(end, end)
      }
    }
    return true
  }

  /** `actionsRef.edit()`. */
  edit = () => this.start('imperative-action')

  /** `actionsRef.submit()`. */
  submit = () => this.commit('imperative-action', undefined, { focus: true, flush: true })

  /** `actionsRef.cancel()`. */
  cancel = () => this.close('imperative-action', undefined, { focus: true, flush: true })

  // -------------------------------------------------------------------------------------------
  // Ending
  // -------------------------------------------------------------------------------------------

  private getDraft() {
    return this.input?.value ?? this.getParams().inputValue
  }

  /**
   * Commits the draft: refused by `required`, the Input's validity or `onValueChange`'s
   * `cancel()`, which keeps the edit open; an unchanged draft ends the edit without a change.
   */
  private commit(reason: EditableValueChangeReason, event: Event | undefined, options: EndOptions) {
    if (!this.session.isActive) {
      return false
    }
    this.endingWithFocus = options.focus
    try {
      return this.commitDraft(reason, event, options)
    } finally {
      this.endingWithFocus = false
      this.settleLostFocus()
    }
  }

  private commitDraft(
    reason: EditableValueChangeReason,
    event: Event | undefined,
    options: EndOptions,
  ) {
    const params = this.getParams()
    const draft = this.getDraft()
    if (draft !== params.value) {
      const input = this.input
      const refused = isRefusedCommit({
        draft,
        required: params.required,
        validity: input?.validity,
        minLength: input?.minLength,
      })
      if (refused) {
        this.refuse()
        return false
      }
      let applied = false
      let ended = false
      const details = createEditableChangeDetails(reason, event)
      const change = () => {
        applied = this.getParams().setValue(draft, details)
        ended = applied && this.end(reason, event, options)
      }
      if (options.flush) {
        params.flush(change)
      } else {
        change()
      }
      if (!applied) {
        this.refuse()
        return false
      }
      if (ended) {
        this.afterEnd(options)
      } else {
        this.notify()
      }
      return true
    }
    return this.closeEdit(reason, event, options)
  }

  private refuse() {
    const params = this.getParams()
    this.rejected = true
    this.notify()
    this.status.announce(
      getEditableAnnouncement({
        validationMessage: this.input?.validationMessage,
        labels: params.labels,
      }),
    )
  }

  /** Ends the edit without a commit (or after one); `false` when `onEditingChange` canceled it. */
  private close(
    reason: EditableEditingChangeReason,
    event: Event | undefined,
    options: EndOptions,
  ) {
    if (!this.session.isActive) {
      return false
    }
    this.endingWithFocus = options.focus
    try {
      return this.closeEdit(reason, event, options)
    } finally {
      this.endingWithFocus = false
      this.settleLostFocus()
    }
  }

  private closeEdit(
    reason: EditableEditingChangeReason,
    event: Event | undefined,
    options: EndOptions,
  ) {
    let ended = false
    const run = () => {
      ended = this.end(reason, event, options)
    }
    if (options.flush) {
      this.getParams().flush(run)
    } else {
      run()
    }
    if (ended) {
      this.afterEnd(options)
    }
    return ended
  }

  private end(reason: EditableEditingChangeReason, event: Event | undefined, options: EndOptions) {
    const details = options.details ?? createEditableChangeDetails(reason, event)
    this.session.end()
    if (!this.getParams().setEditing(false, details)) {
      this.session.start()
      return false
    }
    this.rejected = false
    return true
  }

  private afterEnd(options: EndOptions) {
    this.notify()
    if (!options.focus) {
      return
    }
    const finalFocus = this.getParams().getFinalFocus()
    if (finalFocus === false || finalFocus == null) {
      return
    }
    if (finalFocus === true) {
      this.focusTabStop()
      return
    }
    finalFocus.focus()
  }

  private handleReset = () => {
    const params = this.getParams()
    if (this.session.isActive) {
      this.session.end()
      if (!params.setEditing(false, createEditableChangeDetails('form-reset'))) {
        this.session.start()
      }
    }
    this.rejected = false
    if (params.value !== params.defaultValue) {
      params.setValue(params.defaultValue, createEditableChangeDetails('form-reset'))
    }
    this.notify()
  }

  // -------------------------------------------------------------------------------------------
  // The Preview
  // -------------------------------------------------------------------------------------------

  /** Whether a pointer click ends a text selection inside the Preview (copying, not editing). */
  private endsSelection(preview: Element) {
    const selection = ownerWindow(preview).getSelection()
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
      return false
    }
    const { anchorNode, focusNode } = selection
    return (
      (anchorNode != null && preview.contains(anchorNode)) ||
      (focusNode != null && preview.contains(focusNode))
    )
  }

  onPreviewPointerDown = () => {
    this.pointerFocus = true
  }

  onPreviewClick = (rawEvent: any) => {
    const event = toNativeEvent(rawEvent) as MouseEvent
    const { activationMode } = this.getParams()
    const preview = rawEvent.currentTarget as HTMLElement
    this.pointerFocus = false
    if (activationMode === 'none') {
      return
    }
    // A pointer click has a `detail`; a click from assistive technology or `click()` has none.
    if ((activationMode === 'dblclick' && event.detail > 0) || this.endsSelection(preview)) {
      return
    }
    this.start('trigger-press', event, preview)
  }

  onPreviewDoubleClick = (rawEvent: any) => {
    if (this.getParams().activationMode !== 'dblclick') {
      return
    }
    this.start('trigger-press', toNativeEvent(rawEvent), rawEvent.currentTarget)
  }

  onPreviewKeyDown = (rawEvent: any) => {
    const { key } = rawEvent
    if (rawEvent.target !== rawEvent.currentTarget || (key !== 'Enter' && key !== ' ')) {
      return
    }
    rawEvent.preventDefault()
    if (key === 'Enter' && !rawEvent.repeat) {
      this.start('trigger-press', toNativeEvent(rawEvent), rawEvent.currentTarget)
    }
  }

  onPreviewKeyUp = (rawEvent: any) => {
    if (rawEvent.target !== rawEvent.currentTarget || rawEvent.key !== ' ') {
      return
    }
    rawEvent.preventDefault()
    this.start('trigger-press', toNativeEvent(rawEvent), rawEvent.currentTarget)
  }

  /** In `focus` mode a focus starts, except one the component or a pointer press put there. */
  onPreviewFocus = (rawEvent: any) => {
    const pointer = this.pointerFocus
    this.pointerFocus = false
    if (this.getParams().activationMode !== 'focus' || this.returningFocus || pointer) {
      return
    }
    this.start('trigger-focus', toNativeEvent(rawEvent), rawEvent.currentTarget)
  }

  // -------------------------------------------------------------------------------------------
  // The Input
  // -------------------------------------------------------------------------------------------

  onInputChange = (rawEvent: any) => {
    const event = toNativeEvent(rawEvent)
    const target = (rawEvent.currentTarget ?? rawEvent.target) as EditableInputElement
    this.setRejected(false)
    this.getParams().setInputValue(target.value, createEditableChangeDetails('input-change', event))
    this.measure(target)
  }

  onInputKeyDown = (rawEvent: any) => {
    const event = toNativeEvent(rawEvent) as KeyboardEvent
    const target = rawEvent.currentTarget as EditableInputElement
    const multiline = target.tagName === 'TEXTAREA'
    const composing = event.isComposing || event.keyCode === 229
    if (rawEvent.key === 'Enter' && !multiline && !composing) {
      rawEvent.preventDefault()
    }
    const action = getEditKeyAction(event, {
      multiline,
      submitMode: this.getParams().submitMode,
    })
    if (action === 'commit') {
      rawEvent.preventDefault()
      this.commit('keyboard', event, { focus: true, flush: true })
      return
    }
    if (action === 'cancel') {
      rawEvent.preventDefault()
      const details = createEditableChangeDetails('escape-key' as const, event)
      this.close('escape-key', event, { focus: true, flush: true, details })
      if (!details.isPropagationAllowed) {
        rawEvent.stopPropagation()
      }
    }
  }

  // -------------------------------------------------------------------------------------------
  // The triggers
  // -------------------------------------------------------------------------------------------

  /** Save and Cancel keep focus in the Input when pressed (Safari focuses no pressed button). */
  onActionTriggerMouseDown = (rawEvent: any) => {
    if (rawEvent.button === 0 || rawEvent.button === undefined) {
      rawEvent.preventDefault()
    }
  }

  onEditTriggerClick = (rawEvent: any) => {
    this.start('trigger-press', toNativeEvent(rawEvent), rawEvent.currentTarget)
  }

  onSubmitTriggerClick = (rawEvent: any) => {
    this.commit('submit-press', toNativeEvent(rawEvent), { focus: true, flush: true })
  }

  onCancelTriggerClick = (rawEvent: any) => {
    this.close('cancel-press', toNativeEvent(rawEvent), { focus: true, flush: true })
  }

  // -------------------------------------------------------------------------------------------
  // Focus
  // -------------------------------------------------------------------------------------------

  private handleFocusIn = () => {
    if (this.focused) {
      return
    }
    this.focused = true
    this.getParams().onFocusChange?.(true, this.getParams().value)
  }

  private handleFocusOut = (event: FocusEvent) => {
    const root = this.root
    const related = event.relatedTarget as Element | null
    if (!root || (related && contains(root, related))) {
      return
    }
    if (related == null) {
      queueMicrotask(() => {
        if (this.root && !contains(this.root, activeElement(ownerDocument(this.root)))) {
          this.leave(event)
        }
      })
      return
    }
    this.leave(event)
  }

  /** Focus left the Root: a commit in `blur` and `both`, else the edit stays open. */
  private leave(event?: Event) {
    if (!this.focused) {
      return
    }
    this.focused = false
    const params = this.getParams()
    if (this.session.isActive && shouldCommitOnBlur(params.submitMode)) {
      this.commit('input-blur', event, { focus: false, flush: true })
    }
    const after = this.getParams()
    after.onFocusChange?.(false, after.value)
  }

  // -------------------------------------------------------------------------------------------
  // autoResize
  // -------------------------------------------------------------------------------------------

  /** Sizes the Input while `autoResize` is on, and clears the sizing when it turns off. */
  private syncAutoResize() {
    const element = this.input
    if (!element) {
      this.sizedInput = null
      return
    }
    if (!this.getParams().autoResize) {
      if (this.sizedInput === element) {
        element.style.removeProperty('field-sizing')
        element.style.removeProperty('width')
        element.style.removeProperty('height')
        this.sizedInput = null
      }
      return
    }
    this.sizedInput = element
    if (supportsFieldSizing(element)) {
      element.style.setProperty('field-sizing', 'content')
      return
    }
    this.measure(element)
  }

  /** Sizes the Input to its text where `field-sizing` is not supported. */
  private measure(element: EditableInputElement) {
    if (!this.getParams().autoResize || supportsFieldSizing(element)) {
      return
    }
    const style = ownerWindow(element).getComputedStyle(element)
    const borderBox = style.boxSizing === 'border-box'
    if (element.tagName === 'TEXTAREA') {
      const extra = borderBox
        ? parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth)
        : -(parseFloat(style.paddingTop) + parseFloat(style.paddingBottom))
      element.style.height = 'auto'
      element.style.height = `${element.scrollHeight + (extra || 0)}px`
      return
    }
    const extra = borderBox
      ? parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth)
      : -(parseFloat(style.paddingLeft) + parseFloat(style.paddingRight))
    element.style.width = '0px'
    element.style.width = `${element.scrollWidth + (extra || 0)}px`
  }

  // -------------------------------------------------------------------------------------------
  // Development warnings
  // -------------------------------------------------------------------------------------------

  /** After a commit: nothing can start an edit, or the Input has no name. */
  checkParts() {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    const params = this.getParams()
    if (
      params.activationMode === 'none' &&
      !params.editingControlled &&
      !params.hasActions &&
      !params.editing &&
      this.editTriggers.size === 0
    ) {
      warn(
        '<Editable.Root> has `activationMode="none"`, no <Editable.EditTrigger>, no `actionsRef` ' +
          'and an uncontrolled `editing`, so nothing can start an edit. Render an ' +
          '<Editable.EditTrigger>, control `editing`, or choose another `activationMode`.',
      )
    }
    const input = this.input
    if (
      input &&
      !params.labelId &&
      (input.labels?.length ?? 0) === 0 &&
      !input.hasAttribute('aria-label') &&
      !input.hasAttribute('aria-labelledby')
    ) {
      warn(
        '<Editable.Input> has no accessible name, so a screen reader announces an unnamed text ' +
          'field. Place the <Editable.Root> in a <Field.Root> with a <Field.Label>, or give the ' +
          'Input an `aria-label` or `aria-labelledby`.',
      )
    }
  }
}

/** Warns when Editable.Input is given what the Root owns. */
export function warnEditableInputProps(props: {
  value?: unknown
  defaultValue?: unknown
  name?: unknown
}) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  if (props.value !== undefined || props.defaultValue !== undefined || props.name !== undefined) {
    warn(
      '<Editable.Input> ignores `value`, `defaultValue` and `name`: the Root holds the value and ' +
        'submits it. Pass them to <Editable.Root> instead.',
    )
  }
}

/** Warns when an Editable part is rendered outside an Editable.Root. */
export function warnEditablePartOutsideRoot(part: string) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  warn(
    `<Editable.${part}> must be placed within <Editable.Root>. ` +
      'It acts on the edit of its Root, so outside one it does nothing.',
  )
}

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------
/** `actionsRef`'s object: start, commit or cancel an edit; each returns whether it acted. */
export interface EditableActions {
  edit(): boolean
  submit(): boolean
  cancel(): boolean
}

/** Root `finalFocus`: `true` the tab stop, `false` nothing, or an element. */
export type EditableFinalFocus =
  | boolean
  | { readonly current: HTMLElement | null }
  | (() => HTMLElement | null | undefined)

const editableOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.action(
    /* @__PURE__ */ opt.value<string, EditableValueChangeReason>({
      controlled: true,
      default: '',
      reasons: [
        REASONS.keyboard,
        REASONS.inputBlur,
        REASONS.submitPress,
        REASONS.imperativeAction,
        REASONS.formReset,
      ],
      doc: 'The committed text.',
    }),
  ),
  valueChangeAction: /* @__PURE__ */ opt.value<ChangeAction<string, EditableValueChangeDetails>>({
    action: true,
    doc: 'An async function run after `onValueChange` with the new value and its details, which carry a `signal`. While its promise is pending, the Preview shows the new text and has `data-pending`; when it rejects, the Preview shows the last confirmed text again.',
  }),
  onActionError: /* @__PURE__ */ opt.value<
    (error: unknown, details: EditableValueChangeDetails) => void
  >({
    doc: 'Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`.',
  }),
  inputValue: /* @__PURE__ */ opt.value<string | undefined, EditableInputValueChangeReason>({
    controlled: true,
    reasons: [REASONS.inputChange, REASONS.none],
    doc: 'The text in the Input while editing; the value until an edit starts.',
  }),
  editing: /* @__PURE__ */ opt.value<boolean, EditableEditingChangeReason>({
    controlled: true,
    default: false,
    reasons: [
      REASONS.triggerPress,
      REASONS.triggerFocus,
      REASONS.imperativeAction,
      REASONS.keyboard,
      REASONS.escapeKey,
      REASONS.inputBlur,
      REASONS.submitPress,
      REASONS.cancelPress,
      REASONS.formReset,
      REASONS.disabled,
    ],
    doc: 'Whether the Input is shown.',
  }),
  activationMode: /* @__PURE__ */ opt.enum(['click', 'dblclick', 'focus', 'none'] as const, {
    default: 'click',
    doc: 'What starts an edit from the Preview.',
  }),
  submitMode: /* @__PURE__ */ opt.enum(['enter', 'blur', 'both', 'none'] as const, {
    default: 'both',
    doc: 'What commits the draft.',
  }),
  selectOnFocus: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the text is selected when an edit starts.',
  }),
  placeholder: /* @__PURE__ */ opt.string({
    doc: "The Preview's text while the value is empty, and the Input's `placeholder`.",
  }),
  autoResize: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the Input is sized to its content.',
  }),
  finalFocus: /* @__PURE__ */ opt.value<EditableFinalFocus>({
    default: true,
    doc: 'Where focus goes after an edit ends by a key, a trigger or `actionsRef`.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to start an edit.',
  }),
  required: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the value may not be empty.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: /* @__PURE__ */ opt.string({ doc: 'Identifies the form that owns the hidden inputs.' }),
  actionsRef: /* @__PURE__ */ opt.value<{ current: EditableActions | null } | undefined>({
    doc: 'A ref to start, commit or cancel an edit from the app.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<EditableLabels> | undefined>({
    doc: "The texts: the triggers' names and the refusal announcement.",
  }),
  /** Renders a state change before returning (React's `flushSync`); runs it as is by default. */
  flush: /* @__PURE__ */ opt.callback<(fn: () => void) => void>({ internal: true }),
  /** The instance of triggers rendered outside a Root: disabled, named by the author alone. */
  outside: /* @__PURE__ */ opt.boolean({ internal: true }),
})

type EditableFlags = ResolvedOptions<typeof editableOptions> & {
  readonly defaultValue?: string | undefined
}

export interface EditableView {
  readonly value: string
  readonly pending?: boolean
  readonly actionError?: unknown
  readonly inputValue: string | undefined
  readonly editing: boolean
  /** Whether focus is inside the Root. */
  readonly focused: boolean
  /** Whether the last commit was refused, until the Input's text changes. */
  readonly rejected: boolean
  /** Whether an EditTrigger is mounted, which takes the tab stop from the Preview. */
  readonly hasEditTrigger: boolean
  readonly field: FieldState
}

/** What an instance keeps across a rebuilt api: the controller and what its Field gave it. */
interface EditableRuntime {
  controller?: EditableController
  labelId?: string | undefined
  labels?: [Partial<EditableLabels> | undefined, EditableLabels]
  focus?: [unknown, (focused: boolean) => void]
}

const runtimes = new WeakMap<AnyInstance, EditableRuntime>()
const runtimeOf = (instance: AnyInstance) => {
  let runtime = runtimes.get(instance)
  if (!runtime) runtimes.set(instance, (runtime = {}))
  return runtime
}
const view = (instance: AnyInstance) =>
  [instance.state as unknown as EditableView, instance.options as EditableFlags] as const

/** The draft: the Input's text, the value until an edit writes one. */
export const getEditableDraft = (state: EditableView) => state.inputValue ?? state.value

/** Whether the Editable, its Field, or the missing Root (a trigger outside one) disables it. */
const isDisabled = (state: EditableView, options: EditableFlags) =>
  Boolean(options.outside || state.field.disabled || options.disabled)

const labelsOf = (instance: AnyInstance) => {
  const runtime = runtimeOf(instance)
  const { labels } = instance.options as EditableFlags
  if (!runtime.labels || runtime.labels[0] !== labels) {
    runtime.labels = [labels, getEditableLabels(labels)]
  }
  return runtime.labels[1]
}

function resolveFinalFocus(finalFocus: EditableFinalFocus | undefined) {
  if (typeof finalFocus === 'function') return finalFocus()
  if (typeof finalFocus === 'boolean' || finalFocus == null) return finalFocus ?? true
  return finalFocus.current
}

const run = (fn: () => void) => fn()

/**
 * A DOM event as the controller's handlers read a framework's: `currentTarget` is the part's
 * element, which a native event a renderer delivers late (React's) no longer has.
 */
const at = (event: Event, el: Element) => ({
  nativeEvent: event,
  currentTarget: el,
  target: event.target,
  key: (event as KeyboardEvent).key,
  repeat: (event as KeyboardEvent).repeat,
  button: (event as MouseEvent).button,
  preventDefault: () => event.preventDefault(),
  stopPropagation: () => event.stopPropagation(),
})

export interface EditableApi {
  readonly controller: EditableController
  /** Asks for a controlled key with the controller's details; false when canceled. */
  change(
    key: 'value' | 'inputValue' | 'editing',
    value: unknown,
    details: { reason: string; event?: Event | undefined },
  ): boolean
  /** Copies the controller's `rejected` and mounted EditTrigger into the state. */
  refresh(): void
  /** Focus entered or left the Root: the state, the Field's focus, touch and blur validation. */
  focusChanged(focused: boolean, value: string): void
  /** The Field's focus is given up and taken again (the Editable became disabled or enabled). */
  refocus(root: Element): void
  /** The Field's setters and validation (`fieldControl`'s api). */
  fieldScope(): unknown
}

function controllerOf(instance: AnyInstance) {
  const runtime = runtimeOf(instance)
  if (runtime.controller) return runtime.controller
  const api = () => instance.api as unknown as EditableApi
  const controller = new EditableController(() => {
    const [state, options] = view(instance)
    return {
      value: state.value,
      inputValue: getEditableDraft(state),
      defaultValue: options.defaultValue ?? '',
      editing: state.editing,
      editingControlled: options.editing !== undefined,
      hasActions: options.actionsRef != null,
      activationMode: options.activationMode,
      submitMode: options.submitMode,
      selectOnFocus: options.selectOnFocus,
      autoResize: options.autoResize,
      disabled: isDisabled(state, options),
      readOnly: options.readOnly,
      required: options.required,
      labels: labelsOf(instance),
      labelId: runtime.labelId,
      setEditing: (next, details) => api().change('editing', next, details),
      setValue: (next, details) => api().change('value', next, details),
      setInputValue: (next, details) => api().change('inputValue', next, details),
      getFinalFocus: () => resolveFinalFocus(options.finalFocus),
      flush: (fn) =>
        (options.flush ?? run)(() => {
          fn()
          instance.settle()
        }),
      onFocusChange: (focused, value) => api().focusChanged(focused, value),
      onStateChange: () => api().refresh(),
    }
  })
  runtime.controller = controller
  return controller
}

const EDITABLE_FIELD: GroupFieldKind = {
  value: (instance) => view(instance)[0].value,
  registration: (instance, _, disabled) => ({ enabled: !disabled, name: view(instance)[1].name }),
  formValue: (value) => value,
  filled: (value) => value !== '',
  dirty: (value, initial) => isEditableDirty(value as string, initial),
  fillsOnMount: true,
  clearsControlId: false,
  errorsName: (instance, field) => field.name ?? view(instance)[1].name,
  control: (instance) => runtimes.get(instance)?.controller?.getFocusTarget() ?? null,
}

/**
 * An Editable's side of its Field (`GroupFieldLink`): the Root registers the committed value,
 * and the Field's control is whichever part holds the tab stop (the Input while editing, else the
 * EditTrigger or the Preview). Each commit also gives the controller the Field label and runs its
 * `sync`.
 */
export class EditableFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    super(instance, EDITABLE_FIELD)
  }

  override write(input: GroupFieldInput) {
    runtimeOf(this.instance).labelId = input.labelable.labelId
    super.write(input)
  }

  override sync(next: GroupFieldInput) {
    super.sync(next)
    controllerOf(this.instance).sync()
  }
}

const flag = (value: unknown) => (value ? '' : undefined)
const isInteractive = (options: EditableFlags) => options.activationMode !== 'none'
const isFieldInvalid = (state: EditableView, options: EditableFlags) =>
  state.field.valid === false && !state.field.disabled && !isDisabled(state, options)

/** The attributes of the Root, the Preview and the Input. */
const stateAttrs = {
  'data-editing': (state: EditableView) => flag(state.editing),
  'data-empty': (state: EditableView) => flag(state.value === ''),
  'data-disabled': (state: EditableView, options: EditableFlags) =>
    flag(isDisabled(state, options)),
  'data-readonly': (_: EditableView, options: EditableFlags) => flag(options.readOnly),
  'data-required': (_: EditableView, options: EditableFlags) => flag(options.required),
  'data-autoresize': (_: EditableView, options: EditableFlags) => flag(options.autoResize),
  'data-filled': (state: EditableView) => flag(state.value !== ''),
  'data-focused': (state: EditableView) => flag(state.field.focused || state.focused),
  'data-pending': (state: EditableView) => flag(state.pending === true),
}

const actionState = (state: EditableView) => ({
  pending: state.pending === true,
  actionError: state.actionError,
})

const partState = (state: EditableView, options: EditableFlags) => ({
  disabled: isDisabled(state, options),
  touched: state.field.touched,
  dirty: state.field.dirty,
  valid: state.field.valid,
  filled: state.value !== '',
  focused: state.field.focused || state.focused,
  editing: state.editing,
  empty: state.value === '',
  readOnly: options.readOnly,
  required: options.required,
  autoResize: options.autoResize,
  ...actionState(state),
})

type TriggerKind = 'edit' | 'submit' | 'cancel'
type TriggerSlot = `${TriggerKind}Trigger`
const PART_NAMES = { edit: 'EditTrigger', submit: 'SubmitTrigger', cancel: 'CancelTrigger' }

const isTriggerDisabled = (kind: TriggerKind, state: EditableView, options: EditableFlags) =>
  isDisabled(state, options) || (kind === 'edit' && options.readOnly)

const triggerPressable = (kind: TriggerKind) =>
  /* @__PURE__ */ pressable({
    slot: `${kind}Trigger`,
    disabled: (state: EditableView, options: EditableFlags) =>
      isTriggerDisabled(kind, state, options),
    native: (_: EditableFlags, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
    focusableWhenDisabled: (options: EditableFlags) =>
      kind === 'edit' && options.readOnly && !options.disabled && !options.outside,
  })

/** The Preview's handlers, while it starts edits and is enabled. */
const previewHandler =
  (name: 'Click' | 'DoubleClick' | 'KeyDown' | 'KeyUp' | 'Focus' | 'PointerDown') =>
  (
    event: Event,
    { el, api, state, options }: { el: Element; api: unknown; state: unknown; options: unknown },
  ) => {
    if (!isInteractive(options as EditableFlags)) return
    if (isDisabled(state as EditableView, options as EditableFlags)) {
      if (name === 'Click' || name === 'PointerDown') event.preventDefault()
      return
    }
    ;(api as EditableApi).controller[`onPreview${name}`](at(event, el))
  }

const actionHandlers = {
  edit: 'onEditTriggerClick',
  submit: 'onSubmitTriggerClick',
  cancel: 'onCancelTriggerClick',
} as const

function triggerSlot(kind: TriggerKind) {
  const slot = `${kind}Trigger` as TriggerSlot
  return {
    props: {
      nativeButton: /* @__PURE__ */ opt.boolean({
        default: true,
        doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
      }),
    },
    attrs: {
      'aria-label': (_: EditableView, options: EditableFlags) =>
        options.outside ? undefined : getEditableLabels(options.labels)[kind],
      'aria-labelledby': /* @__PURE__ */ ref(
        [slot, 'fieldLabel'],
        undefined,
        (_: EditableView, options: EditableFlags) => !options.outside,
      ),
      'data-disabled': (state: EditableView, options: EditableFlags) =>
        flag(isDisabled(state, options)),
      'data-pending': stateAttrs['data-pending'],
    },
    on:
      kind === 'edit'
        ? {}
        : {
            mousedown(event: Event, { api, options }: { api: unknown; options: unknown }) {
              if ((options as EditableFlags).outside) return
              ;(api as EditableApi).controller.onActionTriggerMouseDown(event)
            },
          },
    present: (state: EditableView, options: EditableFlags) =>
      Boolean(options.outside) || (kind === 'edit' ? !state.editing : state.editing),
    instant: true,
    press: (
      { el, api, options }: { el: Element; api: unknown; options: unknown },
      event: Event,
    ) => {
      if ((options as EditableFlags).outside) return
      ;(api as EditableApi).controller[actionHandlers[kind]](at(event, el))
    },
    bind: (el: Element, part: { api: unknown; options: unknown }) => {
      if ((part.options as EditableFlags).outside) {
        warnEditablePartOutsideRoot(PART_NAMES[kind])
        return undefined
      }
      return kind === 'edit'
        ? (part.api as EditableApi).controller.registerEditTrigger(el as HTMLElement)
        : undefined
    },
    state: (state: EditableView, options: EditableFlags) => ({
      disabled: isDisabled(state, options),
      ...actionState(state),
    }),
  }
}

const statusStyle = /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>)

/**
 * Editable as a primitive (01 · The primitive): a text shown as a button (the Preview) that
 * turns into a text field (the Input) to edit it in place, with an EditTrigger, a SubmitTrigger
 * and a CancelTrigger. `EditableController` is its runtime: the Preview's press, double-click,
 * focus and selection rules, the Input's keys, the one-commit session, the focus after an edit,
 * `autoResize`, the label press, the form `reset` and the refusal announcement. The Root is its
 * Field's control (`EditableFieldLink`), the control being the part that holds the tab stop; focus
 * anywhere inside the Root is the Field's focus. The renderer renders the two hidden inputs
 * (`hiddenInput`, which the Field validates, and `nameInput`, which submits the value) as the
 * Root's last children, and the `status` region as the Root's next sibling. Triggers rendered
 * outside a Root render on an instance whose `outside` option is set.
 */
export const editablePrimitive = /* @__PURE__ */ definePrimitive({
  name: 'editable',
  options: editableOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      value: (state: EditableView) => state.value,
      disabled: isDisabled,
      input: 'hiddenInput',
      parts: ['preview', 'input'],
    }),
    triggerPressable('edit'),
    triggerPressable('submit'),
    triggerPressable('cancel'),
  ],
  state: () => ({
    focused: false,
    rejected: false,
    hasEditTrigger: false,
  }),
  api: (context): Omit<EditableApi, 'fieldScope'> => {
    const { instance } = context
    const controller = controllerOf(instance)
    const field = () =>
      (instance.api as unknown as EditableApi).fieldScope() as FieldLike | undefined
    const track = (focused: boolean) => {
      const scope = field()
      if (!scope) return
      const runtime = runtimeOf(instance)
      if (runtime.focus?.[0] !== scope.focusOwnerRef) {
        runtime.focus = [
          scope.focusOwnerRef,
          createFieldFocusTracker(
            () => isDisabled(...view(instance)),
            scope.focusOwnerRef as never,
            (next) => field()?.setFocused(next),
          ),
        ]
      }
      runtime.focus[1](focused)
    }
    return {
      controller,
      change: (key, value, details) =>
        context.change(key as never, value as never, {
          reason: details.reason as never,
          event: details.event,
          shared: details as never,
        }),
      refresh() {
        context.set('rejected', controller.isRejected())
        context.set('hasEditTrigger', controller.hasEditTrigger())
      },
      focusChanged(focused, value) {
        context.set('focused', focused)
        if (focused) {
          track(true)
          return
        }
        const scope = field()
        scope?.setTouched(true)
        track(false)
        if (scope?.validationMode === 'onBlur') scope.validation.commit(value)
      },
      refocus(root) {
        track(false)
        if (activeElement(ownerDocument(root)) === root) track(true)
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        // The Root is not the labelled element: the Preview and the Input are.
        id: () => undefined,
        'aria-labelledby': () => undefined,
        'aria-describedby': () => undefined,
        'aria-invalid': () => undefined,
        ...stateAttrs,
      },
      bind: (el, part) => {
        const api = part.api as unknown as EditableApi
        const { controller } = api
        const checks = new Timeout()
        let actions: EditableFlags['actionsRef']
        let disabled = isDisabled(part.state as EditableView, part.options as EditableFlags)
        controller.setRootElement(el as HTMLElement)
        const sync = () => {
          const options = part.options as EditableFlags
          controller.sync()
          if (actions !== options.actionsRef) {
            if (actions) actions.current = null
            actions = options.actionsRef
            if (actions) {
              actions.current = {
                edit: () => controller.edit(),
                submit: () => controller.submit(),
                cancel: () => controller.cancel(),
              }
            }
          }
          const next = isDisabled(part.state as EditableView, options)
          if (next !== disabled) {
            disabled = next
            api.refocus(el)
          }
          if (process.env.NODE_ENV !== 'production') {
            checks.start(0, () => controller.checkParts())
          }
        }
        sync()
        const stop = part.watchProps?.(sync)
        return () => {
          stop?.()
          checks.clear()
          if (actions) actions.current = null
          controller.dispose()
        }
      },
      state: partState,
    }),
    preview: slot({
      props: {
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
        }),
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: (_, options, props) =>
          isInteractive(options) && !props.nativeButton ? 'button' : undefined,
        type: (_, options, props) =>
          isInteractive(options) && props.nativeButton ? 'button' : undefined,
        tabindex: (state, options) => {
          if (!isInteractive(options) || isDisabled(state, options)) return undefined
          return state.hasEditTrigger ? '-1' : '0'
        },
        disabled: (state, options, props) =>
          flag(isInteractive(options) && props.nativeButton && isDisabled(state, options)),
        'aria-disabled': (state, options, props) =>
          isInteractive(options) &&
          ((isDisabled(state, options) && !props.nativeButton) || options.readOnly)
            ? 'true'
            : undefined,
        'aria-label': (_, __, props) => props['aria-label'],
        'aria-labelledby': /* @__PURE__ */ ref(
          ['fieldLabel', 'preview'],
          undefined,
          (_: EditableView, options: EditableFlags, props: { 'aria-label'?: string }) =>
            isInteractive(options) && props['aria-label'] === undefined,
        ),
        'aria-describedby': /* @__PURE__ */ ref(
          'fieldDescription',
          undefined,
          (_: EditableView, options: EditableFlags) => isInteractive(options),
        ),
        ...stateAttrs,
      },
      on: {
        click: previewHandler('Click'),
        dblclick: previewHandler('DoubleClick'),
        keydown: previewHandler('KeyDown'),
        keyup: previewHandler('KeyUp'),
        focus: previewHandler('Focus'),
        pointerdown: previewHandler('PointerDown'),
      },
      present: (state) => !state.editing,
      instant: true,
      bind: (el, part) => {
        const { controller } = part.api as unknown as EditableApi
        controller.setPreviewElement(el as HTMLElement)
        if (process.env.NODE_ENV !== 'production' && isInteractive(part.options as EditableFlags)) {
          warnOnButtonMismatch(el, Boolean((part.props as { nativeButton?: boolean }).nativeButton))
        }
        return () => controller.setPreviewElement(null)
      },
      state: partState,
    }),
    input: slot({
      props: {
        /** The author's `placeholder`, over the Root's. */
        placeholder: /* @__PURE__ */ opt.string({ internal: true }),
        /** Whether the element is a `<textarea>`, which takes no `type`. */
        multiline: /* @__PURE__ */ opt.boolean({ internal: true }),
      },
      attrs: {
        type: (_, __, props) => (props.multiline ? undefined : 'text'),
        value: (state) => getEditableDraft(state),
        placeholder: (_, options, props) => props.placeholder ?? options.placeholder,
        'aria-required': (_, options) => (options.required ? 'true' : undefined),
        'aria-invalid': (state, options) =>
          state.rejected || isFieldInvalid(state, options) ? 'true' : undefined,
        'aria-describedby': /* @__PURE__ */ ref('fieldDescription'),
        'data-rejected': (state) => flag(state.rejected),
        ...stateAttrs,
      },
      on: {
        input(event, { el, api }) {
          ;(api as EditableApi).controller.onInputChange(at(event, el))
        },
        keydown(event, { el, api }) {
          ;(api as EditableApi).controller.onInputKeyDown(at(event, el))
        },
      },
      present: (state) => state.editing,
      instant: true,
      bind: (el, part) => {
        const { controller } = part.api as unknown as EditableApi
        controller.setInputElement(el as EditableInputElement)
        return () => controller.setInputElement(null)
      },
      state: (state, options) => ({ ...partState(state, options), rejected: state.rejected }),
    }),
    editTrigger: slot(triggerSlot('edit')),
    submitTrigger: slot(triggerSlot('submit')),
    cancelTrigger: slot(triggerSlot('cancel')),
    hiddenInput: slot({
      attrs: {
        value: (state) => state.value,
        form: (_, options) => options.form,
        disabled: (state, options) => flag(isDisabled(state, options)),
        required: (_, options) => flag(options.required),
        tabindex: '-1',
        'aria-hidden': 'true',
        style: hiddenInputStyle(false),
      },
      on: {
        focus(_, { api }) {
          ;(api as EditableApi).controller.focusTabStop()
        },
        invalid(_, { el }) {
          ;(el as HTMLElement).style.width = '1px'
          ;(el as HTMLElement).style.height = '1px'
        },
      },
    }),
    nameInput: slot({
      attrs: {
        type: 'hidden',
        name: (state, options) => state.field.name ?? options.name,
        form: (_, options) => options.form,
        value: (state) => state.value,
        disabled: (state, options) => flag(isDisabled(state, options)),
      },
      present: (state, options) => Boolean(state.field.name ?? options.name),
      instant: true,
    }),
    // `fieldControl`'s references, named here so the parts' `ref` entries type-check (rule 13).
    fieldLabel: slot({ present: () => false }),
    fieldDescription: slot({ present: () => false }),
    status: slot({
      attrs: {
        role: 'status',
        'aria-live': 'polite',
        'aria-atomic': 'true',
        style: statusStyle,
      },
      bind: (el, part) => {
        const { controller } = part.api as unknown as EditableApi
        controller.setStatusElement(el as HTMLElement)
        return () => controller.setStatusElement(null)
      },
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const editableTags = {
  root: 'div',
  preview: 'span',
  input: 'input',
  editTrigger: 'button',
  submitTrigger: 'button',
  cancelTrigger: 'button',
  hiddenInput: 'input',
  nameInput: 'input',
  status: 'div',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const editableSamples = {
  value: ['', 'Jane Doe'],
  defaultValue: [undefined, 'Jane Doe'],
}

export const editableTree: PartTree = {
  component: 'Editable',
  root: {
    part: 'Field.Root',
    when: 'field',
    children: [
      { part: 'Field.Label', children: ['Display name'] },
      {
        part: 'Root',
        keep: true,
        options: true,
        handlers: { onValueChange: true },
        children: [
          { part: 'Preview', bind: { 'aria-label': { when: '!field', value: 'Display name' } } },
          { part: 'Input', bind: { 'aria-label': { when: '!field', value: 'Display name' } } },
          { part: 'EditTrigger', when: 'triggers', children: ['Edit'] },
          { part: 'SubmitTrigger', when: 'triggers', children: ['Save'] },
          { part: 'CancelTrigger', when: 'triggers', children: ['Cancel'] },
        ],
      },
      { part: 'Field.Description', children: ['Shown on your profile'] },
    ],
  },
}
