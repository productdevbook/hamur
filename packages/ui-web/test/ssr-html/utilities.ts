import { visuallyHiddenPrimitive, visuallyHiddenTags } from '@hamur/ui-core/visually-hidden'
import { skipNavLinkPrimitive, skipNavLinkTags } from '@hamur/ui-dom/skip-nav-link'
import { stickyPrimitive, stickyTags } from '@hamur/ui-dom/sticky'
import { STICKY_CSS } from '@hamur/ui-core'
import { liveAnnouncerPrimitive, liveAnnouncerTags } from '@hamur/ui-dom/live-announcer'
import { focusTrapPrimitive, focusTrapTags } from '@hamur/ui-dom/focus-trap'
import { clipboardPrimitive, clipboardTags } from '@hamur/ui-dom/clipboard'
import { getClipboardInputValue } from '@hamur/ui-core/clipboard'
import { compositePrimitive, compositeTags, guessCompositeIndex } from '@hamur/ui-dom/composite'
import { qrCodePrimitive, qrCodeTags } from '@hamur/ui-dom/qr-code'
import { agentAvatarPrimitive, agentAvatarTags } from '@hamur/ui-dom/agent-avatar'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { attributesOf, authoredOf, element, nameOf, optionNames, serverInstance } from './builders'
import type { WebBuilder } from './builders'
import '../../src/visually-hidden/index'
import '../../src/skip-nav-link/index'
import '../../src/sticky/index'
import '../../src/live-announcer/index'
import '../../src/focus-trap/index'
import '../../src/clipboard/index'
import '../../src/composite/index'
import '../../src/qr-code/index'
import '../../src/agent-avatar/index'

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

/** The author's `style` prop as the declarations of a `style` attribute. */
const declarations = (style: unknown) =>
  style && typeof style === 'object'
    ? Object.entries(style as Record<string, unknown>)
        .map(([key, value]) => `${kebab(key)}:${value};`)
        .join('')
    : ''

/** The part's own style, then the author's declarations. */
const withStyle = (attributes: string, style: unknown) => {
  const own = declarations(style)
  if (!own) return attributes
  return / style="/.test(attributes)
    ? attributes.replace(/ style="([^"]*)"/, (_, value: string) => ` style="${value}${own}"`)
    : `${attributes} style="${own}"`
}

/** The tree of one shared server instance: each part's attributes by `at(slot, inner, own, props)`. */
function tree(
  target: Primitive,
  tags: Record<string, string>,
  markup: (
    at: (slot: string, inner?: string, own?: string, props?: Record<string, unknown>) => string,
    props: Record<string, unknown>,
  ) => string,
): WebBuilder {
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: optionNames(target),
    properties: (props) => ({ [names('root')]: authoredOf(target, props).properties }),
    markup(props) {
      const { style, ...options } = props
      const instance = serverInstance(target, options)
      const at = (slot: string, inner = '', own = '', slotProps?: Record<string, unknown>) => {
        const attributes = attributesOf(instance, slot, slotProps)
        return slot === 'root'
          ? element(
              names(slot),
              tags[slot],
              withStyle(attributes, style),
              inner,
              [authoredOf(target, options).attributes, own].filter(Boolean).join(' '),
            )
          : element(names(slot), tags[slot], attributes, inner, own)
      }
      const html = markup(at, options)
      instance.destroy()
      return html
    },
  }
}

const visuallyHidden = () =>
  tree(visuallyHiddenPrimitive as unknown as Primitive, visuallyHiddenTags, (at) =>
    at('root', 'Hidden'),
  )

const skipNavLink = () =>
  tree(skipNavLinkPrimitive as unknown as Primitive, skipNavLinkTags, (at) =>
    at('root', 'Skip to content'),
  )

const sticky = (): WebBuilder => {
  const part = tree(stickyPrimitive as unknown as Primitive, stickyTags, (at) =>
    at('root', 'Announcement'),
  )
  return { ...part, markup: (props) => `<style>${STICKY_CSS}</style>${part.markup(props)}` }
}

const liveAnnouncer = () =>
  tree(liveAnnouncerPrimitive as unknown as Primitive, liveAnnouncerTags, (at) =>
    at('root', at('polite') + at('assertive')),
  )

