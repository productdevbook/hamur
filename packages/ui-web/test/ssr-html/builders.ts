import { buttonPrimitive, buttonTags } from '@hamur/ui-core/button'
import { getMeterValueChildren, meterPrimitive, meterTags } from '@hamur/ui-core/meter'
import { getProgressValueChildren, progressPrimitive, progressTags } from '@hamur/ui-core/progress'
import { separatorPrimitive, separatorTags } from '@hamur/ui-core/separator'
import { togglePrimitive, toggleTags } from '@hamur/ui-core/toggle'
import { switchPrimitive, switchTags } from '@hamur/ui-core/switch'
import { inputPrimitive, inputTags } from '@hamur/ui-core/input'
import {
  collapsiblePrimitive,
  collapsibleTags,
  getCollapsiblePanelAnimationOverride,
} from '@hamur/ui-dom/collapsible'
import { otpFieldPrimitive, otpFieldTags } from '@hamur/ui-dom/otp-field'
import { RANGE_PRESENTATION_TEXT } from '@hamur/ui-core'
import { getSliderValues } from '@hamur/ui-core/slider'
import { getSliderValueText, sliderPrimitive, sliderTags } from '@hamur/ui-dom/slider'
import { sliderThumbPrehydrationScript } from '@hamur/ui-dom'
import { createInstance } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { NO_TOGGLE_PARENT } from '@hamur/ui-core/toggle'
import type { ToggleParentApi } from '@hamur/ui-core/toggle'
import { DISABLE_SCROLLBAR_CSS } from '@hamur/ui-core'
import { toggleGroupPrimitive, toggleGroupTags } from '@hamur/ui-dom/toggle-group'
import { toolbarPrimitive, toolbarTags } from '@hamur/ui-dom/toolbar'
import { tabsPrimitive, tabsTags } from '@hamur/ui-dom/tabs'
import {
  accordionItemPrimitive,
  accordionItemTags,
  accordionPrimitive,
  accordionTags,
  getAccordionPanelAnimationOverride,
} from '@hamur/ui-dom/accordion'
import { scrollAreaPrimitive, scrollAreaTags } from '@hamur/ui-dom/scroll-area'
import { defineParts } from '../../src/internals/primitive'
import { ELEMENT_PREFIX } from '../../src/internals/prefix'
import { renderAttributes } from '../../src/server'
import { TAGS, primitive } from '../primitive/conformance'
import '../../src/button/index'
import '../../src/meter/index'
import '../../src/progress/index'
import '../../src/separator/index'
import '../../src/toggle/index'
import '../../src/switch/index'
import '../../src/input/index'
import '../../src/slider/index'
import '../../src/collapsible/index'
import '../../src/otp-field/index'
import '../../src/toggle-group/index'
import '../../src/toolbar/index'
import '../../src/tabs/index'
import '../../src/accordion/index'
import '../../src/scroll-area/index'
import '../../src/direction-provider/index'
import '../../src/csp-provider/index'
import { menuBuilders } from './menus'
import { popupBuilders } from './popups'
import { listBuilders } from './lists'
import { utilityBuilders } from './utilities'
import { navigationBuilders } from './navigation'
import { layoutBuilders } from './layout'
import { textBuilders } from './text'
import { colorBuilders } from './color'
import { collectionsBuilders } from './collections'
import { fieldsBuilders } from './fields'
import { calendarsBuilders } from './calendars'
import { pickersBuilders } from './pickers'
import { listsWave5Builders } from './lists-wave5'
import { treesBuilders } from './trees'
import { sidebarBuilders } from './sidebar'
import { lightboxBuilders } from './lightbox'
import { calendarHeatmapBuilders } from './calendar-heatmap'
import { availabilityGridBuilders } from './availability-grid'
import { promptInputBuilders } from './prompt-input'
import { imageCompareBuilders } from './image-compare'
import { bottomNavigationBuilders } from './bottom-navigation'
import { alphabetIndexBuilders } from './alphabet-index'
import { paymentCardBuilders } from './payment-card'
import { cameraCaptureBuilders } from './camera-capture'
import { announcementBannerBuilders } from './announcement-banner'
import { headerBuilders } from './header'
import { saveBarBuilders } from './save-bar'
import { drillDownMenuBuilders } from './drill-down-menu'
import { sectionNavBuilders } from './section-nav'
import { logBuilders } from './log'
import { reasoningDisclosureBuilders } from './reasoning-disclosure'
import { messageThreadBuilders } from './message-thread'
import { linkCardBuilders } from './link-card'
import { voiceRecorderBuilders } from './voice-recorder'
import { swipeActionsBuilders } from './swipe-actions'
import { listDetailBuilders } from './list-detail'
import { loadingOverlayBuilders } from './loading-overlay'
import { repeaterBuilders } from './repeater'
import { searchHighlightBuilders } from './search-highlight'
import { inlineCompletionBuilders } from './inline-completion'
import { rollingNumberBuilders } from './rolling-number'
import { storiesBuilders } from './stories'
import { animatedImageBuilders } from './animated-image'
import { zoomableViewBuilders } from './zoomable-view'
import { tableOfContentsBuilders } from './table-of-contents'
import { phoneInputBuilders } from './phone-input'
import { wheelPickerBuilders } from './wheel-picker'
import { treegridBuilders } from './treegrid'
import { emojiPickerBuilders } from './emoji-picker'

