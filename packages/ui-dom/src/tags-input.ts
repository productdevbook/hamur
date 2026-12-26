import type { PartTree } from '@hamur/ui-core/primitive/index'
import {
  isComposingKeyEvent,
  DEFAULT_GRID_LIST_LABELS,
  DEFAULT_TAGS_INPUT_DELIMITERS,
  REASONS,
  areTagsEqual,
  createFieldFocusTracker,
  formatTagListLabel,
  getTagsInputCountText,
  getTagsInputLabels,
  isTagRemovable,
  isTagsInputDirty,
  styleToString,
  createChangeEventDetails,
  createTagsInputChangeDetails,
  getChipNavigationKeys,
  getEditKeyAction,
  getFocusAfterTagRemoval,
  getTagsInputAnnouncement,
  getTagsInputRest,
  isTagList,
  moveTags,
  removeTagsAt,
  runTagPipeline,
  splitTagText,
  toNativeEvent,
} from '@hamur/ui-core'
import type {
  ChangeAction,
  ChangeEventDetails,
  GridListLabels,
  GridListMoveDetails,
  Props,
  TagsInputChangeDetails,
  TagsInputChangeReason,
  TagsInputError,
  TagsInputInputValueChangeReason,
  TagsInputLabels,
  TagsInputRejection,
  TagsInputValidate,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  hiddenInputStyle,
  opt,
  pressable,
  ref,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  FieldState,
  PartContext,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { warn } from '@hamur/ui-utils/warn'
import { INTERACTIVE_SELECTOR } from './interactive'
import { FormReset } from './form-reset'
import { Frame, Timeout } from './popups/timeout'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldInput, GroupFieldKind } from './primitive/groupField'
import {
  TagListController,
  TagListNameCheck,
  TagParts,
  eventAt,
  handleTagEvent,
  tagRemovePressable,
  tagSlots,
} from './tag-list'
import type { GridListMoveReason } from './grid-list'
import type {
  TagListTagInfo,
  TagListTagMeta,
  TagPartInfo,
  TagPartTag,
  TagSlotsConfig,
} from './tag-list'

/**
 * The DOM glue of Tags Input: the Input's keys, typed, pasted and dropped text, composition, the
 * blur add, the press on the field's empty area, editing a tag in place, Clear, the imperative
 * `add`, the form's `reset`, the announcements and the development warnings, on the shared
 * `TagListController`. The adapters hold `value`, `inputValue` and the Field's state.
 */

export type TagsInputRejectDetails = ChangeEventDetails<TagsInputChangeReason>

export type TagsInputInputValueChangeDetails = ChangeEventDetails<TagsInputInputValueChangeReason>

export interface TagsInputControllerParams {
  value: readonly string[]
  inputValue: string
  /** Whether the app holds the Input's text. */
  inputControlled: boolean
  defaultValue: readonly string[]
  defaultInputValue: string
  delimiters: readonly string[]
  addOnBlur: boolean
  allowDuplicates: boolean
  validateTag?: TagsInputValidate | undefined
  max: number
  editable: boolean
  allowMove: boolean
  canMove?: ((details: GridListMoveDetails<string>) => boolean) | undefined
  loopFocus: boolean
  disabled: boolean
  readOnly: boolean
  direction: 'ltr' | 'rtl'
  labels: TagsInputLabels
  locale?: Intl.LocalesArgument | undefined
  /**
   * Asks for a new value; returns whether it was applied (not canceled). `hold` is asked when the
   * change's action failed (`ChangeInit.hold`).
   */
  commit(
    value: string[],
    details: TagsInputChangeDetails,
    hold?: (rollBack: () => void) => boolean,
  ): boolean
  /** Asks for new Input text. */
  setInputValue(text: string, details: TagsInputInputValueChangeDetails): void
  onTagReject?:
    | ((rejections: TagsInputRejection[], details: TagsInputRejectDetails) => void)
    | undefined
  /** Runs a state change and renders it before returning (React's `flushSync`). */
  flush(fn: () => void): void
  /** Focus entered (`true`) or left (`false`) the Root; `value` is the value after a blur add. */
  onFocusChange?: ((focused: boolean, value: readonly string[]) => void) | undefined
  onStateChange(): void
}

interface EditSession {
  key: unknown
  previous: string
}

/** Elements a press on the field's empty area leaves alone. */
const TAGS_INPUT_INTERACTIVE_SELECTOR = `${INTERACTIVE_SELECTOR},[role="row"]`

export class TagsInputController {
  readonly list: TagListController
  private root: HTMLElement | null = null
  private input: HTMLInputElement | null = null
  private editInput: HTMLInputElement | null = null
  private readonly formReset = new FormReset(() => this.handleReset())
  private editing: EditSession | null = null
  private rejected: TagsInputError | null = null
  /** The input a composition runs in: a removed one ends without `compositionend` in Chromium. */
  private composingInput: HTMLInputElement | null = null
  private pasting = false
  private focused = false
  private stateRevision = 0
  /** The tag that had focus when a failed action rolled the tags back. */
  private lostFocus: { element: HTMLElement; values: unknown[] } | null = null
  private readonly focusFrame = new Frame()

  constructor(private readonly getParams: () => TagsInputControllerParams) {
    this.list = new TagListController(() => {
      const params = this.getParams()
      return {
        kind: 'tags-input',
        disabled: params.disabled,
        readOnly: params.readOnly,
        selectable: false,
        multiple: false,
        disallowEmptySelection: false,
        selectOnPress: false,
        loopFocus: params.loopFocus,
        direction: params.direction,
        allowMove: params.allowMove,
        isItemEqualToValue: Object.is,
        gridLabels: this.getGridLabels(params.labels),
        locale: params.locale,
        canMove: params.canMove ? this.canMove : undefined,
        onItemMove: this.onItemMove,
        getValue: () => null,
        commit: () => false,
        canRemove: !params.readOnly,
        remove: this.remove,
        getFallbackFocus: () => this.input,
        startEdit: (index) => this.startEdit(index),
        editable: params.editable && !params.readOnly,
        onStateChange: params.onStateChange,
      }
    })
    this.list.focusInput = () => this.input?.focus()
  }

  dispose() {
    this.focusFrame.cancel()
    this.lostFocus = null
    this.list.dispose()
    this.setRootElement(null)
    this.formReset.dispose()
  }

  private gridLabels: { source: TagsInputLabels; value: GridListLabels } | null = null

  /** Grid List's texts with the move texts of `labels`. */
  private getGridLabels(labels: TagsInputLabels): GridListLabels {
    if (this.gridLabels?.source !== labels) {
      this.gridLabels = { source: labels, value: { ...DEFAULT_GRID_LIST_LABELS, ...labels } }
    }
    return this.gridLabels.value
  }

  private notify() {
    this.stateRevision += 1
    this.getParams().onStateChange()
  }

  // -------------------------------------------------------------------------------------------
  // Elements
  // -------------------------------------------------------------------------------------------

  /** Registers the Root: its focus is tracked, a press on its empty area focuses the Input. */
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

  setListElement(element: HTMLElement | null) {
    this.list.setRootElement(element)
  }

  private get composing() {
    return this.composingInput !== null && this.composingInput === this.input
  }

  setInputElement(element: HTMLInputElement | null) {
    this.input = element
    this.syncForm()
  }

  getInputElement() {
    return this.input
  }