/** The five's field and button; the guards only while the trap is active. */
const focusTrap = () =>
  tree(focusTrapPrimitive as unknown as Primitive, focusTrapTags, (at, props) => {
    const active = props.active ?? props.defaultActive ?? true
    const body = '<input aria-label="Name"><button type="button">Close</button>'
    return at('root', active ? at('beforeGuard') + body + at('afterGuard') : body)
  })

/** A Label (`label`), the Input, the Value with its text, and the Trigger named by its text (`text`). */
const clipboard = () =>
  tree(
    clipboardPrimitive as unknown as Primitive,
    clipboardTags,
    (at, { label, text, ...props }) => {
      const trigger = at(
        'trigger',
        at('indicator', 'Copy') + (text ? 'Copy link' : ''),
        '',
        text ? { text: 'Copy link' } : {},
      )
      return at(
        'root',
        (label ? at('label', 'Share link') : '') +
          at('input') +
          at('value', getClipboardInputValue(props.value as never)) +
          trigger +
          at('status'),
      )
    },
  )

/** A Face and the status region. */
const agentAvatar = () =>
  tree(agentAvatarPrimitive as unknown as Primitive, agentAvatarTags, (at) =>
    at('root', at('face') + at('status')),
  )

/** Three Items, the third disabled (and skipped with `skipped`); `grid` lays them in two columns. */
function composite(): WebBuilder {
  const target = compositePrimitive as unknown as Primitive
  const names = nameOf(target.name)
  return {
    tags: compositeTags,
    nameOf: names,
    authored: [...optionNames(target), 'disabled', 'focusable-when-disabled'],
    properties: ({ skipped: _, grid, ...props }) => ({
      [names('root')]: authoredOf(target, { ...props, cols: grid ? 2 : undefined }).properties,
    }),
    markup({ skipped, grid, ...rest }) {
      const props = { ...rest, cols: grid ? 2 : undefined }
      const instance = serverInstance(target, props)
      const item = (text: string, key: number, own: Record<string, unknown> = {}) => {
        const guess = guessCompositeIndex(instance as never, key)
        const authored = [
          own.disabled ? 'disabled' : '',
          own.focusableWhenDisabled === false ? 'focusable-when-disabled="false"' : '',
        ]
          .filter(Boolean)
          .join(' ')
        return element(
          names('item'),
          compositeTags.item,
          attributesOf(instance, 'item', { key, guess, ...own }),
          text,
          authored,
        )
      }
      const html = element(
        names('root'),
        compositeTags.root,
        attributesOf(instance, 'root'),
        item('One', 0) +
          item('Two', 1) +
          item('Three', 2, { disabled: true, focusableWhenDisabled: !skipped }),
        authoredOf(target, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

/** A Frame of the author's `<svg>` and its `<path>`; `overlay` adds an Overlay, `download` a DownloadTrigger. */
function qrCode(): WebBuilder {
  const target = qrCodePrimitive as unknown as Primitive
  const names = nameOf(target.name)
  return {
    tags: qrCodeTags,
    nameOf: names,
    authored: optionNames(target),
    properties: (props) => ({
      [names('root')]: authoredOf(target, props).properties,
    }),
    markup({ overlay, download, ...props }) {
      const instance = serverInstance(target, props)
      const frame = `<${names('frame')}><svg ${attributesOf(instance, 'frame')}><path ${attributesOf(instance, 'pattern')}></path></svg></${names('frame')}>`
      const html = element(
        names('root'),
        qrCodeTags.root,
        attributesOf(instance, 'root'),
        frame +
          (overlay
            ? element(names('overlay'), qrCodeTags.overlay, attributesOf(instance, 'overlay'))
            : '') +
          (download
            ? element(
                names('downloadTrigger'),
                qrCodeTags.downloadTrigger,
                attributesOf(instance, 'downloadTrigger', { text: 'Download' }),
                'Download',
              )
            : ''),
        authoredOf(target, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

/** The builders of BN-704's utilities: the components of one root and its own parts. */
export const utilityBuilders = (): Record<string, WebBuilder> => ({
  'visually-hidden': visuallyHidden(),
  'skip-nav-link': skipNavLink(),
  sticky: sticky(),
  'live-announcer': liveAnnouncer(),
  'focus-trap': focusTrap(),
  clipboard: clipboard(),
  composite: composite(),
  'qr-code': qrCode(),
  'agent-avatar': agentAvatar(),
})