/**
 * What `packages/ui-web/test/ssr-html.test.ts` renders for each component of the server HTML column:
 * the component's state as a server template (`renderAttributes` on each part's tag), and the tags
 * and names that turn it into the five frameworks' form (`five.ts`). A component's wave
 * (BN-554 to BN-558) adds its entry; a component with none is not in the `web` column.
 */
export interface WebBuilder {
  /** The server template for `props`, with the elements `defineParts` defines. */
  markup(props: Record<string, unknown>): string
  /** When a state switch stands for a different root option (expanded rows, multiple values). */
  rootOptions?(props: Record<string, unknown>): Record<string, unknown>
  /** The slots' tags, as given to `defineParts`. */
  tags: Record<string, string>
  /** The element name of a slot (`hamur-switch`, `hamur-switch-thumb`). */
  nameOf(slot: string): string
  /** The attributes the template writes on a part for the element to read (`checked`). */
  authored?: readonly string[]
  /**
   * The options a template cannot write as attributes (a `value` kind), set as properties on the
   * template's elements, by selector, before they are upgraded.
   */
  properties?(props: Record<string, unknown>): Record<string, Record<string, unknown>>
  /**
   * Elements the five render nothing for (a provider), kept out of their form with their children;
   * by state when a function (a table-layout Virtualizer's element around the author's table).
   */
  transparent?: readonly string[] | ((props: Record<string, unknown>) => readonly string[])
  /** The `data-slot` of the parts whose element is the author's native one (a table's rows). */
  native?: readonly string[]
}

export function webTemplate(build: WebBuilder, markup: string, props: Record<string, unknown>) {
  const template = document.createElement('template')
  template.innerHTML = markup
  for (const [selector, values] of Object.entries(build.properties?.(props) ?? {}))
    for (const target of template.content.querySelectorAll(selector)) Object.assign(target, values)
  return template
}

let defined = false
const conformanceName = (slot: string) =>
  slot === 'root' ? 'ssr-conformance' : `ssr-conformance-${slot}`

/** The conformance primitive of BN-434: the driver's own test (`test/ssr-html-column.test.ts`). */
const conformance: WebBuilder = {
  tags: TAGS,
  nameOf: conformanceName,
  authored: ['checked'],
  markup(props) {
    if (!defined) defineParts(primitive, TAGS, { prefix: 'ssr' })
    defined = true
    const options = props as never
    const open = (slot: keyof typeof TAGS, inner = '') => {
      // The author's default is the attribute `checked` (the harness's `markup`).
      const authored = slot === 'root' && props.defaultChecked === true ? ' checked' : ''
      const attributes = `${renderAttributes(primitive, slot, options)}${authored}`
      const body = TAGS[slot] === 'button' ? `<button ${attributes}>${inner}</button>` : inner
      return `<${conformanceName(slot)}${TAGS[slot] === 'button' ? '' : ` ${attributes}`}>${body}</${conformanceName(slot)}>`
    }
    return open('root', open('item') + open('trigger'))
  },
}

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
const ATTRIBUTE = /^(?:string|number|boolean|enum)$/

