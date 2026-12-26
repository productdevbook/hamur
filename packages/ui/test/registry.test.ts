import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { frameworks, registry, type Framework, type RegistryEntry } from '../registry.ts'
import {
  buildRegistry,
  parseCss,
  readHeader,
  readLock,
  reconcileLock,
  ROOT,
  sha256,
  stripHeader,
  versionFiles,
  withHeader,
  type Item,
  type Lock,
} from '../scripts/build-registry.ts'
import { hamurVueFiles } from '../scripts/hamur-vue.ts'
import { loadSchema, schemaErrors } from '../scripts/registry-schema.ts'
import { exportedNames } from './names.ts'

const BASE = 'https://registry.test'
// A full registry build takes 1.4 to 2.5 s alone on 8x16; the shared CI job ran it past the default 5 s.
const SLOW = 20_000
const buttonVersion = registry.find((entry) => entry.name === 'button')!.version
const nextButtonVersion = buttonVersion.replace(/\d+$/, (n) => String(Number(n) + 1))
const dialogVersion = registry.find((entry) => entry.name === 'dialog')!.version
const build = buildRegistry({ baseUrl: BASE })
const json = (path: string) => JSON.parse(build.output.get(path)!)
const source = (path: string) => readFileSync(join(ROOT, path), 'utf8')
const item = (fw: Framework, name: string) => build.items[fw]![name]
const targetsOf = (fw: Framework, name: string) => item(fw, name).files!.map((f) => f.target)
const file = (built: Item, target: string) => built.files!.find((f) => f.target === target)!

const rows = Object.entries(build.items).flatMap(([fw, items]) =>
  Object.values(items!).map((built) => ({ fw, name: built.name })),
)

/** A build with one source file changed. */
function buildWith(path: string, change: (text: string) => string, entries?: RegistryEntry[]) {
  return buildRegistry({
    baseUrl: BASE,
    entries,
    read: (p) => (p === path ? change(source(p)) : source(p)),
  })
}

/**
 * A file as shadcn CLI 4.23.0 writes it into an app with `rsc: false` (BN-312, seen in
 * `scripts/shadcn-proof.ts`): a script loses a leading `'use client'` with the rest of its line and
 * every comment above its first statement (`@shadcn/registry` 0.2.1); a `.vue` file is untouched.
 */
