import {
  REASONS,
  compareItemEquality,
  createChangeEventDetails,
  defaultItemEquality,
  getTagGroupLabels,
  getTagListAnnouncement,
  isListboxItemSelected,
  isTagRemovable,
  styleToString,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  GridListMoveDetails,
  ItemEqualityComparer,
  Props,
  TagGroupLabels,
  TagGroupRemoveReason,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  PartContext,
  ResolvedOptions,
  PartTree,
} from '@hamur/ui-core/primitive/index'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { warn } from '@hamur/ui-utils/warn'
import {
  TagListController,
  TagListNameCheck,
  TagParts,
  handleTagEvent,
  tagRemovePressable,
  tagSlots,
} from './tag-list'
import { createGridListChangeDetails } from './grid-list'
import type { GridListCommitReason, GridListMoveReason } from './grid-list'
import type { TagListTagInfo, TagPartInfo, TagPartTag, TagSlotsConfig } from './tag-list'

/**
 * The DOM glue of Tag Group: Grid List's selection and moves, removal through `onRemove`, and
 * the Root taking focus (`tabindex="-1"`) when the last tag goes, on the shared
 * `TagListController`. The adapters hold the selection.
 */

export type TagGroupRemoveDetails = ChangeEventDetails<TagGroupRemoveReason>

export interface TagGroupControllerParams {
  selectable: boolean
  multiple: boolean
  disallowEmptySelection: boolean
  selectOnPress: boolean
  isItemEqualToValue: ItemEqualityComparer
  allowMove: boolean
  canMove?: ((details: GridListMoveDetails) => boolean) | undefined
  onItemMove?:
    | ((details: GridListMoveDetails, eventDetails: ChangeEventDetails<GridListMoveReason>) => void)
    | undefined
  loopFocus: boolean
  disabled: boolean
  direction: 'ltr' | 'rtl'
  labels: TagGroupLabels
  locale?: Intl.LocalesArgument | undefined
  onRemove?: ((values: unknown[], details: TagGroupRemoveDetails) => void) | undefined
  getValue(): unknown
  /** Reports a new selection; returns whether it was applied (not canceled). */
  commit(value: unknown, reason: GridListCommitReason, event: Event): boolean
  onStateChange(): void
}

export class TagGroupController {
  readonly list: TagListController
  private root: HTMLElement | null = null
  /** The empty Root holds focus after the last tag went (decision 22). */
  private rootHoldsFocus = false

  constructor(private readonly getParams: () => TagGroupControllerParams) {
    this.list = new TagListController(() => {
      const params = this.getParams()
      return {
        kind: 'tag-group',
        disabled: params.disabled,
        readOnly: false,
        selectable: params.selectable,
        multiple: params.multiple,
        disallowEmptySelection: params.disallowEmptySelection,
        selectOnPress: params.selectOnPress,
        loopFocus: params.loopFocus,
        direction: params.direction,
        allowMove: params.allowMove,
        isItemEqualToValue: params.isItemEqualToValue,
        gridLabels: params.labels,
        locale: params.locale,
        canMove: params.canMove,
        onItemMove: params.onItemMove,
        getValue: params.getValue,
        commit: params.commit,
        canRemove: Boolean(params.onRemove),
        remove: this.remove,
        getFallbackFocus: this.getFallbackFocus,
        onStateChange: params.onStateChange,
      }
    })
  }

  dispose() {
    this.list.dispose()
    this.setRootElement(null)
  }

  /** Registers the Root, which is the grid. */
  setRootElement(element: HTMLElement | null) {
    if (element === this.root) {
      return
    }
    this.root?.removeEventListener('focusout', this.handleFocusOut)
    this.root = element
    element?.addEventListener('focusout', this.handleFocusOut)
    this.list.setRootElement(element)
  }

  setStatusElement(element: HTMLElement | null) {
    this.list.setStatusElement(element)
  }

  getStatusProps(): Props {
    return this.list.getStatusProps()
  }

  /** Whether the empty Root holds focus, so it renders `tabindex="-1"`. */
  holdsFocus() {
    return this.rootHoldsFocus
  }