  setEditInputElement(element: HTMLInputElement | null) {
    this.editInput = element
  }

  setStatusElement(element: HTMLElement | null) {
    this.list.setStatusElement(element)
  }

  getStatusProps(): Props {
    return this.list.getStatusProps()
  }

  /** Listens for the `reset` of the form the Input belongs to. */
  private syncForm() {
    const form =
      this.input?.form ??
      (this.root ? (closest(this.root, 'form') as HTMLFormElement | null) : null) ??
      null
    this.formReset.watch(form, this.root)
  }

  private handleReset() {
    const params = this.getParams()
    this.editing = null
    this.rejected = null
    if (!areTagsEqual(params.value, params.defaultValue)) {
      this.change(
        params.defaultValue.slice(),
        createTagsInputChangeDetails('none', undefined, {
          added: params.defaultValue.filter((text) => !params.value.includes(text)),
          removed: params.value.filter((text) => !params.defaultValue.includes(text)),
        }),
      )
    }
    if (params.inputValue !== params.defaultInputValue) {
      params.setInputValue(params.defaultInputValue, createChangeEventDetails('none'))
    }
    this.notify()
  }

  // -------------------------------------------------------------------------------------------
  // State
  // -------------------------------------------------------------------------------------------

  /** The first error of the last refusal, until the Input's text changes. */
  getRejected() {
    return this.rejected
  }

  private setRejected(error: TagsInputError | null) {
    if (this.rejected !== error) {
      this.rejected = error
      this.notify()
    }
  }

  /** Whether the tag with this key is being edited. */
  isEditing(key: unknown) {
    return this.editing != null && Object.is(this.editing.key, key)
  }

  /** What a tag renders. */
  getTagInfo(
    key: unknown,
    own: { disabled: boolean; removable: boolean },
    initialTabStop = false,
  ): TagListTagInfo & { editing: boolean } {
    return {
      ...this.list.getTagInfo(key, { ...own, selectable: false }, initialTabStop),
      editing: this.isEditing(key),
    }
  }

  /** Whether Clear has something to remove: text, or a removable, enabled tag. */
  canClear() {
    const params = this.getParams()
    if (params.inputValue !== '') {
      return true
    }
    const ordered = this.list.getOrdered()
    if (ordered.length === 0) {
      return params.value.length > 0
    }
    return ordered.some((entry) => {
      const meta = entry.getMeta()
      return meta.removable && !meta.disabled
    })
  }

  private isFocusInside() {
    if (!this.root) {
      return false
    }
    return contains(this.root, activeElement(ownerDocument(this.root)))
  }

  private announce(text: string) {
    this.list.announce(text)
  }

  // -------------------------------------------------------------------------------------------
  // The rules
  // -------------------------------------------------------------------------------------------

  /**
   * Adds the complete segments, puts the refused ones and the rest back into the Input (when the
   * gesture came from it), reports the refusals and announces. Returns the new value when a tag
   * was added, else `null`.
   */
  private runGesture(options: {
    segments: string[]
    rest: string
    reason: TagsInputChangeReason
    inputReason: TagsInputInputValueChangeReason
    event: Event | undefined
    /** The Input's text before the gesture; `null` when the text is not the Input's. */
    source: string | null
    /** Keep `source` as typed when nothing is added (Enter, blur). */
    keepSource: boolean
    announce: boolean
  }): string[] | null {
    const params = this.getParams()
    const result = runTagPipeline({
      segments: options.segments,
      value: params.value,
      validateTag: params.validateTag,
      allowDuplicates: params.allowDuplicates,
      max: params.max,
    })
    if (result.added.length > 0) {
      const details = createTagsInputChangeDetails(options.reason, options.event, {
        added: result.added,
      })
      const text = options.source === null ? '' : params.inputValue
      if (!this.change(result.value, details, text)) {
        return null
      }
    }
    if (options.source !== null) {
      const next =
        options.keepSource && result.added.length === 0
          ? options.source
          : getTagsInputRest({
              rejections: result.rejections,
              rest: options.rest,
              delimiters: params.delimiters,
            })
      if (next !== params.inputValue || next !== options.source) {
        params.setInputValue(
          next,
          createChangeEventDetails(
            next === '' ? 'input-clear' : options.inputReason,
            options.event,
          ),
        )
      }
    }
    if (result.rejections.length > 0) {
      params.onTagReject?.(
        result.rejections,
        createChangeEventDetails(options.reason, options.event),
      )
      if (options.source !== null) {
        this.setRejected(result.rejections[result.rejections.length - 1].errors[0])
      }
    }
    if (options.announce) {
      this.announce(
        getTagsInputAnnouncement({
          added: result.added,
          rejections: result.rejections,
          max: params.max,
          labels: params.labels,
          locale: params.locale,
        }),
      )
    }
    return result.added.length > 0 ? result.value : null
  }

  /**
   * Commits a change; `false` when it was canceled or its action threw at once. `text` is the
   * Input's text before the change: when its action fails, the Input gets it back if it is empty,
   * so what was typed is not lost with the tag.
   */
  private change(value: string[], details: TagsInputChangeDetails, text = '') {
    let committed = false
    let failed = false
    const applied = this.getParams().commit(value, details, (rollBack) => {
      if (committed) {
        this.rollBack(rollBack, text)
      } else {
        failed = true
      }
      return committed
    })
    committed = true
    return applied && !failed
  }

  private rollBack(rollBack: () => void, text: string) {
    const active = this.root && (activeElement(ownerDocument(this.root)) as HTMLElement | null)
    const tag = this.list.findTag(active)
    if (active && tag) {
      const values = this.list.getOrdered().map((entry) => entry.getMeta().value)
      const index = this.list.indexOf(tag.element)
      this.lostFocus = {
        element: active,
        values: [...values.slice(index), ...values.slice(0, index).reverse()],
      }
    }
    this.getParams().flush(() => {
      rollBack()
      const params = this.getParams()
      if (text !== '' && params.inputValue === '' && !params.inputControlled) {
        params.setInputValue(text, createChangeEventDetails('none'))
      }
    })
    if (this.lostFocus) {
      this.focusFrame.request(this.restoreFocus)
    }
  }

  /**
   * After a rollback: focus stays where it was, or goes to the next tag, the one before it or the
   * Input. A framework may create the elements of the tags that stay again, so they are found by value
   * and focus the list gave to another tag moves too.
   */
  private restoreFocus = () => {
    const lost = this.lostFocus
    this.lostFocus = null
    if (!lost || !this.root) {
      return
    }
    const doc = ownerDocument(this.root)
    const active = activeElement(doc)
    const tags = this.list.getOrdered()
    const tag = lost.values
      .map((value) => tags.find((entry) => entry.getMeta().value === value))
      .find(Boolean)
    const target = lost.element.isConnected ? lost.element : (tag?.element ?? this.input)
    if (active !== target && (!active || active === doc.body || this.list.findTag(active))) {
      target?.focus()
    }
  }

  private canAdd() {
    const params = this.getParams()
    return !params.disabled && !params.readOnly
  }

  /** `actionsRef.add`: runs `text` through the rules as a list; returns whether a tag was added. */
  add = (text: string) => {
    if (!this.canAdd()) {
      return false
    }
    const params = this.getParams()
    const { segments } = splitTagText(text, params.delimiters, { list: true })
    const added = this.runGesture({
      segments,
      rest: '',
      reason: 'imperative-action',
      inputReason: 'input-change',
      event: undefined,
      source: null,
      keepSource: false,
      announce: this.isFocusInside(),
    })
    return added !== null
  }

