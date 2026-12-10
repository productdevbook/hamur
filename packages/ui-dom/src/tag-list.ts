import {
  RemovalKeyGuard,
  getFocusAfterTagRemoval,
  getTagKeyAction,
  getTagListAriaProps,
  getTagRemovalTargets,
  getTagRemoveAriaProps,
  getTagRowProps,
  isTagRemovable,
  toNativeEvent,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  GridListDropPosition,
  GridListLabels,
  GridListMoveDetails,
  ItemEqualityComparer,
  Props,
  TagKeyAction,
  TagListKind,
} from '@hamur/ui-core'
import { opt, pressable } from '@hamur/ui-core/primitive/index'
import type { PartContext } from '@hamur/ui-core/primitive/index'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { GridListController } from './grid-list'
import type {
  GridListActionDetails,
  GridListCommitReason,
  GridListItemInfo,
  GridListKeyboardEvent,
  GridListMoveReason,
} from './grid-list'
import { LiveStatus } from './live-status'
import { eventAt } from './event-at'
import { Timeout } from './popups/timeout'

/**
 * The tag list Tags Input and Tag Group share, on Grid List's controller in its wrapped layout:
 * the registry of tags in document order, removal by key and by TagRemove with focus moved to
 * the next tag (else the previous one, else the component's fallback), the guard against a second
 * removal key in the same task, the role of an empty list, the keys a tag handles before the
 * list's navigation and the status region.
 */

/** What a mounted tag tells the controller about itself. */
export interface TagListTagMeta {
  /** Identifies the tag in the list: a Tags Input tag's own key, a Tag Group tag's value. */
  key: unknown
  /** The tag's value as the app gave it. */
  value: unknown
  label: string | undefined
  disabled: boolean
  removable: boolean
  selectable: boolean
  /** The text of TagText. */
  getText(): string
  /** The TagContent element (the gridcell). */
  getContent(): HTMLElement | null
  onAction?: ((eventDetails: GridListActionDetails) => void) | undefined
}

export type TagListRemoveReason = string

export interface TagListControllerParams {
  kind: TagListKind
  disabled: boolean
  readOnly: boolean
  selectable: boolean
  multiple: boolean
  disallowEmptySelection: boolean
  selectOnPress: boolean
  loopFocus: boolean
  direction: 'ltr' | 'rtl'
  allowMove: boolean
  isItemEqualToValue: ItemEqualityComparer
  /** Grid List's selection and move texts. */
  gridLabels: GridListLabels
  locale?: Intl.LocalesArgument | undefined
  /** Grid List's `canMove`, on the tags' keys. */
  canMove?: ((details: GridListMoveDetails) => boolean) | undefined
  /** Grid List's `onItemMove`, on the tags' keys. */
  onItemMove?:
    | ((details: GridListMoveDetails, eventDetails: ChangeEventDetails<GridListMoveReason>) => void)
    | undefined
  /** The selection (Tag Group). */
  getValue(): unknown
  commit(value: unknown, reason: GridListCommitReason, event: Event): boolean
  /** Whether the list removes tags at all (Tags Input: not read-only; Tag Group: `onRemove`). */
  canRemove: boolean
  /** Removes the tags at these positions; returns whether it happened. */
  remove(indices: number[], reason: TagListRemoveReason, event: Event): boolean
  /** Where focus goes when no tag is left: the Input, or the Tag Group's Root. */
  getFallbackFocus(): HTMLElement | null
  /** Enter on a tag of an editable Tags Input. */
  startEdit?: ((index: number, event: Event) => void) | undefined
  /** Whether Enter on a tag edits it. */
  editable?: boolean | undefined
  onStateChange(): void
}

/** What a tag renders, from the controller's state. */
export interface TagListTagInfo extends GridListItemInfo {
  removable: boolean
  /** Whether TagRemove and the removal keys remove this tag. */
  canRemove: boolean
}

export interface TagListEntry {
  element: HTMLElement
  getMeta(): TagListTagMeta
}

export class TagListController {
  readonly grid: GridListController
  private tags = new Map<HTMLElement, TagListEntry>()
  private revision = 0
  private ordered: TagListEntry[] = []
  private orderedRevision = -1
  private root: HTMLElement | null = null
  private status = new LiveStatus()
  private guard = new RemovalKeyGuard()
  private guardGeneration = 0
  private pendingFocus: { index: number; count: number } | null = null
  private pendingTimeout = new Timeout()
  /** Called on Enter-less keys a Tags Input sends to its Input. */
  focusInput: ((preventDefault: boolean, event: GridListKeyboardEvent) => void) | null = null

