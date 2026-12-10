import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  buildRegistry,
  readHeader,
  readLock,
  ROOT,
  shadcnSvelteItem,
  stripHeader,
  type Item,
} from '../../scripts/build-registry.ts'
import { schemaErrors } from '../../scripts/registry-schema.ts'
import { exportedNames } from '../names.ts'
import { registry } from '../../registry.ts'

// build-registry for Svelte (docs/design/10-ui.md, Markup rules): a style module is written into
// the `<script module>` of the one component that imports it (`button.svelte`, as shadcn-svelte
// keeps `buttonVariants`), or into the item's `index.ts` when several components import it.
const BASE = 'https://registry.test'
const dialogVersion = registry.find((entry) => entry.name === 'dialog')!.version
const source = (path: string) => readFileSync(join(ROOT, path), 'utf8')
const build = (read?: (path: string) => string) => buildRegistry({ baseUrl: BASE, read })
const built = build()
const item = (name: string) => built.items.svelte![name]
const file = (entry: Item, target: string) =>
  stripHeader(entry.files!.find((f) => f.target === target)!.content)

/** From the instance `<script>` to the end: what follows the `<script module>`. */
function instance(text: string) {
  return text.slice(text.indexOf('<script lang="ts">\n'))
}

/** button.svelte with its style import moved from the `<script module>` to the instance script. */
function moveStyleImport(text: string) {
  const line = "  import { buttonVariants } from '../../styles/button.ts'\n"
  return text.replace(line, '').replace('<script lang="ts">\n', `<script lang="ts">\n${line}`)
}

function moduleScript(content: string) {
  return /<script lang="ts" module>([\s\S]*?)<\/script>/.exec(content)?.[1] ?? ''
}

describe('build-registry for Svelte', () => {
  it('writes buttonVariants into the <script module> of button.svelte, exported', () => {
    const button = file(item('button'), '@ui/button/button.svelte')
    const script = moduleScript(button)
    expect(script).not.toContain('styles/button')
    expect(script).toContain("  import { cva, type VariantProps } from 'class-variance-authority'")
    expect(script).toContain('  const buttonVariants = cva(\n')
    expect(script).toMatch(/\n {2}\)\n\n {2}export \{ buttonVariants \}\n$/)
    expect(file(item('button'), '@ui/button/index.ts')).toBe(
      "export { default as Button, buttonVariants } from './button.svelte'\n",
    )
  })

  it('keeps the instance script and markup of button.svelte, with app imports', () => {
    const button = file(item('button'), '@ui/button/button.svelte')
    const ours = source('svelte/button/button.svelte')
    expect(instance(button)).toBe(
      instance(ours).replace("'../../styles/utils.ts'", "'@/lib/utils'"),
    )
  })

  it("writes the dialog class names into dialog's index.ts, imported from '.'", () => {
    const dialog = item('dialog')
    const index = file(dialog, '@ui/dialog/index.ts')
    expect(exportedNames(index)).toEqual(
      expect.arrayContaining(['DialogContent', 'dialogContentClassName', 'dialogTitleClassName']),
    )
    const content = file(dialog, '@ui/dialog/dialog-content.svelte')
    expect(content).toMatch(/\n {2}\} from '\.'\n/)
    expect(content).toContain("import { cn } from '@/lib/utils'")
    expect(content).toContain("import { Button } from '@/components/ui/button'")
    expect(content).toContain("import DialogOverlay from './dialog-overlay.svelte'")
    expect(dialog.registryDependencies).toEqual([
      `${BASE}/r/svelte/utils.json`,
      `${BASE}/r/svelte/button.json`,
    ])
  })

  it('puts the version comment on the first line of a .svelte file', () => {
    const content = item('dialog').files!.find((f) => f.target.endsWith('dialog.svelte'))!.content
    expect(content.split('\n')[0]).toBe(`<!-- hamur/ui dialog@${dialogVersion} -->`)
    expect(readHeader(content)).toEqual({ name: 'dialog', version: dialogVersion })
  })

  it('fails when the style module is imported in the instance script of its host', () => {
    expect(() =>
      build((path) =>
        path === 'svelte/button/button.svelte' ? moveStyleImport(source(path)) : source(path),
      ),
    ).toThrow(
      /svelte\/button\/button\.svelte cannot hold a style module; import it in the `<script module>`/,
    )
  })

  it('leaves the React, Vue and Svelte items at the hashes of registry-lock.json', () => {
    const lock = readLock()
    for (const fw of ['react', 'vue', 'svelte'] as const) {
      const locked = Object.fromEntries(
        Object.entries(lock[fw]!).map(([name, { version, hash }]) => [name, { version, hash }]),
      )
      expect(built.current[fw]).toEqual(locked)
    }
  })
})

