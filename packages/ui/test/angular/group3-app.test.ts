import { spawnSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { registry } from '../../registry.ts'
import { buildRegistry, ROOT } from '../../scripts/build-registry.ts'

// The emitted group 3 Angular items and their registry dependencies, placed as `npx shadcn add`
// places them, with an app file per item that uses it as the docs do, type-checked with `ngc`
// under the strict `tsconfig` of a new Angular CLI app. registry-app.test.ts checks every item's
// files in `dist/app/angular`; this app adds a docs-style example per group 3 item, in its own
// folder so it does not race that test.
const DIR = join(ROOT, 'dist/app/angular-group3')

// `ng new` (Angular CLI 22): `tsconfig.json`, with shadcn's `@/*` path (test/angular/app.ts).
const tsconfig = {
  compilerOptions: {
    strict: true,
    noImplicitOverride: true,
    noPropertyAccessFromIndexSignature: true,
    noImplicitReturns: true,
    noFallthroughCasesInSwitch: true,
    skipLibCheck: true,
    isolatedModules: true,
    experimentalDecorators: true,
    importHelpers: false,
    target: 'ES2022',
    module: 'preserve',
    noEmit: true,
    paths: { '@/*': ['./src/*'] },
  },
  angularCompilerOptions: {
    enableI18nLegacyMessageIdFormat: false,
    strictInjectionParameters: true,
    strictInputAccessModifiers: true,
    strictTemplates: true,
  },
  include: ['src/**/*.ts'],
}

/** An app file per item, as its docs page uses it. */
const examples: Record<string, string> = {
  'data-table': `import { Component, computed, signal } from '@angular/core'
import { DataTableParts } from '@/components/ui/data-table/data-table'

type Payment = { id: string; amount: number; email: string }

@Component({
  selector: 'app-payments',
  imports: [...DataTableParts],
  template: \`
    <div uiDataTableViewOptions [columns]="columns" [visible]="visible()" (visibleChange)="visible.set($event)"></div>
    <div uiDataTableContainer>
      <table
        uiDataTable
        aria-label="Payments"
        selectable
        multiple
        [value]="selected()"
        [sort]="sort()"
        (valueChange)="selected.set($event.value)"
        (sortChange)="sort.set($event.value)"
      >
        <thead uiDataTableHeader>
          <tr uiDataTableRow>
            <th uiDataTableColumnHeader><button uiDataTableSelectAllCheckbox></button></th>
            <th uiDataTableColumnHeader column="email">
              <button uiDataTableSortTrigger>Email</button>
            </th>
            <th uiDataTableColumnHeader column="amount">
              <button uiDataTableSortTrigger>Amount</button>
            </th>
          </tr>
        </thead>
        <tbody uiDataTableBody>
          @for (payment of rows(); track payment.id) {
            <tr uiDataTableRow [value]="payment.id">
              <td uiDataTableCell><button uiDataTableRowCheckbox></button></td>
              <th uiDataTableRowHeader>{{ payment.email }}</th>
              <td uiDataTableCell>{{ payment.amount }}</td>
            </tr>
          }
          <tr uiDataTableEmpty [colSpan]="3">No results.</tr>
        </tbody>
      </table>
    </div>
    <nav
      uiDataTablePagination
      [itemCount]="data.length"
      [pageSize]="10"
      [pageSizeOptions]="[10, 20]"
      [value]="page()"
      (valueChange)="page.set($event.value)"
    >
      <span selection>{{ selected().length }} selected</span>
    </nav>
  \`,
})
export class Payments {
  readonly data: Payment[] = [{ id: 'm5gr84i9', amount: 316, email: 'ken99@example.com' }]
  readonly columns = [
    { value: 'email', label: 'Email' },
    { value: 'amount', label: 'Amount' },
  ]
  readonly visible = signal(['email', 'amount'])
  readonly selected = signal<string[]>([])
  readonly sort = signal<{ column: string; direction: 'ascending' | 'descending' } | null>(null)
  readonly page = signal(1)
  readonly rows = computed(() => this.data.slice((this.page() - 1) * 10, this.page() * 10))
}
`,
  carousel: `import { Component } from '@angular/core'
import {
  Carousel,
  CarouselAutoplayControl,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from '@/components/ui/carousel/carousel'

@Component({
  selector: 'app-slides',
  imports: [
    Carousel,
    CarouselAutoplayControl,
    CarouselContent,
    CarouselItem,
    CarouselNext,
    CarouselPrevious,
  ],
  template: \`
    <div uiCarousel aria-label="Numbers" [loop]="true" [autoplay]="true" (setApi)="api = $event" class="w-full max-w-xs">
      <div uiCarouselContent>
        @for (slide of slides; track slide) {
          <div uiCarouselItem class="basis-1/2">{{ slide }}</div>
        }
      </div>
      <button uiCarouselPrevious></button>
      <button uiCarouselNext [variant]="'ghost'"></button>
      <button uiCarouselAutoplayControl></button>
    </div>
  \`,
})
export class Slides {
  readonly slides = [1, 2, 3, 4, 5]
  api: CarouselApi | undefined
}
`,
  chart: `import { Component } from '@angular/core'
import { VisAxisModule, VisGroupedBarModule } from '@unovis/angular'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart/chart'

type Datum = { month: string; desktop: number; mobile: number }

@Component({
  selector: 'app-visitors',
  imports: [
    ChartContainer,
    ChartLegend,
    ChartLegendContent,
    ChartTooltip,
    ChartTooltipContent,
    VisAxisModule,
    VisGroupedBarModule,
  ],
  template: \`
    <div uiChartContainer [config]="config" [data]="data" index="month" [margin]="{ left: 48 }" class="min-h-48">
      <vis-grouped-bar [x]="x" [y]="y" [color]="colors" [roundedCorners]="4"></vis-grouped-bar>
      <vis-axis type="x" [tickValues]="ticks" [tickFormat]="month" [gridLine]="false"></vis-axis>
      <div uiChartTooltip cursor="band" aria-label="Visitors">
        <div uiChartTooltipContent indicator="dashed" [labelFormatter]="label"></div>
      </div>
      <div uiChartLegend verticalAlign="top"><div uiChartLegendContent class="mt-1"></div></div>
    </div>
  \`,
})
export class Visitors {
  readonly config: ChartConfig = {
    desktop: { label: 'Desktop', color: 'var(--chart-1)' },
    mobile: { label: 'Mobile', theme: { light: 'red', dark: 'blue' } },
  }
  readonly data: Datum[] = [
    { month: 'January', desktop: 186, mobile: 80 },
    { month: 'February', desktop: 305, mobile: 200 },
  ]
  readonly x = (_: Datum, i: number) => i
  readonly y = [(d: Datum) => d.desktop, (d: Datum) => d.mobile]
  readonly colors = ['var(--color-desktop)', 'var(--color-mobile)']
  readonly ticks = this.data.map((_, i) => i)
  readonly month = (i: number | Date) => this.data[Number(i)].month
  readonly label = (label: string | null) => \`Month: \${label ?? ''}\`
}
`,
}

function placed(target: string) {
  return join('src', target.replace(/^@ui\//, 'components/ui/').replace(/^@lib\//, 'lib/'))
}

let built: ReturnType<typeof buildRegistry> | undefined
const build = () => (built ??= buildRegistry({ entries: registry }))

/** Writes `names` and every item they depend on, and each one's example; returns the item paths. */
function writeGroup3App(names: string[]) {
  const items = build().items.angular!
  rmSync(DIR, { recursive: true, force: true })
  const written: string[] = []
  const seen = new Set<string>()
  const add = (name: string) => {
    if (seen.has(name)) return
    seen.add(name)
    const item = items[name]
    for (const url of item.registryDependencies ?? []) {
      add(url.slice(url.lastIndexOf('/') + 1).replace(/\.json$/, ''))
    }
    for (const file of item.files ?? []) {
      const path = placed(file.target)
      mkdirSync(dirname(join(DIR, path)), { recursive: true })
      writeFileSync(join(DIR, path), file.content)
      written.push(path)
    }
  }
  for (const name of names) {
    add(name)
    writeFileSync(join(DIR, `src/${name}.example.ts`), examples[name])
  }
  writeFileSync(join(DIR, 'tsconfig.json'), `${JSON.stringify(tsconfig, null, 2)}\n`)
  writeFileSync(
    join(DIR, 'tsconfig.templates.json'),
    `${JSON.stringify(templatesTsconfig, null, 2)}\n`,
  )
  return written
}

/**
 * The same app config with the three flags that `@hamur/ui-angular`'s workspace sources fail
 * relaxed (`process`, index-signature access, `override`). `ngc` checks templates only when the
 * TypeScript pass has no error anywhere in the program, and those sources, which a real app reads
 * as built `.d.ts`, always have some under the strict config; so the strict run alone never
 * reaches the examples' templates.
 */
const templatesTsconfig = {
  extends: './tsconfig.json',
  compilerOptions: {
    types: ['node'],
    noPropertyAccessFromIndexSignature: false,
    noImplicitOverride: false,
  },
}

/** `ngc` errors in the app's own files (test/angular/app.ts, `angularTypeErrors`). */
function typeErrors(project = 'tsconfig.json'): string[] {
  const result = spawnSync(
    join(ROOT, 'node_modules/.bin/ngc'),
    ['-p', project, '--pretty', 'false'],
    { cwd: DIR, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' } },
  )
  return (
    `${result.stdout}${result.stderr}`
      // oxlint-disable-next-line no-control-regex
      .replace(/\u001b\[[0-9;]*m/g, '')
      .split('\n')
      .filter((line) => /error TS-?\d+/.test(line))
      .filter((line) => !relative(DIR, resolve(DIR, line.split(/[(:]/)[0])).startsWith('..'))
  )
}

/** The packages a file imports (`@scope/name` or `name`, without a subpath). */
function packagesOf(content: string) {
  return new Set(
    [...content.matchAll(/from '([^.@'][^/']*|@[^/']+\/[^/']+)[^']*'/g)].map((match) => match[1]),
  )
}

/** The Angular dependencies of each group 3 item, as `registry.ts` lists them. */
const angularGroup3: Record<string, string[]> = {
  'data-table': ['@hamur/ui-angular'],
  carousel: ['@hamur/ui-angular'],
  chart: ['@hamur/ui-angular', '@unovis/angular@1.7.1', '@unovis/ts@1.7.1'],
}

const names = Object.keys(angularGroup3)

describe('the emitted group 3 Angular items in a blank app', () => {
  let written: string[] = []
  beforeAll(() => {
    written = writeGroup3App(names)
  })

  it('places chart and the items it imports', () => {
    expect(written).toEqual(
      expect.arrayContaining(['src/components/ui/chart/chart.ts', 'src/lib/utils.ts']),
    )
  })

  it('places carousel and the Button item it imports', () => {
    expect(written).toEqual(
      expect.arrayContaining(
        ['button', 'carousel'].map((name) => `src/components/ui/${name}/${name}.ts`),
      ),
    )
  })

  it('places data-table and its registry dependencies at shadcn paths', () => {
    expect(written.filter((path) => !path.includes('/data-table/')).length).toBeGreaterThan(0)
    expect(written).toEqual(
      expect.arrayContaining(
        ['button', 'checkbox', 'data-table', 'dropdown-menu', 'table'].map(
          (name) => `src/components/ui/${name}/${name}.ts`,
        ),
      ),
    )
    expect(written).toContain('src/lib/utils.ts')
  })

  it.each(names.map((name) => ({ name })))(
    '$name lists the packages its file imports, the libraries pinned',
    ({ name }) => {
      const item = build().items.angular![name]
      expect(item.dependencies).toEqual(angularGroup3[name])
      const pinned = angularGroup3[name].map((dependency) =>
        dependency.replace(/(?<=.)@[^/]*$/, ''),
      )
      // Besides the listed packages, only Angular's own (`@angular/core`, `@angular/common`), which
      // build-registry.ts takes as the app's.
      const packages = [...packagesOf(item.files![0].content)]
      expect(packages).toContain('@angular/core')
      expect(new Set(packages.filter((pkg) => !pkg.startsWith('@angular/')))).toEqual(
        new Set(pinned),
      )
    },
  )

  it("type-check with their examples under the strict tsconfig of the Angular CLI's new app", () => {
    expect(typeErrors()).toEqual([])
  }, 120_000)

  it('type-check the templates of the items and their examples', () => {
    expect(typeErrors('tsconfig.templates.json')).toEqual([])
  }, 120_000)
})