/** Only a controlled option has a synthetic default. A declared defaultOpen is its own option. */
function optionKey(target: Primitive, key: string) {
  if (key in target.options || !/^default[A-Z]/.test(key)) return key
  const base = key.charAt(7).toLowerCase() + key.slice(8)
  return target.options[base]?.controlled ? base : key
}

/**
 * What the author writes on a root for `props`: the attribute options (a controlled key's default
 * is its attribute), the attribute names (`authored`), and the options that are properties.
 */
export function authoredOf(target: Primitive, props: Record<string, unknown>) {
  const attributes: string[] = []
  const properties: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined) continue
    const base = optionKey(target, key)
    const descriptor = target.options[base]
    if (!descriptor) continue
    if (!ATTRIBUTE.test(descriptor.kind)) properties[base] = value
    else if (value === false) {
      if (descriptor.default !== false) attributes.push(`${kebab(base)}="false"`)
    } else attributes.push(value === true ? kebab(base) : `${kebab(base)}="${value}"`)
  }
  return { attributes: attributes.join(' '), properties }
}

export const optionNames = (target: Primitive) =>
  Object.keys(target.options)
    .filter((key) => ATTRIBUTE.test(target.options[key].kind))
    .map(kebab)

/** A part's element: its attributes, around a native control when the slot's tag is one. */
export function element(name: string, tag: string, attributes: string, inner = '', authored = '') {
  const own = authored ? ` ${authored}` : ''
  return /^(?:button|a|input|textarea|select)$/.test(tag)
    ? `<${name}${own}><${tag} ${attributes}>${inner}</${tag}></${name}>`
    : `<${name}${own} ${attributes}>${inner}</${name}>`
}

export const nameOf = (component: string) => (slot: string) =>
  slot === 'root'
    ? `${ELEMENT_PREFIX}-${component}`
    : `${ELEMENT_PREFIX}-${component}-${kebab(slot)}`

/** A component of one root part: Separator, Button, Toggle. */
function single(target: Primitive, tags: Record<string, string>, text?: string): WebBuilder {
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: optionNames(target),
    properties: (props) => ({ [names('root')]: authoredOf(target, props).properties }),
    markup(props) {
      const { attributes } = authoredOf(target, props)
      // A Button that is not a native button wraps the element the author gives it (a `<span>`).
      const tag = props.nativeButton === false ? 'span' : tags.root
      const attrs = renderAttributes(target, 'root' as never, props as never)
      return tag === tags.root
        ? element(names('root'), tag, attrs, text, attributes)
        : `<${names('root')} ${attributes}><${tag} ${attrs}>${text}</${tag}></${names('root')}>`
    },
  }
}

/** Progress and Meter: the parts of the neutral builder, the value's text and the hidden `x`. */
function range(
  target: Primitive,
  tags: Record<string, string>,
  text: (options: never, locale: string) => unknown,
  label: string,
): WebBuilder {
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: optionNames(target),
    properties: (props) => ({ [names('root')]: authoredOf(target, props).properties }),
    markup({ label: withLabel, valueChildren: _, ...props }) {
      const { attributes } = authoredOf(target, props)
      const at = (slot: string, inner = '', own = '') =>
        element(
          names(slot),
          tags[slot],
          renderAttributes(target, slot as never, props as never),
          inner,
          own,
        )
      const options = { min: 0, max: 100, ...props } as never
      const hidden =
        '<span role="presentation" style="clip-path: inset(50%); overflow: hidden; white-space: nowrap; border: 0px; padding: 0px; width: 1px; height: 1px; margin: 0px; position: fixed; top: -1px; left: 0px;">' +
        `${RANGE_PRESENTATION_TEXT}</span>`
      return at(
        'root',
        // The label's id is the author's: the five's generated one is a server id too.
        (withLabel ? at('label', label, `id="${names('label')}"`) : '') +
          at('value', String(text(options, 'en-US') ?? '')) +
          at('track', at('indicator')) +
          hidden,
        attributes,
      )
    },
  }
}