  // -------------------------------------------------------------------------------------------
  // The Input
  // -------------------------------------------------------------------------------------------

  /** The Input's `input` event (React's `onChange`). */
  onInputChange = (rawEvent: any) => {
    const event = toNativeEvent(rawEvent) as InputEvent
    const params = this.getParams()
    const target = (rawEvent.currentTarget ?? rawEvent.target) as HTMLInputElement
    const text = target.value
    const inputReason: TagsInputInputValueChangeReason = this.pasting
      ? 'input-paste'
      : 'input-change'
    this.pasting = false
    if (this.rejected) {
      this.setRejected(null)
    }
    if (this.composing || event.isComposing || !this.canAdd()) {
      params.setInputValue(text, createChangeEventDetails(inputReason, event))
      return
    }
    this.scan(text, inputReason, event)
  }

  private scan(text: string, inputReason: TagsInputInputValueChangeReason, event: Event) {
    const params = this.getParams()
    const { segments, rest } = splitTagText(text, params.delimiters, { list: false })
    if (segments.length === 0) {
      params.setInputValue(text, createChangeEventDetails(inputReason, event))
      return
    }
    this.runGesture({
      segments,
      rest,
      reason: 'input-change',
      inputReason,
      event,
      source: text,
      keepSource: false,
      announce: true,
    })
  }

  onCompositionStart = () => {
    this.composingInput = this.input
  }

  onCompositionEnd = (rawEvent: any) => {
    this.composingInput = null
    const event = toNativeEvent(rawEvent)
    const target = (rawEvent.currentTarget ?? rawEvent.target) as HTMLInputElement | null
    if (!target || !this.canAdd()) {
      return
    }
    // The `input` event of the commit may come before `compositionend` (scanned here) or after it.
    if (target.value === this.getParams().inputValue) {
      this.scan(target.value, 'input-change', event)
    }
  }

  /** A paste holding a delimiter or a line break is a list: every segment is complete. */
  onPaste = (rawEvent: any) => {
    const event = toNativeEvent(rawEvent) as ClipboardEvent
    const params = this.getParams()
    const data = event.clipboardData?.getData('text/plain') ?? event.clipboardData?.getData('text')
    if (!data || !this.canAdd()) {
      return
    }
    if (!isTagList(data, params.delimiters)) {
      this.pasting = true
      return
    }
    rawEvent.preventDefault()
    const input = this.input
    const current = input?.value ?? params.inputValue
    const start = input?.selectionStart ?? current.length
    const end = input?.selectionEnd ?? current.length
    const text = current.slice(0, start) + data + current.slice(end)
    this.addList(text, 'input-paste', 'input-paste', event, current)
  }

  /** A drop of text holding a delimiter or a line break is a list. */
  onDrop = (rawEvent: any) => {
    const event = toNativeEvent(rawEvent) as DragEvent
    const params = this.getParams()
    const data = event.dataTransfer?.getData('text/plain') ?? event.dataTransfer?.getData('text')
    if (!data || !this.canAdd() || !isTagList(data, params.delimiters)) {
      return
    }
    rawEvent.preventDefault()
    const current = this.input?.value ?? params.inputValue
    this.addList(current + data, 'drop', 'input-change', event, current)
  }

  private addList(
    text: string,
    reason: TagsInputChangeReason,
    inputReason: TagsInputInputValueChangeReason,
    event: Event,
    source: string,
  ) {
    if (this.rejected) {
      this.setRejected(null)
    }
    const { segments } = splitTagText(text, this.getParams().delimiters, { list: true })
    this.runGesture({
      segments,
      rest: '',
      reason,
      inputReason,
      event,
      source,
      keepSource: false,
      announce: true,
    })
  }

  /** The Input's keys: Enter adds, Left at the start and Backspace when empty go to the tags. */
  onInputKeyDown = (rawEvent: any) => {
    const event = toNativeEvent(rawEvent) as KeyboardEvent
    const params = this.getParams()
    const input = (rawEvent.currentTarget ?? this.input) as HTMLInputElement | null
    if (
      rawEvent.defaultPrevented ||
      !input ||
      params.disabled ||
      this.composing ||
      isComposingKeyEvent(event)
    ) {
      return
    }
    const { key } = rawEvent
    const anyModifier = rawEvent.shiftKey || rawEvent.ctrlKey || rawEvent.metaKey || rawEvent.altKey
    if ((key === 'Backspace' || key === 'Delete') && this.list.isRemovalKeyBlocked()) {
      rawEvent.preventDefault()
      return
    }
    const expanded = input.getAttribute('aria-expanded') === 'true'
    if (key === 'Enter') {
      if (rawEvent.ctrlKey || rawEvent.metaKey) {
        return
      }
      if (expanded && input.getAttribute('aria-activedescendant')) {
        return
      }
      const text = input.value
      if (text.trim() === '' || params.readOnly) {
        return
      }
      rawEvent.preventDefault()
      if (this.rejected) {
        this.setRejected(null)
      }
      const { segments } = splitTagText(text, params.delimiters, { list: true })
      this.runGesture({
        segments,
        rest: '',
        reason: 'keyboard',
        inputReason: 'input-change',
        event,
        source: text,
        keepSource: true,
        announce: true,
      })
      return
    }
    if (
      expanded &&
      (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'Backspace' || key === 'Escape')
    ) {
      return
    }
    if (anyModifier || this.list.size === 0) {
      return
    }
    const [previousKey] = getChipNavigationKeys(params.direction)
    if (key === previousKey && input.selectionStart === 0 && input.selectionEnd === 0) {
      rawEvent.preventDefault()
      this.list.focusLast()
      return
    }
    if (key === 'Backspace' && input.value === '' && !event.repeat) {
      rawEvent.preventDefault()
      this.list.focusLast()
    }
  }