  getTagInfo(
    value: unknown,
    own: { disabled: boolean; selectable: boolean; removable: boolean },
    initialTabStop = false,
  ): TagListTagInfo {
    return this.list.getTagInfo(value, own, initialTabStop)
  }

  private getFallbackFocus = () => {
    const root = this.root
    if (!root) {
      return null
    }
    root.tabIndex = -1
    this.rootHoldsFocus = true
    this.getParams().onStateChange()
    return root
  }

  private handleFocusOut = (event: FocusEvent) => {
    if (this.rootHoldsFocus && event.target === this.root) {
      this.rootHoldsFocus = false
      this.root?.removeAttribute('tabindex')
      this.getParams().onStateChange()
    }
  }

  private remove = (indices: number[], reason: string, event: Event) => {
    const params = this.getParams()
    if (!params.onRemove) {
      return false
    }
    const ordered = this.list.getOrdered()
    const metas = indices.map((index) => ordered[index].getMeta())
    const details = createChangeEventDetails(reason as TagGroupRemoveReason, event)
    params.onRemove(
      metas.map((meta) => meta.value),
      details,
    )
    if (details.isCanceled) {
      return false
    }
    this.list.announce(
      getTagListAnnouncement(
        { type: 'removed', names: metas.map((meta) => this.list.getTagName(meta)) },
        params.labels,
        params.locale,
      ),
    )
    return true
  }

