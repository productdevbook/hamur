/**
 * The styled layer's components by group, as 10 · UI orders them (Component groups and order), by
 * shadcn's slug or Base UI's ID. `/ui/components` lists each one `registry.ts` builds with its
 * frameworks and the rest as "coming soon"; an item `registry.ts` adds that is in no group here
 * shows under "More", so no item is ever missing from the index.
 */
export const UI_GROUPS: { name: string; items: string[] }[] = [
  { name: 'First items', items: ['button', 'dialog'] },
  {
    name: 'Style only',
    items: [
      'card',
      'badge',
      'alert',
      'skeleton',
      'table',
      'breadcrumb',
      'pagination',
      'kbd',
      'spinner',
      'empty',
      'item',
      'button-group',
      'input-group',
      'typography',
      'aspect-ratio',
    ],
  },
  {
    name: 'Form controls',
    items: [
      'input',
      'textarea',
      'textarea-autosize',
      'label',
      'checkbox',
      'checkbox-group',
      'radio-group',
      'switch',
      'slider',
      'angle-slider',
      'toggle',
      'toggle-group',
      'segment-group',
      'select',
      'native-select',
      'combobox',
      'autocomplete',
      'field',
      'repeater',
      'number-field',
      'password-input',
      'inline-completion',
      'masked-input',
      'payment-card',
      'currency-input',
      'rating',
      'voice-recorder',
      'file-upload',
      'prompt-input',
      'color-picker',
      'color-swatch-picker',
      'tree-select',
      'date-field',
      'time-field',
      'duration-field',
      'date-time-field',
      'month-field',
      'year-field',
      'listbox',
      'transfer-list',
      'tags-input',
      'token-field',
      'mention-input',
      'emoji-picker',
      'phone-input',
      'editable',
      'search-field',
      'search-highlight',
      'clipboard',
      'cascader',
      'camera-capture',
      'image-cropper',
      'signature-pad',
    ],
  },
  {
    name: 'Overlays and menus',
    items: [
      'alert-dialog',
      'loading-overlay',
      'sheet',
      'popover',
      'popconfirm',
      'tooltip',
      'citation',
      'truncated-text',
      'hover-card',
      'dropdown-menu',
      'context-menu',
      'menubar',
      'navigation-menu',
      'tour',
      'floating-panel',
      'focus-trap',
      'lightbox',
    ],
  },
  {
    name: 'Disclosure and display',
    items: [
      'accordion',
      'reasoning-disclosure',
      'collapsible',
      'tabs',
      'avatar',
      'agent-avatar',
      'qr-code',
      'progress',
      'meter',
      'meter-group',
      'progress-group',
      'timer',
      'marquee',
      'stories',
      'media-player',
      'animated-image',
      'zoomable-view',
      'image-compare',
      'rating-display',
      'attachment',
      'color-swatch',
      'scroll-area',
      'separator',
      'toolbar',
      'swipe-actions',
      'tree',
      'treegrid',
      'json-tree-view',
      'grid-list',
      'stepper',
      'tag-group',
      'skip-nav-link',
      'overflow-list',
      'alphabet-index',
      'announcement-banner',
      'bottom-navigation',
      'drill-down-menu',
      'header',
      'link-card',
      'list-detail',
      'save-bar',
      'section-nav',
      'table-of-contents',
      'log',
      'message-thread',
      'infinite-scroll',
    ],
  },
  {
    name: 'On our primitives',
    items: ['toast', 'sonner', 'drawer', 'input-otp', 'command', 'spotlight'],
  },
  { name: 'Form and Sidebar', items: ['form', 'sidebar'] },
  { name: 'Libraries', items: ['data-table', 'carousel', 'chart'] },
  {
    name: 'New components',
    items: [
      'calendar',
      'range-calendar',
      'date-picker',
      'date-range-picker',
      'time-picker',
      'wheel-picker',
      'time-range-picker',
      'month-calendar',
      'month-range-calendar',
      'year-calendar',
      'year-range-calendar',
      'month-picker',
      'month-range-picker',
      'year-picker',
      'year-range-picker',
      'week-calendar',
      'week-picker',
      'calendar-heatmap',
      'sortable-list',
      'scheduler',
      'availability-grid',
      'resizable',
    ],
  },
]

const WORDS: Record<string, string> = { otp: 'OTP' }

/** A slug's title until `registry.ts` gives one: `input-otp` → `Input OTP`. */
export const titleOf = (slug: string) =>
  slug
    .split('-')
    .map((w) => WORDS[w] ?? w[0].toUpperCase() + w.slice(1))
    .join(' ')

/**
 * A shadcn slug with no registry item of its own, whose page points to the item that stands in for
 * it: `/ui/components/sonner` says Toast replaces shadcn's Sonner (BN-331, question 9). The index
 * and the landing link it with "see <item>", the sidebar links it, and none counts it as soon.
 */
export const POINTERS: Record<string, string> = { sonner: 'toast' }

/** Typography is a page of class examples, not a registry item (BN-331, question 11). */
export const DOCS_ONLY = new Set(['typography'])

/** The slugs still to build: every planned one with no item in `built`, no pointer page and no docs page. */
export const soonOf = (built: Set<string>) =>
  UI_GROUPS.flatMap((g) => g.items).filter(
    (name) => !built.has(name) && !(name in POINTERS) && !DOCS_ONLY.has(name),
  )

/**
 * The headless component a styled item wraps where its shadcn name is not Base UI's ID (the docs
 * page's id): the sidebar switch and the cross-links go from one to the other. Every other item
 * wraps the component of its own name, if the docs have it.
 */
const HEADLESS_OF: Record<string, string> = {
  command: 'autocomplete',
  resizable: 'splitter',
  'dropdown-menu': 'menu',
  'hover-card': 'preview-card',
  'input-otp': 'otp-field',
  sheet: 'dialog',
}

/** The docs page id a styled item wraps (before checking the docs have it). */
export const headlessOf = (name: string) => HEADLESS_OF[name] ?? name

/**
 * The styled item for a docs page: the item of the same name, else the first that wraps it
 * (Menu → Dropdown Menu); null when the styled layer has none.
 */
export const styledOf = (docId: string, names: string[]) =>
  names.includes(docId) ? docId : (names.find((name) => HEADLESS_OF[name] === docId || (docId === 'radio' && name === 'radio-group')) ?? null)