  /** A press on the Root or the List outside a tag or a control focuses the Input. */
  onRootMouseDown = (rawEvent: any) => {
    const params = this.getParams()
    const input = this.input
    const root = this.root
    const target = getTarget(toNativeEvent(rawEvent)) as Element | null
    if (params.disabled || !input || !root || !target || rawEvent.button > 0) {
      return
    }
    const interactive = closest(target, TAGS_INPUT_INTERACTIVE_SELECTOR)
    if (interactive && contains(root, interactive)) {
      return
    }
    rawEvent.preventDefault()
    input.focus()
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
    // Focus that left with a tag a rollback took away comes back (`restoreFocus`).
    if (!root || (related && contains(root, related)) || (!related && this.lostFocus)) {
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

  private leave(event: Event) {
    if (!this.focused) {
      return
    }
    this.focused = false
    const params = this.getParams()
    let value = params.value
    const text = this.input?.value ?? params.inputValue
    if (params.addOnBlur && this.canAdd() && text.trim() !== '' && !this.composing) {
      const { segments } = splitTagText(text, params.delimiters, { list: true })
      value =
        this.runGesture({
          segments,
          rest: '',
          reason: 'input-blur',
          inputReason: 'input-change',
          event,
          source: text,
          keepSource: true,
          announce: true,
        }) ?? value
    }
    params.onFocusChange?.(false, value)
  }

  // -------------------------------------------------------------------------------------------
  // Removal, moves, Clear
  // -------------------------------------------------------------------------------------------

  private remove = (indices: number[], reason: string, event: Event) => {
    const params = this.getParams()
    const removed = indices.map((index) => params.value[index]).filter((text) => text != null)
    const ordered = this.list.getOrdered()
    const names = indices
      .filter((index) => params.value[index] != null)
      .map((index) => {
        const entry = ordered[index]
        return entry ? this.list.getTagName(entry.getMeta()) : params.value[index]
      })
    const next = removeTagsAt(params.value, indices)
    const applied = this.change(
      next,
      createTagsInputChangeDetails(reason as TagsInputChangeReason, event, { removed }),
    )
    if (applied) {
      this.announce(
        getTagsInputAnnouncement({
          removed: names,
          max: params.max,
          labels: params.labels,
          locale: params.locale,
        }),
      )
    }
    return applied
  }

  private indexOfKey(key: unknown) {
    return this.list.getOrdered().findIndex((entry) => Object.is(entry.getMeta().key, key))
  }

  private toValueDetails(details: GridListMoveDetails): GridListMoveDetails<string> {
    const params = this.getParams()
    return {
      items: details.items.map((key) => params.value[this.indexOfKey(key)]),
      target: params.value[this.indexOfKey(details.target)],
      position: details.position,
    }
  }

  private canMove = (details: GridListMoveDetails) => {
    const canMove = this.getParams().canMove
    return canMove ? canMove(this.toValueDetails(details)) : true
  }

  private onItemMove = (
    details: GridListMoveDetails,
    eventDetails: ChangeEventDetails<GridListMoveReason>,
  ) => {
    const params = this.getParams()
    const indices = details.items.map((key) => this.indexOfKey(key))
    const target = this.indexOfKey(details.target)
    if (indices.includes(-1) || target === -1) {
      eventDetails.cancel()
      return
    }
    const next = moveTags(params.value, indices, target, details.position)
    const reason = eventDetails.reason === 'drop' ? 'drop' : 'keyboard'
    if (!this.change(next, createTagsInputChangeDetails(reason, eventDetails.event))) {
      eventDetails.cancel()
    }
  }

  /** Clear: every removable, enabled tag and the text in one change, then focus the Input. */
  clear = (rawEvent: any) => {
    const event = toNativeEvent(rawEvent)
    const params = this.getParams()
    if (params.disabled || params.readOnly) {
      return
    }
    const ordered = this.list.getOrdered()
    const indices: number[] = []
    ordered.forEach((entry, index) => {
      const meta = entry.getMeta()
      if (meta.removable && !meta.disabled && index < params.value.length) {
        indices.push(index)
      }
    })
    const removed = indices.map((index) => params.value[index])
    if (indices.length > 0) {
      const applied = this.change(
        removeTagsAt(params.value, indices),
        createTagsInputChangeDetails('clear-press', event, { removed }),
        params.inputValue,
      )
      if (!applied) {
        return
      }
    }
    if (params.inputValue !== '') {
      params.setInputValue('', createChangeEventDetails('input-clear', event))
    }
    this.setRejected(null)
    this.input?.focus()
    if (indices.length > 0) {
      this.announce(
        getTagsInputAnnouncement({
          cleared: true,
          max: params.max,
          labels: params.labels,
          locale: params.locale,
        }),
      )
    }
  }

  // -------------------------------------------------------------------------------------------
  // Editing
  // -------------------------------------------------------------------------------------------

  /** Opens TagEditInput on the tag at `index`, focused with its text selected. */
  startEdit(index: number) {
    const params = this.getParams()
    if (!params.editable || params.disabled || params.readOnly) {
      return
    }
    const entry = this.list.getOrdered()[index]
    if (!entry) {
      return
    }
    const meta = entry.getMeta()
    if (meta.disabled) {
      return
    }
    this.editing = { key: meta.key, previous: params.value[index] ?? String(meta.value) }
    params.flush(() => this.notify())
    const input = this.editInput
    if (input) {
      input.focus()
      input.select()
    }
  }

  /** A double-click on a tag outside its controls edits it. */
  onTagDoubleClick(element: HTMLElement | null, rawEvent: any) {
    const target = getTarget(toNativeEvent(rawEvent)) as Element | null
    if (!element || !target) {
      return
    }
    const control = closest(target, 'button,a[href],input,select,textarea')
    if (control && contains(element, control)) {
      return
    }
    const index = this.list.indexOf(element)
    if (index !== -1) {
      this.startEdit(index)
    }
  }

  onEditKeyDown = (rawEvent: any) => {
    const event = toNativeEvent(rawEvent) as KeyboardEvent
    const action = getEditKeyAction(event, { multiline: false, submitMode: 'both' })
    if (action === 'none') {
      return
    }
    rawEvent.preventDefault()
    rawEvent.stopPropagation()
    if (action === 'commit') {
      this.saveEdit('keyboard', event, true)
    } else {
      this.finishEdit(true)
    }
  }

  onEditBlur = (rawEvent: any) => {
    if (this.editing && !this.lostFocus) {
      this.saveEdit('input-blur', toNativeEvent(rawEvent), false)
    }
  }

  /** Closes the edit; with `focusRow`, focus goes back to the tag first. */
  private finishEdit(focusRow: boolean) {
    const edit = this.editing
    if (!edit) {
      return -1
    }
    const index = this.indexOfKey(edit.key)
    this.editing = null
    if (focusRow && index !== -1) {
      this.list.getOrdered()[index].element.focus()
    }
    this.notify()
    return index
  }

  private saveEdit(reason: TagsInputChangeReason, event: Event, fromEnter: boolean) {
    const edit = this.editing
    const input = this.editInput
    const params = this.getParams()
    if (!edit) {
      return
    }
    const index = this.indexOfKey(edit.key)
    const text = (input?.value ?? edit.previous).trim()
    if (index === -1 || text === edit.previous) {
      this.finishEdit(fromEnter)
      return
    }
    const count = this.list.size
    if (text === '') {
      this.finishEdit(fromEnter)
      const focus = getFocusAfterTagRemoval({ index, removed: [index], count })
      this.list.removeTags([index], reason, event, fromEnter ? focus : null)
      return
    }
    const result = runTagPipeline({
      segments: [text],
      value: params.value,
      validateTag: params.validateTag,
      allowDuplicates: params.allowDuplicates,
      max: params.max,
      replace: index,
    })
    if (result.rejections.length > 0) {
      params.onTagReject?.(result.rejections, createChangeEventDetails(reason, event))
      this.announce(
        getTagsInputAnnouncement({
          rejections: result.rejections,
          max: params.max,
          labels: params.labels,
          locale: params.locale,
        }),
      )
      if (fromEnter) {
        input?.select()
      } else {
        this.finishEdit(false)
      }
      return
    }
    this.finishEdit(fromEnter)
    const applied = this.change(
      result.value,
      createTagsInputChangeDetails(reason, event, {
        added: result.added,
        removed: result.removed,
      }),
    )
    if (!applied) {
      return
    }
    if (fromEnter) {
      this.list.expectFocus(index, count)
    }
    this.announce(
      getTagsInputAnnouncement({
        edited: { previous: edit.previous, name: text },
        max: params.max,
        labels: params.labels,
        locale: params.locale,
      }),
    )
  }

  // -------------------------------------------------------------------------------------------
  // Development warnings
  // -------------------------------------------------------------------------------------------

  /** After a commit: the Input is rendered after the List, and the tags match the value. */
  checkParts() {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    const params = this.getParams()
    const list = this.list.getRootElement()
    if (!this.input) {
      warn(
        '<TagsInput.Root> has no <TagsInput.Input>. Tags are added by typing in the Input; ' +
          'render a <TagsInput.Input> after the <TagsInput.List>.',
      )
    } else if (
      list &&
      list.compareDocumentPosition(this.input) & Node.DOCUMENT_POSITION_PRECEDING
    ) {
      warn(
        '<TagsInput.Input> is rendered before <TagsInput.List>. Shift+Tab from the Input ' +
          'reaches the tags only when the List comes first in document order; move the Input ' +
          'after the List.',
      )
    }
    const ordered = this.list.getOrdered()
    if (
      ordered.length > 0 &&
      (ordered.length !== params.value.length ||
        ordered.some((entry, index) => entry.getMeta().value !== params.value[index]))
    ) {
      warn(
        'The <TagsInput.Tag> elements do not match `value`. A tag is found by its position, so ' +
          'removing or editing one changes the wrong value; render one Tag per entry of `value`, ' +
          'in its order.',
      )
    }
  }
}

export type { TagListTagMeta }

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------
const EMPTY: readonly string[] = []

/** `actionsRef`'s object: adds text from the app (a picked suggestion). */
export interface TagsInputActions {
  add(text: string): boolean
}

const tagsInputOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.action(
    /* @__PURE__ */ opt.value<readonly string[], TagsInputChangeReason>({
      controlled: true,
      default: EMPTY,
      reasons: [
        REASONS.keyboard,
        REASONS.inputChange,
        REASONS.inputPaste,
        REASONS.inputBlur,
        REASONS.drop,
        REASONS.chipRemovePress,
        REASONS.clearPress,
        REASONS.imperativeAction,
        REASONS.none,
      ],
    }),
  ),
  valueChangeAction: /* @__PURE__ */ opt.value<
    ChangeAction<readonly string[], TagsInputChangeDetails>
  >({
    action: true,
    doc: 'An async function run after `onValueChange` with the new tags and their details, which carry a `signal`. While its promise is pending, the value is the new tags and the parts have `data-pending`; when it rejects, the value is the last confirmed tags again.',
  }),
  onActionError: /* @__PURE__ */ opt.value<
    (error: unknown, details: TagsInputChangeDetails) => void
  >({
    doc: 'Called with the reason when `valueChangeAction` fails: put back the tags you render here. Without it, the error is reported with `reportError`.',
  }),
  inputValue: /* @__PURE__ */ opt.value<string, TagsInputInputValueChangeReason>({
    controlled: true,
    default: '',
    reasons: [REASONS.inputChange, REASONS.inputPaste, REASONS.inputClear, REASONS.none],
  }),
  delimiters: /* @__PURE__ */ opt.value<readonly string[]>({
    default: DEFAULT_TAGS_INPUT_DELIMITERS,
  }),
  addOnBlur: /* @__PURE__ */ opt.boolean({ default: true }),
  allowDuplicates: /* @__PURE__ */ opt.boolean({ default: false }),
  validateTag: /* @__PURE__ */ opt.callback<TagsInputValidate>(),
  max: /* @__PURE__ */ opt.value<number>({ default: Infinity }),
  onTagReject:
    /* @__PURE__ */ opt.callback<
      (rejections: TagsInputRejection[], details: TagsInputRejectDetails) => void
    >(),
  editable: /* @__PURE__ */ opt.boolean({ default: false }),
  allowMove: /* @__PURE__ */ opt.boolean({ default: false }),
  canMove: /* @__PURE__ */ opt.callback<(details: GridListMoveDetails<string>) => boolean>(),
  loopFocus: /* @__PURE__ */ opt.boolean({ default: false }),
  disabled: /* @__PURE__ */ opt.boolean({ default: false }),
  readOnly: /* @__PURE__ */ opt.boolean({ default: false }),
  required: /* @__PURE__ */ opt.boolean({ default: false }),
  name: /* @__PURE__ */ opt.string(),
  form: /* @__PURE__ */ opt.string(),
  actionsRef: /* @__PURE__ */ opt.value<{ current: TagsInputActions | null } | undefined>(),
  labels: /* @__PURE__ */ opt.value<Partial<TagsInputLabels> | undefined>(),
  /** Renders a state change before returning (React's `flushSync`); runs it as is by default. */
  flush: /* @__PURE__ */ opt.callback<(fn: () => void) => void>({ internal: true }),
  /** The renderer's text direction. */
  direction: /* @__PURE__ */ opt.enum(['ltr', 'rtl'], { default: 'ltr', internal: true }),
})