  /** The development warnings: a TagRemove without `onRemove`, two tags with equal values. */
  checkParts(hasRemove: boolean) {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    const params = this.getParams()
    if (hasRemove && !params.onRemove) {
      warn(
        '<TagGroup.TagRemove> is rendered but <TagGroup.Root> has no `onRemove`. The group ' +
          'shows the app’s tags and removes nothing itself; pass `onRemove` and update the tags ' +
          'in it, or leave TagRemove out.',
      )
    }
    const values = this.list.getOrdered().map((entry) => entry.getMeta().value)
    for (let index = 0; index < values.length; index += 1) {
      for (let other = index + 1; other < values.length; other += 1) {
        if (compareItemEquality(values[index], values[other], params.isItemEqualToValue)) {
          warn(
            'Two <TagGroup.Tag> elements have equal values. A tag is selected, removed and ' +
              'moved by its value; give every tag a unique `value`.',
          )
          return
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------
const tagGroupOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<unknown, typeof REASONS.pointer | typeof REASONS.keyboard>({
    controlled: true,
    reasons: [REASONS.pointer, REASONS.keyboard],
  }),
  selectable: /* @__PURE__ */ opt.boolean({ default: false }),
  multiple: /* @__PURE__ */ opt.boolean({ default: false }),
  disallowEmptySelection: /* @__PURE__ */ opt.boolean({ default: false }),
  selectOnPress: /* @__PURE__ */ opt.boolean({ default: true }),
  isItemEqualToValue: /* @__PURE__ */ opt.callback<ItemEqualityComparer>(),
  onRemove:
    /* @__PURE__ */ opt.callback<(values: unknown[], details: TagGroupRemoveDetails) => void>(),
  allowMove: /* @__PURE__ */ opt.boolean({ default: false }),
  canMove: /* @__PURE__ */ opt.callback<(details: GridListMoveDetails) => boolean>(),
  onItemMove:
    /* @__PURE__ */ opt.callback<
      (details: GridListMoveDetails, eventDetails: ChangeEventDetails<GridListMoveReason>) => void
    >(),
  loopFocus: /* @__PURE__ */ opt.boolean({ default: false }),
  disabled: /* @__PURE__ */ opt.boolean({ default: false }),
  labels: /* @__PURE__ */ opt.value<Partial<TagGroupLabels> | undefined>(),
  /** The renderer's text direction. */
  direction: /* @__PURE__ */ opt.enum(['ltr', 'rtl'], { default: 'ltr', internal: true }),
})

type TagGroupOptions = ResolvedOptions<typeof tagGroupOptions>

/** The instance's controller and tag parts; made by the api, so absent on a server. */
export interface TagGroupRuntime {
  readonly controller: TagGroupController
  readonly parts: TagParts
}

const tagGroupState = () => ({
  /** Raised each time the controller's state or the mounted parts change. */
  revision: 0,
  /** Whether the Root is bound: before it, the group is never empty (the server's markup). */
  mounted: false,
  /** The runtime once the api made it, and the first enabled tag rendered before it did. */
  box: { runtime: undefined, first: undefined } as {
    runtime: TagGroupRuntime | undefined
    first: string | undefined
  },
})

/** The state as the attributes read it. */
export interface TagGroupView {
  readonly value: unknown
  readonly revision: number
  readonly mounted: boolean
  readonly box: { runtime: TagGroupRuntime | undefined; first: string | undefined }
}

export interface TagGroupApi {
  readonly runtime: TagGroupRuntime
  attachRoot(element: HTMLElement, part: PartContext): () => void
  attachStatus(element: HTMLElement): () => void
}

const EMPTY_VALUES: readonly unknown[] = []

/** The selection: the value, or the empty one of `multiple`. */
const selectionOf = (state: TagGroupView, options: TagGroupOptions) =>
  state.value ?? (options.multiple ? EMPTY_VALUES : null)

const comparerOf = (options: TagGroupOptions) => options.isItemEqualToValue ?? defaultItemEquality

const labelCache = new WeakMap<object, TagGroupLabels>()
const DEFAULT_LABELS = /* @__PURE__ */ getTagGroupLabels(undefined)
const labelsOf = (options: TagGroupOptions) => {
  const { labels } = options
  if (!labels) return DEFAULT_LABELS
  let merged = labelCache.get(labels)
  if (!merged) labelCache.set(labels, (merged = getTagGroupLabels(labels)))
  return merged
}

/**
 * Whether the tag is the first enabled one rendered before any tag registered (the server's
 * markup and the first client render): it holds the tab stop when nothing is selected.
 */
function claim(state: TagGroupView, tag: TagPartTag, disabled: boolean) {
  const { box } = state
  if (box.first === undefined && !disabled) box.first = tag.key
  return box.first === tag.key
}

function tagInfo(state: TagGroupView, options: TagGroupOptions, tag: TagPartTag): TagPartInfo {
  void state.revision
  const own = { disabled: tag.disabled, selectable: tag.selectable, removable: tag.removable }
  const runtime = state.box.runtime
  const first = claim(state, tag, tag.disabled)
  const value = selectionOf(state, options)
  const comparer = comparerOf(options)
  if (runtime) {
    void [options.selectable, options.disabled, options.onRemove, options.allowMove]
    return { ...runtime.controller.getTagInfo(tag.value, own, first), editing: false }
  }
  const disabled = options.disabled || tag.disabled
  const selectable = options.selectable && tag.selectable
  let tabStop = false
  if (!options.disabled) {
    const head = options.multiple ? (Array.isArray(value) ? value[0] : undefined) : value
    if (options.selectable && head != null) {
      tabStop = tag.value !== undefined && compareItemEquality(head, tag.value, comparer)
    }
    const selection = options.selectable ? value : null
    const hasSelection = Array.isArray(selection) ? selection.length > 0 : selection != null
    if (!tabStop && !hasSelection) tabStop = first
  }
  return {
    selectable: selectable && !disabled,
    selected: selectable && isListboxItemSelected(value, tag.value, options.multiple, comparer),
    disabled,
    tabStop,
    highlighted: false,
    moving: false,
    dropTarget: null,
    dragging: false,
    removable: tag.removable,
    canRemove: !options.disabled && isTagRemovable(own, Boolean(options.onRemove)),
    editing: false,
  }
}

const isEmpty = (state: TagGroupView) => {
  void state.revision
  return state.mounted && state.box.runtime?.controller.list.size === 0
}

const isMoving = (state: TagGroupView) => {
  void state.revision
  return Boolean(state.box.runtime?.controller.list.isMoving())
}

const flag = (value: unknown) => (value ? '' : undefined)

const tagConfig: TagSlotsConfig<TagGroupView, TagGroupOptions> = {
  component: 'TagGroup',
  defaults: { disabled: false, removable: true, selectable: true } as const,
  info: tagInfo,
  parts: (state) => {
    void state.revision
    return state.box.runtime?.parts
  },
  rootDisabled: (_, options) => options.disabled,
  draggable: (_, options) => options.allowMove && !options.disabled,
  removeLabel: (options) => labelsOf(options).remove,
  selection: true,
  editing: false,
  tagEvent(api, type, element, event) {
    handleTagEvent((api as TagGroupApi).runtime.controller.list, type, element, event)
  },
}

const runtimes = new WeakMap<AnyInstance, TagGroupApi>()

function createApi(context: {
  readonly state: unknown
  readonly options: unknown
  readonly instance: AnyInstance
  change(key: 'value', value: unknown, init: object): boolean
  set(key: string, value: unknown): void
  own(cleanup: () => void): void
}): TagGroupApi {
  const view = () => context.state as TagGroupView
  const options = () => context.options as TagGroupOptions
  const bump = () => context.set('revision', view().revision + 1)
  let checkRoot: (() => void) | undefined
  const controller = new TagGroupController(() => {
    const current = options()
    return {
      selectable: current.selectable,
      multiple: current.multiple,
      disallowEmptySelection: current.disallowEmptySelection,
      selectOnPress: current.selectOnPress,
      isItemEqualToValue: comparerOf(current),
      allowMove: current.allowMove,
      canMove: current.canMove,
      onItemMove: current.onItemMove,
      loopFocus: current.loopFocus,
      disabled: current.disabled,
      direction: current.direction,
      labels: labelsOf(current),
      locale: undefined,
      onRemove: current.onRemove,
      getValue: () => selectionOf(view(), current),
      commit(next, reason, event) {
        const details = createGridListChangeDetails(reason, event)
        context.change('value', next, { reason: details.reason, event, shared: details })
        return !details.isCanceled
      },
      onStateChange: bump,
    }
  })
  const parts = new TagParts(controller.list, {
    component: 'TagGroup',
    defaults: { disabled: false, removable: true, selectable: true } as const,
    metaKey: (tag) => tag.value,
    bump,
    checked: () => checkRoot?.(),
  })
  const runtime: TagGroupRuntime = { controller, parts }
  view().box.runtime = runtime
  context.own(() => controller.dispose())
  return {
    runtime,
    attachRoot(element, part) {
      const nameCheck = new TagListNameCheck()
      controller.setRootElement(element)
      context.set('mounted', true)
      const check = () => {
        const props = part.props as { 'aria-label'?: string; 'aria-labelledby'?: string }
        controller.checkParts(parts.removes > 0)
        nameCheck.check(props['aria-labelledby'] ?? props['aria-label'], 'TagGroup.Root')
      }
      checkRoot = check
      check()
      const stop = part.watchProps?.(() => {
        controller.list.syncOrder()
        check()
      })
      return () => {
        stop?.()
        checkRoot = undefined
        nameCheck.dispose()
        controller.setRootElement(null)
      }
    },
    attachStatus(element) {
      controller.setStatusElement(element)
      return () => controller.setStatusElement(null)
    },
  }
}

function apiOf(context: Parameters<typeof createApi>[0]) {
  let api = runtimes.get(context.instance)
  if (!api) {
    api = createApi(context)
    runtimes.set(context.instance, api)
  }
  return api
}

const statusStyle = /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>)

/**
 * Tag Group as a primitive (01 · The primitive): the Root is the grid of the keyed `tag` slot, with
 * `tagContent`, `tagText` and `tagRemove` inside each Tag (`tagSlots`), the `empty` part shown while
 * no tag is mounted, and the `status` region after the Root. `TagGroupController` is its runtime,
 * made by the api in the browser: selection, moves, removal through `onRemove`, the keys and the
 * announcements. Before it exists (the server), a tag's state comes from the options and its own
 * props, with the first enabled tag as the tab stop while nothing is selected.
 */
/** A Tag's defaults, which the adapters' Tag parts take. */
export const tagGroupTagDefaults = { disabled: false, removable: true, selectable: true } as const

export const tagGroupPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'tag-group',
  options: tagGroupOptions,
  uses: [/* @__PURE__ */ tagRemovePressable(tagConfig)],
  state: tagGroupState,
  api: (context) => apiOf(context as never),
  slots: (slot) => {
    const shared = tagSlots(tagConfig)
    return {
      root: slot({
        props: {
          /** The Root's name, which the development check reads. */
          'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
          'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
        },
        attrs: {
          role: (state) => (isEmpty(state as never) ? 'group' : 'grid'),
          'aria-multiselectable': (state, options) =>
            !isEmpty(state as never) && options.selectable && options.multiple ? 'true' : undefined,
          'aria-disabled': (_, options) => (options.disabled ? 'true' : undefined),
          tabindex: (state) => {
            const view = state as unknown as TagGroupView
            return isEmpty(view) && view.box.runtime?.controller.holdsFocus() ? '-1' : undefined
          },
          'aria-label': (_, __, props) => props['aria-label'],
          'aria-labelledby': (_, __, props) => props['aria-labelledby'],
          'data-disabled': (_, options) => flag(options.disabled),
          'data-empty': (state) => flag(isEmpty(state as never)),
          'data-selectable': (_, options) => flag(options.selectable),
          'data-multiple': (_, options) => flag(options.multiple),
          'data-moving': (state) => flag(isMoving(state as never)),
        },
        on: {
          keydown: (event, part) =>
            (part.api as TagGroupApi).runtime.controller.list.onKeyDown(event),
        },
        bind: (el, part) => (part.api as TagGroupApi).attachRoot(el as HTMLElement, part as never),
        state: (state, options) => ({
          disabled: options.disabled,
          empty: isEmpty(state as never),
          selectable: options.selectable,
          multiple: options.multiple,
          moving: isMoving(state as never),
        }),
      }),
      tag: slot({
        ...shared.tag,
        props: {
          ...shared.tag.props,
          selectable: /* @__PURE__ */ opt.boolean({ default: true }),
          onAction: /* @__PURE__ */ opt.callback<(eventDetails: unknown) => void>(),
        },
      } as never),
      tagContent: slot(shared.tagContent as never),
      tagText: slot(shared.tagText as never),
      tagRemove: slot(shared.tagRemove as never),
      empty: slot({ present: (state) => isEmpty(state as never), instant: true }),
      status: slot({
        attrs: { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true', style: statusStyle },
        bind: (el, part) => (part.api as TagGroupApi).attachStatus(el as HTMLElement),
      }),
    }
  },
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const tagGroupTags = {
  root: 'div',
  tag: 'div',
  tagContent: 'div',
  tagText: 'span',
  tagRemove: 'button',
  empty: 'div',
  status: 'div',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const tagGroupSamples = {
  value: ['b', null],
  defaultValue: [undefined, 'a'],
}

export const tagGroupTree: PartTree = {
  component: 'TagGroup',
  root: {
    part: 'Root',
    options: true,
    bind: {
      multiple: 'multiple',
      value: { from: 'value', list: 'multiple' },
      defaultValue: { from: 'defaultValue', list: 'multiple' },
    },
    handlers: { onValueChange: 'value?', onRemove: 'onRemove' },
    children: [
      {
        part: 'Tag',
        when: '!empty',
        props: { value: 'a' },
        bind: { disabled: 'tagDisabled' },
        children: [
          {
            part: 'TagContent',
            children: [{ part: 'TagText' }, { part: 'TagRemove', children: ['×'] }],
          },
        ],
      },
      {
        part: 'Tag',
        when: '!empty',
        props: { value: 'b', disabled: false },
        children: [
          {
            part: 'TagContent',
            children: [{ part: 'TagText' }, { part: 'TagRemove', children: ['×'] }],
          },
        ],
      },
      {
        part: 'Tag',
        when: '!empty',
        props: { value: 'c', disabled: false },
        children: [
          {
            part: 'TagContent',
            children: [{ part: 'TagText' }, { part: 'TagRemove', children: ['×'] }],
          },
        ],
      },
      { part: 'Empty', children: ['No filters'] },
    ],
  },
}