// The Svelte items again, in shadcn-svelte's schema, for `npx shadcn-svelte add` (BN-314's proof:
// the shadcn CLI copies a `.svelte` file's `@/` imports unchanged, which a SvelteKit app cannot
// resolve). shadcn-svelte's CLI replaces `$UTILS$` and `$UI$` in every file with the app's aliases.
const served = (name: string) => JSON.parse(built.output.get(`shadcn-svelte/${name}.json`)!)

describe('build-registry for shadcn-svelte', () => {
  const names = ['utils', 'theme-neutral', 'button', 'dialog']

  it.each(names.map((name) => ({ name })))(
    'serves $name at r/shadcn-svelte/, valid against shadcn-svelte’s item schema',
    ({ name }) => {
      const json = built.output.get(`shadcn-svelte/${name}.json`)!
      const { version } = registry.find((entry) => entry.name === name)!
      expect(built.output.get(`shadcn-svelte/${name}@${version}.json`)).toBe(json)
      expect(JSON.parse(json)).toEqual(built.shadcnSvelte[name])
      expect(schemaErrors('shadcn-svelte-item', served(name))).toEqual([])
      expect(served(name).$schema).toBe('https://shadcn-svelte.com/schema/registry-item.json')
      expect(served(name).meta).toEqual(item(name).meta)
    },
  )

  it('rejects an item shadcn-svelte’s schema does not accept', () => {
    expect(() => shadcnSvelteItem({ ...item('button'), type: 'registry:nope' }, BASE)).toThrow(
      /shadcn-svelte\/button is not a valid shadcn-svelte item:\n\/type /,
    )
  })

  it('writes each file as the Svelte item’s, with $UTILS$ and $UI$/<name>/index.js imports', () => {
    for (const name of ['utils', 'button', 'dialog']) {
      const ours = item(name).files!
      const theirs = served(name).files as { content: string; target: string; type: string }[]
      expect(theirs.map((f) => f.target)).toEqual(
        ours.map((f) => f.target.replace(/^@(ui|lib)\//, '')),
      )
      theirs.forEach((written, index) => {
        expect(written.content).not.toMatch(/['"]@\//)
        expect(
          written.content
            .replaceAll("'$UTILS$.js'", "'@/lib/utils'")
            .replace(/'\$UI\$\/([\w-]+)\/index\.js'/g, "'@/components/ui/$1'"),
        ).toBe(ours[index].content)
      })
    }
    const content = served('dialog').files.find(
      (f: { target: string }) => f.target === 'dialog/dialog-content.svelte',
    ).content
    expect(content).toContain("  import { cn } from '$UTILS$.js'\n")
    expect(content).toContain("  import { Button } from '$UI$/button/index.js'\n")
  })

  it('types the files by the alias they land under: ui, or lib for utils', () => {
    expect(served('utils').files).toEqual([
      expect.objectContaining({ type: 'registry:lib', target: 'utils.ts' }),
    ])
    for (const part of served('dialog').files) expect(part.type).toBe('registry:ui')
  })

  it('pins no dependency version (`@*` keeps the app’s) and depends on shadcn-svelte for CSS', () => {
    expect(served('button').dependencies).toEqual([
      '@hamur/ui-svelte@*',
      'class-variance-authority@*',
    ])
    expect(served('utils').dependencies).toEqual(['clsx@*', 'tailwind-merge@*'])
    expect(served('theme-neutral').dependencies).toEqual(['tw-animate-css@*'])
    expect(served('theme-neutral').devDependencies).toEqual(['shadcn-svelte@*'])
    expect(served('button').devDependencies).toBeUndefined()
    expect(served('theme-neutral').cssVars).toEqual(item('theme-neutral').cssVars)
    expect(served('theme-neutral').css).toEqual(item('theme-neutral').css)
  })

  it('points registry dependencies at the shadcn-svelte items', () => {
    expect(served('dialog').registryDependencies).toEqual([
      `${BASE}/r/shadcn-svelte/utils.json`,
      `${BASE}/r/shadcn-svelte/button.json`,
    ])
  })

  it('fails on a target outside @ui/ and @lib/, and on an @/ import with no placeholder', () => {
    const button = item('button')
    const moved = { ...button.files![0], target: '@components/button.svelte' }
    expect(() => shadcnSvelteItem({ ...button, files: [moved] }, BASE)).toThrow(
      /svelte\/button: @components\/button\.svelte is neither @ui\/ nor @lib\//,
    )
    const hook = {
      ...button.files![0],
      content: button.files![0].content.replace("from '@/lib/utils'", "from '@/hooks/use-x'"),
    }
    expect(() => shadcnSvelteItem({ ...button, files: [hook] }, BASE)).toThrow(
      /imports '@\/hooks\/use-x', which has no shadcn-svelte placeholder/,
    )
  })
})

// Group 1 (BN-319): the style-only items.
const groupFile = (name: string, target: string) => file(item(name), target)
const groupNames = [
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
]

describe('build-registry for the Svelte group 1 items', () => {
  it.each(groupNames.map((name) => ({ name })))(
    'builds $name for shadcn and shadcn-svelte, valid against both schemas',
    ({ name }) => {
      const ours = item(name)
      // Every file of the item's folder, its index.ts among them.
      const folder = readdirSync(join(ROOT, 'svelte', name))
      expect(folder).toContain('index.ts')
      expect(ours.files!.map((f) => f.target).toSorted()).toEqual(
        folder.map((f) => `@ui/${name}/${f}`).toSorted(),
      )
      expect(schemaErrors('item', JSON.parse(built.output.get(`svelte/${name}.json`)!))).toEqual([])
      const theirs = JSON.parse(built.output.get(`shadcn-svelte/${name}.json`)!)
      expect(schemaErrors('shadcn-svelte-item', theirs)).toEqual([])
      expect(JSON.stringify(theirs)).not.toMatch(/['"]@\//)
    },
  )

  it('writes a style module into a <script module> that holds only its import', () => {
    const skeleton = groupFile('skeleton', '@ui/skeleton/skeleton.svelte')
    expect(moduleScript(skeleton)).toBe(
      "\n  const skeletonClassName = 'animate-pulse rounded-md bg-muted'\n",
    )
    expect(instance(skeleton)).toContain("import { cn } from '@/lib/utils'")
  })

  it('keeps a one-component style module unexported unless the component exports it', () => {
    expect(moduleScript(groupFile('spinner', '@ui/spinner/spinner.svelte'))).not.toContain('export')
    const badge = moduleScript(groupFile('badge', '@ui/badge/badge.svelte'))
    expect(badge).toContain('  const badgeVariants = cva(\n')
    expect(badge).toMatch(/\n {2}export \{ badgeVariants \}\n$/)
  })

  it("writes a style module several parts import into index.ts, exported, imported from '.'", () => {
    const index = groupFile('button-group', '@ui/button-group/index.ts')
    expect(index).not.toContain('styles/')
    expect(exportedNames(index)).toEqual(
      expect.arrayContaining(['ButtonGroup', 'buttonGroupVariants', 'buttonGroupTextClassName']),
    )
    expect(groupFile('button-group', '@ui/button-group/button-group-text.svelte')).toContain(
      "import { buttonGroupTextClassName } from '.'",
    )
  })

  it('imports the parts of other items by their app alias and lists those items', () => {
    const input = groupFile('input-group', '@ui/input-group/input-group-input.svelte')
    expect(input).toContain("import { Input } from '@/components/ui/input'")
    expect(item('input-group').registryDependencies).toEqual(
      ['utils', 'button', 'input', 'textarea'].map((name) => `${BASE}/r/svelte/${name}.json`),
    )
    expect(groupFile('pagination', '@ui/pagination/pagination-link.svelte')).toContain(
      "import { Button } from '@/components/ui/button'",
    )
    expect(groupFile('item', '@ui/item/item-separator.svelte')).toContain(
      "import { Separator } from '@/components/ui/separator'",
    )
  })
})

// The group 2a form controls (BN-320).
const group2a = [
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
]
const formBuilt = buildRegistry({ baseUrl: BASE })
const formItem = (name: string) => formBuilt.items.svelte![name]
const formFile = (name: string, target: string) => file(formItem(name), target)

describe('build-registry for the Svelte group 2a items', () => {
  it('lists every group 2a item as ready in Svelte', () => {
    const svelte = registry.filter((entry) => entry.ready.includes('svelte')).map((e) => e.name)
    expect(svelte).toEqual(expect.arrayContaining(group2a))
  })

  it.each(group2a.map((name) => ({ name })))(
    'builds $name for shadcn and shadcn-svelte, valid against both schemas',
    ({ name }) => {
      const folder = readdirSync(join(ROOT, 'svelte', name))
      expect(folder).toContain('index.ts')
      expect(
        formItem(name)
          .files!.map((f) => f.target)
          .toSorted(),
      ).toEqual(folder.map((f) => `@ui/${name}/${f}`).toSorted())
      expect(
        schemaErrors('item', JSON.parse(formBuilt.output.get(`svelte/${name}.json`)!)),
      ).toEqual([])
      const theirs = JSON.parse(formBuilt.output.get(`shadcn-svelte/${name}.json`)!)
      expect(schemaErrors('shadcn-svelte-item', theirs)).toEqual([])
      expect(JSON.stringify(theirs)).not.toMatch(/['"]@\//)
    },
  )

  it('writes toggleVariants into the <script module> of toggle.svelte, exported', () => {
    const script = moduleScript(formFile('toggle', '@ui/toggle/toggle.svelte'))
    expect(script).not.toContain('styles/toggle')
    expect(script).toContain('  const toggleVariants = cva(\n')
    expect(script).toMatch(/\n {2}export \{ toggleVariants \}\n$/)
  })

  it('imports toggleVariants from the toggle item into toggle-group, which lists it', () => {
    const groupItem = formFile('toggle-group', '@ui/toggle-group/toggle-group-item.svelte')
    expect(groupItem).toContain("import { toggleVariants } from '@/components/ui/toggle'")
    expect(groupItem).toContain("import { getToggleGroupContext } from './toggle-group.svelte'")
    expect(groupItem).toContain("import { toggleGroupItemClassName } from '.'")
    expect(formItem('toggle-group').registryDependencies).toEqual(
      ['utils', 'toggle'].map((name) => `${BASE}/r/svelte/${name}.json`),
    )
  })

  it("writes a one-component item's classes into its <script module>, several parts' into index.ts", () => {
    expect(moduleScript(formFile('checkbox', '@ui/checkbox/checkbox.svelte'))).toContain(
      '  const checkboxClassName =',
    )
    const index = formFile('field', '@ui/field/index.ts')
    expect(index).not.toContain('styles/')
    expect(exportedNames(index)).toEqual(
      expect.arrayContaining(['Field', 'FieldLabel', 'fieldVariants', 'fieldLabelClassName']),
    )
    expect(exportedNames(formFile('combobox', '@ui/combobox/index.ts'))).toEqual(
      expect.arrayContaining(['ComboboxInput', 'useComboboxAnchor', 'comboboxItemClassName']),
    )
  })

  it('imports the parts of other items by their app alias and lists those items', () => {
    const input = formFile('combobox', '@ui/combobox/combobox-input.svelte')
    expect(input).toContain(
      "import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'",
    )
    expect(formFile('combobox', '@ui/combobox/combobox-chip.svelte')).toContain(
      "import { Button } from '@/components/ui/button'",
    )
    expect(formItem('combobox').registryDependencies).toEqual(
      ['utils', 'button', 'input-group'].map((name) => `${BASE}/r/svelte/${name}.json`),
    )
    expect(formFile('field', '@ui/field/field-label.svelte')).toContain(
      "import { Label } from '@/components/ui/label'",
    )
    expect(formFile('field', '@ui/field/field-separator.svelte')).toContain(
      "import { Separator } from '@/components/ui/separator'",
    )
    const theirs = JSON.parse(formBuilt.output.get('shadcn-svelte/field.json')!)
    const label = theirs.files.find(
      (f: { target: string }) => f.target === 'field/field-label.svelte',
    )
    expect(label.content).toContain("import { Label } from '$UI$/label/index.js'")
  })
})

// The group 2b overlays and menus (BN-321).
const group2b = [
  'alert-dialog',
  'sheet',
  'popover',
  'tooltip',
  'hover-card',
  'dropdown-menu',
  'context-menu',
  'menubar',
  'navigation-menu',
]
const overlayBuilt = built
const overlayItem = (name: string) => overlayBuilt.items.svelte![name]
const overlayFile = (name: string, target: string) => file(overlayItem(name), target)

describe('build-registry for the Svelte group 2b items', () => {
  it('lists every group 2b item as ready in Svelte', () => {
    const svelte = registry.filter((entry) => entry.ready.includes('svelte')).map((e) => e.name)
    expect(svelte).toEqual(expect.arrayContaining(group2b))
  })

  it.each(group2b.map((name) => ({ name })))(
    'builds $name for shadcn and shadcn-svelte, valid against both schemas',
    ({ name }) => {
      const folder = readdirSync(join(ROOT, 'svelte', name))
      expect(folder).toContain('index.ts')
      expect(
        overlayItem(name)
          .files!.map((f) => f.target)
          .toSorted(),
      ).toEqual(folder.map((f) => `@ui/${name}/${f}`).toSorted())
      expect(
        schemaErrors('item', JSON.parse(overlayBuilt.output.get(`svelte/${name}.json`)!)),
      ).toEqual([])
      const theirs = JSON.parse(overlayBuilt.output.get(`shadcn-svelte/${name}.json`)!)
      expect(schemaErrors('shadcn-svelte-item', theirs)).toEqual([])
      expect(JSON.stringify(theirs)).not.toMatch(/['"]@\//)
    },
  )

  it("writes a one-component item's classes into its <script module>, several parts' into index.ts", () => {
    expect(moduleScript(overlayFile('tooltip', '@ui/tooltip/tooltip-content.svelte'))).toContain(
      '  const tooltipArrowClassName =',
    )
    expect(
      moduleScript(overlayFile('hover-card', '@ui/hover-card/hover-card-content.svelte')),
    ).toContain('  const hoverCardContentClassName =')
    const index = overlayFile('dropdown-menu', '@ui/dropdown-menu/index.ts')
    expect(index).not.toContain('styles/')
    expect(exportedNames(index)).toEqual(
      expect.arrayContaining(['DropdownMenuItem', 'dropdownMenuItemClassName']),
    )
    expect(overlayFile('dropdown-menu', '@ui/dropdown-menu/dropdown-menu-item.svelte')).toContain(
      "import { dropdownMenuItemClassName } from '.'",
    )
  })

  it('writes navigationMenuTriggerStyle into index.ts as a cva, exported', () => {
    const index = overlayFile('navigation-menu', '@ui/navigation-menu/index.ts')
    expect(index).toContain('const navigationMenuTriggerStyle = cva(')
    expect(exportedNames(index)).toContain('navigationMenuTriggerStyle')
    expect(overlayItem('navigation-menu').dependencies).toEqual(
      expect.arrayContaining(['@hamur/ui-svelte', 'class-variance-authority']),
    )
  })

  it('imports the parts of other items by their app alias and lists those items', () => {
    expect(overlayFile('alert-dialog', '@ui/alert-dialog/alert-dialog-cancel.svelte')).toContain(
      "import { Button } from '@/components/ui/button'",
    )
    expect(overlayItem('alert-dialog').registryDependencies).toEqual(
      ['utils', 'button'].map((name) => `${BASE}/r/svelte/${name}.json`),
    )
    expect(overlayFile('sheet', '@ui/sheet/sheet-content.svelte')).toContain(
      "import { Button } from '@/components/ui/button'",
    )
    expect(overlayFile('menubar', '@ui/menubar/menubar-item.svelte')).toContain(
      "import { DropdownMenuItem } from '@/components/ui/dropdown-menu'",
    )
    expect(overlayItem('menubar').registryDependencies).toEqual(
      ['utils', 'dropdown-menu'].map((name) => `${BASE}/r/svelte/${name}.json`),
    )
    const theirs = JSON.parse(overlayBuilt.output.get('shadcn-svelte/menubar.json')!)
    const menubarItem = theirs.files.find(
      (f: { target: string }) => f.target === 'menubar/menubar-item.svelte',
    )
    expect(menubarItem.content).toContain(
      "import { DropdownMenuItem } from '$UI$/dropdown-menu/index.js'",
    )
  })
})

// The group 2c disclosure and display items (BN-322).
const group2c = [
  'accordion',
  'collapsible',
  'tabs',
  'avatar',
  'progress',
  'meter',
  'scroll-area',
  'toolbar',
]
const displayBuilt = built
const displayItem = (name: string) => displayBuilt.items.svelte![name]
const displayFile = (name: string, target: string) => file(displayItem(name), target)

describe('build-registry for the Svelte group 2c items', () => {
  it('lists every group 2c item as ready in Svelte', () => {
    const svelte = registry.filter((entry) => entry.ready.includes('svelte')).map((e) => e.name)
    expect(svelte).toEqual(expect.arrayContaining(group2c))
  })

  it.each(group2c.map((name) => ({ name })))(
    'builds $name for shadcn and shadcn-svelte, valid against both schemas',
    ({ name }) => {
      const folder = readdirSync(join(ROOT, 'svelte', name))
      expect(folder).toContain('index.ts')
      expect(
        displayItem(name)
          .files!.map((f) => f.target)
          .toSorted(),
      ).toEqual(folder.map((f) => `@ui/${name}/${f}`).toSorted())
      expect(
        schemaErrors('item', JSON.parse(displayBuilt.output.get(`svelte/${name}.json`)!)),
      ).toEqual([])
      const theirs = JSON.parse(displayBuilt.output.get(`shadcn-svelte/${name}.json`)!)
      expect(schemaErrors('shadcn-svelte-item', theirs)).toEqual([])
      expect(JSON.stringify(theirs)).not.toMatch(/['"]@\//)
    },
  )

  it('writes tabsListVariants into index.ts as a cva, exported, and the parts import it from there', () => {
    const index = displayFile('tabs', '@ui/tabs/index.ts')
    expect(index).not.toContain('styles/')
    expect(index).toContain('const tabsListVariants = cva(')
    expect(exportedNames(index)).toEqual(expect.arrayContaining(['TabsList', 'tabsListVariants']))
    expect(displayFile('tabs', '@ui/tabs/tabs-list.svelte')).toContain(
      "import { tabsListVariants } from '.'",
    )
    expect(displayItem('tabs').dependencies).toEqual(
      expect.arrayContaining(['@hamur/ui-svelte', 'class-variance-authority']),
    )
  })

  it("keeps a root's imports of its own parts and writes the shared classes into index.ts", () => {
    const progress = displayFile('progress', '@ui/progress/progress.svelte')
    expect(progress).toContain("import ProgressTrack from './progress-track.svelte'")
    expect(progress).toContain("import { progressClassName } from '.'")
    expect(displayFile('progress', '@ui/progress/index.ts')).toContain(
      '\nexport const progressTrackClassName =',
    )
    expect(displayFile('scroll-area', '@ui/scroll-area/scroll-area.svelte')).toContain(
      "import ScrollBar from './scroll-area-scrollbar.svelte'",
    )
  })

  it('emits Collapsible without classes, cn or a style module', () => {
    for (const part of displayItem('collapsible').files!) {
      expect(part.content).not.toContain('utils')
      expect(part.content).not.toContain('ClassName')
    }
  })

  it("imports the button item's buttonVariants into Toolbar by its app alias and lists button", () => {
    expect(displayFile('toolbar', '@ui/toolbar/toolbar-button.svelte')).toContain(
      "import { buttonVariants } from '@/components/ui/button'",
    )
    expect(displayItem('toolbar').registryDependencies).toEqual(
      ['utils', 'button'].map((name) => `${BASE}/r/svelte/${name}.json`),
    )
    const theirs = JSON.parse(displayBuilt.output.get('shadcn-svelte/toolbar.json')!)
    const link = theirs.files.find(
      (f: { target: string }) => f.target === 'toolbar/toolbar-link.svelte',
    )
    expect(link.content).toContain("import { buttonVariants } from '$UI$/button/index.js'")
  })
})

// The group 2d replacements (BN-323).
const group2d = ['toast', 'drawer', 'input-otp', 'command']
const libraryBuilt = built
const libraryItem = (name: string) => libraryBuilt.items.svelte![name]
const libraryFile = (name: string, target: string) => file(libraryItem(name), target)

describe('build-registry for the Svelte group 2d items', () => {
  it('lists every group 2d item as ready in Svelte', () => {
    const svelte = registry.filter((entry) => entry.ready.includes('svelte')).map((e) => e.name)
    expect(svelte).toEqual(expect.arrayContaining(group2d))
  })

  it.each(group2d.map((name) => ({ name })))(
    'builds $name for shadcn and shadcn-svelte, valid against both schemas',
    ({ name }) => {
      const folder = readdirSync(join(ROOT, 'svelte', name))
      expect(folder).toContain('index.ts')
      expect(
        libraryItem(name)
          .files!.map((f) => f.target)
          .toSorted(),
      ).toEqual(folder.map((f) => `@ui/${name}/${f}`).toSorted())
      expect(
        schemaErrors('item', JSON.parse(libraryBuilt.output.get(`svelte/${name}.json`)!)),
      ).toEqual([])
      const theirs = JSON.parse(libraryBuilt.output.get(`shadcn-svelte/${name}.json`)!)
      expect(schemaErrors('shadcn-svelte-item', theirs)).toEqual([])
      expect(JSON.stringify(theirs)).not.toMatch(/['"]@\//)
    },
  )

  it('keeps the toast manager in the <script module> of toaster.svelte and re-exports it', () => {
    const toaster = libraryFile('toast', '@ui/toast/toaster.svelte')
    expect(moduleScript(toaster)).toContain('export const toast = createToastManager()')
    expect(toaster).not.toContain('styles/')
    expect(toaster).toContain("    toastTextClassName,\n  } from '.'")
    const index = libraryFile('toast', '@ui/toast/index.ts')
    expect(index).not.toContain('styles/')
    expect(exportedNames(index)).toEqual(
      expect.arrayContaining(['Toaster', 'toast', 'createToastManager', 'useToastManager']),
    )
    expect(index).toContain("from '@hamur/ui-svelte/toast'")
  })

  it('imports the button, dialog and input-group items by their app alias and lists them', () => {
    expect(libraryFile('toast', '@ui/toast/toast-close.svelte')).toContain(
      "import { Button } from '@/components/ui/button'",
    )
    expect(libraryItem('toast').registryDependencies).toEqual(
      ['utils', 'button'].map((name) => `${BASE}/r/svelte/${name}.json`),
    )
    expect(libraryFile('command', '@ui/command/command-dialog.svelte')).toContain(
      "from '@/components/ui/dialog'",
    )
    expect(libraryFile('command', '@ui/command/command-input.svelte')).toContain(
      "import { InputGroup, InputGroupAddon } from '@/components/ui/input-group'",
    )
    expect(libraryItem('command').registryDependencies).toEqual(
      ['utils', 'dialog', 'input-group'].map((name) => `${BASE}/r/svelte/${name}.json`),
    )
  })

  it("keeps a root's context in its <script module> and the parts' imports of it", () => {
    expect(moduleScript(libraryFile('drawer', '@ui/drawer/drawer.svelte'))).toContain(
      'export function getDrawerContext()',
    )
    expect(libraryFile('drawer', '@ui/drawer/drawer-content.svelte')).toContain(
      "import { getDrawerContext } from './drawer.svelte'",
    )
    expect(libraryFile('command', '@ui/command/command-list.svelte')).toContain(
      "import { getCommandContext } from './command.svelte'",
    )
  })
})

// Form and Sidebar of group 2e (BN-324).
const group2e = ['form', 'sidebar']
const group2eBuilt = built
const group2eItem = (name: string) => group2eBuilt.items.svelte![name]

describe('build-registry for the Svelte group 2e items', () => {
  it('lists every group 2e item as ready in Svelte', () => {
    const svelte = registry.filter((entry) => entry.ready.includes('svelte')).map((e) => e.name)
    expect(svelte).toEqual(expect.arrayContaining(group2e))
  })

  it.each(group2e.map((name) => ({ name })))(
    'builds $name for shadcn and shadcn-svelte, valid against both schemas',
    ({ name }) => {
      const folder = readdirSync(join(ROOT, 'svelte', name))
      expect(folder).toContain('index.ts')
      expect(
        group2eItem(name)
          .files!.map((f) => f.target)
          .toSorted(),
      ).toEqual(folder.map((f) => `@ui/${name}/${f}`).toSorted())
      expect(
        schemaErrors('item', JSON.parse(group2eBuilt.output.get(`svelte/${name}.json`)!)),
      ).toEqual([])
      const theirs = JSON.parse(group2eBuilt.output.get(`shadcn-svelte/${name}.json`)!)
      expect(schemaErrors('shadcn-svelte-item', theirs)).toEqual([])
      expect(JSON.stringify(theirs)).not.toMatch(/['"]@\//)
    },
  )

  it('writes the form classes into index.ts, imports label by its alias and lists no form library', () => {
    const form = group2eItem('form')
    const index = file(form, '@ui/form/index.ts')
    expect(index).toContain('export const formMessageClassName')
    expect(file(form, '@ui/form/form-label.svelte')).toContain(
      "import { Label } from '@/components/ui/label'",
    )
    expect(form.registryDependencies).toEqual(
      ['utils', 'label'].map((name) => `${BASE}/r/svelte/${name}.json`),
    )
    expect(JSON.stringify(form.dependencies ?? [])).not.toMatch(/sveltekit-superforms|formsnap|zod/)
  })

  it('keeps the internal sidebar context in its own file, which index.ts does not export', () => {
    const sidebar = group2eItem('sidebar')
    const context = file(sidebar, '@ui/sidebar/sidebar-context.svelte')
    expect(moduleScript(context)).toContain('export function useSidebar()')
    expect(moduleScript(context)).toContain(
      'export const sidebarSheet = SheetPrimitive.createHandle()',
    )
    expect(context).not.toMatch(/\$state|\$effect/)
    const index = file(sidebar, '@ui/sidebar/index.ts')
    expect(exportedNames(index)).toContain('useSidebar')
    expect(exportedNames(index)).not.toContain('SidebarContext')
    expect(file(sidebar, '@ui/sidebar/sidebar-provider.svelte')).toContain(
      "from './sidebar-context.svelte'",
    )
    expect(sidebar.registryDependencies).toEqual(
      ['utils', 'button', 'input', 'separator', 'sheet', 'skeleton', 'tooltip'].map(
        (name) => `${BASE}/r/svelte/${name}.json`,
      ),
    )
  })
})
