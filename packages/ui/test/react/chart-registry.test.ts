import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import ts from 'typescript'
import { beforeAll, describe, expect, it } from 'vitest'
import { registry } from '../../registry.ts'
import { buildRegistry, ROOT } from '../../scripts/build-registry.ts'
import { findState } from '../../scripts/markup-check.ts'

// The emitted `chart` item (BN-327) with a bar and a line chart as the app's own file; names.test.ts
// checks its names and registry-app.test.tsx type-checks it with every other item. The blank app
// has its own folder, so it does not race registry-app.test.tsx over `dist/app/react`.
const DIR = join(ROOT, 'dist/app/react-chart')

// The page's usage: a bar chart of two series and a line chart of one, on Unovis's React parts.
const example = `import { VisAxis, VisGroupedBar, VisLine } from '@unovis/react'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'

type Datum = { month: string; desktop: number; mobile: number }

const data: Datum[] = [
  { month: 'January', desktop: 186, mobile: 80 },
  { month: 'February', desktop: 305, mobile: 200 },
]

const config = {
  desktop: { label: 'Desktop', color: 'var(--chart-1)' },
  mobile: { label: 'Mobile', theme: { light: 'oklch(0.6 0.1 250)', dark: 'oklch(0.7 0.1 250)' } },
} satisfies ChartConfig

export function Charts() {
  return (
    <>
      <ChartContainer config={config} data={data} index="month" className="min-h-48 w-full">
        <VisGroupedBar
          x={(_: Datum, i: number) => i}
          y={[(d: Datum) => d.desktop, (d: Datum) => d.mobile]}
          color={['var(--color-desktop)', 'var(--color-mobile)']}
        />
        <VisAxis
          type="x"
          tickValues={data.map((_, i) => i)}
          tickFormat={(i: number | Date) => data[Number(i)].month}
        />
        <VisAxis type="y" />
        <ChartTooltip content={<ChartTooltipContent indicator="dashed" />} />
        <ChartLegend verticalAlign="top" content={<ChartLegendContent />} />
      </ChartContainer>
      <ChartContainer config={{ desktop: config.desktop }} data={data} index="month" margin={{ left: 48 }}>
        <VisLine x={(_: Datum, i: number) => i} y={(d: Datum) => d.desktop} color="var(--color-desktop)" />
        <ChartTooltip cursor="line" content={<ChartTooltipContent hideLabel />} />
      </ChartContainer>
    </>
  )
}
`

// Vite's react-ts template's `tsconfig.app.json`, with shadcn's `@/*` path (test/app.ts).
const compilerOptions = {
  target: 'ES2022',
  lib: ['ES2022', 'DOM', 'DOM.Iterable'],
  module: 'ESNext',
  types: [],
  skipLibCheck: true,
  moduleResolution: 'bundler',
  allowImportingTsExtensions: true,
  verbatimModuleSyntax: true,
  moduleDetection: 'force',
  noEmit: true,
  strict: true,
  noUnusedLocals: true,
  noUnusedParameters: true,
  erasableSyntaxOnly: true,
  noFallthroughCasesInSwitch: true,
  noUncheckedSideEffectImports: true,
  paths: { '@/*': ['./src/*'] },
  jsx: 'react-jsx',
}

function placed(target: string) {
  return join('src', target.replace(/^@ui\//, 'components/ui/').replace(/^@lib\//, 'lib/'))
}

/** Writes `chart` and `utils` and the example; returns the written item paths, app-relative. */
function writeChartApp() {
  const items = buildRegistry({ entries: registry }).items.react!
  rmSync(DIR, { recursive: true, force: true })
  const written: string[] = []
  for (const name of ['utils', 'chart']) {
    for (const file of items[name].files ?? []) {
      const path = placed(file.target)
      mkdirSync(dirname(join(DIR, path)), { recursive: true })
      writeFileSync(join(DIR, path), file.content)
      written.push(path)
    }
  }
  writeFileSync(join(DIR, 'src/charts.tsx'), example)
  writeFileSync(
    join(DIR, 'tsconfig.json'),
    `${JSON.stringify({ compilerOptions, include: ['src'] }, null, 2)}\n`,
  )
  return written
}

function typeErrors() {
  const config = ts.getParsedCommandLineOfConfigFile(
    join(DIR, 'tsconfig.json'),
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (d) => {
        throw new Error(ts.flattenDiagnosticMessageText(d.messageText, '\n'))
      },
    },
  )!
  const program = ts.createProgram(config.fileNames, config.options)
  return ts
    .getPreEmitDiagnostics(program)
    .filter((d) => d.file && !relative(DIR, d.file.fileName).startsWith('..'))
    .map((d) => {
      const { line, character } = d.file!.getLineAndCharacterOfPosition(d.start ?? 0)
      const message = ts.flattenDiagnosticMessageText(d.messageText, ' ')
      return `${relative(DIR, d.file!.fileName)}(${line + 1},${character + 1}): ${message}`
    })
}

describe('the chart registry item', () => {
  const item = buildRegistry({ entries: registry }).items.react!.chart

  it('names Unovis at the versions it was built on, and no Recharts', () => {
    expect(item.dependencies).toEqual([
      '@hamur/ui-core',
      '@hamur/ui-react',
      '@unovis/react@1.7.1',
      '@unovis/ts@1.7.1',
    ])
    expect(item.registryDependencies).toEqual(['http://localhost:5210/r/react/utils.json'])
  })

  it('is chart.tsx with the class strings written into it, and the module that imports Unovis', () => {
    expect(item.files!.map((file) => file.target)).toEqual([
      '@ui/chart.tsx',
      '@ui/chart-unovis.client.ts',
    ])
    const content = item.files![0].content
    expect(content).toMatch(/^'use client'/)
    expect(content).toContain("import { cn } from '@/lib/utils'")
    expect(content).not.toMatch(/styles\/chart/)
    expect(content).toContain('const chartTooltipContentClassName =')
  })

  it('holds no state, effect, timer or listener of its own', () => {
    expect(findState().filter((line) => line.startsWith('react/chart.tsx'))).toEqual([])
  })
})

describe('the emitted chart item in a blank app', () => {
  let written: string[] = []
  beforeAll(() => {
    written = writeChartApp()
  })

  it('places the item and utils at shadcn paths', () => {
    expect(written.toSorted()).toEqual([
      'src/components/ui/chart-unovis.client.ts',
      'src/components/ui/chart.tsx',
      'src/lib/utils.ts',
    ])
  })

  it("type-checks with a bar and a line chart under the strict tsconfig of Vite's react-ts template", () => {
    expect(typeErrors()).toEqual([])
  }, 60_000)
})
