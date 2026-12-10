/**
 * The components with an open state (a `Root` with `open`/`onOpenChange`, or Accordion's items),
 * by docs id, and how the harness opens and closes each one. Every framework's fixture renders
 * 200 children in the popup (or panel): the component's own items where it has them, plain
 * `<p data-bench-item>` elsewhere. Read by the pages (`common.ts`) and the driver (`runtime.ts`).
 */
export type Gesture = 'click' | 'hover' | 'contextmenu'

export interface PopupSpec {
  /** How the trigger (`[data-bench-trigger]`) is driven to open. */
  open: Gesture
  /** `escape`: an Escape keydown on the focused element; `click`: the trigger again. */
  close: 'escape' | 'click'
  /** The popup or panel: open when it matches with all items in the DOM, closed when none matches. */
  popup: string
  /** One of the 200 children. */
  item: string
}

const bench = { popup: '[data-bench-popup]', item: '[data-bench-item]' }

export const POPUPS = {
  accordion: { open: 'click', close: 'click', ...bench },
  'alert-dialog': { open: 'click', close: 'escape', ...bench },
  autocomplete: {
    open: 'click',
    close: 'escape',
    popup: '[data-bench-popup]',
    item: '[role=option]',
  },
  collapsible: { open: 'click', close: 'click', ...bench },
  combobox: { open: 'click', close: 'escape', popup: '[data-bench-popup]', item: '[role=option]' },
  'context-menu': {
    open: 'contextmenu',
    close: 'escape',
    popup: '[role=menu]',
    item: '[role=menuitem]',
  },
  // Dialog and Menu keep the selectors of the first six-component runs.
  dialog: { open: 'click', close: 'escape', popup: '[role=dialog]', item: '[data-bench-item]' },
  drawer: { open: 'click', close: 'escape', ...bench },
  menu: { open: 'click', close: 'escape', popup: '[role=menu]', item: '[role=menuitem]' },
  popover: { open: 'click', close: 'escape', ...bench },
  'preview-card': { open: 'hover', close: 'escape', ...bench },
  // Select keeps its popup mounted once opened (upstream does too): open and closed are read from
  // `data-open`, and later opens do not mount the items again.
  select: {
    open: 'click',
    close: 'escape',
    popup: '[data-bench-popup][data-open]',
    item: '[role=option]',
  },
  tooltip: { open: 'hover', close: 'escape', ...bench },
} satisfies Record<string, PopupSpec>

export type PopupKind = keyof typeof POPUPS
export const POPUP_KINDS = Object.keys(POPUPS) as PopupKind[]
export type Kind = 'switches' | PopupKind