type TagsInputOptions = ResolvedOptions<typeof tagsInputOptions> & {
  readonly defaultValue?: readonly string[] | undefined
  readonly defaultInputValue?: string | undefined
}

/** The instance's controller and tag parts; made by the api, so absent on a server. */
export interface TagsInputRuntime {
  readonly controller: TagsInputController
  readonly parts: TagParts
}

/** The state as the attributes read it. */
export interface TagsInputView {
  readonly value: readonly string[]
  readonly inputValue: string
  readonly pending?: boolean
  readonly actionError?: unknown
  readonly revision: number
  /** Whether focus is inside the Root. */
  readonly focused: boolean
  readonly field: FieldState
  readonly box: { runtime: TagsInputRuntime | undefined; first: string | undefined }
}

export interface TagsInputApi {
  readonly runtime: TagsInputRuntime
  attachRoot(element: HTMLElement, part: PartContext): () => void
  attachList(element: HTMLElement, part: PartContext): () => void
  attachInput(element: HTMLInputElement, part?: PartContext): () => void
  attachClear(element: HTMLElement, part: PartContext): () => void
  attachStatus(element: HTMLElement): () => void
  /** The Field's setters and validation (`fieldControl`'s api). */
  fieldScope(): unknown
}

const TEXT_CHANGES = ['input', 'keydown', 'paste', 'drop', 'compositionend']

/** What an instance keeps across a rebuilt api: what its Field gave it in the last render. */
const fieldIds = new WeakMap<AnyInstance, { labelId: string | undefined }>()

const labelCache = new WeakMap<object, TagsInputLabels>()
const DEFAULT_LABELS = /* @__PURE__ */ getTagsInputLabels(undefined)
const labelsOf = (options: TagsInputOptions) => {
  const { labels } = options
  if (!labels) return DEFAULT_LABELS
  let merged = labelCache.get(labels)
  if (!merged) labelCache.set(labels, (merged = getTagsInputLabels(labels)))
  return merged
}

/** Whether the Tags Input or its Field disables it. */
const isDisabled = (state: TagsInputView, options: TagsInputOptions) =>
  Boolean(state.field.disabled || options.disabled)

const isFieldInvalid = (state: TagsInputView, options: TagsInputOptions) =>
  state.field.valid === false && !state.field.disabled && !isDisabled(state, options)

const runtimeOf = (state: TagsInputView) => {
  void state.revision
  return state.box.runtime
}

/** The first error of the last refused entry, until the Input's text changes. */
const rejectedOf = (state: TagsInputView) => runtimeOf(state)?.controller.getRejected() ?? null

