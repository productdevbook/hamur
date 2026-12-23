import { alertDialogPrimitive, dialogPrimitive, dialogTags } from '@hamur/ui-dom/dialog'
import {
  drawerPrimitive,
  drawerProviderPrimitive,
  drawerProviderTags,
  drawerTags,
} from '@hamur/ui-dom/drawer'
import { popconfirmPrimitive, popconfirmTags } from '@hamur/ui-dom/popconfirm'
import { popoverPrimitive, popoverTags } from '@hamur/ui-dom/popover'
import { previewCardPrimitive, previewCardTags } from '@hamur/ui-dom/preview-card'
import { toastPrimitive, toastTags } from '@hamur/ui-dom/toast'
import { truncatedTextPrimitive, truncatedTextTags } from '@hamur/ui-dom/truncated-text'
import { tooltipPrimitive, tooltipTags } from '@hamur/ui-dom/tooltip'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { renderAttributes } from '../../src/server'
import { authoredOf, element, nameOf, optionNames } from './builders'
import type { WebBuilder } from './builders'
import '../../src/popover/index'
import '../../src/popconfirm/index'
import '../../src/tooltip/index'
import '../../src/preview-card/index'
import '../../src/dialog/index'
import '../../src/alert-dialog/index'
import '../../src/drawer/index'
import '../../src/toast/index'
import '../../src/truncated-text/index'

type At = (slot: string, inner?: string, own?: string) => string

/**
 * A popup of the neutral builder (`tests/ui/src/ssr-html/builders.tsx`): the
 * trigger, then the portal element around the positioner, or the positioner in place (`inPlace`).
 */
function popup(
  primitive: unknown,
  partTags: unknown,
  tree: {
    trigger: string
    slot?: string
    own?: string
    backdrop?: boolean
    popup?(at: At): string
    /** What the portal holds when it is not a Positioner around the Popup (a dialog's). */
    portal?(at: At): string
    /** Parts after the trigger, outside the portal (a drawer's swipe area). */
    after?(at: At): string
  },
): WebBuilder {
  const target = primitive as Primitive
  const tags: Record<string, string> = { root: '', ...(partTags as Record<string, string>) }
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(target), 'keep-mounted'],
    properties: (props) => ({ [names('root')]: authoredOf(target, props).properties }),
    markup({ keepMounted, inPlace, ...props }) {
      // An empty `style` is no attribute in the five.
      const attributes = (slot: string) =>
        renderAttributes(
          target,
          slot as never,
          props as never,
          (slot === 'portal' ? { keepMounted } : undefined) as never,
        ).replace(/(?:^| )style(?:="")?(?= |$)/, '')
      const at: At = (slot, inner = '', own = '') =>
        element(names(slot), tags[slot], attributes(slot), inner, own)
      const positioner = () => at('positioner', at('popup', tree.popup?.(at) ?? ''))
      const placed = inPlace
        ? (tree.portal?.(at) ?? positioner())
        : at(
            'portal',
            tree.portal?.(at) ?? (tree.backdrop ? at('backdrop') : '') + positioner(),
            keepMounted ? 'keep-mounted' : '',
          )
      const root = names('root')
      return `<${root} ${authoredOf(target, props).attributes}>${element(
        names(tree.slot ?? 'trigger'),
        tags[tree.slot ?? 'trigger'],
        attributes(tree.slot ?? 'trigger') + (tree.own ? ` ${tree.own}` : ''),
        tree.trigger,
      )}${tree.after?.(at) ?? ''}${placed}</${root}>`
    },
  }
}

const body = (at: At) =>
  at('title', 'Title') + at('description', 'Description') + at('close', 'Close')

/** A dialog's Backdrop and Popup, the Popup inside the Viewport when there is one. */
const dialogParts = (viewport: boolean, content: (at: At) => string = body) => ({
  portal(at: At) {
    const popup = at('popup', content(at))
    return at('backdrop') + (viewport ? at('viewport', popup) : popup)
  },
})

