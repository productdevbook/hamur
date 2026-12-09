import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import ts from 'typescript'
import { beforeAll, describe, expect, it } from 'vitest'
import { registry } from '../../registry.ts'
import { buildRegistry, ROOT } from '../../scripts/build-registry.ts'

// The emitted `data-table` item and its registry dependencies, placed as `npx shadcn add` places
// them, with shadcn's payments example as the app's own file, type-checked under the strict
// `tsconfig` of Vite's react-ts template. registry-app.test.tsx type-checks the item with every
// other one but without an app file that uses it; this one has its own app folder, so it does not
// race that test over `dist/app/react`.
const DIR = join(ROOT, 'dist/app/react-data-table')

const example = `import {
  DataTable,
  DataTableColumnHeader,
  DataTablePagination,
  DataTableRowCheckbox,
  DataTableSelectAllCheckbox,
  DataTableViewOptions,
  createDataTableColumnHelper,
  useDataTable,
} from '@/components/ui/data-table'
import { Input } from '@/components/ui/input'

type Payment = { id: string; amount: number; email: string }

const data: Payment[] = [{ id: 'm5gr84i9', amount: 316, email: 'ken99@example.com' }]

const helper = createDataTableColumnHelper<Payment>()

const columns = helper.columns([
  helper.display({
    id: 'select',
    header: () => <DataTableSelectAllCheckbox />,
    cell: () => <DataTableRowCheckbox />,
    enableSorting: false,
    enableHiding: false,
  }),
  helper.accessor('email', {
    header: ({ column }) => <DataTableColumnHeader column={column} title="Email" />,
  }),
  helper.accessor('amount', { header: 'Amount' }),
])

export function Payments() {
  const table = useDataTable({ columns, data })
  return (
    <div>
      <Input
        value={(table.getColumn('email')?.getFilterValue() as string | undefined) ?? ''}
        onChange={(event) => table.getColumn('email')?.setFilterValue(event.target.value)}
      />
      <DataTableViewOptions table={table} />
      <DataTable table={table} rowHeader="email" aria-label="Payments" />
      <DataTablePagination table={table} />
    </div>
  )
}
`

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

/** Writes `data-table` and every item it depends on; returns the written paths, app-relative. */
function writeDataTableApp() {
  const items = buildRegistry({ entries: registry }).items.react!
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
  add('data-table')
  writeFileSync(join(DIR, 'src/payments.tsx'), example)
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

describe('the emitted data-table item in a blank app', () => {
  let written: string[] = []
  beforeAll(() => {
    written = writeDataTableApp()
  })

  it('places the item and its registry dependencies at shadcn paths', () => {
    expect(written.toSorted()).toEqual(
      [
        'src/components/ui/button.tsx',
        'src/components/ui/checkbox.tsx',
        'src/components/ui/data-table.tsx',
        'src/components/ui/dropdown-menu.tsx',
        'src/components/ui/input.tsx',
        'src/components/ui/select.tsx',
        'src/components/ui/table.tsx',
        'src/lib/utils.ts',
      ].toSorted(),
    )
  })

  it('pins TanStack Table and imports no other package than it, Pagination and React', () => {
    const item = buildRegistry({ entries: registry }).items.react!['data-table']
    expect(item.dependencies).toEqual(['@hamur/ui-react', '@tanstack/react-table@9.3.1'])
    const content = item.files![0].content
    const packages = [...content.matchAll(/from '([^.@][^']*|@[^/']+\/[^/']+)[^']*'/g)].map(
      (match) => match[1],
    )
    expect(new Set(packages)).toEqual(
      new Set(['react', '@hamur/ui-react', '@tanstack/react-table']),
    )
  })

  it("type-checks with shadcn's example under the strict tsconfig of Vite's react-ts template", () => {
    expect(typeErrors()).toEqual([])
  }, 60_000)
})