  constructor(private readonly getParams: () => TagListControllerParams) {
    this.grid = new GridListController(() => {
      const params = this.getParams()
      return {
        selectable: params.selectable,
        multiple: params.multiple,
        disallowEmptySelection: params.disallowEmptySelection,
        selectOnPress: params.selectOnPress,
        disabled: params.disabled,
        layout: 'grid',
        orientation: 'horizontal',
        loopFocus: params.loopFocus,
        direction: params.direction,
        allowMove: params.allowMove && !params.disabled && !params.readOnly,
        firstEnabledTabStop: true,
        isItemEqualToValue: params.isItemEqualToValue,
        labels: params.gridLabels,
        locale: params.locale,
        canMove: params.canMove,
        onItemMove: params.onItemMove,
        getValue: params.getValue,
        commit: params.commit,
        onStateChange: params.onStateChange,
      }
    })
  }

  // -------------------------------------------------------------------------------------------
  // Registry
  // -------------------------------------------------------------------------------------------

  /** Registers a mounted tag; returns the cleanup for when it unmounts. */
  registerTag = (element: HTMLElement, getMeta: () => TagListTagMeta) => {
    const entry: TagListEntry = { element, getMeta }
    this.tags.set(element, entry)
    this.revision += 1
    const unregister = this.grid.registerItem(element, () => {
      const meta = getMeta()
      return {
        value: meta.key,
        disabled: meta.disabled,
        selectable: meta.selectable,
        label: meta.label,
        hasHandle: false,
        getText: meta.getText,
        getContent: meta.getContent,
        onAction: meta.onAction,
      }
    })
    this.schedulePendingFocus()
    return () => {
      unregister()
      if (this.tags.get(element) === entry) {
        this.tags.delete(element)
        this.revision += 1
      }
      this.schedulePendingFocus()
    }
  }

  /** A mounted tag's meta changed: read it again. */
  tagChanged() {
    this.revision += 1
    this.grid.itemChanged()
  }

  /** After a render: when the mounted tags were reordered in place, read their order again. */
  syncOrder() {
    if (this.orderedRevision !== this.revision) {
      return
    }
    const ordered = this.ordered
    for (let index = 1; index < ordered.length; index += 1) {
      if (
        ordered[index - 1].element.compareDocumentPosition(ordered[index].element) &
        Node.DOCUMENT_POSITION_PRECEDING
      ) {
        this.tagChanged()
        return
      }
    }
  }

  /** The number of mounted tags. */
  get size() {
    return this.getOrdered().length
  }

  /** The mounted tags in document order. */
  getOrdered(): TagListEntry[] {
    if (this.orderedRevision === this.revision) {
      return this.ordered
    }
    const list = Array.from(this.tags.values()).filter((entry) => entry.element.isConnected)
    list.sort((a, b) =>
      a.element === b.element
        ? 0
        : a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING
          ? -1
          : 1,
    )
    this.ordered = list
    this.orderedRevision = this.revision
    return list
  }

  /** The position of a tag element, `-1` when it is not registered. */
  indexOf(element: HTMLElement | null) {
    return element ? this.getOrdered().findIndex((entry) => entry.element === element) : -1
  }

  /** The tag element holding `target`, the tag itself or a node inside it. */
  findTag(target: EventTarget | null): TagListEntry | undefined {
    let node = target as Node | null
    while (node && node !== this.root) {
      const entry = this.tags.get(node as HTMLElement)
      if (entry) {
        return entry
      }
      node = node.parentNode
    }
    return undefined
  }

  /** The name of a tag, as the announcements read it. */
  getTagName(meta: TagListTagMeta) {
    return this.grid.getItemName(meta.key)
  }

  /**
   * What a tag renders. `initialTabStop` is the tab stop before any tag registered (the server
   * markup): the first enabled tag, unless a selected tag holds it.
   */
  getTagInfo(
    key: unknown,
    own: { disabled: boolean; selectable: boolean; removable: boolean },
    initialTabStop = false,
  ): TagListTagInfo {
    const params = this.getParams()
    const info = this.grid.getItemInfo(key, own)
    if (this.tags.size === 0 && !params.disabled && !info.tabStop) {
      const selection = params.selectable ? params.getValue() : null
      const hasSelection = Array.isArray(selection) ? selection.length > 0 : selection != null
      if (!hasSelection) {
        info.tabStop = initialTabStop
      }
    }
    return {
      ...info,
      removable: own.removable,
      canRemove: !params.disabled && !params.readOnly && isTagRemovable(own, params.canRemove),
    }
  }

