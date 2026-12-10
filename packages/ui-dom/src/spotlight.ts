import type { PartTree } from '@hamur/ui-core/primitive/index'
import {
  REASONS,
  createChangeEventDetails,
  getSpotlightCloseWarning,
  getSpotlightInputNameWarning,
  getSpotlightListStatusWarning,
  getSpotlightNameWarning,
} from '@hamur/ui-core'
import { awakeApi, definePrimitive, opt } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, Context } from '@hamur/ui-core/primitive/index'
import { createLogOnce } from '@hamur/ui-utils/createLogOnce'
import { closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { autocompletePrimitive, autocompleteTags } from './autocomplete'
import { DialogHandle, dialogPrimitive, dialogTags } from './dialog'
import type { DialogRuntime } from './dialog'
import { registerHotkey } from './hotkeys'
import type { ComboboxRuntime } from './popups/comboboxRuntime'
import type { PopupPart } from './popups/popupRuntime'

type Props = Record<string, any>
type Slot = Record<string, any>
type Cleanup = (() => void) | void | undefined

const warnOnce = createLogOnce('warn')
const dialog = dialogPrimitive.definition
const autocomplete = autocompletePrimitive.definition
/** The Autocomplete options the Root takes and gives the command instance (API row 4). */
const COMMAND_KEYS = [
  'items',
  'filteredItems',
  'filter',
  'limit',
  'locale',
  'itemToStringValue',
  'onItemHighlighted',
  'highlightItemOnHover',
  'loopFocus',
  'virtualized',
] as const

/** What the command instance always has (API row 14): an inline list that is always open. */
const FORCED = {
  inline: true,
  open: true,
  autoHighlight: 'always',
  keepHighlight: true,
  mode: 'list',
} as const

const pick = (record: Props, names: readonly string[]) =>
  Object.fromEntries(names.filter((name) => name in record).map((name) => [name, record[name]]))

const spotlightOptions = {
  ...dialog.options,
  ...pick(autocomplete.options as Props, [...COMMAND_KEYS, 'value']),
  hotkey: /* @__PURE__ */ opt.string(),
}

const commandOptions = {
  ...autocomplete.options,
  /** The Spotlight Root's instance, which the renderer gives the command instance it makes. */
  spotlight: /* @__PURE__ */ opt.value<AnyInstance | undefined>({ internal: true }),
}

interface Extras {
  context: Context<any, any>
  triggers: Set<Element>
  closes: Set<Element>
  titles: number
  input: HTMLElement | null
  lists: Set<Element>
  regions: Set<Element>
  items: WeakMap<Element, PopupPart>
  hotkeys: Array<() => void>
  warned: Set<string>
}

const made = new WeakMap<DialogRuntime, SpotlightRuntime>()

/** Writes the query the Root holds, through its `onValueChange`. */
const change = (context: Context<any, any>, value: string, init: Props) =>
  (context.change as (key: string, value: string, init: Props) => boolean)('value', value, init)

function createSpotlightRuntime(runtime: DialogRuntime, extras: Extras) {
  const { store } = runtime
  const { context } = extras
  const isOpen = () => store.select('open') as boolean
  const options = () => context.options as Props

  function releaseHotkeys() {
    for (const release of extras.hotkeys.splice(0)) release()
  }

  /** Row 25: one registration per Trigger (or one without), one more while open. */
  function syncHotkeys() {
    releaseHotkeys()
    const hotkey = options().hotkey as string | undefined
    if (!hotkey || !(context.state as Props).hydrated || context.instance.destroyed) return
    const toggle = (event: KeyboardEvent) =>
      store.setOpen(!isOpen(), createChangeEventDetails(REASONS.keyboard, event))
    const triggers = Array.from(extras.triggers).filter((element) => element.isConnected)
    for (const control of triggers) extras.hotkeys.push(registerHotkey(hotkey, toggle, { control }))
    if (triggers.length === 0 || isOpen()) extras.hotkeys.push(registerHotkey(hotkey, toggle))
  }

  /** Row 30: the query is empty each time the palette opens. */
  function clearQuery() {
    const query = (context.state as Props).value
    if (query === '' || query == null) return
    change(context, '', { reason: REASONS.none })
  }

  function warn(key: string, text: string) {
    if (extras.warned.has(key)) return
    extras.warned.add(key)
    warnOnce(text)
  }

  /** Row 10, a microtask after the palette opens, once per root. */
  function check() {
    if (process.env.NODE_ENV === 'production') return
    const popup = store.state.popupElement as HTMLElement | null
    if (!isOpen() || !popup?.isConnected) return
    const named =
      extras.titles > 0 || popup.hasAttribute('aria-label') || popup.hasAttribute('aria-labelledby')
    if (!named) warn('name', getSpotlightNameWarning())
    const input = extras.input as HTMLInputElement | null
    if (
      input?.isConnected &&
      !input.hasAttribute('aria-label') &&
      !input.hasAttribute('aria-labelledby') &&
      !input.labels?.length
    ) {
      warn('input', getSpotlightInputNameWarning())
    }
    const closes = Array.from(extras.closes).some((element) => contains(popup, element))
    if (!closes) warn('close', getSpotlightCloseWarning())
    const inside = Array.from(extras.regions).some((region) =>
      Array.from(extras.lists).some((list) => list !== region && contains(list, region)),
    )
    if (inside) warn('list', getSpotlightListStatusWarning())
  }

  let wasOpen = isOpen()
  store.subscribe(() => {
    const open = isOpen()
    if (open === wasOpen) return
    wasOpen = open
    if (open) {
      clearQuery()
      if (process.env.NODE_ENV !== 'production') queueMicrotask(check)
    }
    syncHotkeys()
  })

  /** `initialFocus` as Dialog's, with the Input where Dialog takes its default (row 12). */
  function initialFocusOf(value: unknown) {
    const fallback = () => extras.input ?? true
    if (value === undefined || value === true) return fallback
    if (typeof value !== 'function') return value
    return (type: string) => {
      const resolved = value(type)
      return resolved === true || resolved === null ? fallback() : resolved
    }
  }

  const track = (set: Set<Element>, element: Element, after?: () => void): (() => void) => {
    set.add(element)
    after?.()
    return () => {
      set.delete(element)
      after?.()
    }
  }

  return Object.assign(Object.create(runtime) as DialogRuntime, {
    syncHotkeys,
    releaseHotkeys,
    /** Row 17: an Item press closes the palette, unless the Item has `closeOnClick={false}`. */
    itemPress(details: { event?: Event }) {
      const event = details.event
      const target = event ? (getTarget(event) as Element | null) : null
      const highlighted = extras.input?.getAttribute('aria-activedescendant')
      const element =
        closest(target, '[role="option"]') ??
        (highlighted ? (extras.input?.ownerDocument.getElementById(highlighted) ?? null) : null)
      const part = element ? extras.items.get(element) : undefined
      if (part?.props.closeOnClick === false || !isOpen()) return
      store.setOpen(false, createChangeEventDetails(REASONS.itemPress, event))
    },
    bindSpotlightPopup(element: HTMLElement, part: PopupPart): Cleanup {
      return runtime.bindPopup(element, {
        get props() {
          const props = part.props
          // A renderer's props may be non-enumerable getters (Solid): a spread would drop them.
          return Object.create(props, {
            initialFocus: { value: initialFocusOf(props.initialFocus) },
          })
        },
        watchProps: part.watchProps && ((fn) => part.watchProps!(fn)),
      })
    },
    bindSpotlightTrigger(element: Element, part: PopupPart): Cleanup {
      const release = runtime.bindTrigger(element as HTMLElement, part)
      const untrack = track(extras.triggers, element, syncHotkeys)
      return () => {
        untrack()
        release?.()
      }
    },
    bindClose: (element: Element) => track(extras.closes, element),
    bindTitle(): Cleanup {
      extras.titles += 1
      return () => {
        extras.titles -= 1
      }
    },
    bindCommandInput(element: HTMLElement) {
      extras.input = element
      return () => {
        if (extras.input === element) extras.input = null
      }
    },
    bindCommandItem(element: Element, part: PopupPart) {
      extras.items.set(element, part)
      return () => extras.items.delete(element)
    },
    bindCommandList: (element: Element) => track(extras.lists, element),
    bindCommandRegion: (element: Element) => track(extras.regions, element),
    /** The query the command instance shows, and its changes, held by the Root (row 30). */
    changeQuery(value: string, details: Props) {
      change(context, value, { reason: details.reason, event: details.event, shared: details })
    },
  })
}

type SpotlightRuntime = ReturnType<typeof createSpotlightRuntime>
const spotlightOf = (api: unknown) => api as SpotlightRuntime

/**
 * Spotlight as a primitive on Dialog's (decision 88, BN-541, `docs/design/log/spotlight.md`):
 * Dialog's options, state, slots and runtime, the Autocomplete options its command instance takes,
 * a `hotkey`, and the Input as the Popup's initial focus. Upstream has no Spotlight.
 */
export const spotlightPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'spotlight',
  options: spotlightOptions,
  uses: dialog.uses,
  state: (options) => ({ ...dialog.state!(options as never), hydrated: false }),
  client: () => ({ hydrated: true }),
  asleep: (options) => dialog.asleep!(options as never) && options.hotkey == null,
  api: (context) => {
    const runtime = dialog.api!(context as never) as unknown as DialogRuntime
    let spotlight = made.get(runtime)
    if (!spotlight) {
      const extras: Extras = {
        context,
        triggers: new Set(),
        closes: new Set(),
        titles: 0,
        input: null,
        lists: new Set(),
        regions: new Set(),
        items: new WeakMap(),
        hotkeys: [],
        warned: new Set(),
      }
      spotlight = createSpotlightRuntime(runtime, extras)
      made.set(runtime, spotlight)
    }
    const kept = spotlight
    const stop = context.instance.watch((tracker) => {
      const view = context.instance.view(tracker)
      void (view.options as Props).hotkey
      void (view.state as Props).hydrated
      kept.syncHotkeys()
    })
    context.own(() => {
      stop()
      kept.releaseHotkeys()
    })
    return kept
  },
  slots: (slot) => {
    const slots = (dialog.slots as unknown as (builder: unknown) => Record<string, Slot>)(slot)
    const { trigger, popup, title, close } = slots
    return {
      ...slots,
      trigger: slot({
        ...trigger,
        bind: (el, part) => spotlightOf(part.api).bindSpotlightTrigger(el, part as never),
      }),
      popup: slot({
        ...popup,
        bind: (el, part) => spotlightOf(part.api).bindSpotlightPopup(el as HTMLElement, part),
      }),
      title: slot({ ...title, bind: (_, part) => spotlightOf(part.api).bindTitle() }),
      close: slot({ ...close, bind: (el, part) => spotlightOf(part.api).bindClose(el) }),
    }
  },
})