/** The drawer inside its provider, whose indent parts have a primitive of their own. */
function drawer(): WebBuilder {
  const base = popup(drawerPrimitive, drawerTags, {
    trigger: 'Open',
    ...dialogParts(true, (at) => at('content', body(at))),
    after: (at) => at('swipeArea'),
  })
  const provider = nameOf(drawerProviderPrimitive.name)
  const own = nameOf(drawerPrimitive.name)
  const indents = ['indent', 'indentBackground']
  const attributes = (slot: string) => renderAttributes(drawerProviderPrimitive, slot as never)
  return {
    ...base,
    tags: { ...base.tags, ...drawerProviderTags },
    nameOf: (slot) => (indents.includes(slot) ? provider(slot) : own(slot)),
    transparent: [provider('root')],
    markup(props) {
      const indent = (slot: string, inner = '') =>
        `<${provider(slot)} ${attributes(slot)}>${inner}</${provider(slot)}>`
      return `<${provider('root')}>${indent('indentBackground')}${indent('indent', base.markup(props))}</${provider('root')}>`
    },
  }
}

/** A toast in its viewport: the provider and the viewport's guards are the client's. */
function toast(): WebBuilder {
  const names = nameOf(toastPrimitive.name)
  const tags: Record<string, string> = { ...toastTags, root: '' }
  const target = toastPrimitive as unknown as Primitive
  const toastOf = (props: Record<string, unknown>) => ({
    id: 'toast',
    title: 'Title',
    description: 'Description',
    ...props,
  })
  return {
    tags,
    nameOf: names,
    authored: [],
    properties: (props) => ({ [names('toast')]: { toast: toastOf(props) } }),
    markup({ inPlace, ...props }) {
      const own = { key: 'toast', toast: toastOf(props) }
      const at = (slot: string, inner = '', authored = '') =>
        element(
          names(slot),
          tags[slot],
          renderAttributes(target, slot as never, {} as never, own as never).replace(
            /(?:^| )style(?:="")?(?= |$)/,
            '',
          ),
          inner,
          authored,
        )
      const root = at(
        'toast',
        at(
          'content',
          at('title', 'Title') +
            at('description', 'Description') +
            at('action', 'Undo') +
            at('close', 'Close'),
        ),
      )
      const viewport = at('viewport', root)
      return `<${names('root')}>${inPlace ? viewport : at('portal', viewport)}</${names('root')}>`
    },
  }
}

export const popupBuilders = (): Record<string, WebBuilder> => ({
  dialog: popup(dialogPrimitive, dialogTags, { trigger: 'Open', ...dialogParts(true) }),
  'alert-dialog': popup(alertDialogPrimitive, dialogTags, {
    trigger: 'Open',
    ...dialogParts(false),
  }),
  drawer: drawer(),
  toast: toast(),
  popover: popup(popoverPrimitive, popoverTags, {
    trigger: 'Open',
    backdrop: true,
    popup: (at) =>
      at('arrow') + at('title', 'Title') + at('description', 'Description') + at('close', 'Close'),
  }),
  popconfirm: popup(popconfirmPrimitive, popconfirmTags, {
    trigger: 'Delete',
    popup: (at) =>
      at('arrow') +
      at('title', 'Delete this row?') +
      at('description', 'It cannot be restored.') +
      at('cancel', 'Cancel') +
      at('confirm', 'Delete'),
  }),
  tooltip: popup(tooltipPrimitive, tooltipTags, {
    trigger: 'Open',
    own: 'type="button"',
    popup: (at) => at('arrow') + 'Tip',
  }),
  'truncated-text': popup(truncatedTextPrimitive, truncatedTextTags, {
    slot: 'text',
    trigger: 'packages/app/src/components/Navigation.tsx',
    popup: (at) => at('arrow') + 'packages/app/src/components/Navigation.tsx',
  }),
  'preview-card': popup(previewCardPrimitive, previewCardTags, {
    trigger: 'Open',
    own: 'href="#"',
    backdrop: true,
    popup: (at) => at('arrow') + 'Card',
  }),
})
