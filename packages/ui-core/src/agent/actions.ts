import { validateSplitterLayout } from '../splitter'
import {
  canonicalizeDecimal,
  compareDecimal,
  createCurrencyInputChangeDetails,
  fitCurrencyInputValue,
  formatCurrencyInput,
  readCurrencyInputBound,
} from '../currency-input'
import { parseColor } from '../color'
import { runTagPipeline, createTagsInputChangeDetails } from '../tags-input'
import { temporal, acceptsTemporal, commitTemporal } from './temporal'
import { createChangeEventDetails, REASONS } from '../events'
import { getRepeaterKey } from '../repeater'
import { realm } from '../primitive'
import { catalogs } from './collection'
import type { PageReader } from './bridge'
import type { AnyInstance, BoundPart, JsonSchema } from '../primitive'
import type { TreeNode } from '../tree'

export type Schema = JsonSchema & {
  anyOf?: readonly Schema[]
  additionalProperties?: boolean | Schema
  maxLength?: number
  maxItems?: number
  pattern?: string
}
export interface Action {
  name: string
  key?: string
  params: Record<string, Schema>
  optional?: string[]
}
export interface Policy {
  actions: Action[]
  press: readonly string[]
  reason?: string
  person?: string
}
export const set = (key: string, type: Schema): Action => ({
  name: 'set' + key[0].toUpperCase() + key.slice(1),
  key,
  params: { [key]: type },
})
export const command = (
  name: string,
  params: Record<string, Schema> = {},
  optional?: string[],
): Action => ({ name, params, optional })
export const allow = (...actions: Action[]): Policy => ({ actions, press: [] })
export const bool: Schema = { type: 'boolean' }
export const open = set('open', bool)
export const text: Schema = { type: 'string', maxLength: 200 }
export const number: Schema = { type: 'number' }
export const integer: Schema = { type: 'integer' }
export const array = (items: Schema): Schema => ({ type: 'array', items, maxItems: 100 })
export const one = (...anyOf: Schema[]): Schema => ({ anyOf })
export const nullable = (schema: Schema) => one(schema, { type: 'null' })
export const record = (properties: Record<string, Schema>): Schema => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})
export const choice = (...values: string[]): Schema => ({ type: 'string', enum: values })
export const value = (schema: Schema) => set('value', schema)
export const same = (a: unknown, b: unknown): boolean =>
  Object.is(a, b) ||
  (Array.isArray(a) &&
    Array.isArray(b) &&
    a.length === b.length &&
    a.every((v, i) => same(v, b[i]))) ||
  !!(
    a &&
    b &&
    typeof a === 'object' &&
    typeof b === 'object' &&
    !Array.isArray(a) &&
    !Array.isArray(b) &&
    Object.keys(a).length === Object.keys(b).length &&
    Object.entries(a).every(([k, v]) => Object.hasOwn(b, k) && same(v, (b as any)[k]))
  )
export type Target = { instance: AnyInstance; main: BoundPart; parts: BoundPart[] }

const nativeText = new Set([
  'input',
  'textarea-autosize',
  'inline-completion-input',
  'prompt-input-input',
  'search-field',
  'masked-input',
  'mention-input',
  'phone-input',
])
export function readKey(instance: AnyInstance, key: string) {
  const state = instance.state as Record<string, any>
  const options = instance.options as Record<string, any>
  if (instance.primitive.name === 'sidebar' && key === 'open' && state.drawer)
    return options.drawerOpen ?? state.drawerOpenState
  if (instance.primitive.name === 'image-cropper' && key === 'value')
    return (instance.api as any).controller.getSnapshot().model.value
  if (key === 'open') return state.open ?? options.open
  if (key === 'value' && instance.primitive.name === 'mention-input')
    return options.value ?? state.ownValue
  return state[key]
}
function popupTrigger(target: Target, reader: PageReader) {
  const trigger = (target.instance.state as any).runtime?.trigger
  if (!trigger) return
  for (const part of realm.parts.keys()) {
    if (
      part.el !== trigger ||
      part.instance.primitive.name !== 'popover' ||
      part.slot !== 'trigger'
    )
      continue
    const marks = reader.marks(part)
    if (
      !marks.hidden &&
      !marks.secret &&
      marks.confirm === reader.marks(target.main).confirm &&
      reader.visible(part) &&
      !reader.held(part)
    )
      return part
  }
}
export function applicable(target: Target, action: Action, reader: PageReader) {
  const kind = target.instance.primitive.name
  if (kind === 'carousel' && action.key === 'playing')
    return !!(target.instance.options as any).autoplay
  if (kind === 'color-picker' && action.key === 'open') return !!popupTrigger(target, reader)
  if (kind === 'masked-input' && reader.marks(target.main).confirm === undefined) return false
  if (kind === 'phone-input' && reader.marks(target.main).confirm === undefined) return false
  if (nativeText.has(kind) && action.key === 'value') return !!reader.control?.(target.main)
  return true
}

