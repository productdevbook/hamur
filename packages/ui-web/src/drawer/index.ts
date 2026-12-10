import {
  createDrawerHandle,
  DrawerHandle,
  drawerPrimitive,
  drawerTags,
  drawerVirtualKeyboard,
} from '@hamur/ui-dom/drawer'
import { keyOf } from '../internals/composite'
import { definePopup } from '../internals/popup'
import type { PopupEntry } from '../internals/popup'
import { instanceOf, parentOf } from '../internals/primitive'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { DrawerProvider } from './provider/index'

const ROOT = `${ELEMENT_PREFIX}-drawer`
const PROVIDER = `${ROOT}-provider`

/** The instance of the closest `<hamur-drawer-provider>`, which the drawer reports to while it is open. */
function providerOf(host: Element) {
  for (let node = parentOf(host); node; node = parentOf(node))
    if (node.localName === PROVIDER) return instanceOf(node) ?? null
  return null
}

const KEYBOARD = `${ELEMENT_PREFIX}-drawer-virtual-keyboard-provider`
const Base = (typeof HTMLElement === 'undefined' ? Object : HTMLElement) as typeof HTMLElement

/** Keyboard-aware focus and scroll handling for the drawer around it: `<hamur-drawer-virtual-keyboard-provider>`. */
class DrawerVirtualKeyboardProvider extends Base {
  #release: (() => void) | undefined

  connectedCallback() {
    this.style.display = 'contents'
    for (let node = parentOf(this); node && !this.#release; node = parentOf(node)) {
      const instance = node.localName === ROOT ? instanceOf(node) : undefined
      if (instance) this.#release = drawerVirtualKeyboard(instance).connect()
    }
  }

  disconnectedCallback() {
    this.#release?.()
    this.#release = undefined
  }
}

if (typeof customElements !== 'undefined' && !customElements.get(KEYBOARD))
  customElements.define(KEYBOARD, DrawerVirtualKeyboardProvider)

/** A panel that slides in from an edge of the screen: `<hamur-drawer>` and its parts. */
export const Drawer: PopupEntry<
  typeof drawerPrimitive,
  typeof drawerTags,
  typeof DrawerHandle,
  typeof createDrawerHandle
> & {
  Provider: typeof DrawerProvider.Root
  Indent: typeof DrawerProvider.Indent
  IndentBackground: typeof DrawerProvider.IndentBackground
  VirtualKeyboardProvider: typeof DrawerVirtualKeyboardProvider
} = {
  ...definePopup(drawerPrimitive, drawerTags, {
    parts: {
      root: { options: (host) => ({ provider: providerOf(host) }) },
      swipeArea: { options: (host) => ({ key: host.id || keyOf(host) }) },
    },
  }),
  Provider: DrawerProvider.Root,
  Indent: DrawerProvider.Indent,
  IndentBackground: DrawerProvider.IndentBackground,
  VirtualKeyboardProvider: DrawerVirtualKeyboardProvider,
  Handle: DrawerHandle,
  createHandle: createDrawerHandle,
}

export { DrawerHandle, createDrawerHandle }