const commandRuntimes = new WeakMap<ComboboxRuntime, ComboboxRuntime>()

/** The Spotlight runtime of the command instance's Root, awake while the palette is open. */
const rootOf = (options: Props) => {
  const instance = options.spotlight as AnyInstance | undefined
  return instance ? (awakeApi(instance) as SpotlightRuntime | null) : null
}

/** Row 22: `settled` once the query is not empty, matches and has held for the Status's `delay`. */
function settleStatus(context: Context<any, any>, delay: () => number) {
  let last: string | undefined
  let cancel: (() => void) | undefined
  const stop = context.instance.watch((tracker) => {
    const view = context.instance.view(tracker)
    const query = String((view.options as Props).value ?? '').trim()
    const count = ((view.state as Props).flatFilteredValues as readonly unknown[]).length
    const key = `${count}\u0000${query}`
    if (key === last) return
    last = key
    cancel?.()
    cancel = undefined
    if ((context.state as Props).settled) context.set('settled', false)
    if (query === '' || count === 0) return
    cancel = context.timeout(() => context.set('settled', true), delay())
  })
  return () => {
    stop()
    cancel?.()
  }
}

/**
 * The command instance of a Spotlight (BN-541): Autocomplete's options, state, slots and runtime,
 * made by the renderer inside the Popup with `spotlightCommandOptions`. Its Item writes
 * `aria-selected` while highlighted and takes `closeOnClick`; its Status settles.
 */