export function prepare(
  target: Target,
  action: Action,
  args: Record<string, any>,
  reader: PageReader,
  catalog: ReturnType<typeof catalogs>,
) {
  const { instance, main, parts } = target
  const kind = instance.primitive.name
  const state = instance.state as Record<string, any>
  const options = instance.options as Record<string, any>
  const key = action.key
  const popup = kind === 'color-picker' && key === 'open' ? popupTrigger(target, reader) : undefined
  const requested = key ? args[key] : undefined
  const keyed = ['value', 'expanded', 'selection', 'dismissed'].includes(key ?? '')
    ? catalog(target, reader)
    : undefined
  let next = requested
  const selected =
    keyed && requested != null ? (Array.isArray(requested) ? requested : [requested]) : []
  if (keyed) {
    const mode = options.selectionMode
    if ((mode === 'none' || options.selectable === false) && key === 'value') return
    const many =
      key === 'expanded' ||
      key === 'selection' ||
      key === 'dismissed' ||
      ['accordion', 'checkbox-group', 'toggle-group'].includes(kind) ||
      options.multiple ||
      mode === 'multiple' ||
      Array.isArray(state[key!])
    if (
      Boolean(many) !== Array.isArray(requested) ||
      new Set(selected).size !== selected.length ||
      selected.some((k) => !keyed.byKey.has(k))
    )
      return
    if (!options.multiple && ['accordion', 'toggle-group'].includes(kind) && selected.length > 1)
      return
    if ((options.required || options.disallowEmptySelection) && !selected.length) return
    const current = readKey(instance, key!)
    if (Array.isArray(current) && current.some((item) => !keyed.ids.has(item)))
      return 'A person must change this selection because it contains an unavailable choice.'
    next = many
      ? selected.map((k) => keyed.byKey.get(k))
      : requested === null
        ? null
        : keyed.byKey.get(requested)
  }
  const moveKey = args.item ?? args.key
  const moving = moveKey ? catalog(target, reader)?.byKey.get(moveKey) : undefined
  if (
    action.name === 'move' &&
    moveKey &&
    (moving === undefined || args.to < 0 || args.to >= catalog(target, reader)!.choices.length)
  )
    return
  if (
    action.name === 'scrollToIndex' &&
    (args.index < 0 || args.index >= (options.items?.length ?? 0))
  )
    return
  const before = key ? readKey(instance, key) : undefined
  let load: ((signal: AbortSignal) => Promise<string | undefined>) | undefined
  if (key === 'expanded' && ['tree', 'tree-select', 'treegrid'].includes(kind)) {
    const { controller } = instance.api as any
    const { model } = controller.getSnapshot()
    const { loader } = controller
    const pending: TreeNode[] = []
    for (const item of next) {
      const node = model.find(item)
      if (!node || node.disabled || node.children === undefined) return
      if (before?.includes(item)) continue
      if (loader.isLoading(item)) return 'Wait for the folder to finish loading.'
      if (kind === 'treegrid' ? loader.canLoad(node) : controller.needsLoad(node))
        pending.push(node)
    }
    if (pending.length) {
      const abort = () => pending.forEach((node) => loader.abort(node.value))
      load = async (signal) => {
        signal.addEventListener('abort', abort, { once: true })
        try {
          const counts = await Promise.all(pending.map((node) => loader.load(node)))
          if (counts.includes(null))
            return 'The folder could not be loaded. Try again or ask a person.'
          if (counts.includes(0)) return 'A folder is empty, so nothing was expanded.'
        } finally {
          signal.removeEventListener('abort', abort)
        }
      }
    }
  }
  const details = createChangeEventDetails(REASONS.none, undefined, main.el)
  const control = key === 'value' && nativeText.has(kind) ? reader.control?.(main) : undefined
  if (
    ['slider', 'number-field', 'rating', 'image-compare', 'angle-slider'].includes(kind) &&
    next !== null
  ) {
    const values = Array.isArray(next) ? next : [Number(next)]
    const min = options.min ?? (kind === 'rating' ? 0 : -Infinity)
    const max = options.max ?? Infinity
    const step = Number(options.step ?? 0)
    if (
      Array.isArray(next) !== Array.isArray(before) ||
      values.length !== (Array.isArray(before) ? before.length : 1) ||
      values.some(
        (v, i) =>
          !Number.isFinite(v) ||
          v < min ||
          v > max ||
          (i > 0 && v < values[i - 1] + step * (options.minStepsBetweenValues ?? 0)) ||
          (step > 0 &&
            Math.abs(
              (v - (options.min ?? 0)) / step - Math.round((v - (options.min ?? 0)) / step),
            ) > 1e-7),
      )
    )
      return
  }
  if (kind === 'currency-input' && next !== null) {
    next = canonicalizeDecimal(next)
    const min = readCurrencyInputBound(options.min)
    const max = readCurrencyInputBound(options.max)
    if (
      next === null ||
      fitCurrencyInputValue(next, (instance.api as any).model().config) !== next ||
      (min !== null && compareDecimal(next, min) < 0) ||
      (max !== null && compareDecimal(next, max) > 0)
    )
      return
  }
  if (kind === 'image-cropper' && (next.width <= 0 || next.height <= 0 || next.x < 0 || next.y < 0))
    return
  if (
    kind === 'splitter' &&
    (!before ||
      Object.keys(next).length !== Object.keys(before).length ||
      Object.keys(next).some((k) => !Object.hasOwn(before, k) || next[k] < 0))
  )
    return
  const splitter = kind === 'splitter' ? (instance.api as any).runtime.controller : undefined
  const sizes = splitter?.getParams().panels.map((panel: { key: string }) => next[panel.key])
  if (
    splitter &&
    (!sizes.length || !same(sizes, validateSplitterLayout(sizes, splitter.getConstraints())))
  )
    return
  if (key === 'snapPoint' && !options.snapPoints?.includes(next)) return
  if (key === 'width' && (next <= 0 || next < options.minWidth || next > options.maxWidth)) return
  if (kind.startsWith('color-') && key === 'value' && next !== null && !parseColor(next)) return
  if (temporal(kind)) {
    const accepted = acceptsTemporal(kind, options, key!, next)
    if (accepted !== true) return typeof accepted === 'string' ? accepted : undefined
  }
  if (kind === 'pagination') {
    const pages = options.totalPages ?? Math.ceil(options.itemCount / state.pageSize)
    if (next < 1 || (key === 'value' && next > pages)) return
  }
  if (key === 'sort' && next) {
    const columns = parts
      .filter(
        (p) =>
          p.slot === 'sortTrigger' &&
          !reader.held(p) &&
          reader.marks(p).confirm === reader.marks(main).confirm,
      )
      .map((p) => (p.props as any).header?.column)
      .filter((column): column is string => typeof column === 'string')
    if (!columns.includes(next.column))
      return columns.length
        ? 'Choose a sortable column: ' + columns.join(', ')
        : 'No column can be sorted now.'
  }
  if (
    kind === 'json-tree-view' &&
    next.some((path: string) => !parts.some((p) => (p.props as any).value === path))
  )
    return
  if (kind === 'media-player' && args.time < 0) return
  if (key === 'zoom' && (next <= 0 || next < options.minZoom || next > options.maxZoom)) return
  if (
    key === 'value' &&
    ['stories', 'lightbox', 'carousel'].includes(kind) &&
    (next < 0 || next >= (options.count ?? options.items?.length ?? state.pageCount))
  )
    return
  if (key === 'branch' && (next < 0 || next >= options.branchCount)) return
  if (key === 'path' && new Set(next).size !== next.length) return
  if (
    action.name === 'insertTrigger' &&
    !options.triggers?.some((t: any) => (t.char ?? t) === args.trigger) &&
    args.trigger !== '@'
  )
    return
  const execute = () => {
    const api = instance.api as Record<string, any>
    if (key && same(before, next)) return true
    if (action.name === 'scrollToIndex') return api.controller.scrollToIndex(args.index)
    if (kind === 'repeater' && action.name === 'move')
      return api.controller.move(getRepeaterKey(moving, options.getItemKey), args.to)
    if (action.name === 'move')
      return args.action ? api.controller.move(args.action) : api.controller.move(moving, args.to)
    if (['add', 'undo'].includes(action.name) && kind === 'repeater')
      return api.controller[action.name]()
    if (key === 'selection') return api.setSelection(next, REASONS.none, details.event)
    if (kind === 'sidebar') {
      if (key === 'width') return api.actions.setWidth(next)
      return next ? api.actions.open() : api.actions.close()
    }
    if (kind === 'image-cropper') return api.controller.actions.setValue(next)
    if (splitter) return splitter.apply(sizes, REASONS.imperativeAction, { commit: true })
    if (kind === 'currency-input') {
      const formatted = formatCurrencyInput(next, options as any)
      return state.runtime.handlers.request(
        next,
        createCurrencyInputChangeDetails(REASONS.inputChange, details.event, formatted),
      )
    }
    if (kind === 'cascader' && key === 'value') {
      const params = api.controller.getParams()
      const chosen = Array.isArray(next) ? next : next == null ? [] : [next]
      if (chosen.some((v) => !api.controller.isValueSelectable(v, api.controller.getModel())))
        return false
      return params.commit(next, REASONS.itemPress, details.event, { item: next })
    }
    if ((kind === 'tree-select' || kind === 'cascader') && key === 'inputValue')
      return api.setInputValue(next, details.event, REASONS.inputChange)
    if (kind === 'phone-input' && key === 'country')
      return api.rootController.setSelectedValue(next, details)
    if (key === 'inputValue' && api.setInputValue) return api.setInputValue(next, details)
    if (kind === 'combobox' && key !== 'open')
      return key === 'inputValue'
        ? api.rootController.setInputValue(next, details)
        : api.rootController.setSelectedValue(next, details)
    if (kind === 'tags-input') {
      const controller = api.runtime.controller
      const params = controller.getParams()
      if (key === 'inputValue') return params.setInputValue(next, details)
      const result = runTagPipeline({ ...params, value: [], segments: next })
      if (!same(result.value, next)) return false
      return controller.change(
        next,
        createTagsInputChangeDetails(REASONS.imperativeAction, details.event, {
          added: next.filter((tag: string) => !before.includes(tag)),
          removed: before.filter((tag: string) => !next.includes(tag)),
        }),
      )
    }
    if (key === 'value') {
      if (kind === 'tag-group')
        return api.runtime.controller.getParams().commit(next, REASONS.none, details.event)
      if (kind === 'list-detail') return api.press(next, main.el, details.event)
      if (kind === 'select') {
        const result = api['~change']('value', next, details)
        if (result && !options.multiple && state.open) api.setOpen(false, details)
        return result
      }
      if (kind === 'stepper')
        return api.controller.move(next, REASONS.triggerPress, details.event, main.el)
      if (kind === 'tabs') return api.select(next, details.event, details)
      if (kind === 'listbox') return api.setValue(next, REASONS.none, details.event)
      if (
        [
          'radio-group',
          'segment-group',
          'checkbox-group',
          'tree',
          'tree-select',
          'navigation-menu',
        ].includes(kind)
      )
        return api.setValue(next, details)
      if (['grid-list', 'data-table', 'treegrid'].includes(kind))
        return api.controller.getParams().commit(next, REASONS.none, details.event)
    }
    if (control) return control.write(next)
    if (action.name === 'validate') {
      if (kind === 'field') return api.validateAsync()
      const fields = api.context(state, options).formRef.current.fields as Map<
        string,
        import('../field').FormField
      >
      const matching = Array.from(fields.values()).filter(
        (field) => args.fieldName === undefined || field.name === args.fieldName,
      )
      if (
        !matching.length ||
        matching.some((field) => {
          const el = field.controlRef.current
          return (
            !el ||
            !reader.available?.(el) ||
            reader.marks({ ...main, el }).confirm !== reader.marks(main).confirm
          )
        })
      )
        return false
      return Promise.all(matching.map((field) => field.validate()))
    }
    if (kind === 'editable')
      return key ? api.change(key, next, details) : api.controller[action.name](details.event)
    if (kind === 'search-highlight' && key === 'query') return api.changeQuery(next, details)
    if (kind === 'rating') return api.commit(next, details)
    if (kind === 'number-field') {
      api.hiddenInputChange(details.event, { valueAsNumber: next ?? NaN })
      api.syncText()
      return
    }
    if (kind === 'angle-slider' || kind === 'image-compare')
      return api.changeInput(next, REASONS.inputChange, details.event)
    if (kind === 'slider') {
      const index = Array.isArray(next) ? next.findIndex((v, i) => v !== before[i]) : 0
      const applied = api.setValue(next, REASONS.inputChange, details.event, index)
      api.fieldScope()?.setTouched(true)
      if (applied) api.commit(next, REASONS.inputChange, details.event)
      return applied
    }
    if (key === 'snapPoint') return api.setActiveSnapPoint(next, details)
    if (kind === 'spotlight' && key === 'value') return api.changeQuery(next, details)
    if (kind === 'autocomplete' && key === 'value')
      return api.rootController.setInputValue(next, details)
    if (kind === 'color-picker' && key === 'value')
      return api.setRaw(next, REASONS.none, details.event)
    if (kind === 'color-swatch-picker') return api.select(next, REASONS.none, details.event)
    if (temporal(kind) && key !== 'open')
      return commitTemporal(kind, api, action.name, next, details)
    if (kind === 'pagination')
      return key === 'pageSize'
        ? api.changePageSize(next, details.event)
        : api.commit(next, REASONS.none, details.event)
    if (key === 'sort') return api.controller.getParams().commitSort(next, details.event)
    if (key === 'expanded')
      return api.controller.getParams().commitExpanded(next, REASONS.none, details.event, {})
    if (kind === 'media-player') {
      const reason = REASONS.imperativeAction
      if (action.name === 'seek') return api.controller.seekTo(args.time, reason)
      return api.controller[action.name](reason, details.event)
    }
    if (kind === 'lightbox') {
      if (key === 'value') return api.actions.goTo(next)
      if (key === 'open') return next ? api.actions.open() : api.actions.close()
      if (key === 'zoom') return api.actions.zoomTo(next)
      return next ? api.actions.play() : api.actions.stop()
    }
    if (kind === 'carousel')
      return key === 'value'
        ? api.controller.scrollTo(next)
        : api.dispatchRotation({ type: next ? 'play' : 'stop' }, details.event)
    if (kind === 'marquee')
      return next ? api.controller.actions.play() : api.controller.actions.pause()
    if (kind === 'stories' && key !== 'value')
      return (
        next === before ||
        api[action.name === 'setMuted' ? 'toggleMuted' : 'togglePlaying'](details.event)
      )
    if (kind === 'animated-image') return before === next || api.press(details.event, main.el)
    if (kind === 'zoomable-view')
      return key === 'zoom' ? api.actions.zoomTo(next) : api.actions.panBy(args.x, args.y)
    if (kind === 'tour') return api.tourActions[action.name](args.stepId)
    if (kind === 'timer') return api.controller.actions[action.name](args.amount)
    if (kind === 'swipe-actions')
      return next === null ? api.actions.close() : api.actions.open(next)
    if (kind === 'alphabet-index') {
      const part = parts.find(
        (p) => p.slot === 'item' && (p.props as any).value === args.value && !reader.held(p),
      )
      if (!part) return false
      return api.pressItem(details.event, part.el, part.props)
    }
    if (kind === 'token-field' || (kind === 'mention-input' && !key))
      return api.editActions[action.name](args.text ?? args.trigger)
    if (kind === 'emoji-picker') {
      if (key === 'skinTone') return api.controller.setTone(next, REASONS.none, details.event)
      if (key === 'search') return api.controller.setSearch(next, REASONS.none, details.event)
    }
    if (key === 'branch' && Math.abs(next - before) === 1)
      return api.step(next - before, details.event, main.el)
    if (key === 'pressed') return before === next || api.toggle(details.event)
    if (key === 'open') {
      const trigger = popup ?? parts.find((p) => p.slot === 'trigger') ?? main
      const owner = popup
        ? (popup.instance.api as any)
        : api.setOpen
          ? api
          : (options.popover ?? api.store)
      if (!owner) return false
      return owner.setOpen(next, createChangeEventDetails(REASONS.none, undefined, trigger.el))
    }
    if (key && instance.primitive.options[key]?.controlled)
      return api['~change'](key, next, details)
    return false
  }
  return {
    key,
    before,
    next: keyed ? requested : next,
    load,
    execute,
    valid: (current: Target): boolean => {
      if (
        !applicable(current, action, reader) ||
        (popup && popupTrigger(current, reader) !== popup)
      )
        return false
      if (key && !same(readKey(instance, key), before)) return false
      if (control) {
        const live = reader.control?.(current.main)
        if (live?.element !== control.element || live?.value !== control.value) return false
      }
      if (keyed || moveKey) {
        const choices = catalog(current, reader)
        if (moveKey && (moving === undefined || choices?.byKey.get(moveKey) !== moving))
          return false
        if (selected.some((k) => choices?.byKey.get(k) !== keyed?.byKey.get(k))) return false
      }
      const prepared = prepare(current, action, args, reader, catalog)
      return !!prepared && typeof prepared !== 'string'
    },
    accepted: () =>
      !key ||
      (same(readKey(instance, key), next) &&
        (!control ||
          ['masked-input', 'phone-input'].includes(kind) ||
          reader.control?.(main)?.value === next)),
  }
}