  /** Whether a keyboard move is pending. */
  isMoving() {
    return this.grid.isMoving()
  }

  /** The keys of the selected tags in document order (Tag Group). */
  private getSelectedIndices() {
    const params = this.getParams()
    if (!params.selectable) {
      return []
    }
    const result: number[] = []
    this.getOrdered().forEach((entry, index) => {
      const meta = entry.getMeta()
      if (
        this.grid.getItemInfo(meta.key, { disabled: meta.disabled, selectable: meta.selectable })
          .selected
      ) {
        result.push(index)
      }
    })
    return result
  }

  dispose() {
    this.grid.dispose()
    this.guardGeneration += 1
    this.pendingTimeout.clear()
    this.guard.release()
  }

  // -------------------------------------------------------------------------------------------
  // Elements
  // -------------------------------------------------------------------------------------------

  /** Registers the grid element (Tags Input's List, Tag Group's Root). */
  setRootElement(element: HTMLElement | null) {
    this.root = element
    this.grid.setRootElement(element)
  }

  getRootElement() {
    return this.root
  }

  /** Registers the status region, which both the list and Grid List write into. */
  setStatusElement(element: HTMLElement | null) {
    this.status.setStatusElement(element)
    this.grid.setStatusElement(element)
  }

  getStatusProps(): Props {
    return this.status.getStatusProps()
  }

  announce(text: string) {
    this.status.announce(text)
  }

  // -------------------------------------------------------------------------------------------
  // Removal
  // -------------------------------------------------------------------------------------------

  /** Whether a removal key now is the second one of a gesture (decision 32). */
  isRemovalKeyBlocked() {
    return this.guard.blocked
  }

  private armGuard() {
    this.guard.arm()
    const generation = ++this.guardGeneration
    queueMicrotask(() => {
      if (generation === this.guardGeneration) {
        this.guard.release()
      }
    })
  }

  /**
   * Removes the tags at `indices`; when it happened and `focus` is not `null`, focus goes to the
   * tag at that position once the app renders the new list (`-1`: the fallback).
   */
  removeTags(
    indices: number[],
    reason: TagListRemoveReason,
    event: Event,
    focus: number | null,
  ): boolean {
    const params = this.getParams()
    if (indices.length === 0 || !params.canRemove || params.disabled || params.readOnly) {
      return false
    }
    const count = this.getOrdered().length
    const applied = params.remove(indices, reason, event)
    if (applied && focus !== null) {
      this.expectFocus(focus, count - indices.length)
    }
    return applied
  }

  /**
   * After the app renders a list of `count` tags, focuses the tag at `index` (`-1`: the
   * fallback). Only while focus is free or inside the list.
   */
  expectFocus(index: number, count: number) {
    this.pendingFocus = { index, count }
    this.pendingTimeout.start(0, () => this.resolvePendingFocus(true))
    this.schedulePendingFocus()
  }

  private schedulePendingFocus() {
    if (this.pendingFocus) {
      queueMicrotask(() => this.resolvePendingFocus(false))
    }
  }

  private resolvePendingFocus(last: boolean) {
    const pending = this.pendingFocus
    if (!pending) {
      return
    }
    const ordered = this.getOrdered()
    if (ordered.length !== pending.count) {
      if (last) {
        this.pendingFocus = null
      }
      return
    }
    this.pendingFocus = null
    this.pendingTimeout.clear()
    const target =
      pending.index >= 0
        ? (ordered[pending.index]?.element ?? null)
        : this.getParams().getFallbackFocus()
    if (!target) {
      return
    }
    const doc = ownerDocument(target)
    const active = activeElement(doc)
    if (active === target) {
      return
    }
    if (!active || active === doc.body || (this.root != null && contains(this.root, active))) {
      target.focus()
    }
  }

  /** A press on TagRemove: removes its tag; focus follows decisions 6 and 31. */
  onRemovePress(tagElement: HTMLElement | null, button: HTMLElement | null, rawEvent: any) {
    const event = toNativeEvent(rawEvent)
    const params = this.getParams()
    const ordered = this.getOrdered()
    const index = this.indexOf(tagElement)
    if (index === -1 || params.disabled || params.readOnly) {
      return
    }
    const meta = ordered[index].getMeta()
    if (!isTagRemovable(meta, params.canRemove)) {
      return
    }
    const active = activeElement(ownerDocument(tagElement))
    let focus: number | null = null
    if (button && active === button && params.kind === 'tags-input') {
      focus = -1
    } else if (active && contains(this.root ?? tagElement, active)) {
      focus = getFocusAfterTagRemoval({ index, removed: [index], count: ordered.length })
    }
    this.removeTags([index], 'chip-remove-press', event, focus)
  }

