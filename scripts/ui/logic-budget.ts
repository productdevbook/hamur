/**
 * The adapter logic budget (BN-288, 01 · Logic back into core and dom, 04 · Tools): logic that
 * lives in an adapter instead of in core and dom must not grow.
 *
 *   bun scripts/ui/logic-budget.ts                  report, and compare with the baseline
 *   bun scripts/ui/logic-budget.ts --save-baseline  report, and write the baseline
 *   bun scripts/ui/logic-budget.ts --json           print the measured rows as JSON instead
 *
 * Rows. One row per component ID, the directory names of upstream's `tests/ui-upstream/react/src` (plus the
 * components upstream does not have, `NEW_COMPONENTS`) other
 * than `internals`, `utils` and `types`, and one row `internals`. For each of the six packages
 * (`react-next`, `vue`, `svelte`, `angular`, `solid`, `web`), a file under `packages/<package>/src/<id>/`
 * counts for `<id>`; every other file of the package's `src` counts for `internals`: its
 * `src/internals`, Vue's top-level files (`popups.ts`, `positioning.ts`, ...), the top-level
 * `index.ts` barrels, and react-next's `utils` and `types` directories.
 *
 * Renderers (02 · Generic renderers, BN-434). The generic renderer of each package is its own row
 * `renderer`, not `internals`: the files of `src/internals/` whose name starts with `primitive`
 * (`primitive.tsx`, `primitive.svelte.ts`), and Vue's `src/primitive.ts`. The row is gated like
 * every other one, and its lines may not pass `RENDERER_CEILING` (1,179, the reference React
 * renderer of the study; the target is 700). A renderer imports no component: the run fails
 * (exit 1) when a renderer file imports, by a relative path or a package subpath, a file of a
 * component directory of a package (`src/<id>/`, `@hamur/ui-<package>/<id>`) or a component
 * module of core or dom (a module whose row, by the rules below, is a component:
 * `@hamur/ui-core/switch`, `@hamur/ui-dom/popups/popoverStore`). The packages' root
 * entries and core's and dom's shared modules (`primitive/index`, `controllable-state`) are allowed.
 *
 * Core and dom. A module of `packages/ui-core/src` or `packages/ui-dom/src` counts for a component
 * when its file name, turned into kebab case (`radioGroup` is `radio-group`) and without a
 * `-prehydration` suffix, is the component's ID or an alias in `CORE_DOM_ALIASES` below
 * (`csp` is `csp-provider`, `number-parse` is `number-field`, `drawer-viewport`,
 * `drawer-virtual-keyboard` and `drawer-touch` are `drawer`, ...). A module of `packages/ui-dom/src/popups` counts for
 * a component when its name starts with one of the prefixes in `POPUP_PREFIXES` (`menuStore` is
 * `menu`, `dialogInteractions` is `dialog`, ...). Every other module (`events`, `props`, `store`,
 * `range`, `filter`, `swipe`, the popup machinery) is shared and counts for `internals`. Core and
 * dom lines are reported, never gated: logic moving back into them is the point.
 *
 * Lines are the non-blank lines of the source files (`.ts`, `.tsx`, `.js`, `.svelte`, `.vue`,
 * `.html`). Tests are not counted: files named `*.test.*` or `*.spec.*`, and directories named
 * `test`, `tests` or `__tests__`. Nor are declaration files (`*.d.ts`, the web package's generated
 * element types), which hold no logic.
 *
 * Logic patterns, counted per row in each adapter's files (comments and strings included, as
 * written):
 * - `addEventListener`: `/\baddEventListener\s*\(/` (direct calls and `@hamur/ui-utils`' helper).
 * - `setTimeout`: a timer made or set: `setTimeout(` and `@hamur/ui-utils`' `new Timeout(`,
 *   `Timeout.create(` and `useTimeout(` (the adapters use those far more than the global).
 * - `requestAnimationFrame`: a frame asked for: `requestAnimationFrame(` and `@hamur/ui-utils`'
 *   `AnimationFrame.request(`, `new AnimationFrame(`, `AnimationFrame.create(` and
 *   `useAnimationFrame(`. `cancelAnimationFrame(` and `AnimationFrame.cancel(` do not count.
 * - `eventKey`, a read of a keyboard event's key: `.key` after an identifier ending in `event` or
 *   `Event`, or named `e`, `ev` or `evt`, optionally through a cast (`(event as KeyboardEvent).key`),
 *   and not an assignment: `KEY_PATTERN` below. `.keyCode` and `props.key` do not count.
 *
 * Gate. Without `--save-baseline`, every count of every row and package (lines and the four
 * patterns) is compared with `scripts/ui/reports/logic-budget-baseline.json`. A count above the baseline
 * fails the run (exit 1) and is named with its component, package, count, before and after; a
 * row or package missing from the baseline counts as 0 there. A count below it is reported and
 * passes; lower the baseline with `--save-baseline` in the commit that made the drop. The
 * baseline has no timestamp, so two runs on the same tree write byte-identical files.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '../..')
const BASELINE_FILE = resolve(ROOT, 'scripts/ui/reports/logic-budget-baseline.json')

const PACKAGES = ['react-next', 'vue', 'svelte', 'angular', 'solid', 'web'] as const

const dirOf = (name: string) => `ui-${name === 'react-next' ? 'react' : name}`
type Package = (typeof PACKAGES)[number]

const INTERNALS = 'internals'
const RENDERER = 'renderer'
const RENDERER_CEILING = 1179
const NOT_COMPONENTS = new Set([INTERNALS, 'utils', 'types'])

/** Core and dom modules whose file name is not a component ID but belongs to one. */
const CORE_DOM_ALIASES: Record<string, string> = {
  color: 'color-picker',
  csp: 'csp-provider',
  direction: 'direction-provider',
  'number-parse': 'number-field',
  'number-validate': 'number-field',
  'media-query': 'unstable-use-media-query',
  'inline-rect': 'preview-card',
  'drawer-viewport': 'drawer',
  'drawer-virtual-keyboard': 'drawer',
  'drawer-touch': 'drawer',
}