export const spotlightCommandPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'autocomplete',
  options: commandOptions,
  uses: autocomplete.uses,
  state: (options) => ({ ...autocomplete.state!(options as never), settled: false }),
  asleep: autocomplete.asleep as never,
  api: (context) => {
    const runtime = autocomplete.api!(context as never) as unknown as ComboboxRuntime
    let command = commandRuntimes.get(runtime)
    if (!command) {
      const root = () => rootOf(context.options as Props)
      command = Object.assign(Object.create(runtime) as ComboboxRuntime, {
        bindInput(element: HTMLInputElement, part: PopupPart) {
          const release = runtime.bindInput(element, part)
          const unbind = root()?.bindCommandInput(element)
          return () => {
            unbind?.()
            release?.()
          }
        },
        bindList(element: HTMLElement) {
          const release = runtime.bindList(element)
          const unbind = root()?.bindCommandList(element)
          return () => {
            unbind?.()
            release?.()
          }
        },
        bindEmpty(element: HTMLElement) {
          const release = runtime.bindEmpty(element)
          const unbind = root()?.bindCommandRegion(element)
          return () => {
            unbind?.()
            release?.()
          }
        },
        bindStatus(element: HTMLElement, part: PopupPart) {
          const unbind = root()?.bindCommandRegion(element)
          const stop = settleStatus(context, () => (part.props.delay as number | undefined) ?? 1000)
          return () => {
            stop()
            unbind?.()
          }
        },
        bindSpotlightItem(element: Element, part: PopupPart) {
          return root()?.bindCommandItem(element, part)
        },
      })
      commandRuntimes.set(runtime, command)
    }
    return command
  },
  slots: (slot) => {
    const slots = (autocomplete.slots as unknown as (builder: unknown) => Record<string, Slot>)(
      slot,
    )
    const { item, status } = slots
    return {
      ...slots,
      item: slot({
        ...item,
        props: {
          ...item.props,
          closeOnClick: /* @__PURE__ */ opt.boolean({ default: true }),
        },
        attrs: {
          ...item.attrs,
          'aria-selected': (state: Props, _: Props, props: Props) =>
            state.highlighted.is(props.value ?? null) ? 'true' : undefined,
        },
        bind: (el, part) => {
          const release = item.bind(el, part)
          const unbind = (part.api as Props).bindSpotlightItem(el, part)
          return () => {
            unbind?.()
            release?.()
          }
        },
      }),
      status: slot({
        ...status,
        props: { delay: /* @__PURE__ */ opt.number({ default: 1000 }) },
        bind: (el, part) => (part.api as Props).bindStatus(el, part),
        state: (state: Props) => ({
          count: (state.flatFilteredValues as readonly unknown[]).length,
          settled: state.settled,
        }),
      }),
    }
  },
})