  // -------------------------------------------------------------------------------------------
  // Keyboard
  // -------------------------------------------------------------------------------------------

  /** The list's keyboard: a tag's own keys, then Grid List's. */
  onKeyDown = (event: GridListKeyboardEvent) => {
    if (event.defaultPrevented) {
      return
    }
    const params = this.getParams()
    const entry = this.findTag(event.target)
    if (entry && entry.element === event.target && !params.disabled) {
      const native = toNativeEvent(event) as KeyboardEvent
      const ordered = this.getOrdered()
      const index = ordered.indexOf(entry)
      const action = getTagKeyAction({
        key: event.key,
        rtl: params.direction === 'rtl',
        last: index === ordered.length - 1,
        editable: Boolean(params.editable),
        kind: params.kind,
        moving: this.grid.isMoving(),
        repeat: Boolean(native.repeat),
        shiftKey: event.shiftKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
      })
      if (action) {
        this.runKeyAction(action, event, index, native)
        return
      }
    }
    this.grid.onKeyDown(event)
  }

  private runKeyAction(
    action: TagKeyAction,
    event: GridListKeyboardEvent,
    index: number,
    native: Event,
  ) {
    const params = this.getParams()
    switch (action.kind) {
      case 'remove': {
        event.preventDefault()
        if (this.guard.blocked || params.readOnly || !params.canRemove) {
          return
        }
        const ordered = this.getOrdered()
        const targets = getTagRemovalTargets({
          focused: index,
          selected: this.getSelectedIndices(),
          tags: ordered.map((entry) => entry.getMeta()),
        })
        if (targets.length === 0) {
          return
        }
        const focus = getFocusAfterTagRemoval({
          index,
          removed: targets,
          count: ordered.length,
        })
        if (this.removeTags(targets, 'keyboard', native, focus)) {
          this.armGuard()
        }
        return
      }
      case 'edit':
        event.preventDefault()
        params.startEdit?.(index, native)
        return
      case 'input':
        if (action.preventDefault) {
          event.preventDefault()
        }
        this.focusInput?.(action.preventDefault, event)
        return
      default:
    }
  }

  /** Focuses the last tag (Left or Backspace from a Tags Input's Input). */
  focusLast() {
    const ordered = this.getOrdered()
    const last = ordered[ordered.length - 1]
    if (last) {
      last.element.focus()
      return true
    }
    return false
  }

  // -------------------------------------------------------------------------------------------
  // Props
  // -------------------------------------------------------------------------------------------

  /** The props of the grid element: ARIA with the empty role, and the keyboard. */
  getListProps(options: {
    id?: string | undefined
    empty: boolean
    selectable: boolean
    multiple: boolean
    disabled: boolean
    readOnly: boolean
  }): Props {
    return {
      ...getTagListAriaProps(options),
      onKeyDown: this.onKeyDown,
    }
  }

  /** The props of a tag: ARIA, the roving tab stop and the press. */
  getTagProps(options: {
    id?: string | undefined
    info: TagListTagInfo
    textId: string | undefined
    rootDisabled: boolean
  }): Props {
    const { info } = options
    const grid = this.grid
    return {
      ...getTagRowProps({
        id: options.id,
        selectable: info.selectable,
        selected: info.selected,
        disabled: info.disabled,
        textId: options.textId,
      }),
      tabIndex: options.rootDisabled ? undefined : info.tabStop ? 0 : -1,
      onClick(event: any) {
        grid.onItemClick(event.currentTarget, event)
      },
    }
  }

  /** The drag and drop props of a tag, with `allowMove`. */
  getTagDragProps(getTagElement: () => HTMLElement | null): Props {
    return this.grid.getItemDragProps(getTagElement, false)
  }