/** Whether Clear has something to remove: text, or a removable, enabled tag (the value before mount). */
const canClear = (state: TagsInputView) => {
  const runtime = runtimeOf(state)
  void [state.inputValue, state.value]
  return runtime ? runtime.controller.canClear() : state.inputValue !== '' || state.value.length > 0
}

/** The visually hidden text that describes the Input: the number of tags. */
export const getTagsInputCount = (state: TagsInputView, options: TagsInputOptions) =>
  getTagsInputCountText(state.value.length, labelsOf(options))

function tagInfo(state: TagsInputView, options: TagsInputOptions, tag: TagPartTag): TagPartInfo {
  const runtime = runtimeOf(state)
  const { box } = state
  if (box.first === undefined && !tag.disabled) box.first = tag.key
  const first = box.first === tag.key
  const own = { disabled: tag.disabled, removable: tag.removable }
  const disabled = isDisabled(state, options)
  void [state.value, options.readOnly, options.editable, options.allowMove, disabled]
  if (runtime) return runtime.controller.getTagInfo(tag.key, own, first)
  return {
    selectable: false,
    selected: false,
    disabled: disabled || tag.disabled,
    tabStop: !disabled && first,
    highlighted: false,
    moving: false,
    dropTarget: null,
    dragging: false,
    removable: tag.removable,
    canRemove: !disabled && !options.readOnly && isTagRemovable({ ...own }, !options.readOnly),
    editing: false,
  }
}

const tagConfig: TagSlotsConfig<TagsInputView, TagsInputOptions> = {
  component: 'TagsInput',
  defaults: { disabled: false, removable: true } as const,
  info: tagInfo,
  parts: (state) => runtimeOf(state)?.parts,
  rootDisabled: isDisabled,
  draggable: (state, options) =>
    options.allowMove && !isDisabled(state, options) && !options.readOnly,
  removeLabel: (options) => labelsOf(options).remove,
  selection: false,
  editing: true,
  tagEvent(api, type, element, event) {
    const { controller } = (api as TagsInputApi).runtime
    if (type === 'dblclick') {
      controller.onTagDoubleClick(element, eventAt(event, element))
      return
    }
    handleTagEvent(controller.list, type, element, event)
  },
  editLabel: (options, tag) =>
    formatTagListLabel(labelsOf(options).edit, { name: tag.label ?? String(tag.value) }),
  editInput: {
    attach(api, element) {
      const { controller } = (api as TagsInputApi).runtime
      controller.setEditInputElement(element)
      return () => controller.setEditInputElement(null)
    },
    keydown: (api, event) => (api as TagsInputApi).runtime.controller.onEditKeyDown(event),
    blur: (api, event) => (api as TagsInputApi).runtime.controller.onEditBlur(event),
  },
}

const TAGS_INPUT_FIELD: GroupFieldKind = {
  value: (instance) => (instance.state as unknown as TagsInputView).value,
  registration: (instance, _, disabled) => ({
    enabled: !disabled,
    name: (instance.options as TagsInputOptions).name,
  }),
  formValue: (value) => value,
  filled: (value) => (value as readonly string[]).length > 0,
  dirty: (value, initial) => isTagsInputDirty(value as readonly string[], initial),
  fillsOnMount: true,
  clearsControlId: false,
  errorsName: (instance, field) => field.name ?? (instance.options as TagsInputOptions).name,
  control: (instance) =>
    (instance.state as unknown as TagsInputView).box.runtime?.controller.getInputElement() ?? null,
}

/**
 * A Tags Input's side of its Field (`GroupFieldLink`): the Root registers the value, and the
 * Field's control is the Input, which the Field label names. Each render also keeps the Field
 * label's id, which names the List.
 */
export class TagsInputFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    super(instance, TAGS_INPUT_FIELD)
  }

  override write(input: GroupFieldInput) {
    fieldIds.set(this.instance, { labelId: input.labelable.labelId })
    super.write(input)
  }
}

const run = (fn: () => void) => fn()
const flag = (value: unknown) => (value ? '' : undefined)

