/**
 * Builds `@hamur/ui-angular` with one ng-packagr secondary entry point per component:
 *
 *   bun ../../scripts/release/angular.ts        (run from packages/ui-angular; `bun run build`)
 *
 * ng-packagr names a secondary entry point after its folder next to the primary `ng-package.json`
 * (`switch/` → `@hamur/ui-angular/switch`) and compiles each one on its own, so an import
 * that crosses entry points must use the other entry point's module id: a relative import would
 * compile the other entry point's files a second time (two `InjectionToken`s for one context).
 * The sources keep their relative imports (tests, the showcase and the compare page run them),
 * so the build works on a staged copy (`ng-entries/`, git-ignored):
 *
 * - `src/<component>/` → `ng-entries/<component>/` with an `ng-package.json`; `src/internals/` is
 *   one more entry point, `@hamur/ui-angular/internals`, with a generated `index.ts`.
 * - `../<entry>/<module>` imports become `@hamur/ui-angular/<entry>`. A name the other entry
 *   point's `index.ts` does not export is exported from it under a private alias
 *   (`ɵ<entry>_<module>_<name>`, Angular's convention for private API) and imported back under its
 *   own name, so two internals modules that export the same name do not collide.
 * - The primary entry point (`@hamur/ui-angular`) re-exports every component entry point.
 */
import { spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative, resolve } from 'node:path'

const pkgDir = process.cwd()
const src = resolve(pkgDir, 'src')
const stage = resolve(pkgDir, 'ng-entries')
const pkg = JSON.parse(readFileSync(resolve(pkgDir, 'package.json'), 'utf8'))
const ngPackage = JSON.parse(readFileSync(resolve(pkgDir, 'ng-package.json'), 'utf8'))
const ID = pkg.name as string