  /** The props of TagRemove: the name, the removal on click, no focus on press. */
  getRemoveProps(options: {
    id: string | undefined
    textId: string | undefined
    label: string
    disabled: boolean
    getTagElement(): HTMLElement | null
  }): Props {
    return {
      ...getTagRemoveAriaProps(options),
      onMouseDown: (event: any) => {
        event.preventDefault()
      },
      onClick: (event: any) => {
        if (options.disabled) {
          return
        }
        this.onRemovePress(options.getTagElement(), event.currentTarget, event)
      },
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Development warnings
// ---------------------------------------------------------------------------------------------

/** The development warning for a tag whose TagContent is not its only element child. */
export function checkTagContent(element: HTMLElement, component: 'TagsInput' | 'TagGroup') {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  const children = Array.from(element.children)
  if (children.length !== 1 || children[0].getAttribute('role') !== 'gridcell') {
    warn(
      `A <${component}.Tag> must have exactly one <${component}.TagContent> as its only child. ` +
        "A tag is a row with one cell; put the tag's text and its remove button inside TagContent.",
    )
  }
}

/** The development warning for a tag part rendered outside a Tag. */
export function warnTagPartOutsideTag(component: 'TagsInput' | 'TagGroup', part: string) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  warn(
    `<${component}.${part}> must be placed within <${component}.Tag>. ` +
      'It reads the tag it belongs to, so outside one it names and removes nothing.',
  )
}

/** The development warning for an unnamed tag list, a tick after mount. */
export class TagListNameCheck {
  private timeout = new Timeout()

  /** Call after every commit with whatever names the list. */
  check(accessibleName: unknown, part: string) {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    if (accessibleName) {
      this.timeout.clear()
      return
    }
    this.timeout.start(0, () =>
      warn(
        `The tag list has no accessible name. Add \`aria-label\` or \`aria-labelledby\` to ` +
          `<${part}>, or place it in a <Field.Root> with a <Field.Label>, so screen readers ` +
          'can announce it.',
      ),
    )
  }

  dispose() {
    this.timeout.clear()
  }
}

export type { GridListDropPosition }
export { eventAt }

// ---------------------------------------------------------------------------------------------
// The tag parts of the primitives (Tag Group's and Tags Input's)
// ---------------------------------------------------------------------------------------------

/**
 * A Tag as the parts inside it read it: its key and props. The renderer gives each part placed
 * in a Tag this object as its `tag` prop.
 */
export interface TagPartTag {
  readonly key: string
  readonly value: unknown
  readonly label?: string | undefined
  readonly disabled: boolean
  readonly removable: boolean
  readonly selectable: boolean
}

/** What a tag and the parts inside it render, from the controller or before it exists. */
export interface TagPartInfo extends TagListTagInfo {
  editing: boolean
}

/** The `tag` prop of a Tag's own props, with the defaults a renderer leaves out. */
export function getTagPartTag(
  props: {
    key?: unknown
    value?: unknown
    label?: string | undefined
    disabled?: boolean | undefined
    removable?: boolean | undefined
    selectable?: boolean | undefined
  },
  defaults: { disabled: boolean; removable: boolean; selectable?: boolean | undefined },
): TagPartTag {
  return {
    key: String(props.key ?? ''),
    value: props.value,
    label: props.label,
    disabled: props.disabled ?? defaults.disabled,
    removable: props.removable ?? defaults.removable,
    selectable: props.selectable ?? defaults.selectable ?? false,
  }
}

const sameTag = (a: TagPartTag, b: TagPartTag) =>
  Object.is(a.value, b.value) &&
  a.label === b.label &&
  a.disabled === b.disabled &&
  a.removable === b.removable &&
  a.selectable === b.selectable

/**
 * The tag parts' side of a Tags Input or Tag Group instance: the mounted Tags registered with
 * the list, the TagText and TagContent of each by the Tag's key, and the TagRemove count. `bump`
 * makes the parts read the controller again; `checked` runs after a TagRemove mounts or leaves.
 */
export class TagParts {
  readonly texts = new Map<string, HTMLElement>()
  readonly contents = new Map<string, HTMLElement>()
  removes = 0

  constructor(
    readonly list: TagListController,
    private readonly options: {
      component: 'TagsInput' | 'TagGroup'
      defaults: { disabled: boolean; removable: boolean; selectable?: boolean | undefined }
      metaKey(tag: TagPartTag): unknown
      bump(): void
      checked?: (() => void) | undefined
    },
  ) {}

  /** The id of the TagText of the Tag with this key. */
  textId(key: string) {
    return this.texts.get(key)?.id || undefined
  }

  private tagOf(props: Record<string, unknown>) {
    return getTagPartTag(props, this.options.defaults)
  }

  attachTag(element: HTMLElement, part: PartContext) {
    const { list, options } = this
    let tag = this.tagOf(part.props)
    const meta = (): TagListTagMeta => {
      const current = this.tagOf(part.props)
      return {
        key: options.metaKey(current),
        value: current.value,
        label: current.label,
        disabled: current.disabled,
        removable: current.removable,
        selectable: current.selectable,
        getText: () => this.texts.get(current.key)?.textContent ?? '',
        getContent: () => this.contents.get(current.key) ?? null,
        onAction: part.props.onAction as TagListTagMeta['onAction'],
      }
    }
    const unregister = list.registerTag(element, meta)
    checkTagContent(element, options.component)
    const stop = part.watchProps?.(() => {
      const next = this.tagOf(part.props)
      if (!sameTag(tag, next)) {
        tag = next
        list.tagChanged()
      }
      list.syncOrder()
      checkTagContent(element, options.component)
    })
    return () => {
      stop?.()
      unregister()
    }
  }

  private keyed(
    map: Map<string, HTMLElement>,
    element: HTMLElement,
    part: PartContext,
    name: string,
    bump: boolean,
  ) {
    const tag = part.props.tag as TagPartTag | undefined
    if (!tag) {
      warnTagPartOutsideTag(this.options.component, name)
      return undefined
    }
    map.set(tag.key, element)
    let id = element.id
    if (bump) this.options.bump()
    const stop = part.watchProps?.(() => {
      if (bump && element.id !== id) {
        id = element.id
        this.options.bump()
      }
    })
    return () => {
      stop?.()
      if (map.get(tag.key) === element) {
        map.delete(tag.key)
        if (bump) this.options.bump()
      }
    }
  }

  attachText(element: HTMLElement, part: PartContext) {
    return this.keyed(this.texts, element, part, 'TagText', true)
  }

  attachContent(element: HTMLElement, part: PartContext) {
    return this.keyed(this.contents, element, part, 'TagContent', false)
  }

  attachRemove(_element: HTMLElement, part: PartContext) {
    if (!part.props.tag) {
      warnTagPartOutsideTag(this.options.component, 'TagRemove')
    }
    this.removes += 1
    this.options.checked?.()
    return () => {
      this.removes -= 1
      this.options.checked?.()
    }
  }
}

/** What the shared tag slots ask of their component. */
export interface TagSlotsConfig<View = any, Options = any> {
  component: 'TagsInput' | 'TagGroup'
  defaults: { disabled: boolean; removable: boolean; selectable?: boolean | undefined }
  /** The tag's info; reads what makes it change. */
  info(state: View, options: Options, tag: TagPartTag): TagPartInfo
  /** The parts, once the instance's api made them. */
  parts(state: View): TagParts | undefined
  /** Whether the Root (and its Field) is disabled: the tags are then out of the tab order. */
  rootDisabled(state: View, options: Options): boolean
  /** Whether a tag can be dragged. */
  draggable(state: View, options: Options): boolean
  /** The TagRemove's default name, `labels.remove`. */
  removeLabel(options: Options): string
  /** Whether the tags are selectable at all (Tag Group): `data-selected` and `selected`. */
  selection: boolean
  /** Whether the tags can be edited (Tags Input): `data-editing`, `editing` and TagText absent. */
  editing: boolean
  /** The controller's handlers on a tag, by event type. */
  tagEvent(api: unknown, type: string, element: HTMLElement, event: Event): void
  /** The TagEditInput's name, `labels.edit` with the tag's name (Tags Input). */
  editLabel?: ((options: Options, tag: TagPartTag) => string) | undefined
  /** The TagEditInput's element and handlers (Tags Input). */
  editInput?:
    | {
        attach(api: unknown, element: HTMLInputElement): () => void
        keydown(api: unknown, event: unknown): void
        blur(api: unknown, event: unknown): void
      }
    | undefined
}

const flag = (value: unknown) => (value ? '' : undefined)

/** The tag of a part placed in a Tag, or `undefined` outside one. */
const tagOfPart = (props: { tag?: TagPartTag | undefined }) => props.tag

const TAG_EVENTS = ['click', 'dragstart', 'dragend', 'dragover', 'dragleave', 'drop'] as const

const DRAG_HANDLERS: Record<string, string> = {
  dragstart: 'onDragStart',
  dragend: 'onDragEnd',
  dragover: 'onDragOver',
  dragleave: 'onDragLeave',
  drop: 'onDrop',
}

/** A tag's press (Grid List's selection and action) and its drag and drop with `allowMove`. */
export function handleTagEvent(
  list: TagListController,
  type: string,
  element: HTMLElement,
  event: Event,
) {
  if (type === 'click') {
    list.grid.onItemClick(element, event)
    return
  }
  const handler = list.getTagDragProps(() => element)[DRAG_HANDLERS[type]]
  if (typeof handler === 'function') handler(event)
}

/**
 * The slots of a tag and of the parts inside it, shared by Tag Group and Tags Input: `tag` (a
 * keyed row), `tagContent` (its one cell), `tagText` (its name) and `tagRemove` (its remove
 * button). A part placed in a Tag gets the Tag's `TagPartTag` as its `tag` prop from the renderer;
 * without one it warns once bound and renders without a tag.
 */
export function tagSlots<View, Options>(config: TagSlotsConfig<View, Options>) {
  const { component, defaults } = config
  const own = (props: Record<string, unknown>) => getTagPartTag(props, defaults)
  const infoOf = (state: View, options: Options, tag: TagPartTag | undefined) =>
    tag ? config.info(state, options, tag) : undefined
  const tagAttrs = (selfTag: (props: any) => TagPartTag | undefined) => ({
    ...(config.selection && {
      'data-selected': (state: View, options: Options, props: any) =>
        flag(infoOf(state, options, selfTag(props))?.selected),
    }),
    'data-highlighted': (state: View, options: Options, props: any) =>
      flag(infoOf(state, options, selfTag(props))?.highlighted),
    'data-disabled': (state: View, options: Options, props: any) =>
      flag(infoOf(state, options, selfTag(props))?.disabled),
    'data-removable': (_: View, __: Options, props: any) => flag(selfTag(props)?.removable),
    ...(config.editing && {
      'data-editing': (state: View, options: Options, props: any) =>
        flag(infoOf(state, options, selfTag(props))?.editing),
    }),
    'data-moving': (state: View, options: Options, props: any) =>
      flag(infoOf(state, options, selfTag(props))?.moving),
    'data-drop-target': (state: View, options: Options, props: any) =>
      infoOf(state, options, selfTag(props))?.dropTarget ?? undefined,
    'data-dragging': (state: View, options: Options, props: any) =>
      flag(infoOf(state, options, selfTag(props))?.dragging),
  })
  const tagState = (state: View, options: Options, tag: TagPartTag | undefined) => {
    const info = infoOf(state, options, tag)
    if (!info || !tag) return {}
    return {
      ...(config.selection && { selected: info.selected }),
      highlighted: info.highlighted,
      disabled: info.disabled,
      removable: tag.removable,
      ...(config.editing && { editing: info.editing }),
      moving: info.moving,
      dropTarget: info.dropTarget,
      dragging: info.dragging,
    }
  }
  const tagProp = { tag: /* @__PURE__ */ opt.value<TagPartTag | undefined>({ internal: true }) }
  const partsOf = (part: { state: unknown; api: unknown }) => {
    // Reading the api builds it, and with it the runtime the parts read.
    void part.api
    return config.parts(part.state as View)!
  }
  const on: Record<string, (event: Event, part: PartContext) => void> = {}
  for (const type of [...TAG_EVENTS, ...(config.editing ? ['dblclick'] : [])]) {
    on[type] = (event, part) => config.tagEvent(part.api, type, part.el as HTMLElement, event)
  }
  const edit = config.editInput
  const tagEditInput = edit && {
    props: { key: /* @__PURE__ */ opt.value<string>({ internal: true }), ...tagProp },
    attrs: {
      type: 'text',
      'aria-label': (_: View, options: Options, props: any) =>
        props.tag ? config.editLabel!(options, props.tag) : undefined,
      ...tagAttrs(tagOfPart),
    },
    on: {
      keydown: (event: Event, part: PartContext) => edit.keydown(part.api, eventAt(event, part.el)),
      blur: (event: Event, part: PartContext) => edit.blur(part.api, eventAt(event, part.el)),
    },
    present: (state: View, options: Options, props: any) =>
      Boolean(infoOf(state, options, tagOfPart(props))?.editing),
    instant: true,
    bind: (el: Element, part: PartContext) => {
      const tag = tagOfPart(part.props as { tag?: TagPartTag })
      if (!tag) {
        warnTagPartOutsideTag(component, 'TagEditInput')
        return undefined
      }
      ;(el as HTMLInputElement).value = String(tag.value)
      return edit.attach(part.api, el as HTMLInputElement)
    },
    state: (state: View, options: Options, props: any) =>
      tagState(state, options, tagOfPart(props)),
  }
  return {
    ...(tagEditInput && { tagEditInput }),
    tag: {
      props: {
        key: /* @__PURE__ */ opt.value<string>({ internal: true }),
        value: /* @__PURE__ */ opt.value<unknown>(),
        label: /* @__PURE__ */ opt.string(),
        disabled: /* @__PURE__ */ opt.boolean({ default: defaults.disabled }),
        removable: /* @__PURE__ */ opt.boolean({ default: defaults.removable }),
      },
      attrs: {
        id: (_: View, __: Options, props: any) => `base-ui-${String(props.key)}`,
        role: 'row',
        'aria-selected': (state: View, options: Options, props: any) => {
          const info = config.info(state, options, own(props))
          return info.selectable ? String(info.selected) : undefined
        },
        'aria-disabled': (state: View, options: Options, props: any) =>
          config.info(state, options, own(props)).disabled ? 'true' : undefined,
        'aria-labelledby': (state: View, _: Options, props: any) =>
          config.parts(state)?.textId(String(props.key)),
        tabindex: (state: View, options: Options, props: any) =>
          config.rootDisabled(state, options)
            ? undefined
            : config.info(state, options, own(props)).tabStop
              ? '0'
              : '-1',
        draggable: (state: View, options: Options) =>
          config.draggable(state, options) ? 'true' : undefined,
        ...tagAttrs(own),
      },
      on,
      bind: (el: Element, part: PartContext) => partsOf(part).attachTag(el as HTMLElement, part),
      state: (state: View, options: Options, props: any) => tagState(state, options, own(props)),
    },
    tagContent: {
      props: { key: /* @__PURE__ */ opt.value<string>({ internal: true }), ...tagProp },
      attrs: { role: 'gridcell', ...tagAttrs(tagOfPart) },
      bind: (el: Element, part: PartContext) =>
        partsOf(part).attachContent(el as HTMLElement, part),
      state: (state: View, options: Options, props: any) =>
        tagState(state, options, tagOfPart(props)),
    },
    tagText: {
      props: { key: /* @__PURE__ */ opt.value<string>({ internal: true }), ...tagProp },
      attrs: {
        id: (_: View, __: Options, props: any) => `base-ui-${String(props.key)}`,
        ...tagAttrs(tagOfPart),
      },
      present: (state: View, options: Options, props: any) =>
        !infoOf(state, options, tagOfPart(props))?.editing,
      instant: true,
      bind: (el: Element, part: PartContext) => partsOf(part).attachText(el as HTMLElement, part),
      state: (state: View, options: Options, props: any) =>
        tagState(state, options, tagOfPart(props)),
    },
    tagRemove: {
      props: {
        key: /* @__PURE__ */ opt.value<string>({ internal: true }),
        ...tagProp,
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
        }),
        /** The rendered id, which joins the TagText's in the name. */
        id: /* @__PURE__ */ opt.string({ internal: true }),
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        id: (_: View, __: Options, props: any) => `base-ui-${String(props.key)}`,
        'aria-label': (_: View, options: Options, props: any) =>
          props['aria-label'] ?? (props.tag ? config.removeLabel(options) : undefined),
        'aria-labelledby': (state: View, _: Options, props: any) => {
          const textId = props.tag ? config.parts(state)?.textId(props.tag.key) : undefined
          const id = props.id ?? `base-ui-${String(props.key)}`
          return textId ? `${id} ${textId}` : undefined
        },
        // Focusable while it removes nothing: `aria-disabled` only then.
        'aria-disabled': (state: View, options: Options, props: any) =>
          infoOf(state, options, tagOfPart(props))?.canRemove ? undefined : 'true',
        'data-disabled': (state: View, options: Options, props: any) =>
          flag(!infoOf(state, options, tagOfPart(props))?.canRemove),
      },
      on: {
        mousedown: (event: Event) => event.preventDefault(),
      },
      press: (part: PartContext, event: Event) => {
        if (!tagOfPart(part.props as { tag?: TagPartTag })) return
        const { list } = partsOf(part)
        list.onRemovePress(list.findTag(part.el)?.element ?? null, part.el as HTMLElement, event)
      },
      bind: (el: Element, part: PartContext) => partsOf(part).attachRemove(el as HTMLElement, part),
      state: (state: View, options: Options, props: any) => ({
        disabled: !infoOf(state, options, tagOfPart(props))?.canRemove,
      }),
    },
  }
}

/** The `pressable` of a TagRemove: focusable while it removes nothing. */
export const tagRemovePressable = <View, Options>(config: TagSlotsConfig<View, Options>) =>
  /* @__PURE__ */ pressable({
    slot: 'tagRemove',
    disabled: (state: View, options: Options, props: { tag?: TagPartTag }) =>
      !(props.tag && config.info(state, options, props.tag).canRemove),
    native: (_: Options, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
    focusableWhenDisabled: () => true,
  })