/**
 * The options of the command instance a renderer makes inside the Popup, from the Root's: the
 * Autocomplete options it takes, the query the Root holds, the forced ones (row 14), the Item
 * press that closes the palette (row 17) and the Root's instance. Make one per Root; it returns
 * the same object while what it reads holds, so a renderer can select it.
 */
export function createSpotlightCommandOptions(spotlight: AnyInstance) {
  const runtime = () => awakeApi(spotlight) as SpotlightRuntime | null
  const onValueChange = (value: string, details: Props) => runtime()?.changeQuery(value, details)
  const onOpenChange = (open: boolean, details: Props) => {
    if (!open && details.reason === REASONS.itemPress) runtime()?.itemPress(details)
  }
  let last: Props | undefined
  return (state: Props, options: Props): Props => {
    const next: Props = {
      ...pick(options, COMMAND_KEYS),
      ...FORCED,
      value: state.value ?? '',
      onValueChange,
      onOpenChange,
      spotlight,
    }
    if (last && Object.keys(next).every((key) => Object.is(next[key], last![key]))) return last
    last = next
    return next
  }
}

/** The element each part renders as: Dialog's, then Autocomplete's inline parts. */
export const spotlightTags = {
  trigger: dialogTags.trigger,
  portal: dialogTags.portal,
  backdrop: dialogTags.backdrop,
  viewport: dialogTags.viewport,
  popup: dialogTags.popup,
  title: dialogTags.title,
  description: dialogTags.description,
  close: dialogTags.close,
} as const

/** The element each part of the command instance renders as. */
export const spotlightCommandTags = {
  input: autocompleteTags.input,
  list: autocompleteTags.list,
  group: autocompleteTags.group,
  groupLabel: autocompleteTags.groupLabel,
  item: autocompleteTags.item,
  separator: autocompleteTags.separator,
  empty: autocompleteTags.empty,
  status: autocompleteTags.status,
  hiddenInput: autocompleteTags.hiddenInput,
} as const

/**
 * Controls a Spotlight imperatively and associates detached `Spotlight.Trigger` components with a
 * `Spotlight.Root`: Dialog's handle, with Spotlight's name in its development messages.
 */
export class SpotlightHandle<Payload = unknown> extends DialogHandle<Payload> {
  constructor() {
    super('Spotlight')
  }
}

/** Creates a new handle to connect a Spotlight.Root with detached Spotlight.Trigger components. */
export function createSpotlightHandle<Payload>(): SpotlightHandle<Payload> {
  return new SpotlightHandle<Payload>()
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const spotlightSamples = {
  value: ['', 'a'],
  defaultValue: [undefined, 'b'],
  hotkey: [undefined, 'Mod+K'],
}

export const spotlightTree: PartTree = {
  component: 'Spotlight',
  root: {
    part: 'Root',
    props: { items: ['a', 'b', 'c'] },
    options: true,
    children: [
      { part: 'Trigger', children: ['Open'] },
      {
        part: 'Portal',
        when: '!inPlace',
        children: [
          {
            part: 'Fragment',
            keep: true,
            children: [
              { part: 'Backdrop' },
              {
                part: 'Popup',
                children: [
                  { part: 'Title', children: ['Commands'] },
                  { part: 'Input', props: { 'aria-label': 'Search commands' } },
                  { part: 'Empty', children: ['None'] },
                  { part: 'Status', children: ['Results'] },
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
                        children: [{ read: '$item' }],
                      },
                    ],
                  },
                  { part: 'Close', children: ['Close'] },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
}