rmSync(stage, { recursive: true, force: true })
const entries = readdirSync(src).filter((name) => statSync(join(src, name)).isDirectory())
for (const entry of entries) {
  cpSync(join(src, entry), join(stage, entry), { recursive: true })
  writeFileSync(
    join(stage, entry, 'ng-package.json'),
    `${JSON.stringify({ lib: { entryFile: 'index.ts' } }, null, 2)}\n`,
  )
}
// `src/primitive-api.ts` (`./primitive`, the renderer's public surface) is one file next to the
// component folders: staged as the `primitive` entry point, its `./` imports one folder up.
mkdirSync(join(stage, 'primitive'))
writeFileSync(
  join(stage, 'primitive', 'index.ts'),
  readFileSync(join(src, 'primitive-api.ts'), 'utf8').replace(/from '\.\//g, "from '../"),
)
writeFileSync(
  join(stage, 'primitive', 'ng-package.json'),
  `${JSON.stringify({ lib: { entryFile: 'index.ts' } }, null, 2)}\n`,
)
entries.push('primitive')

const alias = (entry: string, module: string, name: string) =>
  `ɵ${entry}_${module}_${name}`.replace(/[^\wɵ$]/g, '_')

/** entry → lines appended to its index.ts. */
const extraExports = new Map<string, Set<string>>()
// The generated parts (`src/<id>/parts/`, a provider's `src/<id>/provider/`, an Accordion's `item/`, a
// Transfer List's `list/`, a ColorPicker's `area/`, `channel-slider/` and `wheel/`, a Sidebar's
// `group/` and `menu-item/`, a Header's `row/`, a DrillDownMenu's `level/`, a PaymentCard's `number/`,
// `expiry/` and `cvc/`, a MessageThread's `message/` and `branches/`, and a WheelPicker's `column/`) are one folder
// deeper: `../../internals/primitive`.
const importOf = (up: string) =>
  new RegExp(
    `(import|export)(\\s+type)?\\s*\\{([^}]*)\\}\\s*from\\s*'${up}([\\w-]+)(?:\\/([\\w.-]+))?'`,
    'g',
  )

const stagedFiles = (entry: string) => [
  ...readdirSync(join(stage, entry)).map((name) => ({ name, up: '\\.\\./' })),
  ...[
    'parts',
    'provider',
    'item',
    'list',
    'input',
    'area',
    'channel-slider',
    'wheel',
    'group',
    'menu-item',
    'row',
    'number',
    'expiry',
    'cvc',
    'level',
    'message',
    'branches',
    'column',
  ].flatMap((folder) =>
    existsSync(join(stage, entry, folder))
      ? readdirSync(join(stage, entry, folder)).map((name) => ({
          name: `${folder}/${name}`,
          up: '\\.\\./\\.\\./',
        }))
      : [],
  ),
]

for (const entry of entries) {
  for (const { name, up } of stagedFiles(entry)) {
    if (!name.endsWith('.ts')) continue
    const file = join(stage, entry, name)
    const text = readFileSync(file, 'utf8')
    const next = text.replace(
      importOf(up),
      (_m, keyword, typeOnly, clause: string, target, module) => {
        if (!entries.includes(target))
          throw new Error(`${entry}/${name}: unknown entry ../${target}`)
        const id = `${ID}/${target}`
        // The other entry point's index: its own exports, no alias.
        if (!module || module === 'index')
          return `${keyword}${typeOnly ?? ''} {${clause}} from '${id}'`
        const lines = extraExports.get(target) ?? new Set()
        extraExports.set(target, lines)
        const specifiers = clause
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((spec) => {
            const inlineType = /^type\s/.test(spec)
            const [imported, local] = spec.replace(/^type\s+/, '').split(/\s+as\s+/)
            const hidden = alias(target, module, imported)
            const isType = !!typeOnly || inlineType
            lines.add(
              `export ${isType ? 'type ' : ''}{ ${imported} as ${hidden} } from './${module}'`,
            )
            return `${inlineType ? 'type ' : ''}${hidden} as ${local ?? imported}`
          })
        return `${keyword}${typeOnly ?? ''} { ${specifiers.join(', ')} } from '${id}'`
      },
    )
    if (next !== text) writeFileSync(file, next)
  }
}

for (const entry of entries) {
  const index = join(stage, entry, 'index.ts')
  const lines = extraExports.get(entry)
  // A value export and a type export of the same alias: keep the value one.
  const unique = [...(lines ?? [])].filter(
    (line) =>
      !line.startsWith('export type ') || !lines!.has(line.replace('export type ', 'export ')),
  )
  const head = existsSync(index) ? readFileSync(index, 'utf8') : ''
  if (!existsSync(index) && unique.length === 0)
    throw new Error(`${entry}: no index.ts and nothing imports it`)
  writeFileSync(
    index,
    `${head}${unique.length ? `\n// Private: used by other entry points of ${ID}.\n${unique.sort().join('\n')}\n` : ''}${typeExports(entry, head)}`,
  )
}

/**
 * Declarations of another entry point name the types its functions return (`InsidePressScope`
 * from `internals/popups`), so every exported interface, type and class of the entry point's
 * modules is also exported as a type from its index, unless two modules export the same name.
 */
function typeExports(entry: string, index: string) {
  const exported = new Set<string>()
  for (const block of index.matchAll(/export\s+(?:type\s+)?\{([^}]*)\}/g)) {
    for (const spec of block[1].split(',')) {
      const name = spec
        .trim()
        .split(/\s+as\s+/)
        .pop()
        ?.replace(/^type\s+/, '')
      if (name) exported.add(name)
    }
  }
  for (const m of index.matchAll(
    /export\s+(?:declare\s+)?(?:abstract\s+)?(?:const|function|class|interface|type|enum)\s+(\w+)/g,
  )) {
    exported.add(m[1])
  }
  const byName = new Map<string, string[]>()
  for (const name of readdirSync(join(stage, entry))) {
    if (!name.endsWith('.ts') || name === 'index.ts') continue
    const text = readFileSync(join(stage, entry, name), 'utf8')
    for (const m of text.matchAll(
      /^export\s+(?:declare\s+)?(?:abstract\s+)?(?:class|interface|type|enum)\s+(\w+)/gm,
    )) {
      byName.set(m[1], [...(byName.get(m[1]) ?? []), name.replace(/\.ts$/, '')])
    }
  }
  const lines = [...byName]
    .filter(([name, modules]) => modules.length === 1 && !exported.has(name))
    .map(([name, [module]]) => `export type { ${name} } from './${module}'`)
    .sort()
  return lines.length
    ? `\n// Types the declarations of other entry points name.\n${lines.join('\n')}\n`
    : ''
}