function asInstalled(content: string, target: string) {
  if (target.endsWith('.vue')) return content
  return content
    .replace(/^'use client'[^\n]*\n/, '')
    .replace(/^(?:\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*/, '')
}

/** `styles/button.ts` with one class of the `icon` size changed. */
function changeClass(text: string) {
  return text.replace("icon: 'size-9'", "icon: 'size-11'")
}

function withVersion(name: string, version: string) {
  return registry.map((entry) => (entry.name === name ? { ...entry, version } : entry))
}

describe('build-registry', () => {
  it('writes every item for every framework, and an index each', () => {
    const items = [
      'button',
      'dialog',
      'theme-neutral',
      // The other preset themes (BN-318).
      'theme-stone',
      'theme-zinc',
      'theme-gray',
      'theme-slate',
      'utils',
      // The style-only items of group 1 (BN-319).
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
      'separator',
      'item',
      'button-group',
      'input',
      'textarea',
      'input-group',
      'aspect-ratio',
      // The form controls of group 2a (BN-320).
      'label',
      'checkbox',
      'checkbox-group',
      'radio-group',
      'switch',
      'slider',
      'toggle',
      'toggle-group',
      'select',
      'native-select',
      'combobox',
      'field',
      'number-field',
      // The overlays and menus of group 2b (BN-321).
      'alert-dialog',
      'sheet',
      'popover',
      'tooltip',
      'hover-card',
      'dropdown-menu',
      'context-menu',
      'menubar',
      'navigation-menu',
      // The disclosure and display items of group 2c (BN-322).
      'accordion',
      'collapsible',
      'tabs',
      'avatar',
      'progress',
      'meter',
      'scroll-area',
      'toolbar',
      // The replacements of group 2d (BN-323).
      'toast',
      'drawer',
      'input-otp',
      'command',
      // Form and Sidebar of group 2e (BN-324).
      'form',
      'sidebar',
      // The pinned-library items of group 3 (BN-325 to BN-327).
      'carousel',
      'data-table',
      'chart',
      // hamur's own Rating and RatingDisplay (docs/design/log/rating.md, decision 20).
      'rating',
      'rating-display',
      // docs/design/log/file-upload.md, decision 22: shadcn's attachment and File Upload.
      'attachment',
      'file-upload',
      // docs/design/log/color-picker.md, decision 17: hamur's own color components.
      'color-picker',
      'color-swatch',
      'color-swatch-picker',
      // docs/design/log/tree.md, decision 24: Tree and TreeSelect.
      'tree',
      'tree-select',
      // docs/design/log/grid-list.md, decision 40: Grid List.
      'grid-list',
      // docs/design/log/splitter.md, decision 18: Resizable on the Splitter.
      'resizable',
      // docs/design/log/calendar.md and date-picker.md: Calendar, RangeCalendar, DatePicker, DateRangePicker.
      'calendar',
      'range-calendar',
      'date-picker',
      'date-range-picker',
      'time-picker',
      'time-range-picker',
      // docs/design/log/date-field.md and listbox.md: Date Field, Time Field, Date Time Field, Listbox.
      'date-field',
      'time-field',
      'date-time-field',
      'listbox',
      // docs/design/log/stepper.md, decision 42: Stepper.
      'stepper',
      'password-input',
      // docs/design/log/tags-input.md, decision 51: Tags Input and Tag Group.
      'tags-input',
      'tag-group',
      // docs/design/log/tour.md, decision 51: Tour.
      'tour',
      // docs/design/log/editable.md, decision 50: Editable.
      'editable',
      // docs/design/log/search-field.md, decision 41: Search Field.
      'search-field',
      // docs/design/log/cascader.md, decision 52: Cascader.
      'cascader',
      // docs/design/log/image-cropper.md, decision 60: Image Cropper.
      'image-cropper',
      // docs/design/log/signature-pad.md, decision 52: Signature Pad.
      'signature-pad',
      // docs/design/log/focus-trap.md, decision 54: Focus Trap.
      'focus-trap',
      // docs/design/log/meter-group.md, decision 55: Meter Group and Progress Group.
      'meter-group',
      'progress-group',
      // docs/design/log/angle-slider.md, decision 56: Angle Slider.
      'angle-slider',
      // docs/design/log/clipboard.md, decision 57: Clipboard.
      'clipboard',
      'qr-code',
      'timer',
      // docs/design/log/floating-panel.md, decision 60: Floating Panel.
      'floating-panel',
      'marquee',
      // docs/design/log/scheduler.md, decision 63: Scheduler.
      'scheduler',
      'segment-group',
      // docs/design/log/media-player.md, decision 64: Media Player.
      'media-player',
      // docs/design/log/mention-input.md, decision 66: Mention Input.
      'mention-input',
      'transfer-list',
      'masked-input',
      'currency-input',
      'textarea-autosize',
      'week-calendar',
      'week-picker',
      'sortable-list',
      // docs/design/log/month-year-picker.md, decision 70: the month and year calendars, fields and
      // pickers.
      'month-calendar',
      'month-range-calendar',
      'year-calendar',
      'year-range-calendar',
      'month-field',
      'year-field',
      'month-picker',
      'month-range-picker',
      'year-picker',
      'year-range-picker',
      'agent-avatar',
      'autocomplete',
      'calendar-heatmap',
      'emoji-picker',
      'image-compare',
      'animated-image',
      'camera-capture',
      'citation',
      'inline-completion',
      'log',
      'message-thread',
      'reasoning-disclosure',
      'stories',
      'voice-recorder',
      'zoomable-view',
      'infinite-scroll',
      'json-tree-view',
      'lightbox',
      'overflow-list',
      'phone-input',
      'popconfirm',
      'prompt-input',
      'token-field',
      'availability-grid',
      'repeater',
      'wheel-picker',
      'truncated-text',
      'search-highlight',
      'swipe-actions',
      'payment-card',
      'loading-overlay',
      'duration-field',
      'skip-nav-link',
      'spotlight',
      'treegrid',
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
    ]
    expect(registry.map((entry) => entry.name).toSorted()).toEqual(items.toSorted())
    expect([...build.output.keys()].filter((p) => !p.includes('@')).toSorted()).toEqual(
      [
        ...frameworks.flatMap((fw) => [
          ...items.map((name) => `${fw}/${name}.json`),
          `${fw}/registry.json`,
        ]),
        // The Svelte items again, for shadcn-svelte's CLI (test/svelte/build-registry.test.ts).
        ...items.map((name) => `shadcn-svelte/${name}.json`),
      ].toSorted(),
    )
  })

  // BN-323 and BN-324: groups 2d and 2e are on our primitives, so no item installs the libraries
  // shadcn takes them from (only the dependency lists: `input-otp` is also a slug).
  it('lists none of sonner, vaul, input-otp, cmdk or a form library as a dependency', () => {
    const libraries =
      /^(?:sonner|vaul|input-otp|cmdk|react-hook-form|@hookform\/resolvers|zod|vee-validate)(?:@|$)/
    const listed = rows.flatMap(({ fw, name }) =>
      (item(fw as Framework, name).dependencies ?? [])
        .filter((dependency) => libraries.test(dependency))
        .map((dependency) => `${fw}/${name}: ${dependency}`),
    )
    expect(rows.length).toBeGreaterThan(0)
    expect(listed).toEqual([])
  })

  it('writes no item for a framework that registry.ts does not mark ready', () => {
    const reactOnly = buildRegistry({
      entries: registry.map((entry) => ({ ...entry, ready: ['react'] as Framework[] })),
    })
    expect([...reactOnly.output.keys()].filter((p) => !p.startsWith('react/'))).toEqual([])
    expect(build.output.has('vue/button.json')).toBe(true)
  })

  it("names a part's file per framework where styleItem's fileNames says so", () => {
    // Vue's scrollbar is shadcn-vue's ScrollBar.vue; Svelte keeps the slug.
    expect(targetsOf('vue', 'scroll-area')).toEqual([
      '@ui/scroll-area/ScrollArea.vue',
      '@ui/scroll-area/ScrollBar.vue',
      '@ui/scroll-area/index.ts',
    ])
    expect(targetsOf('svelte', 'scroll-area')).toEqual([
      '@ui/scroll-area/scroll-area.svelte',
      '@ui/scroll-area/scroll-area-scrollbar.svelte',
      '@ui/scroll-area/index.ts',
    ])
    // The item's own name renames its root: Input OTP is shadcn-vue's InputOTP*.vue.
    expect(targetsOf('vue', 'input-otp')).toEqual([
      '@ui/input-otp/InputOTP.vue',
      '@ui/input-otp/InputOTPGroup.vue',
      '@ui/input-otp/InputOTPSeparator.vue',
      '@ui/input-otp/InputOTPSlot.vue',
      '@ui/input-otp/index.ts',
    ])
    // Toast's Toaster is Toaster.vue and toaster.svelte, not ToastToaster/toast-toaster.
    expect(targetsOf('vue', 'toast')).toContain('@ui/toast/Toaster.vue')
    expect(targetsOf('svelte', 'toast')).toContain('@ui/toast/toaster.svelte')
    expect(targetsOf('react', 'toast')).toEqual(['@ui/toast.tsx'])
    // Sidebar's context file is Svelte's alone (`only`): the other folders have no such part.
    expect(targetsOf('svelte', 'sidebar')).toContain('@ui/sidebar/sidebar-context.svelte')
    expect(targetsOf('vue', 'sidebar')).not.toContain('@ui/sidebar/SidebarContext.vue')
    expect(targetsOf('vue', 'sidebar')).toContain('@ui/sidebar/SidebarResizeHandle.vue')
    expect(targetsOf('vue', 'sidebar')).toContain('@ui/sidebar/SidebarSwipeArea.vue')
    expect(targetsOf('vue', 'sidebar')).toHaveLength(30)
    // Chart's root is shadcn-vue's ChartContainer.vue and chart-container.svelte, not chart.*.
    expect(targetsOf('vue', 'chart')[0]).toBe('@ui/chart/ChartContainer.vue')
    expect(targetsOf('svelte', 'chart')).toContain('@ui/chart/chart-container.svelte')
    expect(targetsOf('svelte', 'chart')).not.toContain('@ui/chart/chart.svelte')
  })

  // Angular's `table.ts` holds `styles/table.ts` without exporting a class string, so Data Table,
  // which imports some of them, gets their declarations in its own file rather than an import of
  // names the Table item never exports.
  it("writes another item's style names into the importing file when that item keeps them", () => {
    const dataTable = item('angular', 'data-table').files![0].content
    expect(dataTable).toMatch(/^const tableRowClassName =/m)
    expect(dataTable).toMatch(/^const tableCellClassName =/m)
    expect(dataTable).not.toMatch(/import \{[^}]*tableRowClassName/)
    expect(item('angular', 'table').files![0].content).not.toMatch(/export const table/)
    // A host that exports the name keeps it: Button's file exports `buttonVariants`.
    expect(dataTable).toContain("buttonVariants } from '@/components/ui/button/button'")
    expect(dataTable).not.toMatch(/^const buttonVariants =/m)
  })

  it(
    'gives the same bytes on a second run',
    () => {
      expect([...buildRegistry({ baseUrl: BASE }).output]).toEqual([...build.output])
    },
    SLOW,
  )
})

describe("shadcn's schemas", () => {
  it.each([
    { name: 'registry-item' as const, url: 'https://ui.shadcn.com/schema/registry-item.json' },
    { name: 'registry' as const, url: 'https://ui.shadcn.com/schema/registry.json' },
    {
      name: 'shadcn-svelte-registry-item' as const,
      url: 'https://shadcn-svelte.com/schema/registry-item.json',
    },
  ])('the $name copy names its URL and fetch date', ({ name, url }) => {
    const fixture = loadSchema(name)
    expect(fixture.source).toBe(url)
    expect(fixture.fetched).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it.each(rows)('$fw $name is a valid registry item', ({ fw, name }) => {
    expect(schemaErrors('item', json(`${fw}/${name}.json`))).toEqual([])
  })

  it.each([...frameworks])('%s/registry.json is a valid registry', (fw) => {
    expect(schemaErrors('index', json(`${fw}/registry.json`))).toEqual([])
  })

  it('rejects an item of a type shadcn does not have', () => {
    const invalid = { ...json('react/button.json'), type: 'registry:widget' }
    expect(schemaErrors('item', invalid)).not.toEqual([])
  })
})

describe('emitted files have shadcn shape', () => {
  it('React button is one button.tsx that holds and exports buttonVariants', () => {
    const button = item('react', 'button')
    expect(button.files!.map((f) => f.target)).toEqual(['@ui/button.tsx'])
    const content = button.files![0].content
    expect(exportedNames(content).toSorted()).toEqual(['Button', 'buttonVariants'])
    expect(content).toContain('\nconst buttonVariants = cva(')
    expect(content).toContain("import { cva, type VariantProps } from 'class-variance-authority'")
  })

  it("Vue button's index.ts holds buttonVariants and Button.vue imports it from '.'", () => {
    const button = item('vue', 'button')
    expect(file(button, '@ui/button/index.ts').content).toContain(
      '\nexport const buttonVariants = cva(',
    )
    expect(file(button, '@ui/button/Button.vue').content).toContain(
      "import { buttonVariants } from '.'",
    )
  })

  it("Vue dialog's index.ts holds the dialog class names its parts import from '.'", () => {
    const dialog = item('vue', 'dialog')
    expect(file(dialog, '@ui/dialog/index.ts').content).toContain(
      'export const dialogOverlayClassName =',
    )
    expect(file(dialog, '@ui/dialog/DialogOverlay.vue').content).toContain(
      "import { dialogOverlayClassName } from '.'",
    )
  })

  it.each(rows)(
    '$fw/$name imports only packages, @/ aliases and files of its folder',
    ({ fw, name }) => {
      const specifiers = (item(fw as Framework, name).files ?? []).flatMap((f) =>
        [...f.content.matchAll(/\bfrom '([^']+)'/g)].map(([, spec]) => spec),
      )
      expect(
        specifiers.filter((spec) => spec.startsWith('../') || spec.includes('styles/')),
      ).toEqual([])
    },
  )

  it('React files import cn from @/lib/utils and Button from @/components/ui/button', () => {
    const content = item('react', 'dialog').files![0].content
    expect(content).toContain("import { cn } from '@/lib/utils'")
    expect(content).toContain("import { Button } from '@/components/ui/button'")
  })

  it('fails on a style module that exports anything but variants and class names', () => {
    expect(() =>
      buildWith('styles/button.ts', (text) => `${text}\nexport function size() {}\n`),
    ).toThrow(/styles\/button\.ts:\d+: it has a FunctionDeclaration/)
  })

  it('takes <name><Part>Variants and <name>ClassName, and fails on another name', () => {
    const empty = item('react', 'empty').files![0].content
    expect(empty).toContain('\nconst emptyMediaVariants = cva(')
    expect(empty).toContain('\nconst emptyClassName =')
    expect(() =>
      buildWith('styles/empty.ts', (text) =>
        text.replace('export const emptyClassName', 'export const cardClassName'),
      ),
    ).toThrow(/styles\/empty\.ts:\d+: it exports `cardClassName`/)
  })

  it('takes <name><Part>Style as a cva call (base-vega navigationMenuTriggerStyle) only', () => {
    const navigation = item('react', 'navigation-menu').files![0].content
    expect(navigation).toContain('\nconst navigationMenuTriggerStyle = cva(')
    expect(exportedNames(navigation)).toContain('navigationMenuTriggerStyle')
    expect(() =>
      buildWith('styles/navigation-menu.ts', (text) =>
        text.replace(
          "export const navigationMenuItemClassName = 'relative'",
          "export const navigationMenuItemStyle = 'relative'",
        ),
      ),
    ).toThrow(/styles\/navigation-menu\.ts:\d+: it exports `navigationMenuItemStyle`/)
  })

  it('fails on an item with browser-only packages and no *.client.ts module', () => {
    const entries = registry.map((entry) =>
      entry.name === 'button' ? { ...entry, browserOnly: ['@unovis/ts'] } : entry,
    )
    expect(() => buildRegistry({ entries })).toThrow(
      /'button' names browser-only packages and lists no \*\.client\.ts module/,
    )
  })

  it('fails on a style module that imports anything but class-variance-authority', () => {
    expect(() =>
      buildWith('styles/dialog.ts', (text) => `import { clsx } from 'clsx'\n${text}`),
    ).toThrow(/styles\/dialog\.ts:1: it imports 'clsx'/)
  })
})

describe('registry dependencies', () => {
  it.each(rows)('$fw/$name names other items by URL under --base-url', ({ fw, name }) => {
    const urls = item(fw as Framework, name).registryDependencies ?? []
    expect(urls.filter((url) => !url.startsWith(`${BASE}/r/${fw}/`))).toEqual([])
  })

  it.each([...frameworks])('%s dialog depends on utils and button', (fw) => {
    expect(item(fw, 'dialog').registryDependencies).toEqual([
      `${BASE}/r/${fw}/utils.json`,
      `${BASE}/r/${fw}/button.json`,
    ])
  })
})

describe('versions and hashes', () => {
  const withFiles = rows.filter(({ fw, name }) => item(fw as Framework, name).files)

  it.each(withFiles)('$fw/$name files carry the name@version comment', ({ fw, name }) => {
    const { version } = registry.find((entry) => entry.name === name)!
    for (const f of item(fw as Framework, name).files!) {
      expect(readHeader(f.content)).toEqual({ name, version })
    }
  })

  it.each(withFiles)(
    '$fw/$name files keep the comment through what the shadcn CLI drops',
    ({ fw, name }) => {
      const { version } = registry.find((entry) => entry.name === name)!
      for (const f of item(fw as Framework, name).files!) {
        expect(readHeader(asInstalled(f.content, f.target))).toEqual({ name, version })
      }
    },
  )

  it('puts the comment on the first line of a .vue file', () => {
    const vue = item('vue', 'dialog').files!.filter((f) => f.target.endsWith('.vue'))
    expect(vue.length).toBeGreaterThan(0)
    for (const f of vue)
      expect(f.content.split('\n')[0]).toBe(`<!-- hamur/ui dialog@${dialogVersion} -->`)
  })

  it("puts a script's comment at the end of its first import or export … from", () => {
    expect(file(item('react', 'dialog'), '@ui/dialog.tsx').content).toContain(
      `'use client'\n\nimport * as React from 'react' // hamur/ui dialog@${dialogVersion}\n`,
    )
    expect(file(item('vue', 'dialog'), '@ui/dialog/index.ts').content.split('\n')[0]).toBe(
      `export { default as Dialog } from './Dialog.vue' // hamur/ui dialog@${dialogVersion}`,
    )
  })

  it('fails on a script with no import or export … from to carry the comment', () => {
    expect(() => withHeader('x', '1.0.0', '@lib/x.ts', 'export const a = 1\n')).toThrow(
      /@lib\/x\.ts has no import or export … from/,
    )
  })

  it.each(withFiles)('$fw/$name meta hashes each file without its comment', ({ fw, name }) => {
    const built = item(fw as Framework, name)
    expect(built.meta.hamur.files).toEqual(
      Object.fromEntries(built.files!.map((f) => [f.target, sha256(stripHeader(f.content))])),
    )
  })

  it(
    'a new version changes the comment but no hash',
    () => {
      const bumped = buildRegistry({ baseUrl: BASE, entries: withVersion('button', '7.0.0') })
      const before = item('react', 'button')
      const after = bumped.items.react!.button
      expect(readHeader(after.files![0].content)?.version).toBe('7.0.0')
      expect(after.meta.hamur.hash).toBe(before.meta.hamur.hash)
    },
    SLOW,
  )

  it('writes <name>@<version>.json equal to <name>.json', () => {
    expect(build.output.get(`react/button@${buttonVersion}.json`)).toBe(
      build.output.get('react/button.json'),
    )
  })

  it('lists each version of an item with its hash and URL', () => {
    const versions = JSON.parse(versionFiles(readLock(), BASE).get('vue/dialog.versions.json')!)
    expect(versions).toEqual({
      name: 'dialog',
      latest: dialogVersion,
      versions: [
        ...versions.versions.slice(0, -1),
        {
          version: dialogVersion,
          hash: item('vue', 'dialog').meta.hamur.hash,
          url: `${BASE}/r/vue/dialog@${dialogVersion}.json`,
        },
      ],
    })
  })
})

describe('registry-lock.json', () => {
  const lock = readLock()

  it('matches the sources', () => {
    expect(reconcileLock(build, lock)).toEqual({ lock, errors: [], changes: [] })
  })

  it(
    'fails naming button when a class changes and its version does not',
    () => {
      const { errors } = reconcileLock(buildWith('styles/button.ts', changeClass), lock)
      expect(errors).toEqual(
        frameworks.map((fw) =>
          expect.stringMatching(
            new RegExp(
              `^${fw}/button: the content changed but the version is still ${buttonVersion.replaceAll('.', '\\.')}`,
            ),
          ),
        ),
      )
    },
    SLOW,
  )

  it(
    'records the new version when a class changes and the version rises',
    () => {
      const changed = buildWith(
        'styles/button.ts',
        changeClass,
        withVersion('button', nextButtonVersion),
      )
      const result = reconcileLock(changed, lock)
      expect(result.errors).toEqual([])
      expect(result.changes).toEqual(
        frameworks.map((fw) => `${fw}/button: ${buttonVersion} -> ${nextButtonVersion}`),
      )
      expect(Object.keys(result.lock.react!.button.versions)).toEqual([
        ...Object.keys(lock.react!.button.versions),
        nextButtonVersion,
      ])
    },
    SLOW,
  )

  it('fails when the version falls below one already built', () => {
    const later: Lock = structuredClone(lock)
    later.react!.button = { version: '0.2.0', hash: 'x', versions: { '0.2.0': 'x' } }
    expect(reconcileLock(build, later).errors).toEqual([
      `react/button: version ${buttonVersion} is not above 0.2.0`,
    ])
  })
})

describe('theme-neutral', () => {
  const theme = item('react', 'theme-neutral')

  it('carries the tokens of tokens/themes/neutral.css and the @theme inline mapping', () => {
    const root = source('tokens/themes/neutral.css').split('\n.dark {')[0]
    const names = [...root.matchAll(/^\s+--([\w-]+):/gm)].map(([, name]) => name)
    expect(Object.keys(theme.cssVars!.light).toSorted()).toEqual(names.toSorted())
    expect(theme.cssVars!.theme['--color-primary']).toBe('var(--primary)')
    expect(theme.cssVars!.dark.background).toBe('oklch(0.145 0 0)')
  })

  it('imports tw-animate-css and has the dark variant, the keyframes and base layer', () => {
    expect(Object.keys(theme.css!)).toEqual([
      '@import "tw-animate-css"',
      '@custom-variant dark (&:is(.dark *))',
      '@theme inline',
      '@layer base',
      '@media (prefers-reduced-motion: reduce)',
    ])
    expect(theme.dependencies).toEqual(['tw-animate-css'])
  })

  // Accordion's `animate-accordion-down`/`-up` (tw-animate-css) take these keyframes, which the
  // shadcn CLI writes into the app's `@theme inline` after the tw-animate-css import, so they
  // replace tw-animate-css's own (which read Radix's and other ports' variables).
  it("keeps the accordion keyframes in @theme inline, reading Base UI's panel height", () => {
    const height = 'var(--accordion-panel-height, auto)'
    expect(theme.css!['@theme inline']).toEqual({
      '@keyframes accordion-down': { from: { height: '0' }, to: { height } },
      '@keyframes accordion-up': { from: { height }, to: { height: '0' } },
    })
    expect(Object.values(theme.cssVars!.theme).every((value) => typeof value === 'string')).toBe(
      true,
    )
  })
})

/** A theme block's variables without their dashes, as `cssVars` names them. */
const unprefixed = (block: unknown) =>
  Object.fromEntries(
    Object.entries(block as Record<string, string>).map(([k, v]) => [k.slice(2), v]),
  )

// BN-318: shadcn's other base colors, built as theme-neutral is.
describe.each(['stone', 'zinc', 'gray', 'slate'].map((color) => ({ color })))(
  'theme-$color',
  ({ color }) => {
    it.each(frameworks.map((fw) => ({ fw })))(
      `in $fw carries tokens/themes/${color}.css and theme-neutral's mapping and CSS`,
      ({ fw }) => {
        const theme = item(fw, `theme-${color}`)
        const colors = parseCss(source(`tokens/themes/${color}.css`))
        expect(theme.type).toBe('registry:theme')
        expect(theme.cssVars!.light).toEqual(unprefixed(colors[':root']))
        expect(theme.cssVars!.dark).toEqual(unprefixed(colors['.dark']))
        expect(theme.cssVars!.light).not.toEqual(item(fw, 'theme-neutral').cssVars!.light)
        expect(theme.cssVars!.theme).toEqual(item(fw, 'theme-neutral').cssVars!.theme)
        expect(theme.css).toEqual(item(fw, 'theme-neutral').css)
        expect(theme.dependencies).toEqual(['tw-animate-css'])
      },
    )
  },
)

describe('the Vue items for a Hamur app', () => {
  const files = hamurVueFiles(build.items.vue)

  it('are every Vue item, under their own folder', () => {
    expect([...files.keys()]).toEqual(
      Object.keys(build.items.vue!).map((name) => `hamur-vue/${name}.json`),
    )
  })

  it('import through #app and depend on each other', () => {
    for (const text of files.values()) {
      const { files: written = [], registryDependencies = [] } = JSON.parse(text) as Item
      for (const { content } of written) expect(content).not.toMatch(/['"]@\//)
      for (const url of registryDependencies) expect(url).toContain('/r/hamur-vue/')
    }
    const dialog = JSON.parse(files.get('hamur-vue/dialog.json')!) as Item
    expect(file(dialog, '@ui/dialog/DialogContent.vue').content).toContain("from '#app/lib/utils'")
  })
})