/** A root and the parts inside it, each on its own (`tree` places them): Switch. */
function parts(
  target: Primitive,
  tags: Record<string, string>,
  tree: (at: (slot: string, inner?: string, own?: string) => string, authored: string) => string,
): WebBuilder {
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: optionNames(target),
    properties: (props) => ({ [names('root')]: authoredOf(target, props).properties }),
    markup(props) {
      const at = (slot: string, inner = '', own = '') =>
        element(
          names(slot),
          tags[slot],
          renderAttributes(target, slot as never, props as never),
          inner,
          own,
        )
      return tree(at, authoredOf(target, props).attributes)
    },
  }
}

/**
 * Slider: the neutral builder's parts, a thumb per value (`index` on each of a range's), each
 * thumb's own `<input>` inside it, and the value's text.
 */
function slider(): WebBuilder {
  const names = nameOf(sliderPrimitive.name)
  const tags = { ...sliderTags } as Record<string, string>
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(sliderPrimitive), 'index'],
    properties: (props) => ({ [names('root')]: authoredOf(sliderPrimitive, props).properties }),
    markup({ label, field: _, ...props }) {
      const options = props as never
      // With no Field, the ids the primitive derives from the Field's are the upgrade's to write.
      const attrs = (slot: string, own?: Record<string, unknown>) =>
        renderAttributes(sliderPrimitive, slot as never, options, own as never).replace(
          / [\w-]+="undefined-[^"]*"/g,
          '',
        )
      const part = (slot: string, inner = '', authored = '', own?: Record<string, unknown>) =>
        `<${names(slot)}${authored ? ` ${authored}` : ''} ${attrs(slot, own)}>${inner}</${names(slot)}>`
      const value = (props.value ?? props.defaultValue) as number | number[] | undefined
      const {
        min = 0,
        max = 100,
        format,
      } = props as {
        min?: number
        max?: number
        format?: Intl.NumberFormatOptions
      }
      const many = Array.isArray(value)
      const values = many ? value : [0]
      const script =
        (props as { thumbAlignment?: string }).thumbAlignment === 'edge'
          ? `<script>${sliderThumbPrehydrationScript}</script>`
          : ''
      const thumbs = values.map((_value, index) => {
        const own = many ? { index, key: index } : { key: 0 }
        return part(
          'thumb',
          `<input ${attrs('input', own)}>${index === values.length - 1 ? script : ''}`,
          many ? `index="${index}"` : '',
          own,
        )
      })
      const text = getSliderValueText(
        getSliderValues(value ?? min, min, max).values,
        'en-US',
        format,
      ).text
      return part(
        'root',
        (label ? part('label', 'Volume') : '') +
          part('value', text) +
          part('control', part('track', part('indicator') + thumbs.join(''))),
        authoredOf(sliderPrimitive, props).attributes,
      )
    },
  }
}

/** A Collapsible: the five's Trigger and Panel, the Panel's `keepMounted` and `hiddenUntilFound`. */
function collapsible(): WebBuilder {
  const target = collapsiblePrimitive as unknown as Primitive
  const tags = collapsibleTags as Record<string, string>
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(target), 'keep-mounted', 'hidden-until-found'],
    properties: (props) => ({ [names('root')]: authoredOf(target, props).properties }),
    markup({ keepMounted, hiddenUntilFound, triggerDisabled, ...props }) {
      const at = (slot: string, inner: string, own: string, slotProps: Record<string, unknown>) =>
        element(
          names(slot),
          tags[slot],
          renderAttributes(target, slot as never, props as never, slotProps as never),
          inner,
          own,
        )
      const panel = { keepMounted: keepMounted ? true : undefined, hiddenUntilFound }
      const panelOwn = [keepMounted && 'keep-mounted', hiddenUntilFound && 'hidden-until-found']
      // The entry's panel hook: an initially open panel's `animation-name: none` after its style.
      const instance = createInstance(target, { host: { env: 'server' }, options: props as never })
      const override = getCollapsiblePanelAnimationOverride(instance)
      instance.destroy()
      const panelAt = (inner: string) => {
        const html = at('panel', inner, panelOwn.filter(Boolean).join(' '), panel)
        return override ? html.replace(/ style="([^"]*)"/, ' style="$1;animation-name:none"') : html
      }
      return element(
        names('root'),
        tags.root,
        renderAttributes(target, 'root' as never, props as never),
        at('trigger', 'Details', triggerDisabled ? 'disabled' : '', {
          disabled: triggerDisabled,
        }) + panelAt('Contents'),
        authoredOf(target, props).attributes,
      )
    },
  }
}