function createApi(context: {
  readonly state: unknown
  readonly options: unknown
  readonly instance: AnyInstance
  change(key: string, value: unknown, init: object): unknown
  set(key: string, value: unknown): void
  own(cleanup: () => void): void
}): Omit<TagsInputApi, 'fieldScope'> {
  const { instance } = context
  const view = () => context.state as TagsInputView
  const options = () => context.options as TagsInputOptions
  const field = () =>
    (instance.api as unknown as TagsInputApi).fieldScope() as FieldLike | undefined
  const bump = () => context.set('revision', view().revision + 1)
  const change = (
    key: string,
    value: unknown,
    details: ChangeEventDetails<string>,
    hold?: (rollBack: () => void) => boolean,
  ) => {
    context.change(key, value, {
      reason: details.reason,
      event: details.event,
      shared: details,
      hold,
    })
    return !details.isCanceled
  }
  let focus: [unknown, (focused: boolean) => void] | undefined
  const track = (focused: boolean) => {
    const scope = field()
    if (!scope) return
    if (focus?.[0] !== scope.focusOwnerRef) {
      focus = [
        scope.focusOwnerRef,
        createFieldFocusTracker(
          () => isDisabled(view(), options()),
          scope.focusOwnerRef as never,
          (next) => field()?.setFocused(next),
        ),
      ]
    }
    focus[1](focused)
  }
  let checkRoot: (() => void) | undefined
  const controller = new TagsInputController(() => {
    const state = view()
    const current = options()
    return {
      value: state.value,
      inputValue: state.inputValue,
      inputControlled: current.inputValue !== undefined,
      defaultValue: current.defaultValue ?? EMPTY,
      defaultInputValue: current.defaultInputValue ?? '',
      delimiters: current.delimiters,
      addOnBlur: current.addOnBlur,
      allowDuplicates: current.allowDuplicates,
      validateTag: current.validateTag,
      max: current.max,
      editable: current.editable,
      allowMove: current.allowMove,
      canMove: current.canMove,
      loopFocus: current.loopFocus,
      disabled: isDisabled(state, current),
      readOnly: current.readOnly,
      direction: current.direction,
      labels: labelsOf(current),
      locale: undefined,
      commit: (next, details, hold) => change('value', next, details, hold),
      setInputValue: (next, details) => {
        change('inputValue', next, details)
      },
      onTagReject: current.onTagReject,
      flush: (fn) =>
        (current.flush ?? run)(() => {
          fn()
          instance.settle()
        }),
      onFocusChange(focused, value) {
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
      onStateChange: bump,
    }
  })
  const parts = new TagParts(controller.list, {
    component: 'TagsInput',
    defaults: { disabled: false, removable: true } as const,
    metaKey: (tag) => tag.key,
    bump,
    checked: () => checkRoot?.(),
  })
  const runtime: TagsInputRuntime = { controller, parts }
  view().box.runtime = runtime
  context.own(() => controller.dispose())
  return {
    runtime,
    attachRoot(element, part) {
      const checks = new Timeout()
      let actions: TagsInputOptions['actionsRef']
      let disabled = isDisabled(view(), options())
      controller.setRootElement(element)
      const sync = () => {
        const current = options()
        controller.list.syncOrder()
        if (actions !== current.actionsRef) {
          if (actions) actions.current = null
          actions = current.actionsRef
          if (actions) actions.current = { add: (text) => controller.add(text) }
        }
        const next = isDisabled(view(), current)
        if (next !== disabled) {
          disabled = next
          track(false)
          if (
            activeElement(ownerDocument(element)) &&
            contains(element, activeElement(ownerDocument(element)))
          ) {
            track(true)
          }
        }
        if (process.env.NODE_ENV !== 'production') {
          checks.start(0, () => controller.checkParts())
        }
      }
      checkRoot = sync
      sync()
      const stop = part.watchProps?.(sync)
      return () => {
        stop?.()
        checkRoot = undefined
        checks.clear()
        if (actions) actions.current = null
        controller.setRootElement(null)
      }
    },
    attachList(element, part) {
      const nameCheck = new TagListNameCheck()
      controller.setListElement(element)
      const check = () => {
        const props = part.props as { 'aria-label'?: string; 'aria-labelledby'?: string }
        nameCheck.check(
          fieldIds.get(instance)?.labelId ?? props['aria-labelledby'] ?? props['aria-label'],
          'TagsInput.List',
        )
      }
      check()
      const stop = part.watchProps?.(check)
      return () => {
        stop?.()
        nameCheck.dispose()
        controller.setListElement(null)
      }
    },
    attachInput(element, part) {
      controller.setInputElement(element)
      const restore = () => {
        const text = (part?.state as TagsInputView | undefined)?.inputValue
        if (text !== undefined && element.value !== text) element.value = text
      }
      const types = part?.props.restoreText ? TEXT_CHANGES : []
      // Added after the part's own listeners, so it runs once they have settled the text.
      for (const type of types) element.addEventListener(type, restore)
      return () => {
        controller.setInputElement(null)
        for (const type of types) element.removeEventListener(type, restore)
      }
    },
    attachClear(element, part) {
      const check = () => {
        if (process.env.NODE_ENV === 'production') return
        if (
          !element.getAttribute('aria-label') &&
          !element.getAttribute('aria-labelledby') &&
          !element.getAttribute('title') &&
          !element.textContent?.trim()
        ) {
          warn(
            '<TagsInput.Clear> has no accessible name. It removes every tag, so screen readers ' +
              'must be able to announce it; add `aria-label` or visible text.',
          )
        }
      }
      check()
      return part.watchProps?.(check) ?? (() => {})
    },
    attachStatus(element) {
      controller.setStatusElement(element)
      return () => controller.setStatusElement(null)
    },
  }
}

const apis = new WeakMap<AnyInstance, Omit<TagsInputApi, 'fieldScope'>>()

const tagsInputState = () => ({
  /** Raised each time the controller's state or the mounted parts change. */
  revision: 0,
  focused: false,
  /** The runtime once the api made it, and the first enabled tag rendered before it did. */
  box: { runtime: undefined, first: undefined } as {
    runtime: TagsInputRuntime | undefined
    first: string | undefined
  },
})

/** The attributes of the Root, the List and the Input: the Field's and the Tags Input's flags. */
const stateAttrs = {
  'data-disabled': (state: TagsInputView, options: TagsInputOptions) =>
    flag(isDisabled(state, options)),
  'data-readonly': (_: TagsInputView, options: TagsInputOptions) => flag(options.readOnly),
  'data-required': (_: TagsInputView, options: TagsInputOptions) => flag(options.required),
  'data-empty': (state: TagsInputView) => flag(state.value.length === 0),
  'data-full': (state: TagsInputView, options: TagsInputOptions) =>
    flag(state.value.length >= options.max),
  'data-filled': (state: TagsInputView) => flag(state.value.length > 0),
  'data-focused': (state: TagsInputView) => flag(state.field.focused || state.focused),
  'data-pending': (state: TagsInputView) => flag(state.pending),
}

const actionState = (state: TagsInputView) => ({
  pending: state.pending === true,
  actionError: state.actionError,
})

const partState = (state: TagsInputView, options: TagsInputOptions) => ({
  disabled: isDisabled(state, options),
  touched: state.field.touched,
  dirty: state.field.dirty,
  valid: state.field.valid,
  filled: state.value.length > 0,
  focused: state.field.focused || state.focused,
  readOnly: options.readOnly,
  required: options.required,
  empty: state.value.length === 0,
  full: state.value.length >= options.max,
  ...actionState(state),
})

const isEmpty = (state: TagsInputView) => state.value.length === 0
const isClearDisabled = (state: TagsInputView, options: TagsInputOptions) =>
  isDisabled(state, options) || options.readOnly

const statusStyle = /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>)

/**
 * Tags Input as a primitive (01 · The primitive): a text field (the `input` slot) whose value is
 * the list of tags typed into it, shown in the `list` grid as the keyed `tag` slot with
 * `tagContent`, `tagText`, `tagEditInput` and `tagRemove` inside each Tag (`tagSlots`), with a
 * `clear` button. `TagsInputController` is its runtime, made by the api in the browser: the
 * Input's keys and text, the blur add, editing in place, Clear, the form `reset` and the
 * announcements. The Root is its Field's control (`TagsInputFieldLink`), the control being the
 * Input; focus anywhere inside the Root is the Field's focus. The renderer renders the `count` text
 * (`getTagsInputCount`) right after the Input, with an id it also gives the Input as its
 * `aria-describedby` unless the author gives one, the hidden inputs (`hiddenInput`, which the Field
 * validates, and one keyed `nameInput` per tag, keyed by its index) as the Root's last children,
 * and the `status` region as the Root's next sibling.
 */
/** A Tag's defaults, which the adapters' Tag parts take. */
export const tagsInputTagDefaults = { disabled: false, removable: true } as const

