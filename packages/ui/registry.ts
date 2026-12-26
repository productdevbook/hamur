/**
 * The component list of the styled layer (docs/design/10-ui.md). `scripts/build-registry.ts`
 * (BN-311) turns each entry into one shadcn registry item per ready framework; a framework not in
 * an entry's `ready` gets no item. Raise an entry's `version` whenever its emitted content changes:
 * `registry-lock.json` fails the build otherwise.
 */

export const frameworks = ['react', 'vue', 'svelte', 'angular', 'solid'] as const

export type Framework = (typeof frameworks)[number]

/** shadcn's registry item types this layer emits. */
export type RegistryItemType = 'registry:ui' | 'registry:lib' | 'registry:theme'

export interface RegistryFile {
  /** Source path, relative to `packages/ui`. */
  path: string
  /**
   * Where the file lands in the app, with shadcn's target placeholders (`@ui/button.tsx`,
   * `@ui/button/Button.vue`, `@lib/utils.ts`), which resolve to the aliases of `components.json`.
   */
  target: string
}

/** The sources of a `registry:theme` item, relative to `packages/ui`. */
export interface RegistryTheme {
  /** `@custom-variant`, the `@theme inline` mapping (`cssVars.theme`) and the base layer. */
  base: string
  /** The token values: `:root` (`cssVars.light`) and `.dark` (`cssVars.dark`). */
  colors: string
  /** CSS packages the item's `css` imports first (`@import "tw-animate-css"`). */
  imports: string[]
}

export interface RegistryEntry {
  /** shadcn's slug (`button`), or Base UI's component ID where shadcn has none. */
  name: string
  title: string
  type: RegistryItemType
  /** Semver of the copied files; bumped whenever their emitted hash changes. */
  version: string
  /** npm packages the copied files import, per framework. */
  dependencies: Partial<Record<Framework, string[]>>
  /**
   * The packages among them that only a browser can evaluate: the files import them in a
   * `*.client.ts` module of the item, loaded with `import()`.
   */
  browserOnly?: string[]
  /** Other items of this registry, by name; emitted as URLs (`<origin>/r/<fw>/<name>.json`). */
  registryDependencies: string[]
  files: Partial<Record<Framework, RegistryFile[]>>
  /** A `registry:theme` item's tokens; such an item has no files. */
  theme?: RegistryTheme
  /** The frameworks whose files are written and tested. */
  ready: Framework[]
}

const dialogParts = [
  'Dialog',
  'DialogClose',
  'DialogContent',
  'DialogDescription',
  'DialogFooter',
  'DialogHeader',
  'DialogOverlay',
  'DialogPortal',
  'DialogTitle',
  'DialogTrigger',
]

function vueDialogFile(name: string, ext = '.vue'): RegistryFile {
  return { path: `vue/dialog/${name}${ext}`, target: `@ui/dialog/${name}${ext}` }
}

const svelteDialogParts = [
  'dialog',
  'dialog-close',
  'dialog-content',
  'dialog-description',
  'dialog-footer',
  'dialog-header',
  'dialog-overlay',
  'dialog-portal',
  'dialog-title',
  'dialog-trigger',
]

function svelteDialogFile(file: string): RegistryFile {
  return { path: `svelte/dialog/${file}`, target: `@ui/dialog/${file}` }
}

const cva = 'class-variance-authority'

/** `card-action` → `CardAction`: a Vue SFC is named for the part, a Svelte file for its slug. */
function pascal(part: string) {
  return part.replace(/(?:^|-)([a-z])/g, (_, letter: string) => letter.toUpperCase())
}

/** `vue/card/Card.vue` at `@ui/card/Card.vue`: the source path without its framework folder. */
function at(path: string): RegistryFile {
  return { path, target: `@ui/${path.slice(path.indexOf('/') + 1)}` }
}

/**
 * The files of an item in each framework's shadcn port layout: one file at `@ui/<name>.tsx`
 * (React, Solid), a folder of one component per part plus `index.ts` (Vue's `<Part>.vue`,
 * Svelte's `<part>.svelte`) and `@ui/<name>/<name>.ts` (Angular). `parts` are the Svelte slugs,
 * the item's root first; a part in `only` is a file of those frameworks' folders alone, and a part
 * in `fileNames` takes that framework's file name (without the extension) in place of the slug's.
 */
function styleFiles(
  name: string,
  parts: string[],
  only: Record<string, Framework[]> = {},
  fileNames: Record<string, FileNames> = {},
): Partial<Record<Framework, RegistryFile[]>> {
  const of = (fw: Framework) => parts.filter((part) => only[part]?.includes(fw) ?? true)
  return {
    react: [at(`react/${name}.tsx`)],
    vue: [
      ...of('vue').map((part) => at(`vue/${name}/${fileNames[part]?.vue ?? pascal(part)}.vue`)),
      at(`vue/${name}/index.ts`),
    ],
    svelte: [
      ...of('svelte').map((part) => at(`svelte/${name}/${fileNames[part]?.svelte ?? part}.svelte`)),
      at(`svelte/${name}/index.ts`),
    ],
    angular: [at(`angular/${name}/${name}.ts`)],
    solid: [at(`solid/${name}.tsx`)],
  }
}

/** A part's file name in the folder frameworks, where it is not the slug's (Vue's PascalCase). */
type FileNames = Partial<Record<'vue' | 'svelte', string>>

interface StyleItem {
  name: string
  title: string
  /** See `RegistryEntry.browserOnly`. */
  browserOnly?: string[]
  /** The `<name>-<module>.client.ts` modules of each framework's files. */
  clientModules?: string[]
  /** The parts beside the root (`card-action`, …), as Svelte names its files. */
  parts?: string[]
  /** Parts that only some frameworks' folders have (`clear` → Vue's `ComboboxClear.vue`). */
  only?: Record<string, Framework[]>
  /**
   * Parts whose file a folder framework names otherwise (`scrollbar` → Vue's `ScrollBar.vue`,
   * shadcn-vue's name and React's export, not `ScrollAreaScrollbar.vue`). The item's own name is
   * its root (`input-otp` → Vue's `InputOTP.vue`).
   */
  fileNames?: Record<string, FileNames>
  /** Whether the files import the framework's `@hamur/ui-<fw>`. */
  base?: boolean
  /** Whether the files import class-variance-authority. */
  cva?: boolean
  /** A framework whose files import other packages than the rest. */
  dependencies?: Partial<Record<Framework, string[]>>
  registryDependencies?: string[]
  /** The item's version (all frameworks share it), when it has risen past `0.1.0`. */
  version?: string
  /**
   * The frameworks the item is ready in, when not all five yet (a group that comes React first,
   * as group 2b did). Only their files are listed; the others join by widening this list.
   */
  ready?: Framework[]
}

/**
 * An item on `utils`, ready in every framework unless `ready` says otherwise: the style-only items
 * of group 1 (BN-319), the form controls of group 2a (BN-320), the overlays and menus of group 2b
 * (BN-321), the disclosure and display items of group 2c (BN-322), the replacements of group 2d
 * (BN-323) and Form and Sidebar (BN-324).
 */
function styleItem(item: StyleItem): RegistryEntry {
  const ready = item.ready ?? [...frameworks]
  const clientFiles = (fw: Framework) =>
    (item.clientModules ?? []).map((module) => {
      const folder = fw === 'react' || fw === 'solid' ? fw : `${fw}/${item.name}`
      return at(`${folder}/${item.name}-${module}.client.ts`)
    })
  const shared = (fw: Framework) => [
    ...(item.base ? [`@hamur/ui-${fw}`] : []),
    ...(item.cva ? [cva] : []),
  ]
  return {
    name: item.name,
    title: item.title,
    type: 'registry:ui',
    version: item.version ?? '0.1.0',
    dependencies: Object.fromEntries(
      frameworks.map((fw) => [fw, item.dependencies?.[fw] ?? shared(fw)]),
    ),
    registryDependencies: ['utils', ...(item.registryDependencies ?? [])],
    files: Object.fromEntries(
      Object.entries(
        styleFiles(
          item.name,
          [item.name, ...(item.parts ?? []).map((part) => `${item.name}-${part}`)],
          Object.fromEntries(
            Object.entries(item.only ?? {}).map(([part, fws]) => [`${item.name}-${part}`, fws]),
          ),
          Object.fromEntries(
            Object.entries(item.fileNames ?? {}).map(([part, names]) => [
              part === item.name ? part : `${item.name}-${part}`,
              names,
            ]),
          ),
        ),
      )
        .filter(([fw]) => ready.includes(fw as Framework))
        .map(([fw, files]) => [fw, [...files, ...clientFiles(fw as Framework)]]),
    ),
    browserOnly: item.browserOnly,
    ready,
  }
}