/** An OTP field of `length` inputs, each keyed by its place (the element reads it from the DOM). */
function otpField(): WebBuilder {
  const target = otpFieldPrimitive as unknown as Primitive
  const tags = otpFieldTags as Record<string, string>
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: optionNames(target),
    properties: (props) => ({ [names('root')]: authoredOf(target, props).properties }),
    markup({ field: _, ...props }) {
      const inputs = Array.from({ length: props.length as number }, (__, key) =>
        element(
          names('slot'),
          tags.slot,
          renderAttributes(target, 'slot' as never, props as never, { key } as never),
        ),
      )
      return element(
        names('root'),
        tags.root,
        renderAttributes(target, 'root' as never, props as never),
        inputs.join(''),
        authoredOf(target, props).attributes,
      )
    },
  }
}

/** The attribute names of the slot props of `target`'s slots, which the template's author writes. */
export const slotPropNames = (target: Primitive) =>
  Object.values(target.slots as Record<string, { props?: Record<string, { kind: string }> }>)
    .flatMap((slot) => Object.entries(slot.props ?? {}))
    .filter(([, descriptor]) => ATTRIBUTE.test(descriptor.kind))
    .map(([key]) => kebab(key))

const escape = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** `renderAttributes` on a server instance shared by several parts (a composite's items). */
export function attributesOf(instance: AnyInstance, slot: string, props?: Record<string, unknown>) {
  const { attrs, present } = instance.part(slot as never, props as never).evaluate(props as never)
  return Object.entries(present ? attrs : { hidden: '' })
    .filter((entry): entry is [string, string] => entry[1] !== undefined)
    .map(([name, value]) => (value === '' ? name : `${name}="${escape(String(value))}"`))
    .join(' ')
}

export const serverInstance = (target: Primitive, options: Record<string, unknown>) =>
  createInstance(target, { host: { env: 'server' }, options: options as never })

/** What the author writes on a part for its slot props: `disabled`, `value="a"`. */
const own = (props: Record<string, unknown>) =>
  Object.entries(props)
    .filter(([, value]) => value !== undefined && value !== false)
    .map(([key, value]) => (value === true ? kebab(key) : `${kebab(key)}="${value}"`))
    .join(' ')

const GROUP = toggleGroupPrimitive as unknown as Primitive
const TOGGLE = togglePrimitive as unknown as Primitive
const toggleNames = (slot: string) =>
  slot === 'group' ? `${ELEMENT_PREFIX}-toggle-group` : `${ELEMENT_PREFIX}-toggle`

/** A ToggleGroup's root and its toggles, each linked to the group as its element links it. */
function toggleGroupMarkup(
  props: Record<string, unknown>,
  toggles: { props: Record<string, unknown>; text: string }[],
) {
  const group = serverInstance(GROUP, props)
  const items = toggles.map((toggle) => {
    const instance = serverInstance(TOGGLE, toggle.props)
    const api = instance.api as ToggleParentApi
    api.setGroup(group)
    api.setParent({ ...NO_TOGGLE_PARENT, composite: true })
    const html = element(
      toggleNames('root'),
      toggleTags.root,
      attributesOf(instance, 'root'),
      toggle.text,
      own(toggle.props),
    )
    instance.destroy()
    return html
  })
  const html = element(
    toggleNames('group'),
    toggleGroupTags.root,
    attributesOf(group, 'root'),
    items.join(''),
    authoredOf(GROUP, props).attributes,
  )
  group.destroy()
  return html
}

/** A Toggle on its own, or the first of a ToggleGroup's two (`group`). */
function toggle(): WebBuilder {
  const alone = single(TOGGLE, toggleTags, 'A')
  return {
    tags: { root: toggleTags.root, group: toggleGroupTags.root },
    nameOf: toggleNames,
    authored: [...optionNames(TOGGLE), ...optionNames(GROUP)],
    properties: ({ group, pressed, defaultPressed }) =>
      group ? { [toggleNames('group')]: { value: (pressed ?? defaultPressed) ? ['a'] : [] } } : {},
    markup({ group, pressed, defaultPressed, ...props }) {
      if (!group) return alone.markup({ ...props, pressed, defaultPressed })
      return toggleGroupMarkup({ defaultValue: (pressed ?? defaultPressed) ? ['a'] : [] }, [
        { props, text: 'A' },
        { props: { value: 'b' }, text: 'B' },
      ])
    },
  }
}

/** Toggles `a`, `b` (`itemDisabled`) and `c`. */
function toggleGroup(): WebBuilder {
  return {
    tags: { root: toggleGroupTags.root, toggle: toggleTags.root },
    nameOf: (slot) => toggleNames(slot === 'root' ? 'group' : 'root'),
    authored: [...optionNames(GROUP), ...optionNames(TOGGLE)],
    properties: (props) => ({ [toggleNames('group')]: authoredOf(GROUP, props).properties }),
    markup: ({ itemDisabled, ...props }) =>
      toggleGroupMarkup(props, [
        { props: { value: 'a' }, text: 'A' },
        { props: { value: 'b', disabled: itemDisabled }, text: 'B' },
        { props: { value: 'c' }, text: 'C' },
      ]),
  }
}

/** A part of `instance`: its element, around the author's native control when the tag is one. */
export function partOf(
  instance: AnyInstance,
  names: (slot: string) => string,
  tags: Record<string, string>,
) {
  return (slot: string, slotProps: Record<string, unknown>, inner = '', control = '') => {
    const attrs = attributesOf(instance, slot, slotProps)
    const descriptors =
      (instance.primitive.slots as Record<string, { props?: Record<string, { kind: string }> }>)[
        slot
      ]?.props ?? {}
    // A key, and a slot prop of a `value` kind (a tab's), are not attributes.
    const authored = own(
      Object.fromEntries(
        Object.entries(slotProps).filter(([key]) => ATTRIBUTE.test(descriptors[key]?.kind ?? '')),
      ),
    )
    const tag = tags[slot]
    if (!/^(?:button|a|input)$/.test(tag)) return element(names(slot), tag, attrs, inner, authored)
    const body = tag === 'input' ? '' : `${inner}</${tag}>`
    return `<${names(slot)}${authored ? ` ${authored}` : ''}><${tag}${control} ${attrs}>${body}</${names(slot)}>`
  }
}

/** A Toolbar of a button, a group with a button and an input, a separator and a link. */
function toolbar(): WebBuilder {
  const target = toolbarPrimitive as unknown as Primitive
  const tags = toolbarTags as Record<string, string>
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(target), ...slotPropNames(target)],
    markup({ groupDisabled, itemDisabled, focusableWhenDisabled, ...props }) {
      const instance = serverInstance(target, props)
      const at = partOf(instance, names, tags)
      const inGroup = { groupDisabled: groupDisabled ? true : undefined }
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        at('button', { key: 0, disabled: itemDisabled, focusableWhenDisabled }, 'Bold') +
          at(
            'group',
            { disabled: groupDisabled },
            at('button', { key: 1, ...inGroup }, 'Left') +
              at('input', { key: 2, ...inGroup }, '', ' aria-label="Size" value="10"'),
          ) +
          at('separator', {}) +
          at('link', { key: 3 }, 'Help', ' href="#help"'),
        authoredOf(target, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

/** Tabs `a`, `b` (`itemDisabled`) and `c` with a panel each and an indicator. */
function tabs(): WebBuilder {
  const target = tabsPrimitive as unknown as Primitive
  const tags = tabsTags as Record<string, string>
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(target), ...slotPropNames(target)],
    properties: (props) => ({
      [names('root')]: authoredOf(target, props).properties,
      ...Object.fromEntries(
        ['a', 'b', 'c'].flatMap((value, index) => [
          [`${names('tab')}:nth-of-type(${index + 1})`, { value }],
          [`${names('panel')}:nth-of-type(${index + 1})`, { value }],
        ]),
      ),
    }),
    markup({ itemDisabled, keepMounted, activateOnFocus, ...props }) {
      const instance = serverInstance(target, props)
      const at = partOf(instance, names, tags)
      const values = ['a', 'b', 'c']
      const tabList = values.map((value, key) =>
        at(
          'tab',
          { key, value, disabled: value === 'b' ? itemDisabled : undefined },
          value.toUpperCase(),
        ),
      )
      const panels = values.map((value, key) =>
        at('panel', { key, value, keepMounted: keepMounted ? true : undefined }, value),
      )
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        at(
          'list',
          { activateOnFocus: activateOnFocus ? true : undefined },
          tabList.join('') + at('indicator', {}),
        ) + panels.join(''),
        authoredOf(target, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

/** Items `a` and `b` (`itemDisabled`), each with a header, a trigger and a panel. */
function accordion(): WebBuilder {
  const root = accordionPrimitive as unknown as Primitive
  const item = accordionItemPrimitive as unknown as Primitive
  const rootNames = nameOf(root.name)
  const itemNames = nameOf(item.name)
  const names = (slot: string) =>
    slot === 'root' ? rootNames('root') : slot === 'item' ? itemNames('root') : itemNames(slot)
  const tags = {
    ...accordionItemTags,
    root: accordionTags.root,
    item: accordionItemTags.root,
  } as Record<string, string>
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(root), ...optionNames(item), ...slotPropNames(item)],
    properties: (props) => ({
      [names('root')]: authoredOf(root, props).properties,
      [`${names('item')}:nth-of-type(1)`]: { value: 'a' },
      [`${names('item')}:nth-of-type(2)`]: { value: 'b' },
    }),
    markup({ itemDisabled, ...props }) {
      const instance = serverInstance(root, props)
      const items = ['a', 'b'].map((value) => {
        const disabled = value === 'b' && Boolean(itemDisabled)
        const own = serverInstance(item, { root: instance, value, disabled })
        const at = (slot: string) => attributesOf(own, slot)
        // The entry's panel hook: an initially open panel's `animation-name: none` after its style.
        const panel = getAccordionPanelAnimationOverride(own as never)
          ? at('panel').replace(/ style="([^"]*)"/, ' style="$1;animation-name:none"')
          : at('panel')
        const html = element(
          names('item'),
          tags.item,
          at('root'),
          `<${names('header')} ${at('header')}>` +
            element(names('trigger'), tags.trigger, at('trigger'), value.toUpperCase()) +
            `</${names('header')}>` +
            element(names('panel'), tags.panel, panel, `Panel ${value.toUpperCase()}`),
          disabled ? 'disabled' : '',
        )
        own.destroy()
        return html
      })
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        items.join(''),
        authoredOf(root, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

const PROVIDERS = [`${ELEMENT_PREFIX}-direction-provider`, `${ELEMENT_PREFIX}-csp-provider`]

/** A ScrollArea with a vertical (and a `horizontal`) scrollbar, in a direction and a CSP provider. */
function scrollArea(): WebBuilder {
  const target = scrollAreaPrimitive as unknown as Primitive
  const tags = scrollAreaTags as Record<string, string>
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    transparent: PROVIDERS,
    properties: (props) => ({ [names('root')]: authoredOf(target, props).properties }),
    authored: [...optionNames(target), ...slotPropNames(target)],
    markup({ keepMounted, horizontal, rtl, disableStyleElements, ...props }) {
      // The root's id names its viewport's and scrollbars' `data-id`: the five generate it.
      const id = 'base-ui-r0'
      const instance = serverInstance(target, {
        ...props,
        rootId: id,
        renderer: { rtl: Boolean(rtl) },
      })
      const at = partOf(instance, names, tags)
      const scrollbar = (orientation: string) =>
        at(
          'scrollbar',
          {
            orientation: orientation === 'horizontal' ? orientation : undefined,
            keepMounted: keepMounted ? true : undefined,
          },
          element(names('thumb'), tags.thumb, attributesOf(instance, 'thumb', { orientation })),
        )
      const html =
        (disableStyleElements ? '' : `<style>${DISABLE_SCROLLBAR_CSS}</style>`) +
        element(
          names('root'),
          tags.root,
          attributesOf(instance, 'root'),
          at('viewport', {}, at('content', {}, 'Content')).replace(
            /^(<[^ >]+ )/,
            '$1class="base-ui-disable-scrollbar" ',
          ) +
            scrollbar('vertical') +
            (horizontal ? scrollbar('horizontal') : '') +
            at('corner', {}),
          `id="${id}" ${authoredOf(target, props).attributes}`,
        )
      instance.destroy()
      return `<${PROVIDERS[1]}${disableStyleElements ? ' disable-style-elements' : ''}><${PROVIDERS[0]} direction="${rtl ? 'rtl' : 'ltr'}">${html}</${PROVIDERS[0]}></${PROVIDERS[1]}>`
    },
  }
}

export const builders: Record<string, WebBuilder> = {
  conformance,
  separator: single(separatorPrimitive, separatorTags),
  button: single(buttonPrimitive, buttonTags, 'Save'),
  toggle: toggle(),
  switch: parts(switchPrimitive, switchTags, (at, authored) => at('root', at('thumb'), authored)),
  input: single(inputPrimitive, inputTags),
  progress: range(progressPrimitive, progressTags, getProgressValueChildren, 'Upload'),
  meter: range(meterPrimitive, meterTags, getMeterValueChildren, 'Storage'),
  slider: slider(),
  collapsible: collapsible(),
  'otp-field': otpField(),
  'toggle-group': toggleGroup(),
  toolbar: toolbar(),
  tabs: tabs(),
  accordion: accordion(),
  'scroll-area': scrollArea(),
  ...popupBuilders(),
  ...listBuilders(),
  ...menuBuilders(),
  ...utilityBuilders(),
  ...navigationBuilders(),
  ...layoutBuilders(),
  ...textBuilders(),
  ...colorBuilders(),
  ...collectionsBuilders(),
  ...fieldsBuilders(),
  ...calendarsBuilders(),
  ...pickersBuilders(),
  ...listsWave5Builders(),
  ...treesBuilders(),
  ...sidebarBuilders(),
  ...lightboxBuilders(),
  ...calendarHeatmapBuilders(),
  ...availabilityGridBuilders(),
  ...promptInputBuilders(),
  ...imageCompareBuilders(),
  ...bottomNavigationBuilders(),
  ...alphabetIndexBuilders(),
  ...paymentCardBuilders(),
  ...cameraCaptureBuilders(),
  ...announcementBannerBuilders(),
  ...sectionNavBuilders(),
  ...headerBuilders(),
  ...saveBarBuilders(),
  ...drillDownMenuBuilders(),
  ...logBuilders(),
  ...reasoningDisclosureBuilders(),
  ...messageThreadBuilders(),
  ...linkCardBuilders(),
  ...voiceRecorderBuilders(),
  ...swipeActionsBuilders(),
  ...listDetailBuilders(),
  ...loadingOverlayBuilders(),
  ...repeaterBuilders(),
  ...searchHighlightBuilders(),
  ...inlineCompletionBuilders(),
  ...rollingNumberBuilders(),
  ...storiesBuilders(),
  ...animatedImageBuilders(),
  ...zoomableViewBuilders(),
  ...tableOfContentsBuilders(),
  ...phoneInputBuilders(),
  ...wheelPickerBuilders(),
  ...treegridBuilders(),
  ...emojiPickerBuilders(),
}