// Primary entry point: the component barrel, by module id.
const barrel = readFileSync(join(src, 'index.ts'), 'utf8').replace(
  /from '\.\/([\w-]+)'/g,
  (_m, entry) => `from '${ID}/${entry}'`,
)
writeFileSync(join(stage, 'index.ts'), barrel)
writeFileSync(
  join(stage, 'ng-package.json'),
  `${JSON.stringify({ ...ngPackage, $schema: undefined, dest: '../dist', lib: { entryFile: 'index.ts' } }, null, 2)}\n`,
)
writeFileSync(join(stage, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`)
for (const name of ['README.md', 'LICENSE']) {
  if (existsSync(join(pkgDir, name))) cpSync(join(pkgDir, name), join(stage, name))
}
const build = JSON.parse(readFileSync(resolve(pkgDir, 'tsconfig.build.json'), 'utf8'))
writeFileSync(
  join(stage, 'tsconfig.build.json'),
  `${JSON.stringify(
    {
      ...build,
      extends: '../tsconfig.json',
      compilerOptions: { ...build.compilerOptions, paths: declareWorkspacePackages() },
      include: ['**/*.ts'],
      exclude: ['node_modules'],
    },
    null,
    2,
  )}\n`,
)

/**
 * ng-packagr makes one program per entry point, and the workspace packages export their
 * TypeScript sources, so each of the programs type-checked all of `@hamur/ui-core`,
 * `@hamur/ui-dom` and `@hamur/ui-utils` that the components reach, again: nine tenths of the
 * build. They are checked once here, in one program of the package's sources with the build's
 * options, and their declarations (in each package's `node_modules/.cache/ng-declarations/`, so
 * their own imports resolve as before) stand in for them through `paths`.
 */
function declareWorkspacePackages(): Record<string, string[]> {
  const ts: typeof import('typescript') = createRequire(resolve(pkgDir, 'package.json'))(
    'typescript',
  )
  const formatHost = {
    getCanonicalFileName: (name: string) => name,
    getCurrentDirectory: () => pkgDir,
    getNewLine: () => '\n',
  }
  const config = ts.getParsedCommandLineOfConfigFile(
    resolve(pkgDir, 'tsconfig.build.json'),
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
        throw new Error(ts.formatDiagnostic(diagnostic, formatHost))
      },
    },
  )!
  const packages = Object.entries(pkg.dependencies as Record<string, string>)
    .filter(([, version]) => version.startsWith('workspace:'))
    .map(([name]) => {
      const dir = realpathSync(resolve(pkgDir, 'node_modules', name))
      return { name, dir, declarations: join(dir, 'node_modules/.cache/ng-declarations') }
    })
  const owner = (file: string) => packages.find(({ dir }) => file.startsWith(`${dir}/`))
  const options = {
    ...config.options,
    // As ng-packagr sets them.
    target: ts.ScriptTarget.ES2022,
    composite: false,
    removeComments: false,
    declaration: true,
    emitDeclarationOnly: true,
    noEmit: false,
    sourceMap: false,
    declarationMap: false,
    inlineSources: false,
    // The packages' files are its own here, not a library's.
    rootDir: resolve(pkgDir, '..'),
  }
  // A file reached through `node_modules` is a library's and has no output: the second program
  // names the reached ones as its own.
  const reached = ts
    .createProgram(config.fileNames, options)
    .getSourceFiles()
    .map((file) => file.fileName)
    .filter(owner)
  const program = ts.createProgram([...config.fileNames, ...reached], options)
  const files = program.getSourceFiles().filter((file) => owner(file.fileName))
  const errors = files
    .flatMap((file) => [
      ...program.getSyntacticDiagnostics(file),
      ...program.getSemanticDiagnostics(file),
      ...program.getDeclarationDiagnostics(file),
    ])
    .filter((diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error)
  if (errors.length) {
    console.error(ts.formatDiagnosticsWithColorAndContext(errors, formatHost))
    process.exit(1)
  }
  for (const { declarations } of packages) rmSync(declarations, { recursive: true, force: true })
  for (const file of files) {
    program.emit(
      file,
      (name, text) => {
        if (!name.endsWith('.d.ts')) return
        const { dir, declarations } = owner(file.fileName)!
        const target = join(
          declarations,
          relative(dir, file.fileName).replace(/\.tsx?$/, '.d.ts'),
        )
        mkdirSync(dirname(target), { recursive: true })
        writeFileSync(target, text)
      },
      undefined,
      true,
    )
  }
  const paths: Record<string, string[]> = {}
  for (const { name, dir, declarations } of packages) {
    const exports = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).exports as Record<
      string,
      string | null
    >
    for (const [key, value] of Object.entries(exports)) {
      if (typeof value !== 'string' || !/\.tsx?$/.test(value)) continue
      paths[key === '.' ? name : `${name}/${key.slice(2)}`] = [
        join(declarations, value.replace(/\.tsx?$/, '.d.ts')),
      ]
    }
  }
  return paths
}

const result = spawnSync(
  resolve(pkgDir, 'node_modules/.bin/ng-packagr'),
  ['-p', join(stage, 'ng-package.json'), '-c', join(stage, 'tsconfig.build.json')],
  { stdio: 'inherit', cwd: pkgDir },
)
process.exit(result.status ?? 1)