/**
 * A preset theme, `theme-<color>`: `tokens/base.css` with the values of `tokens/themes/<color>.css`
 * (shadcn's base colors, BN-318). Button and Dialog do not depend on it (10 · UI, BN-311).
 */
function themeEntry(color: string, title: string, version: string): RegistryEntry {
  return {
    name: `theme-${color}`,
    title: `Theme: ${title}`,
    type: 'registry:theme',
    version,
    // The animation utilities (`animate-in`, `fade-in-0`) of the overlays' class strings.
    dependencies: Object.fromEntries(frameworks.map((fw) => [fw, ['tw-animate-css']])),
    registryDependencies: [],
    files: {},
    theme: {
      base: 'tokens/base.css',
      colors: `tokens/themes/${color}.css`,
      imports: ['tw-animate-css'],
    },
    ready: [...frameworks],
  }
}

/** The parts beside the root of Dropdown Menu and Context Menu (Menubar adds `menu`). */
const menuParts = [
  'link-item',
  'checkbox-item',
  'content',
  'group',
  'item',
  'label',
  'portal',
  'radio-group',
  'radio-item',
  'separator',
  'shortcut',
  'sub',
  'sub-content',
  'sub-trigger',
  'trigger',
]

export const registry: RegistryEntry[] = [
  {
    name: 'utils',
    title: 'Utils',
    type: 'registry:lib',
    version: '0.1.0',
    dependencies: {
      react: ['clsx', 'tailwind-merge'],
      vue: ['clsx', 'tailwind-merge'],
      svelte: ['clsx', 'tailwind-merge'],
      angular: ['clsx', 'tailwind-merge'],
      solid: ['clsx', 'tailwind-merge'],
    },
    registryDependencies: [],
    files: Object.fromEntries(
      frameworks.map((fw) => [fw, [{ path: 'styles/utils.ts', target: '@lib/utils.ts' }]]),
    ),
    ready: [...frameworks],
  },
  // 0.1.1: the accordion-down/-up keyframes in `@theme inline`, reading Base UI's
  // `--accordion-panel-height` (BN-322).
  themeEntry('neutral', 'Neutral', '0.1.2'),
  // shadcn's other base colors (BN-318), with the same `base.css`.
  themeEntry('stone', 'Stone', '0.1.1'),
  themeEntry('zinc', 'Zinc', '0.1.1'),
  themeEntry('gray', 'Gray', '0.1.1'),
  themeEntry('slate', 'Slate', '0.1.1'),
  {
    name: 'button',
    title: 'Button',
    type: 'registry:ui',
    version: '0.1.5',
    dependencies: {
      react: ['@hamur/ui-react', 'class-variance-authority'],
      vue: ['@hamur/ui-vue', 'class-variance-authority'],
      svelte: ['@hamur/ui-svelte', 'class-variance-authority'],
      angular: ['@hamur/ui-angular', 'class-variance-authority'],
      solid: ['@hamur/ui-solid', 'class-variance-authority'],
    },
    registryDependencies: ['utils'],
    // The style module the files import (`styles/button.ts`) is written into the file where the
    // framework's shadcn port keeps the variants: `button.tsx`, Vue's `index.ts` (10 · Markup rules).
    files: {
      react: [{ path: 'react/button.tsx', target: '@ui/button.tsx' }],
      vue: [
        { path: 'vue/button/Button.vue', target: '@ui/button/Button.vue' },
        { path: 'vue/button/index.ts', target: '@ui/button/index.ts' },
      ],
      svelte: [
        { path: 'svelte/button/button.svelte', target: '@ui/button/button.svelte' },
        { path: 'svelte/button/index.ts', target: '@ui/button/index.ts' },
      ],
      angular: [{ path: 'angular/button/button.ts', target: '@ui/button/button.ts' }],
      solid: [{ path: 'solid/button.tsx', target: '@ui/button.tsx' }],
    },
    ready: [...frameworks],
  },
  {
    name: 'dialog',
    title: 'Dialog',
    type: 'registry:ui',
    // 0.1.2: DialogFooter's close button keeps the Button's `data-slot` over Base UI's (decision 90).
    version: '0.1.6',
    dependencies: {
      react: ['@hamur/ui-react'],
      vue: ['@hamur/ui-vue'],
      svelte: ['@hamur/ui-svelte'],
      angular: ['@hamur/ui-angular'],
      solid: ['@hamur/ui-solid'],
    },
    registryDependencies: ['utils', 'button'],
    files: {
      react: [{ path: 'react/dialog.tsx', target: '@ui/dialog.tsx' }],
      vue: [...dialogParts.map((part) => vueDialogFile(part)), vueDialogFile('index', '.ts')],
      svelte: [
        ...svelteDialogParts.map((part) => svelteDialogFile(`${part}.svelte`)),
        svelteDialogFile('index.ts'),
      ],
      angular: [{ path: 'angular/dialog/dialog.ts', target: '@ui/dialog/dialog.ts' }],
      solid: [{ path: 'solid/dialog.tsx', target: '@ui/dialog.tsx' }],
    },
    ready: [...frameworks],
  },
  // Group 1, style only (BN-319). `separator`, `input` and `textarea` belong to group 2 (BN-320,
  // BN-322) but come here as the dependencies of Item, Button Group and Input Group.
  styleItem({
    name: 'card',
    title: 'Card',
    parts: ['action', 'content', 'description', 'footer', 'header', 'title'],
  }),
  styleItem({ name: 'badge', version: '0.1.3', title: 'Badge', base: true, cva: true }),
  styleItem({
    name: 'alert',
    title: 'Alert',
    cva: true,
    parts: ['action', 'description', 'title'],
  }),
  styleItem({ name: 'skeleton', title: 'Skeleton' }),
  styleItem({
    name: 'table',
    title: 'Table',
    parts: ['body', 'caption', 'cell', 'footer', 'head', 'header', 'row'],
  }),
  styleItem({
    name: 'breadcrumb',
    title: 'Breadcrumb',
    // 0.1.1: the headless Breadcrumb; `BreadcrumbPage` drops `role` and `aria-disabled`.
    version: '0.1.5',
    base: true,
    parts: ['ellipsis', 'item', 'link', 'list', 'page', 'separator'],
  }),
  styleItem({
    name: 'pagination',
    title: 'Pagination',
    version: '0.1.4',
    parts: ['content', 'ellipsis', 'item', 'link', 'next', 'previous'],
    base: true,
    dependencies: {
      vue: ['@hamur/ui-vue', cva],
      angular: ['@hamur/ui-angular', cva],
    },
    registryDependencies: ['button'],
  }),
  styleItem({ name: 'kbd', title: 'Kbd', parts: ['group'] }),
  styleItem({ name: 'spinner', title: 'Spinner' }),
  styleItem({
    name: 'empty',
    title: 'Empty',
    cva: true,
    parts: ['content', 'description', 'header', 'media', 'title'],
  }),
  styleItem({ name: 'separator', version: '0.1.2', title: 'Separator', base: true }),
  styleItem({
    name: 'item',
    version: '0.1.2',
    title: 'Item',
    base: true,
    cva: true,
    parts: [
      'actions',
      'content',
      'description',
      'footer',
      'group',
      'header',
      'media',
      'separator',
      'title',
    ],
    registryDependencies: ['separator'],
  }),
  styleItem({
    name: 'button-group',
    version: '0.1.2',
    title: 'Button Group',
    base: true,
    cva: true,
    parts: ['separator', 'text'],
    registryDependencies: ['separator'],
  }),
  styleItem({ name: 'input', version: '0.1.2', title: 'Input', base: true }),
  styleItem({ name: 'textarea', title: 'Textarea' }),
  styleItem({
    name: 'input-group',
    title: 'Input Group',
    version: '0.1.4',
    cva: true,
    parts: ['addon', 'button', 'input', 'text', 'textarea'],
    // Angular's button puts the Base UI Angular Button on the host element.
    dependencies: { angular: ['@hamur/ui-angular', cva] },
    registryDependencies: ['button', 'input', 'textarea'],
  }),
  styleItem({ name: 'aspect-ratio', title: 'Aspect Ratio' }),
  // Group 2a, form controls (BN-320). Input and Textarea came with group 1. `checkbox-group` and
  // `number-field` have no shadcn item and take Base UI's IDs (BN-331).
  styleItem({ name: 'label', title: 'Label' }),
  styleItem({ name: 'checkbox', version: '0.1.6', title: 'Checkbox', base: true }),
  styleItem({ name: 'checkbox-group', version: '0.1.3', title: 'Checkbox Group', base: true }),
  styleItem({
    name: 'radio-group',
    version: '0.1.5',
    title: 'Radio Group',
    base: true,
    parts: ['item'],
  }),
  styleItem({ name: 'switch', version: '0.1.6', title: 'Switch', base: true }),
  // 0.1.1: Angular's Slider defaults thumbAlignment to edge through provideDefaultInputs.
  styleItem({ name: 'slider', title: 'Slider', version: '0.1.8', base: true }),
  styleItem({ name: 'toggle', version: '0.1.3', title: 'Toggle', base: true, cva: true }),
  styleItem({
    name: 'toggle-group',
    version: '0.1.3',
    title: 'Toggle Group',
    base: true,
    cva: true,
    parts: ['item'],
    registryDependencies: ['toggle'],
  }),
  styleItem({
    name: 'segment-group',
    title: 'Segment Group',
    version: '0.1.4',
    base: true,
    parts: ['indicator', 'item'],
  }),
  styleItem({
    name: 'select',
    title: 'Select',
    // 0.1.1: Angular's SelectContent gives the positioner React's sideOffset of 4 through
    // provideDefaultInputs.
    version: '0.1.10',
    base: true,
    parts: [
      'content',
      'group',
      'item',
      'label',
      'trigger-label',
      'scroll-down-button',
      'scroll-up-button',
      'separator',
      'trigger',
      'value',
    ],
  }),
  styleItem({ name: 'native-select', title: 'Native Select', parts: ['opt-group', 'option'] }),
  styleItem({
    name: 'combobox',
    title: 'Combobox',
    // 0.1.1: Vue's ComboboxList passes on the `item` slot, and `useComboboxAnchor` takes a plain
    // `ref="anchor"` on ComboboxChips (BN-320). 0.1.2: Angular's ComboboxContent gives the
    // positioner align start and sideOffset 6 through provideDefaultInputs. 0.1.4: ComboboxInput
    // names its input `input-group-control` over Base UI's `data-slot` (decision 90). The version
    // is per item, so every framework rises.
    version: '0.1.16',
    base: true,
    parts: [
      'row',
      'status',
      'chip',
      'chips',
      'chips-input',
      'clear',
      'collection',
      'content',
      'empty',
      'group',
      'input',
      'item',
      'label',
      'trigger-label',
      'list',
      'separator',
      'trigger',
      'value',
    ],
    // Vue's `ComboboxClear.vue` is a file of the folder that `index.ts` does not export, as in
    // shadcn-vue; Svelte has no clear part.
    only: { clear: ['vue'] },
    registryDependencies: ['button', 'input-group'],
  }),
  styleItem({
    name: 'field',
    title: 'Field',
    version: '0.1.5',
    base: true,
    cva: true,
    parts: [
      'item',
      'content',
      'description',
      'error',
      'group',
      'label',
      'legend',
      'separator',
      'set',
      'title',
    ],
    registryDependencies: ['label', 'separator'],
  }),
  styleItem({
    name: 'number-field',
    version: '0.1.3',
    title: 'Number Field',
    base: true,
    parts: ['decrement', 'group', 'increment', 'input', 'scrub-area', 'scrub-area-cursor'],
  }),
  // Group 2b, overlays and menus (BN-321). `hover-card` is Base UI's PreviewCard, `dropdown-menu`
  // its Menu; Sheet is a Dialog, and Menubar is built from `dropdown-menu`'s parts.
  styleItem({
    name: 'alert-dialog',
    version: '0.1.3',
    title: 'Alert Dialog',
    base: true,
    parts: [
      'action',
      'cancel',
      'content',
      'description',
      'footer',
      'header',
      'media',
      'overlay',
      'portal',
      'title',
      'trigger',
    ],
    // Vue's AlertDialogCancel types its variant and size with cva's `VariantProps`.
    dependencies: { vue: ['@hamur/ui-vue', cva] },
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'sheet',
    title: 'Sheet',
    version: '0.1.5',
    base: true,
    parts: ['close', 'content', 'description', 'footer', 'header', 'title', 'trigger'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'popover',
    version: '0.1.8',
    title: 'Popover',
    base: true,
    registryDependencies: ['button'],
    parts: ['close', 'content', 'description', 'header', 'title', 'trigger'],
  }),
  styleItem({
    name: 'tooltip',
    version: '0.1.5',
    title: 'Tooltip',
    base: true,
    parts: ['content', 'provider', 'trigger'],
  }),
  styleItem({
    name: 'hover-card',
    version: '0.1.5',
    title: 'Hover Card',
    base: true,
    parts: ['content', 'trigger'],
  }),
  styleItem({
    name: 'dropdown-menu',
    title: 'Dropdown Menu',
    version: '0.1.8',
    base: true,
    parts: [...menuParts, 'input', 'list', 'clear', 'empty'].toSorted(),
  }),
  styleItem({
    name: 'context-menu',
    title: 'Context Menu',
    version: '0.1.7',
    base: true,
    parts: menuParts,
  }),
  styleItem({
    name: 'menubar',
    title: 'Menubar',
    version: '0.1.7',
    base: true,
    parts: [...menuParts, 'menu'].toSorted(),
    registryDependencies: ['dropdown-menu'],
  }),
  styleItem({
    name: 'navigation-menu',
    version: '0.1.5',
    title: 'Navigation Menu',
    base: true,
    cva: true,
    parts: ['content', 'indicator', 'item', 'link', 'list', 'positioner', 'trigger'],
  }),
  // Group 2c, disclosure and display (BN-322). Separator came with group 1. `meter`
  // and `toolbar` have no shadcn item and take Base UI's IDs (BN-331); Toolbar's buttons take
  // `button`'s variants.
  styleItem({
    name: 'accordion',
    version: '0.1.4',
    title: 'Accordion',
    base: true,
    parts: ['content', 'item', 'trigger'],
  }),
  styleItem({
    name: 'collapsible',
    version: '0.1.2',
    title: 'Collapsible',
    base: true,
    parts: ['content', 'trigger'],
  }),
  styleItem({
    name: 'tabs',
    title: 'Tabs',
    version: '0.1.5',
    base: true,
    cva: true,
    parts: ['content', 'list', 'trigger'],
  }),
  styleItem({
    name: 'avatar',
    title: 'Avatar',
    version: '0.1.3',
    base: true,
    parts: ['badge', 'fallback', 'group', 'group-count', 'image'],
  }),
  styleItem({
    name: 'progress',
    version: '0.1.3',
    title: 'Progress',
    base: true,
    parts: ['indicator', 'label', 'track', 'value'],
  }),
  styleItem({
    name: 'meter',
    version: '0.1.3',
    title: 'Meter',
    base: true,
    parts: ['indicator', 'label', 'track', 'value'],
  }),
  styleItem({
    name: 'scroll-area',
    version: '0.1.4',
    title: 'Scroll Area',
    base: true,
    parts: ['scrollbar'],
    fileNames: { scrollbar: { vue: 'ScrollBar' } },
  }),
  styleItem({
    name: 'toolbar',
    version: '0.1.2',
    title: 'Toolbar',
    base: true,
    cva: true,
    parts: ['button', 'group', 'input', 'link', 'separator'],
    registryDependencies: ['button'],
  }),
  // Group 2d, the components shadcn takes from other libraries (BN-323), each on our primitive: `toast` (Toast, in place of shadcn's `sonner`, BN-331 question 9), `drawer`
  // (Drawer, not vaul), `input-otp` (OTP Field, not input-otp) and `command` (Autocomplete inline,
  // not cmdk).
  styleItem({
    name: 'toast',
    title: 'Toast',
    version: '0.1.6',
    base: true,
    // `toaster`: the Toaster that React's file exports, its own file in Vue and Svelte as in
    // shadcn-vue and shadcn-svelte (`Toaster.vue`, `toaster.svelte`).
    parts: [
      'arrow',
      'positioner',
      'action',
      'close',
      'content',
      'description',
      'portal',
      'provider',
      'title',
      'viewport',
      'toaster',
    ],
    fileNames: { toaster: { vue: 'Toaster', svelte: 'toaster' } },
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'drawer',
    title: 'Drawer',
    version: '0.1.6',
    base: true,
    parts: [
      'swipe-area',
      'close',
      'content',
      'description',
      'footer',
      'header',
      'overlay',
      'portal',
      'swipe-handle',
      'title',
      'trigger',
    ],
  }),
  styleItem({
    name: 'input-otp',
    title: 'Input OTP',
    version: '0.1.3',
    base: true,
    parts: ['group', 'separator', 'slot'],
    // shadcn-vue's spelling and the React export's: `InputOTP*.vue`, not `InputOtp*.vue`.
    fileNames: {
      'input-otp': { vue: 'InputOTP' },
      group: { vue: 'InputOTPGroup' },
      separator: { vue: 'InputOTPSeparator' },
      slot: { vue: 'InputOTPSlot' },
    },
  }),
  styleItem({
    name: 'command',
    title: 'Command',
    version: '0.1.5',
    base: true,
    parts: ['dialog', 'empty', 'group', 'input', 'item', 'list', 'separator', 'shortcut'],
    registryDependencies: ['dialog', 'input-group'],
  }),
  // Group 2e (BN-324): `form` on Base UI's Form and Field (not react-hook-form, no zod), and
  // `sidebar`, the headless Sidebar: the provider is its Root, `Sidebar` its Panel, the trigger and
  // the rail its Triggers. Sidebar takes no `use-mobile` item: the Root's `drawerQuery` is the
  // breakpoint.
  styleItem({
    name: 'form',
    version: '0.1.2',
    title: 'Form',
    base: true,
    parts: ['control', 'description', 'field', 'item', 'label', 'message'],
    registryDependencies: ['label'],
  }),
  styleItem({
    name: 'sidebar',
    title: 'Sidebar',
    // 0.2.0: on the headless Sidebar (the Collapsible, the Sheet's Dialog and the module-level
    // handle are gone); `side` and `collapsible` moved to the provider; `SidebarNav`,
    // `SidebarGroupTrigger`, `SidebarSubmenu` and `SidebarSubmenuTrigger` are new. Angular's file
    // exports the classes behind `Sidebar` and `SidebarMenuButton`, which a consumer's `ngc`
    // imports (NG3004).
    version: '0.2.2',
    base: true,
    cva: true,
    parts: [
      'swipe-area',
      'resize-handle',
      'content',
      // Svelte's internal `sidebar-context.svelte` (not exported from index.ts): the component the
      // provider's `render` snippet renders to provide the sidebar context, and `useSidebar`'s
      // module.
      'context',
      'footer',
      'group',
      'group-action',
      'group-content',
      'group-label',
      'group-trigger',
      'header',
      'input',
      'inset',
      'menu',
      'menu-action',
      'menu-badge',
      'menu-button',
      'menu-item',
      'menu-skeleton',
      'menu-sub',
      'menu-sub-button',
      'menu-sub-item',
      'nav',
      'provider',
      'rail',
      'separator',
      'submenu',
      'submenu-trigger',
      'trigger',
    ],
    only: { context: ['svelte'] },
    registryDependencies: ['button', 'input', 'separator', 'skeleton', 'tooltip'],
  }),
  // Group 3 (BN-325 to BN-327): Chart's tooltip is Base UI's Tooltip over Unovis, whose binding
  // differs per framework, so each framework lists its own. Data Table and Carousel are the
  // headless parts and have no library of their own.
  styleItem({
    name: 'carousel',
    title: 'Carousel',
    // 0.1.1: the headless Carousel replaces Embla; `CarouselAutoplayControl` is new.
    version: '0.1.8',
    parts: ['tab', 'tab-list', 'autoplay-control', 'content', 'item', 'next', 'previous'],
    dependencies: {
      react: ['@hamur/ui-react'],
      vue: ['@hamur/ui-vue', cva],
      svelte: ['@hamur/ui-svelte'],
      angular: ['@hamur/ui-angular'],
      solid: ['@hamur/ui-solid'],
    },
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'data-table',
    title: 'Data Table',
    // 0.2.0: thin styled parts over hamur's Data Table in table mode; TanStack Table is gone
    // (0.1.x). 0.1.1: DataTablePagination is the headless Pagination, so Next keeps focus on
    // the last page. 0.1.2: DataTableRowCheckbox and DataTableSelectAllCheckbox.
    version: '0.2.1',
    parts: [
      'body',
      'caption',
      'cell',
      'column-header',
      'empty',
      'footer',
      'header',
      'pagination',
      'row',
      'row-checkbox',
      'row-header',
      'select-all-checkbox',
      'sort-trigger',
      'view-options',
    ],
    dependencies: {
      react: ['@hamur/ui-react'],
      vue: ['@hamur/ui-vue'],
      svelte: ['@hamur/ui-svelte'],
      angular: ['@hamur/ui-angular'],
      solid: ['@hamur/ui-solid'],
    },
    registryDependencies: ['button', 'checkbox', 'dropdown-menu', 'table'],
  }),
  styleItem({
    name: 'chart',
    version: '0.1.6',
    title: 'Chart',
    parts: ['legend', 'legend-content', 'style', 'tooltip', 'tooltip-content'],
    browserOnly: ['@unovis/ts', '@unovis/react', '@unovis/vue', '@unovis/angular'],
    clientModules: ['unovis'],
    // The root is shadcn-vue's ChartContainer.vue, the part React's `ChartContainer` is.
    fileNames: { chart: { vue: 'ChartContainer', svelte: 'chart-container' } },
    dependencies: {
      react: ['@hamur/ui-core', '@hamur/ui-react', '@unovis/react@1.7.1', '@unovis/ts@1.7.1'],
      vue: ['@hamur/ui-core', '@hamur/ui-vue', '@unovis/vue@1.7.1', '@unovis/ts@1.7.1'],
      svelte: ['@hamur/ui-core', '@hamur/ui-svelte', '@unovis/ts@1.7.1'],
      angular: ['@hamur/ui-core', '@hamur/ui-angular', '@unovis/ts@1.7.1'],
      solid: ['@hamur/ui-core', '@hamur/ui-solid', '@unovis/ts@1.7.1'],
    },
  }),
  // hamur's own Rating and RatingDisplay (docs/design/log/rating.md, decision 20): no
  // shadcn item, so Base UI's component IDs as slugs, one item per component, as Meter and Number
  // Field (BN-331, question 10).
  styleItem({
    name: 'rating',
    title: 'Rating',
    version: '0.1.4',
    base: true,
    parts: ['clear', 'item', 'value'],
  }),
  styleItem({
    name: 'rating-display',
    version: '0.1.2',
    title: 'Rating Display',
    base: true,
    parts: ['item'],
  }),
  // docs/design/log/file-upload.md, decision 22: shadcn's `attachment`, and hamur's own
  // File Upload under Base UI's component ID, its items laid out with the attachment's styles.
  styleItem({
    name: 'attachment',
    version: '0.1.3',
    title: 'Attachment',
    base: true,
    cva: true,
    parts: ['action', 'actions', 'content', 'description', 'group', 'media', 'title', 'trigger'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'file-upload',
    title: 'File Upload',
    version: '0.1.4',
    base: true,
    cva: true,
    parts: [
      'clear',
      'dropzone',
      'item',
      'item-error',
      'item-name',
      'item-preview',
      'item-remove',
      'item-size',
      'list',
      'trigger',
    ],
    registryDependencies: ['button'],
  }),
  // docs/design/log/color-picker.md, decision 17: hamur's own ColorPicker, ColorSwatch and
  // ColorSwatchPicker under Base UI's component IDs, one item per component.
  styleItem({
    name: 'color-picker',
    title: 'Color Picker',
    version: '0.1.3',
    base: true,
    cva: true,
    parts: [
      'area',
      'area-thumb',
      'channel-input',
      'channel-slider',
      'channel-slider-thumb',
      'close',
      'eye-dropper',
      'input',
      'popup',
      'portal',
      'positioner',
      'swatch',
      'trigger',
      'value',
      'wheel',
      'wheel-thumb',
    ],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'color-swatch',
    title: 'Color Swatch',
    version: '0.1.3',
    base: true,
  }),
  styleItem({
    name: 'color-swatch-picker',
    title: 'Color Swatch Picker',
    version: '0.1.3',
    base: true,
    parts: ['item'],
  }),
  // docs/design/log/tree.md, decision 24: hamur's own Tree and TreeSelect under Base UI's
  // component IDs, one item per component.
  styleItem({
    name: 'tree',
    title: 'Tree',
    version: '0.1.3',
    base: true,
    parts: ['empty', 'group', 'item', 'item-content', 'item-indicator', 'item-text', 'item-toggle'],
  }),
  styleItem({
    name: 'tree-select',
    title: 'Tree Select',
    version: '0.1.3',
    base: true,
    cva: true,
    parts: [
      'arrow',
      'backdrop',
      'clear',
      'empty',
      'group',
      'icon',
      'input',
      'item',
      'item-content',
      'item-indicator',
      'item-text',
      'item-toggle',
      'popup',
      'portal',
      'positioner',
      'status',
      'tree',
      'trigger',
      'value',
    ],
    registryDependencies: ['button'],
  }),
  // docs/design/log/grid-list.md, decision 40: hamur's own Grid List under Base UI's
  // component ID, styled after `item`.
  styleItem({
    name: 'grid-list',
    title: 'Grid List',
    version: '0.1.4',
    base: true,
    parts: [
      'empty',
      'group',
      'group-label',
      'item',
      'item-content',
      'item-description',
      'item-handle',
      'item-indicator',
      'item-text',
    ],
  }),
  // docs/design/log/splitter.md, decision 18: shadcn's `resizable` on our Splitter (BN-330).
  styleItem({
    name: 'resizable',
    title: 'Resizable',
    version: '0.1.3',
    base: true,
    parts: ['panel', 'handle'],
    fileNames: {
      resizable: { vue: 'ResizablePanelGroup', svelte: 'resizable-panel-group' },
    },
  }),
  // docs/design/log/calendar.md and date-picker.md: shadcn's `calendar` on our Calendar, and the
  // RangeCalendar, DatePicker and DateRangePicker under Base UI's component IDs.
  styleItem({
    name: 'calendar',
    title: 'Calendar',
    version: '0.2.5',
    base: true,
    cva: true,
    parts: ['content', 'day-button', 'month', 'month-grid', 'view-trigger', 'year', 'year-grid'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'range-calendar',
    title: 'Range Calendar',
    version: '0.2.2',
    dependencies: {
      react: ['@hamur/ui-react'],
      vue: ['@hamur/ui-vue', cva],
      svelte: ['@hamur/ui-svelte', cva],
      angular: ['@hamur/ui-angular', cva],
      solid: ['@hamur/ui-solid', cva],
    },
    registryDependencies: ['button', 'calendar'],
  }),
  styleItem({
    name: 'date-picker',
    title: 'Date Picker',
    version: '0.1.5',
    dependencies: {
      react: ['@hamur/ui-react'],
      vue: ['@hamur/ui-vue', cva],
      svelte: ['@hamur/ui-svelte', cva],
      angular: ['@hamur/ui-angular', cva],
      solid: ['@hamur/ui-solid', cva],
    },
    parts: [
      'calendar',
      'clear',
      'close',
      'control',
      'input',
      'popup',
      'portal',
      'positioner',
      'preset',
      'segment',
      'trigger',
    ],
    registryDependencies: ['button', 'calendar', 'popover'],
  }),
  styleItem({
    name: 'date-range-picker',
    version: '0.1.4',
    title: 'Date Range Picker',
    dependencies: {
      react: ['@hamur/ui-react'],
      vue: ['@hamur/ui-vue', cva],
      svelte: ['@hamur/ui-svelte', cva],
      angular: ['@hamur/ui-angular', cva],
      solid: ['@hamur/ui-solid', cva],
    },
    parts: [
      'calendar',
      'clear',
      'close',
      'control',
      'input',
      'popup',
      'portal',
      'positioner',
      'preset',
      'segment',
      'separator',
      'trigger',
    ],
    registryDependencies: ['button', 'calendar', 'date-picker', 'popover'],
  }),
  styleItem({
    name: 'time-picker',
    title: 'Time Picker',
    dependencies: {
      react: ['@hamur/ui-react'],
      vue: ['@hamur/ui-vue', cva],
      svelte: ['@hamur/ui-svelte', cva],
      angular: ['@hamur/ui-angular', cva],
      solid: ['@hamur/ui-solid', cva],
    },
    parts: [
      'clear',
      'close',
      'column',
      'column-label',
      'columns',
      'control',
      'input',
      'list',
      'option',
      'popup',
      'portal',
      'positioner',
      'preset',
      'segment',
      'trigger',
    ],
    registryDependencies: ['button', 'date-picker', 'popover'],
  }),
  styleItem({
    name: 'time-range-picker',
    title: 'Time Range Picker',
    dependencies: {
      react: ['@hamur/ui-react'],
      vue: ['@hamur/ui-vue', cva],
      svelte: ['@hamur/ui-svelte', cva],
      angular: ['@hamur/ui-angular', cva],
      solid: ['@hamur/ui-solid', cva],
    },
    parts: [
      'clear',
      'close',
      'column',
      'column-label',
      'columns',
      'control',
      'input',
      'list',
      'option',
      'popup',
      'portal',
      'positioner',
      'preset',
      'segment',
      'separator',
      'trigger',
    ],
    registryDependencies: ['button', 'date-picker', 'date-range-picker', 'popover', 'time-picker'],
  }),
  styleItem({
    name: 'week-calendar',
    version: '0.1.2',
    title: 'Week Calendar',
    base: true,
    cva: true,
    parts: [
      'cell',
      'content',
      'day',
      'grid',
      'grid-body',
      'grid-header',
      'grid-row',
      'header-cell',
      'heading',
      'next-button',
      'prev-button',
      'row',
      'week-number',
      'week-number-header-cell',
    ],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'week-picker',
    version: '0.1.2',
    title: 'Week Picker',
    base: true,
    parts: ['calendar', 'close', 'popup', 'portal', 'positioner', 'trigger', 'value'],
    registryDependencies: ['button', 'popover', 'week-calendar'],
  }),
  styleItem({
    name: 'treegrid',
    title: 'Treegrid',
    version: '0.1.0',
    base: true,
    parts: [
      'body',
      'caption',
      'cell',
      'checkbox-indicator',
      'column-header',
      'empty',
      'footer',
      'header',
      'row',
      'row-checkbox',
      'row-header',
      'row-toggle',
      'select-all-checkbox',
      'sort-indicator',
      'sort-trigger',
    ],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'json-tree-view',
    title: 'JSON Tree View',
    version: '0.1.0',
    base: true,
    parts: ['count', 'group', 'item', 'item-content', 'item-toggle', 'key', 'value'],
  }),
  styleItem({
    name: 'calendar-heatmap',
    title: 'Calendar Heatmap',
    version: '0.1.1',
    base: true,
    parts: [
      'active-day',
      'caption',
      'cell',
      'corner-cell',
      'grid',
      'grid-body',
      'grid-header',
      'grid-row',
      'legend',
      'legend-item',
      'month-header',
      'viewport',
      'weekday-header',
    ],
    registryDependencies: ['tooltip'],
  }),
  styleItem({
    name: 'sortable-list',
    title: 'Sortable List',
    version: '0.1.4',
    base: true,
    parts: ['handle', 'item', 'list', 'move-button'],
    registryDependencies: ['button'],
  }),
  // docs/design/log/date-field.md and listbox.md: hamur's own Date Field, Time Field, Date
  // Time Field and Listbox under Base UI's component IDs, one item per component.
  // docs/design/log/month-year-picker.md, decision 70: hamur's own month and year calendars,
  // fields and pickers under Base UI's component IDs, one name per part.
  styleItem({
    name: 'month-calendar',
    title: 'Month Calendar',
    version: '0.1.3',
    base: true,
    cva: true,
    parts: [
      'cell',
      'content',
      'grid-body',
      'grid-row',
      'heading',
      'month',
      'month-grid',
      'next-button',
      'prev-button',
      'view-trigger',
      'year',
      'year-grid',
    ],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'month-range-calendar',
    version: '0.1.2',
    title: 'Month Range Calendar',
    dependencies: {
      react: ['@hamur/ui-react'],
      vue: ['@hamur/ui-vue', cva],
      svelte: ['@hamur/ui-svelte', cva],
      angular: ['@hamur/ui-angular', cva],
      solid: ['@hamur/ui-solid', cva],
    },
    registryDependencies: ['button', 'month-calendar'],
  }),
  styleItem({
    name: 'year-calendar',
    title: 'Year Calendar',
    version: '0.1.3',
    base: true,
    cva: true,
    parts: [
      'cell',
      'content',
      'grid-body',
      'grid-row',
      'heading',
      'next-button',
      'prev-button',
      'year',
      'year-grid',
    ],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'year-range-calendar',
    version: '0.1.2',
    title: 'Year Range Calendar',
    dependencies: {
      react: ['@hamur/ui-react'],
      vue: ['@hamur/ui-vue', cva],
      svelte: ['@hamur/ui-svelte', cva],
      angular: ['@hamur/ui-angular', cva],
      solid: ['@hamur/ui-solid', cva],
    },
    registryDependencies: ['button', 'year-calendar'],
  }),
  styleItem({
    name: 'month-picker',
    title: 'Month Picker',
    version: '0.1.4',
    dependencies: {
      react: ['@hamur/ui-react'],
      vue: ['@hamur/ui-vue', cva],
      svelte: ['@hamur/ui-svelte', cva],
      angular: ['@hamur/ui-angular', cva],
      solid: ['@hamur/ui-solid', cva],
    },
    parts: [
      'calendar',
      'clear',
      'close',
      'control',
      'input',
      'popup',
      'portal',
      'positioner',
      'preset',
      'segment',
      'trigger',
    ],
    registryDependencies: ['button', 'month-calendar', 'popover'],
  }),
  styleItem({
    name: 'month-range-picker',
    version: '0.1.3',
    title: 'Month Range Picker',
    dependencies: {
      react: ['@hamur/ui-react'],
      vue: ['@hamur/ui-vue', cva],
      svelte: ['@hamur/ui-svelte', cva],
      angular: ['@hamur/ui-angular', cva],
      solid: ['@hamur/ui-solid', cva],
    },
    parts: [
      'calendar',
      'clear',
      'close',
      'control',
      'input',
      'popup',
      'portal',
      'positioner',
      'preset',
      'segment',
      'separator',
      'trigger',
    ],
    registryDependencies: ['button', 'month-calendar', 'month-picker', 'popover'],
  }),
  styleItem({
    name: 'year-picker',
    title: 'Year Picker',
    version: '0.1.4',
    dependencies: {
      react: ['@hamur/ui-react'],
      vue: ['@hamur/ui-vue', cva],
      svelte: ['@hamur/ui-svelte', cva],
      angular: ['@hamur/ui-angular', cva],
      solid: ['@hamur/ui-solid', cva],
    },
    parts: [
      'calendar',
      'clear',
      'close',
      'control',
      'input',
      'popup',
      'portal',
      'positioner',
      'preset',
      'segment',
      'trigger',
    ],
    registryDependencies: ['button', 'year-calendar', 'popover'],
  }),
  styleItem({
    name: 'year-range-picker',
    version: '0.1.3',
    title: 'Year Range Picker',
    dependencies: {
      react: ['@hamur/ui-react'],
      vue: ['@hamur/ui-vue', cva],
      svelte: ['@hamur/ui-svelte', cva],
      angular: ['@hamur/ui-angular', cva],
      solid: ['@hamur/ui-solid', cva],
    },
    parts: [
      'calendar',
      'clear',
      'close',
      'control',
      'input',
      'popup',
      'portal',
      'positioner',
      'preset',
      'segment',
      'separator',
      'trigger',
    ],
    registryDependencies: ['button', 'year-calendar', 'year-picker', 'popover'],
  }),
  styleItem({
    name: 'date-field',
    title: 'Date Field',
    version: '0.1.3',
    base: true,
    cva: true,
    parts: ['clear', 'input', 'segment'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'time-field',
    title: 'Time Field',
    version: '0.1.3',
    base: true,
    cva: true,
    parts: ['clear', 'input', 'segment'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'date-time-field',
    title: 'Date Time Field',
    version: '0.1.3',
    base: true,
    cva: true,
    parts: ['clear', 'input', 'segment'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'month-field',
    title: 'Month Field',
    version: '0.1.3',
    base: true,
    cva: true,
    parts: ['clear', 'input', 'segment'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'year-field',
    title: 'Year Field',
    version: '0.1.3',
    base: true,
    cva: true,
    parts: ['clear', 'input', 'segment'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'listbox',
    version: '0.1.2',
    title: 'Listbox',
    base: true,
    parts: ['empty', 'group', 'group-label', 'item', 'item-indicator', 'item-text', 'separator'],
  }),
  styleItem({
    name: 'transfer-list',
    title: 'Transfer List',
    // 0.1.1: the Svelte items declare `ref` beside `class` (the primitive-based props).
    // 0.1.2: the Angular items take the generated parts' inputs (decision 173).
    version: '0.1.4',
    base: true,
    cva: true,
    parts: [
      'action',
      'actions',
      'empty',
      'filter',
      'item',
      'item-indicator',
      'item-text',
      'label',
      'list',
      'source',
      'target',
    ],
    registryDependencies: ['button'],
  }),
  // docs/design/log/stepper.md, decision 42: hamur's own Stepper under Base UI's component
  // ID, its Previous and Next on `buttonVariants`.
  styleItem({
    name: 'stepper',
    title: 'Stepper',
    version: '0.1.3',
    base: true,
    cva: true,
    parts: [
      'description',
      'indicator',
      'item',
      'list',
      'next',
      'panel',
      'previous',
      'separator',
      'title',
      'trigger',
      'value',
    ],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'password-input',
    title: 'Password Input',
    version: '0.1.3',
    base: true,
    cva: true,
    parts: ['indicator', 'input', 'toggle'],
    registryDependencies: ['button'],
  }),
  // docs/design/log/masked-input.md, decision 67: hamur's own Masked Input under Base UI's
  // component ID, the Input on `input`'s classes and the Guide drawn over it.
  styleItem({
    name: 'masked-input',
    title: 'Masked Input',
    version: '0.1.3',
    base: true,
    parts: ['guide', 'input'],
  }),
  styleItem({
    name: 'currency-input',
    title: 'Currency Input',
    version: '0.1.3',
    base: true,
    parts: ['input', 'symbol'],
  }),
  styleItem({
    name: 'textarea-autosize',
    title: 'Textarea Autosize',
    version: '0.1.3',
    base: true,
  }),
  // docs/design/log/tags-input.md, decision 51: hamur's own Tags Input and Tag Group under
  // Base UI's component IDs, their remove buttons and Clear on `buttonVariants`' `icon-xs`.
  styleItem({
    name: 'tags-input',
    title: 'Tags Input',
    version: '0.1.4',
    base: true,
    cva: true,
    parts: [
      'clear',
      'input',
      'list',
      'tag',
      'tag-content',
      'tag-edit-input',
      'tag-remove',
      'tag-text',
    ],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'tag-group',
    title: 'Tag Group',
    version: '0.1.3',
    base: true,
    cva: true,
    parts: ['empty', 'tag', 'tag-content', 'tag-remove', 'tag-text'],
    registryDependencies: ['button'],
  }),
  // docs/design/log/tour.md, decision 51: hamur's own Tour under Base UI's component ID, its
  // Previous, Next, Skip and Close on `buttonVariants`.
  styleItem({
    name: 'tour',
    version: '0.1.4',
    title: 'Tour',
    base: true,
    cva: true,
    parts: [
      'arrow',
      'backdrop',
      'close',
      'description',
      'next',
      'popup',
      'portal',
      'positioner',
      'previous',
      'progress',
      'skip',
      'spotlight',
      'title',
      'trigger',
    ],
    registryDependencies: ['button'],
  }),
  // docs/design/log/editable.md, decision 50: hamur's own Editable under Base UI's
  // component ID, its triggers on `buttonVariants`' `icon-xs`.
  styleItem({
    name: 'editable',
    title: 'Editable',
    version: '0.1.4',
    base: true,
    cva: true,
    parts: ['cancel-trigger', 'edit-trigger', 'input', 'preview', 'submit-trigger'],
    registryDependencies: ['button'],
  }),
  // docs/design/log/search-field.md, decision 41: hamur's own Search Field under Base UI's
  // component ID, its Clear on `buttonVariants`' `icon-xs`.
  styleItem({
    name: 'search-field',
    title: 'Search Field',
    version: '0.1.3',
    base: true,
    cva: true,
    parts: ['clear', 'icon', 'input'],
    registryDependencies: ['button'],
  }),
  // docs/design/log/cascader.md, decision 52: hamur's own Cascader under Base UI's component
  // ID, on Tree Select's trigger and popup.
  styleItem({
    name: 'cascader',
    version: '0.1.2',
    title: 'Cascader',
    base: true,
    cva: true,
    parts: [
      'arrow',
      'backdrop',
      'clear',
      'column',
      'columns',
      'empty',
      'icon',
      'input',
      'item',
      'item-icon',
      'item-indicator',
      'item-text',
      'label',
      'popup',
      'portal',
      'positioner',
      'status',
      'trigger',
      'value',
    ],
    registryDependencies: ['button'],
  }),
  // docs/design/log/image-cropper.md, decision 60: the docs compose the zoom and rotate controls.
  styleItem({
    name: 'image-cropper',
    title: 'Image Cropper',
    version: '0.1.4',
    base: true,
    parts: ['area', 'grid', 'handle', 'image', 'status', 'viewport'],
    registryDependencies: ['button', 'slider'],
  }),
  // docs/design/log/signature-pad.md, decision 52: hamur's own Signature Pad under Base
  // UI's component ID, its Clear, Undo and Redo on `buttonVariants`' `icon-xs`.
  styleItem({
    name: 'signature-pad',
    title: 'Signature Pad',
    version: '0.1.3',
    base: true,
    cva: true,
    parts: ['clear', 'control', 'guide', 'redo', 'strokes', 'undo'],
    registryDependencies: ['button'],
  }),
  // docs/design/log/focus-trap.md, decision 54: hamur's own Focus Trap under Base UI's
  // component ID, one part with no look of its own.
  styleItem({ name: 'focus-trap', title: 'Focus Trap', version: '0.1.3', base: true }),
  // docs/design/log/meter-group.md, decision 55: hamur's own Meter Group and Progress Group
  // under Base UI's component IDs, Meter's and Progress's look with one segment per value and the
  // items as its legend.
  styleItem({
    name: 'meter-group',
    version: '0.1.2',
    title: 'Meter Group',
    base: true,
    parts: ['indicator', 'item', 'item-label', 'item-value', 'label', 'track', 'value'],
  }),
  styleItem({
    name: 'progress-group',
    version: '0.1.2',
    title: 'Progress Group',
    base: true,
    parts: ['indicator', 'item', 'item-label', 'item-value', 'label', 'track', 'value'],
  }),
  // docs/design/log/angle-slider.md, decision 56: hamur's own Angle Slider under Base UI's
  // component ID, a dial with Slider's track as its rim and Slider's thumb on it.
  styleItem({
    name: 'angle-slider',
    title: 'Angle Slider',
    version: '0.1.3',
    base: true,
    parts: ['control', 'indicator', 'label', 'marker', 'thumb', 'value'],
  }),
  // docs/design/log/clipboard.md, decision 57: hamur's own Clipboard under Base UI's
  // component ID, its Input `input`'s box and its Trigger `buttonVariants`' outline `icon`.
  styleItem({
    name: 'clipboard',
    version: '0.1.2',
    title: 'Clipboard',
    base: true,
    cva: true,
    parts: ['indicator', 'input', 'label', 'trigger', 'value'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'qr-code',
    version: '0.1.2',
    title: 'QR Code',
    base: true,
    cva: true,
    parts: ['download-trigger', 'frame', 'overlay', 'pattern'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'timer',
    version: '0.1.2',
    title: 'Timer',
    base: true,
    cva: true,
    parts: ['label', 'segment', 'segment-label', 'separator', 'trigger', 'value'],
    registryDependencies: ['button'],
  }),
  // docs/design/log/floating-panel.md, decision 60: hamur's own Floating Panel under Base
  // UI's component ID, its Maximize, Minimize and Close on `buttonVariants`' ghost `icon-xs`.
  styleItem({
    name: 'floating-panel',
    title: 'Floating Panel',
    version: '0.1.3',
    base: true,
    cva: true,
    parts: [
      'body',
      'close',
      'description',
      'drag-handle',
      'maximize',
      'minimize',
      'popup',
      'portal',
      'resize-handle',
      'title',
      'trigger',
    ],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'marquee',
    title: 'Marquee',
    version: '0.1.4',
    base: true,
    cva: true,
    parts: ['content', 'play-control', 'viewport'],
    registryDependencies: ['button'],
  }),
  // docs/design/log/media-player.md, decision 64: hamur's own Media Player under Base UI's
  // component ID, its six buttons on `buttonVariants`' ghost `icon-sm`.
  styleItem({
    name: 'media-player',
    version: '0.1.3',
    title: 'Media Player',
    base: true,
    cva: true,
    parts: [
      'captions-button',
      'controls',
      'error',
      'fullscreen-button',
      'media',
      'mute-button',
      'picture-in-picture-button',
      'play-button',
      'seek',
      'seek-buffered',
      'seek-button',
      'seek-control',
      'seek-indicator',
      'seek-thumb',
      'seek-track',
      'time',
      'volume',
      'volume-control',
      'volume-indicator',
      'volume-thumb',
      'volume-track',
    ],
    registryDependencies: ['button'],
  }),
  // docs/design/log/scheduler.md, decision 63, row 80: hamur's own Scheduler under Base
  // UI's component ID, its PrevButton, NextButton and TodayButton on `buttonVariants`' outline.
  styleItem({
    name: 'scheduler',
    version: '0.1.5',
    title: 'Scheduler',
    base: true,
    cva: true,
    parts: [
      'agenda',
      'agenda-day',
      'agenda-heading',
      'empty',
      'event',
      'grid',
      'grid-body',
      'grid-header',
      'grid-row',
      'header-cell',
      'heading',
      'more-button',
      'move-handle',
      'next-button',
      'now-indicator',
      'placeholder',
      'prev-button',
      'resize-handle',
      'row-header',
      'slot',
      'today-button',
    ],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'lightbox',
    title: 'Lightbox',
    version: '0.1.0',
    base: true,
    parts: [
      'autoplay-control',
      'backdrop',
      'bar',
      'caption',
      'close',
      'fullscreen-button',
      'image',
      'next',
      'popup',
      'portal',
      'previous',
      'slide',
      'stage',
      'thumbnail',
      'thumbnails',
      'title',
      'trigger',
      'value',
      'viewport',
      'zoom-in',
      'zoom-out',
    ],
  }),
  styleItem({
    name: 'image-compare',
    title: 'Image Compare',
    version: '0.1.0',
    base: true,
    parts: ['after', 'before', 'divider', 'handle'],
  }),
  styleItem({
    name: 'agent-avatar',
    title: 'Agent Avatar',
    version: '0.1.0',
    base: true,
    parts: ['face'],
  }),
  // hamur's own Emoji Picker under Base UI's component ID, one name per part; the emoji data is the
  // app's own `@hamur/emoji-data` locale module, listed here so it is installed with the item.
  styleItem({
    name: 'emoji-picker',
    title: 'Emoji Picker',
    base: true,
    parts: [
      'active-emoji',
      'categories',
      'category',
      'empty',
      'error',
      'group',
      'group-label',
      'item',
      'list',
      'loading',
      'row',
      'search',
      'search-clear',
      'skin-tone',
      'skin-tone-item',
      'viewport',
    ],
    dependencies: {
      react: ['@hamur/ui-react', cva, '@hamur/emoji-data'],
      vue: ['@hamur/ui-vue', cva, '@hamur/emoji-data'],
      svelte: ['@hamur/ui-svelte', cva, '@hamur/emoji-data'],
      angular: ['@hamur/ui-angular', cva, '@hamur/emoji-data'],
      solid: ['@hamur/ui-solid', cva, '@hamur/emoji-data'],
    },
    registryDependencies: ['button'],
  }),
  // hamur's own Phone Input under Base UI's component ID, one name per part: `input`'s box split in
  // two around the country picker, whose popup is `combobox`'s. The numbering data is the app's own
  // `@hamur/phone-data`, listed here so it is installed with the item.
  styleItem({
    name: 'phone-input',
    version: '0.1.1',
    title: 'Phone Input',
    base: true,
    parts: [
      'calling-code',
      'empty',
      'flag',
      'group',
      'group-label',
      'icon',
      'input',
      'item',
      'item-indicator',
      'list',
      'popup',
      'portal',
      'positioner',
      'search',
      'separator',
      'status',
      'trigger',
      'value',
    ],
    dependencies: {
      react: ['@hamur/ui-react', '@hamur/phone-data'],
      vue: ['@hamur/ui-vue', '@hamur/phone-data'],
      svelte: ['@hamur/ui-svelte', '@hamur/phone-data'],
      angular: ['@hamur/ui-angular', '@hamur/phone-data'],
      solid: ['@hamur/ui-solid', '@hamur/phone-data'],
    },
  }),
  // docs/design/log/mention-input.md, decision 66: hamur's own Mention Input under Base
  // UI's component ID, one name per part; the Input takes `textarea`'s look, the popup parts
  // `combobox`'s.
  styleItem({
    name: 'mention-input',
    title: 'Mention Input',
    version: '0.1.3',
    base: true,
    parts: [
      'arrow',
      'collection',
      'empty',
      'group',
      'group-label',
      'input',
      'item',
      'list',
      'popup',
      'portal',
      'positioner',
      'row',
      'separator',
    ],
  }),
  // hamur's own Popconfirm under Base UI's component ID, one name per part; its popup is
  // `popover`'s card and Cancel and Confirm are `buttonVariants`, with a Header and a Footer added.
  styleItem({
    name: 'popconfirm',
    title: 'Popconfirm',
    version: '0.1.0',
    base: true,
    cva: true,
    parts: [
      'arrow',
      'cancel',
      'confirm',
      'description',
      'footer',
      'header',
      'popup',
      'portal',
      'positioner',
      'title',
      'trigger',
    ],
    registryDependencies: ['button', 'popover'],
  }),
  styleItem({
    name: 'skip-nav-link',
    title: 'Skip Nav Link',
    version: '0.1.0',
    base: true,
  }),
  // Angular reads the hidden Items from the Root (`hiddenItems()`), so it has no HiddenItems part.
  styleItem({
    name: 'overflow-list',
    title: 'Overflow List',
    version: '0.1.0',
    base: true,
    parts: ['hidden-items', 'indicator', 'item'],
    only: { 'hidden-items': ['react', 'vue', 'svelte', 'solid'] },
  }),
  styleItem({
    name: 'alphabet-index',
    title: 'Alphabet Index',
    base: true,
    parts: ['section', 'list', 'item', 'bubble'],
  }),
  styleItem({
    name: 'announcement-banner',
    cva: true,
    registryDependencies: ['button'],
    title: 'Announcement Banner',
    base: true,
    parts: ['region', 'item', 'close', 'status'],
  }),
  styleItem({
    name: 'bottom-navigation',
    title: 'Bottom Navigation',
    base: true,
    parts: ['list', 'item', 'link', 'icon', 'label', 'badge'],
  }),
  styleItem({
    name: 'drill-down-menu',
    cva: true,
    registryDependencies: ['button'],
    title: 'Drill Down Menu',
    base: true,
    parts: ['viewport', 'level', 'back', 'title', 'list', 'item', 'link', 'trigger'],
  }),
  styleItem({
    name: 'header',
    title: 'Header',
    base: true,
    parts: ['row'],
  }),
  styleItem({
    name: 'link-card',
    title: 'Link Card',
    base: true,
    parts: ['link'],
  }),
  styleItem({
    name: 'list-detail',
    cva: true,
    registryDependencies: ['button'],
    title: 'List Detail',
    base: true,
    parts: ['list', 'item', 'detail', 'title', 'back', 'empty'],
  }),
  styleItem({
    name: 'save-bar',
    cva: true,
    registryDependencies: ['button'],
    title: 'Save Bar',
    base: true,
    parts: ['bar', 'status', 'save', 'discard'],
  }),
  styleItem({
    name: 'section-nav',
    title: 'Section Nav',
    base: true,
    parts: ['list', 'item', 'link', 'indicator'],
  }),
  styleItem({
    name: 'table-of-contents',
    title: 'Table of Contents',
    base: true,
    parts: ['list', 'item', 'link'],
  }),
  styleItem({
    name: 'animated-image',
    title: 'Animated Image',
    version: '0.1.0',
    base: true,
    cva: true,
    parts: ['image', 'play-control', 'still'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'camera-capture',
    title: 'Camera Capture',
    version: '0.1.0',
    base: true,
    cva: true,
    parts: [
      'capture-trigger',
      'confirm-trigger',
      'device-select',
      'error-message',
      'preview',
      'retake-trigger',
      'start-trigger',
      'stop-trigger',
      'video',
    ],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'citation',
    title: 'Citation',
    version: '0.1.0',
    base: true,
    cva: true,
    parts: [
      'arrow',
      'back-link',
      'close',
      'list',
      'list-item',
      'list-link',
      'next',
      'note-ref',
      'page',
      'popup',
      'portal',
      'positioner',
      'previous',
      'status',
      'title',
      'trigger',
      'viewport',
    ],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'inline-completion',
    title: 'Inline Completion',
    version: '0.1.0',
    base: true,
    cva: true,
    parts: ['accept', 'ghost', 'input'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'log',
    title: 'Log',
    version: '0.1.0',
    base: true,
    cva: true,
    parts: ['content', 'item', 'jump-to-end', 'status', 'viewport'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'message-thread',
    title: 'Message Thread',
    version: '0.1.0',
    base: true,
    cva: true,
    parts: [
      'author',
      'body',
      'branch-count',
      'branch-next',
      'branch-previous',
      'branches',
      'content',
      'date-separator',
      'jump-to-end',
      'message',
      'status',
      'time',
      'unread-marker',
      'viewport',
    ],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'reasoning-disclosure',
    title: 'Reasoning Disclosure',
    version: '0.1.0',
    base: true,
    cva: true,
    parts: ['panel', 'status', 'time', 'trigger', 'viewport'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'stories',
    title: 'Stories',
    version: '0.1.0',
    base: true,
    cva: true,
    parts: [
      'autoplay-control',
      'item',
      'mute-button',
      'next',
      'previous',
      'progress',
      'progress-segment',
      'viewport',
    ],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'voice-recorder',
    title: 'Voice Recorder',
    version: '0.1.0',
    base: true,
    cva: true,
    parts: ['audio', 'cancel', 'error', 'pause', 'status', 'time', 'trigger', 'waveform'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'zoomable-view',
    title: 'Zoomable View',
    version: '0.1.0',
    base: true,
    cva: true,
    parts: ['content', 'pan', 'reset', 'value', 'viewport', 'zoom-in', 'zoom-out'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'infinite-scroll',
    title: 'Infinite Scroll',
    version: '0.1.0',
    base: true,
    cva: true,
    parts: ['article', 'end', 'error', 'feed', 'loading', 'sentinel', 'trigger'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'autocomplete',
    title: 'Autocomplete',
    version: '0.1.0',
    base: true,
    cva: true,
    parts: [
      'arrow',
      'backdrop',
      'clear',
      'collection',
      'empty',
      'group',
      'group-label',
      'icon',
      'input',
      'input-group',
      'item',
      'list',
      'popup',
      'portal',
      'positioner',
      'row',
      'separator',
      'status',
      'trigger',
      'value',
    ],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'spotlight',
    title: 'Spotlight',
    version: '0.1.0',
    base: true,
    cva: true,
    parts: [
      'backdrop',
      'close',
      'collection',
      'description',
      'empty',
      'group',
      'group-label',
      'input',
      'item',
      'list',
      'popup',
      'portal',
      'separator',
      'status',
      'title',
      'trigger',
      'viewport',
    ],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'prompt-input',
    title: 'Prompt Input',
    version: '0.1.0',
    base: true,
    cva: true,
    parts: ['input', 'submit'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'duration-field',
    title: 'Duration Field',
    base: true,
    cva: true,
    parts: ['clear', 'input', 'segment'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'loading-overlay',
    title: 'Loading Overlay',
    base: true,
    parts: ['content', 'overlay'],
  }),
  styleItem({
    name: 'payment-card',
    title: 'Payment Card',
    base: true,
    parts: ['brand', 'cvc', 'expiry', 'number'],
  }),
  styleItem({
    name: 'swipe-actions',
    title: 'Swipe Actions',
    base: true,
    cva: true,
    parts: ['action', 'actions', 'content', 'trigger'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'search-highlight',
    title: 'Search Highlight',
    base: true,
    cva: true,
    parts: ['content', 'count', 'next', 'previous', 'search'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'truncated-text',
    title: 'Truncated Text',
    base: true,
    parts: ['arrow', 'popup', 'portal', 'positioner', 'text'],
  }),
  styleItem({
    name: 'wheel-picker',
    title: 'Wheel Picker',
    base: true,
    parts: ['column', 'column-label', 'indicator', 'item'],
  }),
  styleItem({
    name: 'repeater',
    title: 'Repeater',
    base: true,
    cva: true,
    parts: ['add', 'handle', 'item', 'list', 'move-button', 'remove', 'undo'],
    registryDependencies: ['button'],
  }),
  styleItem({
    name: 'availability-grid',
    title: 'Availability Grid',
    base: true,
    parts: [
      'active-cell',
      'caption',
      'cell',
      'day-header',
      'grid',
      'grid-body',
      'grid-header',
      'grid-row',
      'legend',
      'legend-item',
      'time-header',
    ],
  }),
  styleItem({
    name: 'token-field',
    title: 'Token Field',
    base: true,
    parts: [
      'arrow',
      'collection',
      'empty',
      'group',
      'group-label',
      'input',
      'item',
      'list',
      'popup',
      'portal',
      'positioner',
      'row',
      'separator',
    ],
  }),
]
