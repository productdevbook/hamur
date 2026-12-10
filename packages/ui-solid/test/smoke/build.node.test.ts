// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { readFileSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { transformAsync } from '@babel/core'
import syntaxTypeScript from '@babel/plugin-syntax-typescript'
import solidPlugin from '@solidjs/babel-plugin'
import { build } from 'tsdown'

const PACKAGE = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = resolve(PACKAGE, 'build/smoke')

// A rolldown plugin that compiles Solid JSX with the babel plugin and leaves TypeScript to rolldown.
function solidBabel(generate: 'dom' | 'ssr', hydratable: boolean) {
  return {
    name: 'solid-babel',
    async transform(code: string, id: string) {
      if (!id.endsWith('.tsx')) {
        return undefined
      }
      const result = await transformAsync(code, {
        filename: id,
        babelrc: false,
        configFile: false,
        sourceType: 'module',
        plugins: [
          [syntaxTypeScript, { isTSX: true }],
          [solidPlugin, { moduleName: '@solidjs/web', generate, hydratable }],
        ],
      })
      return result?.code ? { code: result.code, map: null } : undefined
    },
  }
}

function runtimeExports(conditions: string[]) {
  const flags = conditions.map((condition) => `--conditions=${condition}`)
  const script = "import('@solidjs/web').then((m) => console.log(JSON.stringify(Object.keys(m))))"
  const output = execFileSync(process.execPath, [...flags, '--input-type=module', '-e', script], {
    cwd: PACKAGE,
    encoding: 'utf8',
  })
  return JSON.parse(output) as string[]
}

function importedNames(code: string, source: string) {
  const names: string[] = []
  const pattern = new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*['"]${source}['"]`, 'g')
  for (const match of code.matchAll(pattern)) {
    for (const part of match[1].split(',')) {
      const name = part.trim().split(/\s+as\s+/)[0]
      if (name) {
        names.push(name)
      }
    }
  }
  return names
}

async function compile(generate: 'dom' | 'ssr', hydratable = false) {
  const outDir = resolve(OUT, `${generate}${hydratable ? '-hydratable' : ''}`)
  await build({
    config: false,
    cwd: PACKAGE,
    entry: [resolve(PACKAGE, './test/fixtures/BuildProbe.tsx')],
    outDir,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
    dts: false,
    clean: true,
    logLevel: 'silent',
    deps: { neverBundle: [/^solid-js/, /^@solidjs\//] },
    plugins: [solidBabel(generate, hydratable)],
  })
  return readFileSync(resolve(outDir, 'BuildProbe.js'), 'utf8')
}

afterAll(() => {
  rmSync(OUT, { recursive: true, force: true })
})

describe('library build with @solidjs/babel-plugin', () => {
  it('compiles to client code that imports only names @solidjs/web exports in the browser build', async () => {
    const code = await compile('dom')
    expect(code).not.toContain('<button>')
    const names = importedNames(code, '@solidjs/web')
    expect(names.length).toBeGreaterThan(3)
    expect(names).toEqual(
      expect.arrayContaining(['template', 'insert', 'spread', 'delegateEvents']),
    )
    const exported = runtimeExports(['browser'])
    expect(names.filter((name) => !exported.includes(name))).toEqual([])
  })

  it('compiles to server code that imports only names @solidjs/web exports on the server', async () => {
    const code = await compile('ssr')
    const names = importedNames(code, '@solidjs/web')
    expect(names).toEqual(expect.arrayContaining(['ssr', 'escape']))
    const exported = runtimeExports([])
    expect(names.filter((name) => !exported.includes(name))).toEqual([])
  })

  it('compiles hydratable client code that imports only names @solidjs/web exports', async () => {
    const code = await compile('dom', true)
    const names = importedNames(code, '@solidjs/web')
    expect(names).toEqual(expect.arrayContaining(['getNextElement']))
    const exported = runtimeExports(['browser'])
    expect(names.filter((name) => !exported.includes(name))).toEqual([])
  })
})