/** `packages/ui-dom/src/popups` modules, by file name prefix. Longer prefixes first. */
const POPUP_PREFIXES: [string, string][] = [
  ['previewCard', 'preview-card'],
  ['contextMenu', 'context-menu'],
  ['menubar', 'menubar'],
  ['submenu', 'menu'],
  ['menuFilter', 'filter-dropdown'],
  ['filterDropdown', 'filter-dropdown'],
  ['menu', 'menu'],
  ['dialog', 'dialog'],
  ['drawer', 'drawer'],
  ['popover', 'popover'],
  ['tooltip', 'tooltip'],
  ['toast', 'toast'],
]

const PATTERNS = {
  addEventListener: /\baddEventListener\s*\(/g,
  setTimeout: /\b(?:setTimeout|new\s+Timeout|Timeout\.create|useTimeout)\s*\(/g,
  requestAnimationFrame:
    /\b(?:requestAnimationFrame|AnimationFrame\.request|new\s+AnimationFrame|AnimationFrame\.create|useAnimationFrame)\s*\(/g,
  eventKey: /\b(?:[A-Za-z_$]*[eE]vent|e|ev|evt)(?:\s+as\s+[\w.]+\s*\))?\.key\b(?!\s*=(?!=))/g,
}
type PatternName = keyof typeof PATTERNS
const PATTERN_NAMES = Object.keys(PATTERNS) as PatternName[]
const KEYS = ['lines', ...PATTERN_NAMES] as const
type Key = (typeof KEYS)[number]

type Counts = Record<Key, number>
interface Row {
  core: number
  dom: number
  packages: Record<Package, Counts>
}
type Report = Record<string, Row>

const SOURCE = /\.(?:ts|tsx|js|svelte|vue|html)$/
const TEST_FILE = /\.(?:test|spec)\.[a-z]+$/
const TEST_DIRS = new Set(['test', 'tests', '__tests__', 'node_modules'])

function walk(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .toSorted()
    .flatMap((name) => {
      const path = join(dir, name)
      if (statSync(path).isDirectory()) return TEST_DIRS.has(name) ? [] : walk(path)
      return SOURCE.test(name) && !TEST_FILE.test(name) && !name.endsWith('.d.ts') ? [path] : []
    })
}

const nonBlankLines = (text: string) => text.split('\n').filter((line) => line.trim()).length
const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0
const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

// Components upstream does not have: they get a row too, so their adapters are not counted as
// `internals`.
const NEW_COMPONENTS = [
  'agent-avatar',
  'angle-slider',
  'breadcrumb',
  'calendar',
  'carousel',
  'cascader',
  'clipboard',
  'color-picker',
  'color-swatch',
  'color-swatch-picker',
  'composite',
  'currency-input',
  'data-table',
  'date-field',
  'date-picker',
  'date-range-picker',
  'date-time-field',
  'duration-field',
  'editable',
  'file-upload',
  'floating-panel',
  'focus-trap',
  'grid-list',
  'emoji-picker',
  'image-cropper',
  'json-tree-view',
  'infinite-scroll',
  'overflow-list',
  'visually-hidden',
  'skip-nav-link',
  'live-announcer',
  'hotkeys',
  'presence',
  'popconfirm',
  'citation',
  'truncated-text',
  'spotlight',
  'listbox',
  'marquee',
  'media-player',
  'mention-input',
  'token-field',
  'masked-input',
  'meter-group',
  'month-calendar',
  'month-field',
  'month-picker',
  'month-range-calendar',
  'month-range-picker',
  'pagination',
  'password-input',
  'progress-group',
  'qr-code',
  'range-calendar',
  'rating',
  'rating-display',
  'scheduler',
  'search-field',
  'segment-group',
  'sidebar',
  'lightbox',
  'calendar-heatmap',
  'availability-grid',
  'prompt-input',
  'image-compare',
  'phone-input',
  'bottom-navigation',
  'payment-card',
  'stories',
  'announcement-banner',
  'drill-down-menu',
  'section-nav',
  'sticky',
  'color-mode',
  'header',
  'log',
  'reasoning-disclosure',
  'message-thread',
  'link-card',
  'wheel-picker',
  'loading-overlay',
  'alphabet-index',
  'save-bar',
  'repeater',
  'voice-recorder',
  'search-highlight',
  'inline-completion',
  'rolling-number',
  'camera-capture',
  'swipe-actions',
  'animated-image',
  'list-detail',
  'zoomable-view',
  'table-of-contents',
  'signature-pad',
  'sortable-list',
  'splitter',
  'stepper',
  'tag-group',
  'tags-input',
  'textarea-autosize',
  'time-field',
  'time-picker',
  'time-range-picker',
  'timer',
  'tour',
  'transfer-list',
  'tree',
  'tree-select',
  'treegrid',
  'virtualizer',
  'year-calendar',
  'year-field',
  'year-picker',
  'year-range-calendar',
  'year-range-picker',
  'week-calendar',
  'week-picker',
]
const COMPONENTS = readdirSync(resolve(ROOT, 'tests/ui-upstream/react/src'))
  .filter(
    (name) =>
      !NOT_COMPONENTS.has(name) &&
      statSync(resolve(ROOT, 'tests/ui-upstream/react/src', name)).isDirectory(),
  )
  .concat(NEW_COMPONENTS)
  .toSorted()
const COMPONENT_SET = new Set(COMPONENTS)
const ROW_IDS = [...COMPONENTS, RENDERER, INTERNALS]

function coreDomRow(file: string, srcDir: string): string {
  const rel = relative(srcDir, file).split('/')
  const base = rel[rel.length - 1].replace(/\.[a-z]+$/, '')
  if (rel.length === 2 && rel[0] === 'popups') {
    const hit = POPUP_PREFIXES.find(([prefix]) => base.startsWith(prefix))
    return hit ? hit[1] : INTERNALS
  }
  if (rel.length !== 1) return INTERNALS
  const name = kebab(base).replace(/-prehydration$/, '')
  if (COMPONENT_SET.has(name)) return name
  return CORE_DOM_ALIASES[name] ?? INTERNALS
}

function adapterRow(file: string, srcDir: string): string {
  const rel = relative(srcDir, file).split('/')
  if (isRenderer(rel)) return RENDERER
  return rel.length > 1 && COMPONENT_SET.has(rel[0]) ? rel[0] : INTERNALS
}

function isRenderer(rel: string[]) {
  return (
    (rel.length === 2 && rel[0] === INTERNALS && rel[1].startsWith('primitive')) ||
    (rel.length === 1 && rel[0] === 'primitive.ts')
  )
}

const IMPORT = /\b(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g

/** The imports of a renderer file that reach a component's module. */
function componentImports(file: string, pkg: Package): string[] {
  const found: string[] = []
  for (const [, source] of readFileSync(file, 'utf8').matchAll(IMPORT)) {
    let row: string | undefined
    const scoped = /^@hamur\/ui-([^/]+)\/(.+)$/.exec(source)
    if (scoped && (scoped[1] === 'core' || scoped[1] === 'dom')) {
      const srcDir = resolve(ROOT, 'packages', dirOf(scoped[1]), 'src')
      row = coreDomRow(resolve(srcDir, `${scoped[2].replace(/\.[a-z]+$/, '')}.ts`), srcDir)
    } else if (scoped) {
      row = COMPONENT_SET.has(scoped[2].split('/')[0]) ? scoped[2].split('/')[0] : undefined
    } else if (source.startsWith('.')) {
      const target = resolve(file, '..', source)
      for (const layer of ['core', 'dom', pkg]) {
        const srcDir = resolve(ROOT, 'packages', dirOf(layer), 'src')
        if (!target.startsWith(`${srcDir}/`)) continue
        row =
          layer === pkg
            ? relative(srcDir, target).split('/')[0]
            : coreDomRow(`${target.replace(/\.[a-z]+$/, '')}.ts`, srcDir)
      }
    }
    if (row && COMPONENT_SET.has(row))
      found.push(`${relative(ROOT, file)} imports ${source} (${row})`)
  }
  return found
}

const zero = (): Counts => ({
  lines: 0,
  addEventListener: 0,
  setTimeout: 0,
  requestAnimationFrame: 0,
  eventKey: 0,
})

/** Every renderer file's imports of a component, and every renderer row above the ceiling. */
function checkRenderers(report: Report): string[] {
  const failures: string[] = []
  for (const pkg of PACKAGES) {
    const srcDir = resolve(ROOT, 'packages', dirOf(pkg), 'src')
    for (const file of walk(srcDir)) {
      if (isRenderer(relative(srcDir, file).split('/')))
        failures.push(...componentImports(file, pkg))
    }
    const lines = report[RENDERER].packages[pkg].lines
    if (lines > RENDERER_CEILING) {
      failures.push(
        `${RENDERER} · ${pkg}: ${lines} lines, above the ceiling of ${RENDERER_CEILING}`,
      )
    }
  }
  return failures
}

function measure(): Report {
  const report: Report = {}
  for (const id of ROW_IDS) {
    report[id] = {
      core: 0,
      dom: 0,
      packages: Object.fromEntries(PACKAGES.map((p) => [p, zero()])) as Record<Package, Counts>,
    }
  }
  for (const layer of ['core', 'dom'] as const) {
    const srcDir = resolve(ROOT, 'packages', dirOf(layer), 'src')
    for (const file of walk(srcDir)) {
      report[coreDomRow(file, srcDir)][layer] += nonBlankLines(readFileSync(file, 'utf8'))
    }
  }
  for (const pkg of PACKAGES) {
    const srcDir = resolve(ROOT, 'packages', dirOf(pkg), 'src')
    for (const file of walk(srcDir)) {
      const text = readFileSync(file, 'utf8')
      const counts = report[adapterRow(file, srcDir)].packages[pkg]
      counts.lines += nonBlankLines(text)
      for (const name of PATTERN_NAMES) counts[name] += count(text, PATTERNS[name])
    }
  }
  return report
}

function table(header: string[], rows: (string | number)[][]) {
  const all = [header, ...rows].map((r) => r.map(String))
  const widths = header.map((_, i) => Math.max(...all.map((r) => r[i].length)))
  const line = (r: string[]) =>
    `| ${r.map((c, i) => (i === 0 ? c.padEnd(widths[i]) : c.padStart(widths[i]))).join(' | ')} |`
  return [
    line(all[0]),
    `| ${widths.map((w, i) => (i === 0 ? '-'.repeat(w) : `${'-'.repeat(w - 1)}:`)).join(' | ')} |`,
    ...all.slice(1).map(line),
  ].join('\n')
}

function totals(report: Report): Row {
  const total: Row = {
    core: 0,
    dom: 0,
    packages: Object.fromEntries(PACKAGES.map((p) => [p, zero()])) as Record<Package, Counts>,
  }
  for (const row of Object.values(report)) {
    total.core += row.core
    total.dom += row.dom
    for (const pkg of PACKAGES) {
      for (const key of KEYS) total.packages[pkg][key] += row.packages[pkg][key]
    }
  }
  return total
}

function print(report: Report) {
  const withTotal: [string, Row][] = [...Object.entries(report), ['total', totals(report)]]
  console.log('Source lines (non-blank), per component: core and dom against each adapter\n')
  console.log(
    table(
      ['row', 'core', 'dom', 'core+dom', ...PACKAGES],
      withTotal.map(([id, row]) => [
        id,
        row.core,
        row.dom,
        row.core + row.dom,
        ...PACKAGES.map((p) => row.packages[p].lines),
      ]),
    ),
  )
  console.log(
    '\nLogic patterns in adapter src, per component: addEventListener / setTimeout / ' +
      'requestAnimationFrame / event.key (rows with none left out)\n',
  )
  const patternRows = withTotal.filter(([, row]) =>
    PACKAGES.some((p) => PATTERN_NAMES.some((n) => row.packages[p][n] > 0)),
  )
  console.log(
    table(
      ['row', ...PACKAGES],
      patternRows.map(([id, row]) => [
        id,
        ...PACKAGES.map((p) => PATTERN_NAMES.map((n) => row.packages[p][n]).join(' / ')),
      ]),
    ),
  )
}

const started = performance.now()
const report = measure()
const json = `${JSON.stringify(report, null, 2)}\n`

if (process.argv.includes('--json')) {
  process.stdout.write(json)
  process.exit(0)
}

print(report)
console.log(
  `\nRenderer lines (target 700, ceiling ${RENDERER_CEILING}): ` +
    PACKAGES.map((p) => `${p} ${report[RENDERER].packages[p].lines}`).join(', '),
)
const rendererFailures = checkRenderers(report)
if (rendererFailures.length) {
  console.error('\nA renderer imports a component or passed its ceiling (fails):')
  for (const line of rendererFailures) console.error(`  ${line}`)
  console.error(
    '\nA renderer renders any primitive and imports only core, dom and its framework ' +
      '(02 · Generic renderers). Move what it needs from the component into the primitive.',
  )
  process.exitCode = 1
}
const seconds = ((performance.now() - started) / 1000).toFixed(2)

if (process.argv.includes('--save-baseline')) {
  writeFileSync(BASELINE_FILE, json)
  console.log(`\nSaved ${relative(ROOT, BASELINE_FILE)} (${seconds}s).`)
  process.exit(process.exitCode ?? 0)
}

if (!existsSync(BASELINE_FILE)) {
  console.error(
    `\nBase UI: no baseline at ${relative(ROOT, BASELINE_FILE)}, so nothing can be compared. ` +
      'Run `bun scripts/ui/logic-budget.ts --save-baseline` and commit the file.',
  )
  process.exit(1)
}

const baseline: Report = JSON.parse(readFileSync(BASELINE_FILE, 'utf8'))
const rises: string[] = []
const falls: string[] = []
for (const id of ROW_IDS) {
  for (const pkg of PACKAGES) {
    for (const key of KEYS) {
      const before = baseline[id]?.packages?.[pkg]?.[key] ?? 0
      const after = report[id].packages[pkg][key]
      if (after === before) continue
      const diff = after - before
      const line = `${id} · ${pkg} · ${key}: ${before} → ${after} (${diff > 0 ? '+' : ''}${diff})`
      ;(diff > 0 ? rises : falls).push(line)
    }
  }
}

if (falls.length) {
  console.log(`\nFell below the baseline (passes; save the baseline to keep the drop):`)
  for (const line of falls) console.log(`  ${line}`)
}
if (rises.length) {
  console.error(`\nRose above ${relative(ROOT, BASELINE_FILE)} (fails):`)
  for (const line of rises) console.error(`  ${line}`)
  console.error(
    '\nAdapter logic grew. Move it into packages/ui-core or packages/ui-dom (01 · Logic back into ' +
      'core and dom); if the rise is intended, save the baseline with --save-baseline and say why ' +
      'in the commit.',
  )
  console.error(`\n${seconds}s`)
  process.exit(1)
}
console.log(`\nNo count above the baseline (${seconds}s).`)
