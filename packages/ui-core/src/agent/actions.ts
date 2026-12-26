import { parseColor } from '../color'
import {runTagPipeline,createTagsInputChangeDetails} from '../tags-input'
import { isValidDate, isValidMonth, isValidYear } from '../date'
import { isValidTime, isValidDateTime } from '../dateField'
import { durationToMilliseconds } from '../duration'
import { createChangeEventDetails, REASONS } from '../events'
import { getRepeaterKey } from '../repeater'
import { catalogs } from './collection'
import type { PageReader } from './bridge'
import type { AnyInstance, BoundPart, JsonSchema } from '../primitive'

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
export function readKey(instance:AnyInstance,key:string){
 const state=instance.state as Record<string,any>
 const options=instance.options as Record<string,any>
 if(key==='open')return state.open??options.open
 if(key==='value'&&instance.primitive.name==='mention-input')return options.value??state.ownValue
 return state[key]
}
export function applicable(target: Target, action: Action, reader: PageReader) {
  const kind = target.instance.primitive.name
  if (kind === 'masked-input' && reader.marks(target.main).confirm === undefined) return false
  if (kind === 'phone-input' && reader.marks(target.main).confirm === undefined) return false
  if (nativeText.has(kind) && action.key === 'value') return !!reader.control(target.main)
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
  const requested = key ? args[key] : undefined
  const keyed = ['value', 'expanded', 'selection', 'dismissed'].includes(key ?? '')
    ? catalog(target, reader)
    : undefined
  let next = requested
  const selected =
    keyed && requested != null ? (Array.isArray(requested) ? requested : [requested]) : []
  if (keyed) {
    const mode = options.selectionMode
    if ((mode === 'none'||options.selectable===false) && key === 'value') return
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
  const before = key ? readKey(instance,key) : undefined
  const details = createChangeEventDetails(REASONS.none, undefined, main.el)
  const control = key === 'value' && nativeText.has(kind) ? reader.control(main) : undefined
  if (
    [
      'slider',
      'number-field',
      'rating',
      'image-compare',
      'angle-slider',
      'currency-input',
    ].includes(kind) &&
    next !== null
  ) {
    const values = Array.isArray(next) ? next : [Number(next)]
    const min = options.min ?? (kind === 'rating' ? 0 : -Infinity)
    const max = options.max ?? Infinity
    const step = Number(options.step ?? 0)
    if (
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
  if (kind === 'image-cropper' && (next.width <= 0 || next.height <= 0 || next.x < 0 || next.y < 0))
    return
  if (
    kind === 'splitter' &&
    (!before ||
      Object.keys(next).length !== Object.keys(before).length ||
      Object.keys(next).some((k) => !Object.hasOwn(before, k) || next[k] < 0))
  )
    return
  if (key === 'snapPoint' && !options.snapPoints?.includes(next)) return
  if (key === 'width' && (next <= 0 || next < options.minWidth || next > options.maxWidth)) return
  if (
    kind.startsWith('color-') &&
    key === 'value' &&
    next !== null &&
    !parseColor(next)
  )
    return
  const temporal =
    /^(date|week|year|month|duration|time)(-time)?(-range)?-(field|picker|calendar)$/.test(kind) ||
    ['range-calendar', 'calendar', 'calendar-heatmap', 'availability-grid', 'scheduler'].includes(
      kind,
    )
  if (temporal) {
    if (
      key === 'view' &&
      ((kind.startsWith('month') && next === 'day') ||
        (options.views && !options.views.includes(next)))
    )
      return
    if (key === 'date' && !isValidDate(next)) return
    if (key === 'value') {
      if (options.selectionMode === 'none' || (next === null && options.required)) return
      const range =
        kind.includes('range') || kind === 'scheduler' || options.selectionMode === 'range'
      const valid = kind.startsWith('month')
        ? isValidMonth
        : kind.startsWith('year')
          ? isValidYear
          : kind.startsWith('date-time')
            ? isValidDateTime
            : kind.startsWith('time')
              ? isValidTime
              : kind.startsWith('duration')
                ? (v: string) => durationToMilliseconds(v) !== null
                : kind === 'scheduler'
                  ? (v: string) => isValidDate(v) || isValidDateTime(v)
                  : isValidDate
      const accepts = (v: string) =>
        valid(v) &&
        !(
          v < options.min ||
          v > options.max ||
          options.isDateDisabled?.(v) ||
          options.isDateUnavailable?.(v)
        )
      if (kind === 'availability-grid') {
        if (
          next.some(
            (v: any) =>
              !(isValidDate(v.day) || (Number.isInteger(v.day) && v.day >= 0 && v.day <= 6)) ||
              !isValidTime(v.start) ||
              !isValidTime(v.end) ||
              v.start >= v.end,
          )
        )
          return
      } else if (options.multiple) {
        if (!Array.isArray(next) || !next.every(accepts) || new Set(next).size !== next.length)
          return
      } else if (
        next !== null &&
        (range
          ? !(
              accepts(next.start) &&
              accepts(next.end) &&
              next.start <= next.end &&
              next.start.length === next.end.length &&
              (kind !== 'scheduler' || next.start !== next.end)
            )
          : !accepts(next))
      )
        return
    }
  }
  if (kind === 'pagination') {
    const pages = options.totalPages ?? Math.ceil(options.itemCount / state.pageSize)
    if (next < 1 || (key === 'value' && next > pages)) return
  }
  if (
    key === 'sort' &&
    next &&
    !parts.some((p) => (p.props as any).column === next.column && !reader.held(p))
  )
    return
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
    if(key&&same(before,next))return true
    if (action.name === 'scrollToIndex') return api.controller.scrollToIndex(args.index)
    if (kind==='repeater'&&action.name==='move')return api.controller.move(getRepeaterKey(moving,options.getItemKey),args.to)
    if (action.name === 'move')
      return args.action ? api.controller.move(args.action) : api.controller.move(moving, args.to)
    if (['add', 'undo'].includes(action.name) && kind === 'repeater')
      return api.controller[action.name]()
    if (key === 'selection') return api.setSelection(next, REASONS.none, details.event)
    if(kind==='tree-select'&&key==='inputValue')return api.setInputValue(next,details.event,REASONS.inputChange)
    if(kind==='phone-input'&&key==='country')return api.rootController.setSelectedValue(next,details)
    if (key === 'inputValue' && api.setInputValue) return api.setInputValue(next, details)
    if (kind === 'combobox' && key !== 'open')
      return key === 'inputValue'
        ? api.rootController.setInputValue(next, details)
        : api.rootController.setSelectedValue(next, details)
    if(kind==='tags-input'){
      const controller=api.runtime.controller
      const params=controller.getParams()
      if(key==='inputValue')return params.setInputValue(next,details)
      const result=runTagPipeline({...params,value:[],segments:next})
      if(!same(result.value,next))return false
      return controller.change(next,createTagsInputChangeDetails(REASONS.imperativeAction,details.event,{added:next.filter((tag:string)=>!before.includes(tag)),removed:before.filter((tag:string)=>!next.includes(tag))}))
    }
    if (key === 'value') {
      if(kind==='tag-group')return api.runtime.controller.getParams().commit(next,REASONS.none,details.event)
      if(kind==='list-detail')return api.press(next,main.el,details.event)
      if(kind==='select'){
       const result=api['~change']('value',next,details)
       if(result&&!options.multiple&&state.open)api.setOpen(false,details)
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
    if(action.name==='validate'){
      if(kind==='field')return api.validate()
      const fields=api.context(state,options).formRef.current.fields as Map<string,import('../field').FormField>
      const selected=Array.from(fields.values()).filter(field=>args.fieldName===undefined||field.name===args.fieldName)
      if(!selected.length||selected.some(field=>!field.controlRef.current||!reader.available?.(field.controlRef.current)))return false
      return Promise.all(selected.map(field=>field.validate()))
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
    if (['slider', 'angle-slider', 'image-compare'].includes(kind)) {
      const applied = api['~change']('value', next, {
        reason: REASONS.inputChange,
        event: details.event,
        details: { activeThumbIndex: 0 },
      })
      if (applied) options.onValueCommitted?.(next, details)
      return applied
    }
    if (key === 'snapPoint') return api.setActiveSnapPoint(next, details)
    if (kind === 'spotlight' && key === 'value') return api.changeQuery(next, details)
    if (kind === 'autocomplete' && key === 'value')
      return api.rootController.setInputValue(next, details)
    if (kind === 'color-picker' && key === 'value')
      return api.setRaw(next, REASONS.none, details.event)
    if (kind === 'color-swatch-picker') return api.select(next, REASONS.none, details.event)
    if (temporal && key !== 'open') {
      if (kind === 'week-picker') return api.pick(next, details)
      if (kind.endsWith('-picker')) return api[action.name](next, details)
      const params = api.controller.getParams()
      if (kind === 'scheduler') return params[action.name](next, details)
      if (kind.endsWith('-field')) return params.commit(next, details)
      if (kind === 'availability-grid') return params.setValue(next, REASONS.none, details.event)
      return key === 'view'
        ? params.setView(next, REASONS.none, details.event)
        : params.commit(next, REASONS.none, details.event)
    }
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
    if (kind === 'carousel' && key === 'value') return api.controller.scrollTo(next)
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
      const trigger = parts.find((p) => p.slot === 'trigger') ?? main
      const owner = api.setOpen ? api : options.popover??api.store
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
    next: requested,
    execute,
    valid: () =>
      (!moveKey||moving!==undefined&&catalog(target,reader)?.byKey.get(moveKey)===moving)&&
      (!keyed ||
        selected.every((k) => catalog(target, reader)?.byKey.get(k) === keyed.byKey.get(k))) &&
      (!key ||
        (same(readKey(instance,key), before) &&
          (!control ||
            (reader.control(main)?.element === control.element &&
              reader.control(main)?.value === control.value)))),
    accepted: () =>
      !key || (same(readKey(instance,key), next) && (!control || ['masked-input','phone-input'].includes(kind)|| reader.control(main)?.value === next)),
  }
}