export const tagsInputPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'tags-input',
  options: tagsInputOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      value: (state: TagsInputView) => state.value,
      disabled: isDisabled,
      input: 'hiddenInput',
      parts: ['list', 'input'],
    }),
    /* @__PURE__ */ tagRemovePressable(tagConfig),
    /* @__PURE__ */ pressable({
      slot: 'clear',
      disabled: isClearDisabled,
      native: (_: TagsInputOptions, props: { nativeButton?: boolean }) =>
        props.nativeButton ?? true,
      focusableWhenDisabled: () => true,
    }),
  ],
  state: tagsInputState,
  api: (context) => {
    const { instance } = context
    let api = apis.get(instance)
    if (!api) apis.set(instance, (api = createApi(context as never)))
    return api
  },
  slots: (slot) => {
    const shared = tagSlots(tagConfig)
    return {
      root: slot({
        attrs: {
          // The Root is not the labelled element: the Input is.
          id: () => undefined,
          'aria-labelledby': () => undefined,
          'aria-describedby': () => undefined,
          'aria-invalid': () => undefined,
          ...stateAttrs,
        },
        on: {
          mousedown: (event, part) =>
            (part.api as TagsInputApi).runtime.controller.onRootMouseDown(eventAt(event, part.el)),
        },
        bind: (el, part) => (part.api as TagsInputApi).attachRoot(el as HTMLElement, part as never),
        state: partState,
      }),
      list: slot({
        props: {
          /** The List's name, which the development check reads. */
          'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
          'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
        },
        attrs: {
          role: (state) => (isEmpty(state) ? 'group' : 'grid'),
          'aria-disabled': (state, options) => (isDisabled(state, options) ? 'true' : undefined),
          'aria-readonly': (state, options) =>
            !isEmpty(state) && options.readOnly ? 'true' : undefined,
          'aria-label': (_, __, props) => props['aria-label'],
          'aria-labelledby': /* @__PURE__ */ ref(
            'fieldLabel',
            undefined,
            (_: TagsInputView, __: TagsInputOptions, props: { 'aria-labelledby'?: string }) =>
              props['aria-labelledby'] === undefined,
          ),
          ...stateAttrs,
        },
        on: {
          keydown: (event, part) =>
            (part.api as TagsInputApi).runtime.controller.list.onKeyDown(event),
        },
        bind: (el, part) => (part.api as TagsInputApi).attachList(el as HTMLElement, part as never),
        state: partState,
      }),
      tag: slot(shared.tag as never),
      tagContent: slot(shared.tagContent as never),
      tagText: slot(shared.tagText as never),
      tagEditInput: slot(shared.tagEditInput as never),
      tagRemove: slot(shared.tagRemove as never),
      input: slot({
        props: {
          /** A renderer that does not own the element's text asks for it back after a change. */
          restoreText: /* @__PURE__ */ opt.boolean({ internal: true }),
        },
        attrs: {
          id: (state) => state.field.id,
          type: 'text',
          autocomplete: 'off',
          value: (state) => state.inputValue,
          disabled: (state, options) => flag(isDisabled(state, options)),
          readonly: (_, options) => flag(options.readOnly),
          'aria-labelledby': /* @__PURE__ */ ref('fieldLabel'),
          // The renderer gives the count's id as the author's ids, which the description's join.
          'aria-describedby': /* @__PURE__ */ ref('fieldDescription'),
          'aria-required': (_, options) => (options.required ? 'true' : undefined),
          'aria-invalid': (state, options) =>
            rejectedOf(state) || isFieldInvalid(state, options) ? 'true' : undefined,
          'data-rejected': (state) => rejectedOf(state) ?? undefined,
          ...stateAttrs,
        },
        on: {
          input: (event, { el, api }) =>
            (api as TagsInputApi).runtime.controller.onInputChange(eventAt(event, el)),
          keydown: (event, { el, api }) =>
            (api as TagsInputApi).runtime.controller.onInputKeyDown(eventAt(event, el, false)),
          paste: (event, { el, api }) =>
            (api as TagsInputApi).runtime.controller.onPaste(eventAt(event, el)),
          drop: (event, { el, api }) =>
            (api as TagsInputApi).runtime.controller.onDrop(eventAt(event, el)),
          compositionstart: (_, { api }) =>
            (api as TagsInputApi).runtime.controller.onCompositionStart(),
          compositionend: (event, { el, api }) =>
            (api as TagsInputApi).runtime.controller.onCompositionEnd(eventAt(event, el)),
        },
        bind: (el, part) =>
          (part.api as TagsInputApi).attachInput(el as HTMLInputElement, part as never),
        state: (state, options) => ({ ...partState(state, options), rejected: rejectedOf(state) }),
      }),
      count: slot({ attrs: { style: statusStyle } }),
      clear: slot({
        props: {
          nativeButton: /* @__PURE__ */ opt.boolean({
            default: true,
            doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
          }),
          keepMounted: /* @__PURE__ */ opt.boolean({
            default: false,
            doc: 'Whether the button stays rendered while there is nothing to clear.',
          }),
        },
        attrs: {
          'aria-disabled': (state, options) =>
            isClearDisabled(state, options) ? 'true' : undefined,
          'data-disabled': (state, options) => flag(isClearDisabled(state, options)),
          'data-visible': (state) => flag(canClear(state)),
          'data-pending': stateAttrs['data-pending'],
        },
        on: { mousedown: (event) => event.preventDefault() },
        press: (part, event) => (part.api as TagsInputApi).runtime.controller.clear(event),
        present: (state, _, props) => Boolean(props.keepMounted) || canClear(state),
        bind: (el, part) =>
          (part.api as TagsInputApi).attachClear(el as HTMLElement, part as never),
        state: (state, options) => ({
          disabled: isClearDisabled(state, options),
          visible: canClear(state),
          transitionStatus: undefined,
          ...actionState(state),
        }),
      }),
      hiddenInput: slot({
        attrs: {
          value: '',
          form: (_, options) => options.form,
          disabled: (state, options) => flag(isDisabled(state, options)),
          required: (state, options) => flag(options.required && isEmpty(state)),
          tabindex: '-1',
          'aria-hidden': 'true',
          style: hiddenInputStyle(false),
        },
        on: {
          focus(_, { api }) {
            ;(api as TagsInputApi).runtime.controller.getInputElement()?.focus()
          },
          invalid(_, { el }) {
            ;(el as HTMLElement).style.width = '1px'
            ;(el as HTMLElement).style.height = '1px'
          },
        },
      }),
      nameInput: slot({
        props: { key: /* @__PURE__ */ opt.value<number>({ internal: true }) },
        attrs: {
          type: 'hidden',
          name: (state, options) => state.field.name ?? options.name,
          form: (_, options) => options.form,
          value: (state, _, props) => state.value[props.key as number],
          disabled: (state, options) => flag(isDisabled(state, options)),
        },
        present: (state, options, props) =>
          Boolean(state.field.name ?? options.name) && (props.key as number) < state.value.length,
        instant: true,
      }),
      // `fieldControl`'s references, named here so the parts' `ref` entries type-check (rule 13).
      fieldLabel: slot({ present: () => false }),
      fieldDescription: slot({ present: () => false }),
      status: slot({
        attrs: { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true', style: statusStyle },
        bind: (el, part) => (part.api as TagsInputApi).attachStatus(el as HTMLElement),
      }),
    }
  },
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const tagsInputTags = {
  root: 'div',
  list: 'div',
  tag: 'div',
  tagContent: 'div',
  tagText: 'span',
  tagEditInput: 'input',
  tagRemove: 'button',
  input: 'input',
  count: 'span',
  clear: 'button',
  hiddenInput: 'input',
  nameInput: 'input',
  status: 'div',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const tagsInputSamples = {
  value: [['react', 'vue'], []],
  defaultValue: [undefined, ['svelte']],
  name: [undefined, 'topics'],
}

export const tagsInputTree: PartTree = {
  component: 'TagsInput',
  root: {
    part: 'Field.Root',
    when: 'field',
    children: [
      { part: 'Field.Label', children: ['Topics'] },
      {
        part: 'Root',
        keep: true,
        options: true,
        bind: { value: 'value', defaultValue: 'defaultValue', editable: 'editable' },
        handlers: { onValueChange: 'value?' },
        children: [
          {
            part: 'List',
            bind: { 'aria-label': { when: '!field', value: 'Topics' } },
            children: [
              {
                part: 'Tag',
                each: ['value', 'defaultValue'],
                bind: { value: '$item' },
                children: [
                  {
                    part: 'TagContent',
                    children: [
                      { part: 'TagText' },
                      { part: 'TagEditInput', when: 'editable' },
                      { part: 'TagRemove', children: ['×'] },
                    ],
                  },
                ],
              },
            ],
          },
          { part: 'Input' },
          { part: 'Clear', when: 'clear', props: { 'aria-label': 'Clear all' } },
        ],
      },
      { part: 'Field.Description', children: ['Press Enter to add one'] },
    ],
  },
}
