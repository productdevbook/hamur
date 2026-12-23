/**
 * Runs every next-architecture test suite at once, each in its own Vitest process with its own
 * module cache, so suites cannot share state or a browser.
 *
 *   bun scripts/ui/test-all.ts [--env jsdom,chromium] [--only vue,neutral-angular] [--jobs 4]
 *     [--shards 2] [--workers 6] [--no-rerun] [--save-baseline] [--size] [--cold]
 *     [--changed <ref> | --components combobox,select] [--dry-run]
 *     [--no-builds | --builds-only] [--fail-fast] [--max-reruns 5] [--env-dedupe] [--reuse]
 *
 * Result reuse (BN-351, BN-709; `testKey` and the store in `scripts/ui/lib/reuse.ts`): with `--reuse`
 * (only `verify.ts --tier change` and the CI's changed mode pass it) every passing, non-flaky
 * process is saved in `node_modules/.cache/verify-reuse/test-all/` (`VERIFY_REUSE_DIR`) under its id
 * with the hash of each group of its inputs, and a process whose saved groups all match takes that
 * run's counts instead of running. It prints `reuse <id>: hit (key <12 hex>)` or
 * `reuse <id>: miss (<groups that differ>)`, and a reused row's note says `reused (key ...)`.
 * Without `--reuse` nothing is read or written (push and milestone tiers, full CI runs). Every run
 * prints `reused: <n> of <m> processes`; `--reuse --dry-run` prints the hits and misses without
 * running anything. The groups are listed at `testKey`; a file counts by its path and content,
 * among the files git tracks or would track.
 *
 * A process that ends with no report is run again alone, once, before `--fail-fast` counts it
 * (BN-662): in the change run the kernel kills the jsdom process of `react-next-upstream` when the
 * processes and browsers running together use all 16 GB; the table's note says the process ran again.
 *
 * `--changed <ref>` and `--components a,b` narrow the run (rule at `selectionOf`): every suite runs
 * only the test files of the components affected in its packages (`componentOf`), the mirror and
 * neutral suites with their component lists cut to those, and only the touched packages build;
 * `docs/check` and `logic-budget/check` always run. A narrowed run writes neither the baseline nor
 * `scripts/ui/reports/tests-by-component.json`: it gates each component it ran against that file's row
 * (fewer passing tests fail) and lists the rest without a gate. `--dry-run` prints the processes
 * and their files without running them.
 *
 * A suite with failing files reruns only those files once, in a fresh process: a test that
 * passes there is reported as flaky, not hidden, and recorded in `scripts/ui/reports/flaky.json` (BN-344,
 * `writeLedger`); a file flaky in 3 of its suite's last 10 runs is printed as a quarantine
 * candidate. Files listed in `scripts/ui/test-quarantine.json` run after every other job, alone
 * (`quarantine`), and still gate. Unhandled errors (a rejection or exception
 * outside any test, which the JSON report omits and Vitest only reports through its output and
 * exit code) fail the suite the same way: the file they came from reruns alone. Counts are compared with
 * `scripts/ui/reports/tests-baseline.json`, so a change in passed or skipped tests shows up even when
 * nothing fails. Gap suites (upstream's files on adapters with open failures) fail the run only
 * when more tests fail than in the baseline. A suite's `shards` split it in Chromium only (BN-342);
 * `--shards n` splits each Chromium suite without its own into n
 * processes. Each process also gets its own Vite optimizer cache (`BASE_UI_VITE_CACHE_DIR`):
 * projects rooted in `tests/ui-upstream/react` would otherwise rebuild one shared cache under each other.
 * Both that cache (`vite/`) and Vitest's module cache (`modules/`, `--fsModuleCachePath`) stay in
 * `node_modules/.cache/test-all/<job>/` between runs, so a run transforms only what changed
 * (BN-341); only the job's report and log are cleared. `--cold` deletes both caches first.
 * Every package in `BUILDS` is also built once (`<package>/build` row), since the tests
 * run the sources and miss errors only the package build reports (declaration emit, ng-packagr's
 * entry points). A package build is skipped, `skipped (hash unchanged)`, when the hash of its
 * inputs (`buildHash`) equals that of its last green build (`node_modules/.cache/test-all/
 * builds.json`) and its `dist` exists; a failed build is not recorded, and `--cold` builds every
 * package (BN-343). `--size` adds the size budget (`size/check`, `bun scripts/ui/perf/index.ts size`).
 * `docs/check` runs `bun scripts/ui/docs/gen.ts --check` (the generated docs data is current).
 * `logic-budget/check` runs `bun scripts/ui/logic-budget.ts` (adapter logic does not grow, BN-288).
 * `--save-baseline` writes these check rows with their outcome and seconds (BN-345); a check row
 * that fails fails the run and is printed against its baseline row.
 *
 * Worker budget (BN-340): every Vitest process gets `--maxWorkers=max(2, floor((cores - 2) / jobs))`,
 * `jobs` being the processes that run at once (`--jobs`, or fewer when the run has fewer or its
 * Chromium processes wait for the slots). A
 * Chromium process holds one of the browser slots of `scripts/ui/lib/lock.ts` (2 by default, shared
 * with parity, the canary and the showcase check) for its run and its rerun; a Chromium job
 * waiting for a slot lets the next jsdom job go first. Each process is a unit of work: it takes its
 * slot anew, so a waiter of a higher priority goes before the next one. The priority (BN-365) is
 * `lane` for a narrowed run (`--changed`, `--components`, `--only`), else `standalone`.
 *
 * The same reports give `scripts/ui/reports/tests-by-component.json` (BN-261): each test file's counts go to
 * the component its path names (`tests/ui-upstream/react/src/<id>/` in upstream and neutral runs, else the
 * file name: `dialog.test.ts`, `DialogRoot.test.ts`), with the ids of `scripts/ui/reports/docs/index.json`;
 * a file naming none counts under `_other`. A suite whose components do not add up to its row
 * fails the run. Rows of suites a `--only` run left out are kept from the previous file.
 */
import { withTypescript6 } from './lib/sources'
import { stripVTControlCharacters } from 'node:util'
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, loadavg } from 'node:os'
import { relative, resolve } from 'node:path'
import {
  affected,
  changedFiles,
  chainLines,
  COMPONENT_PACKAGES,
  describeHits,
  isGraphSource,
} from './affected'
import { createGate } from './lib/gate'
import { logTail, noReportReason } from './lib/no-report'
import { acquire, priorityOf, SLOTS, tryAcquire, withMutex, type Lease } from './lib/lock'
import { listFiles } from './lib/sources'
import { packageDir, splitPackage } from './lib/layout'
import { buildInputHash, differing, readEntry, shortKey, testKey, writeEntry } from './lib/reuse'

const ROOT = resolve(import.meta.dirname, '../..')
process.env.NODE_OPTIONS = withTypescript6()
const WORK = resolve(ROOT, 'node_modules/.cache/test-all')
const BASELINE_FILE = resolve(ROOT, 'scripts/ui/reports/tests-baseline.json')
const BY_COMPONENT_FILE = resolve(ROOT, 'scripts/ui/reports/tests-by-component.json')
const COMPONENTS_FILE = resolve(ROOT, 'scripts/ui/reports/docs/index.json')

const NEXT_COMPONENTS =
  'internals/composite,switch,field,form,fieldset,merge-props,dialog,menu,filter-dropdown,alert-dialog,popover,tooltip,context-menu,menubar,separator,button,input,toggle,avatar,progress,meter,collapsible,direction-provider,csp-provider,use-render,unstable-use-media-query,checkbox,checkbox-group,radio,radio-group,toggle-group,number-field,slider,otp-field,toolbar,tabs,accordion,scroll-area,preview-card,drawer,toast,navigation-menu,select,combobox,autocomplete,angle-slider,breadcrumb,calendar,carousel,cascader,clipboard,color-picker,color-swatch,color-swatch-picker,composite,currency-input,data-table,treegrid,date-field,date-picker,date-range-picker,date-time-field,duration-field,editable,file-upload,floating-panel,focus-trap,grid-list,emoji-picker,image-cropper,listbox,marquee,masked-input,media-player,mention-input,token-field,meter-group,pagination,password-input,progress-group,qr-code,agent-avatar,range-calendar,rating,rating-display,scheduler,search-field,segment-group,signature-pad,splitter,stepper,tag-group,tags-input,time-field,timer,tour,transfer-list,tree,tree-select,virtualizer,textarea-autosize,week-calendar,week-picker,sortable-list,repeater,json-tree-view,infinite-scroll,overflow-list,visually-hidden,skip-nav-link,live-announcer,log,camera-capture,message-thread,hotkeys,presence,popconfirm,truncated-text,spotlight,month-calendar,month-range-calendar,year-calendar,year-range-calendar,month-field,year-field,month-picker,month-range-picker,year-picker,year-range-picker,time-picker,time-range-picker,sidebar,lightbox,calendar-heatmap,availability-grid,prompt-input,image-compare,phone-input,bottom-navigation,table-of-contents,announcement-banner,section-nav,payment-card,sticky,color-mode,header,loading-overlay,rolling-number,save-bar,citation,link-card,drill-down-menu,zoomable-view,list-detail,animated-image,swipe-actions,stories,reasoning-disclosure,inline-completion,search-highlight,voice-recorder,wheel-picker,alphabet-index,calendar-views,date-picker-views,primitive'
const NEUTRAL_COMPONENTS =
  'switch,field,fieldset,form,dialog,alert-dialog,menu,popover,tooltip,context-menu,menubar'

const SUITES: {
  name: string
  projects: string[]
  env?: Record<string, string>
  /** Measures known gaps: it fails the run only when more tests fail than in the baseline. */
  gaps?: boolean
  /**
   * Processes to split the suite into, in Chromium only. jsdom runs one process (BN-342): each
   * shard paid its own startup and transforms, and neutral-vue and neutral-svelte measured as fast
   * or faster unsharded there (docs/design/log/tooling.md).
   */
  shards?: number
  /** Environments the suite supports, when not all. */
  envs?: string[]
}[] = [
  // Node-only unit tests; the jsdom job runs them without a browser.
  { name: 'core', projects: ['@hamur/ui-core'], envs: ['jsdom'] },
  // Half a minute in one browser; `packages/ui-dom/vitest.config.mts` lists what only Node runs.
  { name: 'dom', projects: ['@hamur/ui-dom'], shards: 1 },
  { name: 'vue', projects: ['vue'] },
  { name: 'svelte', projects: ['svelte'] },
  { name: 'angular', projects: ['angular'] },
  { name: 'solid', projects: ['solid'] },
  // Custom elements and their upgrades are the browser's (`packages/ui-web/vitest.config.mts`).
  { name: 'web', projects: ['web'], envs: ['chromium'] },
  {
    name: 'react-next-upstream',
    projects: ['react-next-upstream'],
    env: { HAMUR_COMPONENTS: NEXT_COMPONENTS },
    shards: 2,
  },
  // No open failures since #3 to #7; the shards keep its long files from ending the run alone.
  {
    name: 'neutral-vue',
    projects: ['neutral-vue'],
    env: {
      NEUTRAL_COMPONENTS: `${NEUTRAL_COMPONENTS},separator,button,input,toggle,avatar,progress,meter,collapsible,direction-provider,csp-provider,use-render,unstable-use-media-query,checkbox,checkbox-group,radio,radio-group,toggle-group,number-field,slider,otp-field,toolbar,tabs,accordion,scroll-area,preview-card,drawer,toast,navigation-menu,select,combobox,autocomplete,tour,search-field,cascader,image-cropper,signature-pad,composite,focus-trap,meter-group,progress-group,angle-slider,clipboard,virtualizer,qr-code,agent-avatar,timer,floating-panel,marquee,segment-group,media-player,scheduler,mention-input,token-field,transfer-list,masked-input,currency-input,month-calendar,month-range-calendar,year-calendar,year-range-calendar,month-field,year-field,month-picker,month-range-picker,year-picker,year-range-picker,time-picker,time-range-picker,sidebar,lightbox,calendar-heatmap,availability-grid,prompt-input,image-compare,phone-input,bottom-navigation,table-of-contents,announcement-banner,section-nav,payment-card,sticky,color-mode,header,loading-overlay,rolling-number,save-bar,citation,link-card,drill-down-menu,zoomable-view,list-detail,animated-image,swipe-actions,reasoning-disclosure,inline-completion,search-highlight,voice-recorder,wheel-picker,alphabet-index,calendar-views,date-picker-views,breadcrumb,calendar,carousel,color-picker,color-swatch,color-swatch-picker,data-table,treegrid,date-field,date-picker,date-range-picker,date-time-field,duration-field,editable,file-upload,grid-list,emoji-picker,listbox,pagination,password-input,range-calendar,rating,rating-display,splitter,stepper,tag-group,tags-input,time-field,tree,tree-select,textarea-autosize,week-calendar,week-picker,sortable-list,repeater,json-tree-view,infinite-scroll,overflow-list,visually-hidden,skip-nav-link,live-announcer,log,camera-capture,message-thread,hotkeys,presence,popconfirm,truncated-text,spotlight,stories,primitive`,
    },
    shards: 4,
  },
  {
    name: 'neutral-svelte',
    projects: ['neutral-svelte'],
    env: {
      NEUTRAL_COMPONENTS: `${NEUTRAL_COMPONENTS},separator,button,input,toggle,avatar,progress,meter,collapsible,direction-provider,csp-provider,use-render,unstable-use-media-query,checkbox,checkbox-group,radio,radio-group,toggle-group,number-field,slider,otp-field,toolbar,tabs,accordion,scroll-area,preview-card,drawer,toast,navigation-menu,select,combobox,autocomplete,search-field,cascader,image-cropper,signature-pad,composite,focus-trap,meter-group,progress-group,angle-slider,clipboard,virtualizer,qr-code,agent-avatar,timer,floating-panel,marquee,segment-group,media-player,scheduler,mention-input,token-field,transfer-list,masked-input,currency-input,month-calendar,month-range-calendar,year-calendar,year-range-calendar,month-field,year-field,month-picker,month-range-picker,year-picker,year-range-picker,time-picker,time-range-picker,sidebar,lightbox,calendar-heatmap,availability-grid,prompt-input,image-compare,phone-input,bottom-navigation,table-of-contents,announcement-banner,section-nav,payment-card,sticky,color-mode,header,loading-overlay,rolling-number,save-bar,citation,link-card,drill-down-menu,zoomable-view,list-detail,animated-image,swipe-actions,reasoning-disclosure,inline-completion,search-highlight,voice-recorder,wheel-picker,alphabet-index,calendar-views,date-picker-views,breadcrumb,calendar,carousel,color-picker,color-swatch,color-swatch-picker,data-table,treegrid,date-field,date-picker,date-range-picker,date-time-field,duration-field,editable,file-upload,grid-list,emoji-picker,listbox,pagination,password-input,range-calendar,rating,rating-display,splitter,stepper,tag-group,tags-input,time-field,tour,tree,tree-select,textarea-autosize,week-calendar,week-picker,sortable-list,repeater,json-tree-view,infinite-scroll,overflow-list,visually-hidden,skip-nav-link,live-announcer,log,camera-capture,message-thread,hotkeys,presence,popconfirm,truncated-text,spotlight,stories,primitive`,
    },
    // No open failures since #8 to #11, so it gates like the others.
    shards: 2,
  },
  {
    name: 'neutral-angular',
    projects: ['neutral-angular'],
    env: {
      NEUTRAL_COMPONENTS: `${NEUTRAL_COMPONENTS},separator,button,input,toggle,avatar,progress,meter,collapsible,direction-provider,csp-provider,use-render,unstable-use-media-query,checkbox,checkbox-group,radio,radio-group,toggle-group,number-field,slider,otp-field,toolbar,tabs,accordion,scroll-area,preview-card,drawer,toast,navigation-menu,select,combobox,autocomplete,splitter,breadcrumb,password-input,tour,search-field,cascader,image-cropper,signature-pad,composite,focus-trap,meter-group,progress-group,angle-slider,clipboard,virtualizer,qr-code,agent-avatar,timer,floating-panel,marquee,segment-group,media-player,scheduler,mention-input,token-field,transfer-list,masked-input,currency-input,month-calendar,month-range-calendar,year-calendar,year-range-calendar,month-field,year-field,month-picker,month-range-picker,year-picker,year-range-picker,time-picker,time-range-picker,sidebar,lightbox,calendar-heatmap,availability-grid,prompt-input,image-compare,phone-input,bottom-navigation,table-of-contents,announcement-banner,section-nav,payment-card,sticky,color-mode,header,loading-overlay,rolling-number,save-bar,citation,link-card,drill-down-menu,zoomable-view,list-detail,animated-image,swipe-actions,reasoning-disclosure,inline-completion,search-highlight,voice-recorder,wheel-picker,alphabet-index,calendar-views,date-picker-views,calendar,carousel,color-picker,color-swatch,color-swatch-picker,data-table,treegrid,date-field,date-picker,date-range-picker,date-time-field,duration-field,editable,file-upload,grid-list,emoji-picker,listbox,pagination,range-calendar,rating,rating-display,stepper,tag-group,tags-input,time-field,tree,tree-select,textarea-autosize,week-calendar,week-picker,sortable-list,repeater,json-tree-view,infinite-scroll,overflow-list,visually-hidden,skip-nav-link,live-announcer,log,camera-capture,message-thread,hotkeys,presence,popconfirm,truncated-text,spotlight,stories,primitive`,
    },
  },
  // The layer's own tests (`packages/ui-solid/test/neutral/`) and the upstream files of the Solid
  // ports: each port (BN-199 on) adds its ids here and removes them from the project's `exclude`.
  {
    name: 'neutral-solid',
    projects: ['neutral-solid'],
    env: {
      NEUTRAL_COMPONENTS:
        'switch,field,fieldset,form,dialog,alert-dialog,filter-dropdown,popover,tooltip,separator,button,input,toggle,avatar,progress,meter,collapsible,direction-provider,csp-provider,use-render,unstable-use-media-query,checkbox,checkbox-group,radio,radio-group,toggle-group,number-field,slider,otp-field,toolbar,tabs,accordion,scroll-area,menu,context-menu,menubar,select,preview-card,drawer,toast,navigation-menu,combobox,autocomplete,splitter,breadcrumb,password-input,tour,search-field,cascader,image-cropper,signature-pad,composite,focus-trap,meter-group,progress-group,angle-slider,clipboard,virtualizer,qr-code,agent-avatar,timer,floating-panel,marquee,segment-group,media-player,scheduler,mention-input,token-field,transfer-list,masked-input,currency-input,month-calendar,month-range-calendar,year-calendar,year-range-calendar,month-field,year-field,month-picker,month-range-picker,year-picker,year-range-picker,time-picker,time-range-picker,sidebar,lightbox,calendar-heatmap,availability-grid,prompt-input,image-compare,phone-input,bottom-navigation,table-of-contents,announcement-banner,section-nav,payment-card,sticky,color-mode,header,loading-overlay,rolling-number,save-bar,citation,link-card,drill-down-menu,zoomable-view,list-detail,animated-image,swipe-actions,reasoning-disclosure,inline-completion,search-highlight,voice-recorder,wheel-picker,alphabet-index,calendar-views,date-picker-views,calendar,carousel,color-picker,color-swatch,color-swatch-picker,data-table,treegrid,date-field,date-picker,date-range-picker,date-time-field,duration-field,editable,file-upload,grid-list,emoji-picker,listbox,pagination,range-calendar,rating,rating-display,stepper,tag-group,tags-input,time-field,tree,tree-select,textarea-autosize,week-calendar,week-picker,sortable-list,repeater,json-tree-view,infinite-scroll,overflow-list,visually-hidden,skip-nav-link,live-announcer,log,camera-capture,message-thread,hotkeys,presence,popconfirm,truncated-text,spotlight,stories,primitive',
    },
  },
  // The layer's own tests (`packages/ui-web/test/neutral/`) and the upstream files of the web
  // package's components: each wave (BN-554 to BN-558) adds its ids, as it removes them from
  // `PENDING.web`.
  {
    name: 'neutral-web',
    projects: ['neutral-web'],
    env: {
      NEUTRAL_COMPONENTS: [
        'separator,button,toggle,meter,progress,csp-provider,direction-provider,input,avatar,switch,checkbox,checkbox-group,radio,radio-group,field,fieldset,form,number-field,slider,collapsible,otp-field,toggle-group,toolbar,tabs,accordion,scroll-area',
        'popover,popconfirm,truncated-text,tooltip,preview-card',
        'dialog,alert-dialog,drawer,toast',
        'listbox,select,combobox,autocomplete',
        'menu,context-menu,menubar,navigation-menu,spotlight',
        'hotkeys,visually-hidden,skip-nav-link,sticky,header,loading-overlay,list-detail,rolling-number,save-bar,citation,alphabet-index,presence,live-announcer,clipboard,focus-trap,composite,qr-code,agent-avatar',
        'progress-group,meter-group,breadcrumb,pagination,segment-group,stepper,timer,overflow-list',
        'splitter,floating-panel,carousel,marquee,tour,media-player,camera-capture,sidebar,lightbox,calendar-heatmap,stories,availability-grid',
        'password-input,search-field,masked-input,currency-input,phone-input,textarea-autosize,editable,prompt-input,payment-card,inline-completion',
        'rating,rating-display,angle-slider,image-compare,bottom-navigation,citation,search-highlight,table-of-contents,zoomable-view,announcement-banner,link-card,section-nav,drill-down-menu,animated-image,wheel-picker,color-mode,swipe-actions,color-swatch,color-swatch-picker,color-picker',
        'tag-group,tags-input,mention-input,token-field,signature-pad,voice-recorder,file-upload,image-cropper',
        'date-field,date-time-field,time-field,duration-field,month-field,year-field',
        'calendar,range-calendar,month-calendar,month-range-calendar,year-calendar,year-range-calendar,week-calendar',
        'date-picker,date-range-picker,month-picker,month-range-picker,year-picker,year-range-picker,time-picker,time-range-picker,week-picker,scheduler',
        'virtualizer,infinite-scroll,log,message-thread,reasoning-disclosure,sortable-list,repeater,grid-list,emoji-picker,transfer-list,data-table,treegrid',
        'tree,json-tree-view,tree-select,cascader',
      ].join(','),
    },
    envs: ['jsdom', 'chromium'],
  },
]

/**
 * Package builds to run alongside the tests, once per run, keyed by suite or package name
 * (`--only` selects them by that name). `optIn` rows run only with their flag; `check` rows (and
 * `optIn` ones) are named `<name>/check`, or `<name>/<row>` when `row` is given.
 */
interface Build {
  cwd: string
  command: string[]
  optIn?: string
  check?: boolean
  row?: string
  /** Runs on a narrowed run too (`--changed`, `--components`). */
  quick?: boolean
}
const BUILDS: Record<string, Build> = {
  core: { cwd: 'packages/ui-core', command: ['bun', 'run', 'build'] },
  dom: { cwd: 'packages/ui-dom', command: ['bun', 'run', 'build'] },
  'react-next': { cwd: 'packages/ui-react', command: ['bun', 'run', 'build'] },
  vue: { cwd: 'packages/ui-vue', command: ['bun', 'run', 'build'] },
  svelte: { cwd: 'packages/ui-svelte', command: ['bun', 'run', 'build'] },
  angular: { cwd: 'packages/ui-angular', command: ['bun', 'run', 'build'] },
  solid: { cwd: 'packages/ui-solid', command: ['bun', 'run', 'build'] },
  web: { cwd: 'packages/ui-web', command: ['bun', 'run', 'build'] },
  // The size budget (BN-182): about a minute of one core, so only with `--size`.
  size: {
    cwd: '.',
    command: [
      'bun',
      '--preload',
      './scripts/ui/lib/typescript6.bun.ts',
      'scripts/ui/perf/index.ts',
      'size',
    ],
    optIn: 'size',
  },
  // The generated docs data matches the sources (07 · Data): about 3s, so on every run.
  docs: {
    cwd: '.',
    command: ['bun', 'scripts/ui/docs/gen.ts', '--check'],
    check: true,
    quick: true,
  },
  // Adapter logic does not grow over scripts/ui/reports/logic-budget-baseline.json (BN-288): under a second.
  'logic-budget': {
    cwd: '.',
    command: ['bun', 'scripts/ui/logic-budget.ts'],
    check: true,
    quick: true,
  },
  // The generated parts match the primitives' descriptors (BN-436): under a second.
  'gen-parts': {
    cwd: '.',
    command: ['bun', 'scripts/ui/gen-parts.ts', '--check'],
    check: true,
    quick: true,
  },
  // Every canary target's file exists and its insertion point matches: under a second.
  'canary-targets': {
    cwd: '.',
    command: ['bun', 'scripts/ui/canary.ts', '--check'],
    check: true,
    quick: true,
  },
  // The styled layer: every item type-checks against the packages in the five frameworks, holds
  // markup only, and the registry is valid, deterministic and locked (`bun run check`, BN-311).
  ui: {
    cwd: 'packages/ui',
    command: ['bun', 'run', 'check'],
    check: true,
    row: 'registry',
  },
  // The items' tests in the five frameworks, in jsdom (about four minutes).
  'ui-tests': {
    cwd: '.',
    command: [
      'bunx',
      'vitest',
      'run',
      '--config',
      'scripts/ui/vitest.config.mts',
      '--project',
      'ui-react',
      '--project',
      'ui-vue',
      '--project',
      'ui-svelte',
      '--project',
      'ui-solid',
      '--project',
      'ui-angular',
    ],
    check: true,
    row: 'tests',
  },
  // The docs site builds with its /ui section and the registry (10 · Docs).
  'docs-site': {
    cwd: 'apps/ui',
    command: ['bun', 'run', 'build'],
    check: true,
    row: 'build',
  },
  // A build of `tests/ui/fixtures/server-bundle`: no browser-only package in the server output.
  'server-bundle': {
    cwd: '.',
    command: ['bun', 'test', '--config=scripts/ui/bunfig.toml', './tests/ui/server-bundle.test.ts'],
    check: true,
  },
  // The site's MCP server answers each tool, on a build of its own; the root's bunfig leaves apps/ui out of `bun test`.
  'docs-site-mcp': {
    cwd: 'apps/ui',
    command: ['bun', 'test', 'server/mcp.test.ts'],
    check: true,
  },
}

const VITEST_CONFIG = 'scripts/ui/vitest.config.mts'

function arg(name: string, fallback?: string) {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? fallback : (process.argv[i + 1] ?? fallback)
}
const flag = (name: string) => process.argv.includes(`--${name}`)

/** Of every browser slot it waits for (`scripts/ui/lib/lock.ts`). */
const priority = priorityOf(['changed', 'components', 'only'].some(flag) ? 'lane' : 'standalone')

const envs = arg('env', 'jsdom,chromium')!.split(',')
const only = arg('only')?.split(',')
const shards = Number(arg('shards', '1'))
/** `--cold`: every job's module and optimizer caches are deleted first (BN-341). */
const cold = flag('cold')
const jobs = Number(arg('jobs', String(Math.max(1, Math.floor(availableParallelism() / 3)))))
const noBuilds = flag('no-builds')
const buildsOnly = flag('builds-only')
const failFast = flag('fail-fast')
const maxReruns = arg('max-reruns') === undefined ? Infinity : Number(arg('max-reruns'))
const reuse = flag('reuse')

/** The packages each suite tests, for the rules of `--changed`. */
const SUITE_PACKAGES: Record<string, string[]> = {
  core: ['core'],
  dom: ['dom'],
  vue: ['vue'],
  svelte: ['svelte'],
  angular: ['angular'],
  solid: ['solid'],
  web: ['web'],
  'react-next-upstream': ['react-next', 'react'],
  'neutral-vue': ['vue', 'behavior-tests'],
  'neutral-svelte': ['svelte', 'behavior-tests'],
  'neutral-angular': ['angular', 'behavior-tests'],
  'neutral-solid': ['solid', 'behavior-tests'],
  'neutral-web': ['web', 'behavior-tests'],
}
/** Where a suite's test files are: its project's own folders, upstream's for the mirrors, and the layer's own suites (`behavior-tests/src`) for the mirror and the neutral ones. */
const suitesOf = (pkg: string) =>
  Object.keys(SUITE_PACKAGES).filter((suite) => SUITE_PACKAGES[suite].includes(pkg))
const suiteRoots = (name: string) =>
  name === 'react-next-upstream'
    ? ['tests/ui-upstream/react/src', 'tests/ui/src']
    : name.startsWith('neutral-')
      ? [
          'tests/ui-upstream/react/src',
          'tests/ui/src',
          `packages/${packageDir(name.slice('neutral-'.length))}/test`,
        ]
      : [`packages/${packageDir(name)}/test`, `packages/${packageDir(name)}/src`]

/**
 * What a narrowed run (`--changed <ref>`, `--components a,b`) runs: the test files of
 * `components` (by `componentOf`) in every suite, the test `files` named on their own, the
 * `whole` suites in full, and the package builds of `builds`. `all` means every test.
 */
interface Selection {
  all: boolean
  /** Components for every suite (`--components`, an upstream test file's folder). */
  components: Set<string>
  /** Components a changed source reaches, by package (`scripts/ui/affected.ts`). */
  byPackage: Map<string, Set<string>>
  files: Set<string>
  whole: Set<string>
  builds: Set<string>
  reasons: string[]
  /**
   * Components to run in full in one suite only (BN-347): a changed test file's component, in the
   * suites whose folders hold the file, so the gate compares the whole component there.
   */
  suiteComponents: Map<string, Set<string>>
}

function componentList(): { id: string; component: string }[] {
  if (!existsSync(COMPONENTS_FILE)) {
    throw new Error(`No ${relative(ROOT, COMPONENTS_FILE)}: run bun scripts/ui/docs/gen.ts first.`)
  }
  return JSON.parse(readFileSync(COMPONENTS_FILE, 'utf8')).components
}

/**
 * The rule of `--changed`, per changed file (tests are `*.test.*` files, or anything under a
 * package's `test/`):
 * - a source file of the import graph (`scripts/ui/affected.ts`: `packages/<core|dom|utils|react|
 *   react-next|vue|svelte|angular|solid>/src`, tests left out): the components it reaches in each
 *   package, at export level, and the test files that reach it; nothing when it reaches neither.
 *   An adapter suite runs the components reached in its adapter (the mirror: `react-next`), core's
 *   and dom's suites those of every package, and a component reached in upstream
 *   (`tests/ui-upstream/react/src`) runs in every suite. Its package builds.
 * - a test file: that file, in every suite whose folders hold it; an upstream test file
 *   (`tests/ui-upstream/react/src/<id>/`) also adds `<id>` to the mirror and neutral suites' lists.
 * - any other file under a package's `test/` (a helper, a shim, a fixture): that package's
 *   suites in full; `tests/ui/`: every neutral suite in full.
 * - a package's `package.json`, `tsconfig*.json`, `vitest*.mts` or `tsdown.config.*`: its suites
 *   in full and its build.
 * - `bun.lock`, the root `package.json`, `vitest.config.mts`, `scripts/ui/vitest.shared.mts`: every test.
 * - `packages/ui/`: the registry check.
 * - anything else: nothing.
 * The quick checks (`docs/check`, `logic-budget/check`) run on every run.
 */
function selectionOf(ref: string | undefined, named: string[] | undefined): Selection {
  const ids = componentList().map((c) => c.id)
  const selection: Selection = {
    all: false,
    components: new Set(),
    files: new Set(),
    whole: new Set(),
    builds: new Set(),
    reasons: [],
    suiteComponents: new Map(),
    byPackage: new Map(),
  }
  for (const id of named ?? []) {
    if (!ids.includes(id))
      throw new Error(`--components: no component "${id}" (ids: ${ids.join(', ')})`)
    selection.components.add(id)
  }
  if (named) selection.reasons.push(`--components: ${named.join(', ')}`)
  const files = ref === undefined ? [] : changedFiles(ref)
  const reaches = ref === undefined ? new Map() : affected(ref, files, ids)
  for (const file of files) {
    const owner = splitPackage(file)
    const pkg = owner?.pkg
    const inPackage = owner ? owner.inside : file
    let reason: string | undefined
    if (isGraphSource(file)) {
      if (pkg && BUILDS[pkg]) selection.builds.add(pkg)
      // A deleted file reaches nothing: the files that imported it changed too.
      const reach = reaches.get(file)
      for (const hit of reach?.components ?? []) {
        if (!selection.byPackage.has(hit.pkg)) selection.byPackage.set(hit.pkg, new Set())
        selection.byPackage.get(hit.pkg)!.add(hit.id)
      }
      for (const test of reach?.tests ?? []) selection.files.add(test.file)
      const what = [
        ...describeHits(reach?.components ?? []),
        ...(reach?.tests.length ? [`${reach.tests.length} test files`] : []),
      ]
      reason = [
        what.join(', ') || 'nothing (it reaches no component and no test)',
        ...chainLines(reach?.components ?? []).map((line) => `\n    ${line}`),
      ].join('')
    } else if (pkg && /\.(test|spec)\.[cm]?[jt]sx?$/.test(file)) {
      selection.files.add(file)
      const upstream = /^tests\/ui-upstream\/react\/src\/([^/]+)\//.exec(file)?.[1]
      if (upstream && ids.includes(upstream)) selection.components.add(upstream)
      reason = upstream && ids.includes(upstream) ? `${upstream}, the file` : 'the file'
      // An adapter's own test file: its component in full in the suites that hold the file, so a
      // test lost there (an `it.skip`) shows against the component's row.
      const own = upstream ? undefined : componentOf(file, componentList())
      if (own && own !== '_other') {
        // A neutral suite holds its adapter's `test/neutral/` files only.
        const holding = Object.keys(SUITE_PACKAGES).filter(
          (suite) =>
            suiteRoots(suite).some((root) => file.startsWith(`${root}/`)) &&
            (!suite.startsWith('neutral-') ||
              file.includes('/test/neutral/') ||
              file.startsWith('tests/ui/src/')),
        )
        for (const suite of holding) {
          if (!selection.suiteComponents.has(suite)) selection.suiteComponents.set(suite, new Set())
          selection.suiteComponents.get(suite)!.add(own)
        }
        if (holding.length) reason = `the file, ${own} in ${holding.join(', ')}`
      }
    } else if (pkg === 'behavior-tests') {
      for (const suite of Object.keys(SUITE_PACKAGES))
        if (suite.startsWith('neutral-')) selection.whole.add(suite)
      reason = 'every neutral suite'
    } else if (pkg && inPackage.startsWith('test/')) {
      for (const suite of suitesOf(pkg)) selection.whole.add(suite)
      reason = `${suitesOf(pkg).join(', ')} in full`
    } else if (
      pkg &&
      /^(package\.json|tsconfig[^/]*\.json|vitest[^/]*\.mts|tsdown\.config\.[^/]+)$/.test(inPackage)
    ) {
      for (const suite of suitesOf(pkg)) selection.whole.add(suite)
      if (BUILDS[pkg]) selection.builds.add(pkg)
      reason = `${suitesOf(pkg).join(', ') || 'no suite'} in full${BUILDS[pkg] ? `, ${pkg}/build` : ''}`
    } else if (
      [
        'bun.lock',
        'package.json',
        'scripts/ui/vitest.config.mts',
        'scripts/ui/vitest.shared.mts',
      ].includes(file)
    ) {
      selection.all = true
      reason = 'every test'
    } else if (pkg === 'ui') {
      selection.builds.add('ui')
      selection.builds.add('ui-tests')
      selection.builds.add('docs-site')
      reason = "ui/registry, ui/tests, the docs site's build"
    }
    if (pkg && ['core', 'dom', 'vue', 'svelte', 'angular', 'solid', 'react-next'].includes(pkg)) {
      selection.builds.add('docs-site')
      if (uiReachedBy(file, pkg, reaches.get(file)?.components ?? [])) {
        selection.builds.add('ui')
        selection.builds.add('ui-tests')
      }
    }
    if (file.startsWith('apps/ui/')) selection.builds.add('docs-site')
    if (reason) selection.reasons.push(`${file}: ${reason}`)
  }
  // Every component is the same as every test, and needs no list of files.
  if (ids.every((id) => selection.components.has(id))) selection.all = true
  if (selection.all)
    for (const name of Object.keys(BUILDS))
      if (!BUILDS[name].optIn && !BUILDS[name].quick) selection.builds.add(name)
  return selection
}

/**
 * The component ids the styled layer (`packages/ui`) imports from the adapters (`@hamur/ui-<fw>/<id>`),
 * read from its sources. `ui` and `ui-tests` only depend on an adapter through those; `core` and
 * `dom` are imported at their root by `ui`, and the docs site imports every adapter at its root, so
 * a change there selects them all.
 */
let uiIds: Set<string> | undefined
function uiComponentIds() {
  if (uiIds) return uiIds
  uiIds = new Set()
  for (const file of listFiles(resolve(ROOT, 'packages/ui'))) {
    if (!/\.(ts|tsx|vue|svelte)$/.test(file)) continue
    for (const match of readFileSync(file, 'utf8').matchAll(
      /['"]@hamur\/ui-(?:react|vue|svelte|angular|solid|web)(?:\/([a-z0-9-]+))?[/'"]/g,
    ))
      uiIds.add(match[1] ?? '*')
  }
  return uiIds
}

/** Whether a changed source file of a package can change `ui` or `ui-tests` (a test file cannot). */
function uiReachedBy(file: string, pkg: string, hits: { id: string }[]) {
  if (/(^|\/)(test|tests)\/|\.(test|spec)\.[cm]?[jt]sx?$/.test(file)) return false
  if (pkg === 'core' || pkg === 'dom' || !isGraphSource(file)) return true
  const ids = uiComponentIds()
  return ids.has('*') || hits.some((hit) => ids.has(hit.id))
}

const changedRef = arg('changed')
const namedComponents = arg('components')?.split(',').filter(Boolean)
/** A narrowed run writes neither the baseline nor the per-component counts. */
const narrowed = changedRef !== undefined || namedComponents !== undefined
const selection = narrowed ? selectionOf(changedRef, namedComponents) : undefined
if (selection) {
  const ids = new Set([
    ...selection.components,
    ...[...selection.byPackage.values()].flatMap((s) => [...s]),
  ])
  console.log(
    `${changedRef ? `--changed ${changedRef}` : '--components'}: ${selection.all ? 'every test' : `${ids.size} components (${[...ids].join(', ') || 'none'}), ${selection.files.size} more test files, ${selection.whole.size} suites in full`}; builds: ${[...selection.builds].join(', ') || 'none'}`,
  )
  for (const reason of selection.reasons) console.log(`  ${reason}`)
}

interface Counts {
  passed: number
  failed: number
  skipped: number
}
interface Failure {
  title: string
  message: string
}
interface Outcome extends Counts {
  id: string
  seconds: number
  /** Counts per test file, by path from the repository root. */
  files: Record<string, Counts>
  failedFiles: string[]
  /** The full names of the passed tests per file (BN-350's manifest). */
  titles?: Record<string, string[]>
  /** The seconds Vitest spent in each file, summed. */
  fileSeconds?: number
  flaky: string[]
  /** The failing tests per file, with the first lines of their errors (BN-364). */
  failures?: Record<string, Failure[]>
  /** The first attempt's failures of the files that then passed alone. */
  flakyFailures?: Record<string, Failure[]>
  /** Unhandled errors Vitest caught, and the files it says they came from. */
  unhandled: number
  unhandledFiles: string[]
  error?: string
  /**
   * The process failed on the test runner itself, not on a test: Vite re-optimized its
   * dependencies mid-run (`Failed to fetch dynamically imported module`) or a browser tester never
   * started (`did not become ready`). Such a process reruns whole, whatever `--max-reruns` says.
   */
  infra?: boolean
  /** Said in the table's last column after the baseline change (a skipped build). */
  note?: string
}

interface Job {
  id: string
  suite: (typeof SUITES)[number]
  env: string
  shard?: string
  /** A narrowed run's test files (absolute paths: Vitest then takes each file exactly). */
  files?: string[]
  /**
   * The files of a full run when some are quarantined (every file of the project but those), or
   * of a quarantine job: a whole suite's files, not a narrowed run's.
   */
  list?: string[]
  /** A narrowed run's component lists, over the suite's own. */
  vars?: Record<string, string>
  /** A quarantine job (BN-344): after every other job, one worker, every browser slot held. */
  quarantine?: boolean
}

/** `--fail-fast`: the job that failed first, once one has; nothing new starts after it. */
let stoppedBy: string | undefined
/** The Vitest processes running now, each the leader of its own process group. */
const running = new Set<ChildProcess>()
const blank = (id: string, seconds = 0): Outcome => ({
  id,
  seconds,
  passed: 0,
  failed: 0,
  skipped: 0,
  files: {},
  failedFiles: [],
  flaky: [],
  unhandled: 0,
  unhandledFiles: [],
})
const STOPPED = 'stopped (--fail-fast)'
/** Kills every running Vitest process (bunx and the Vitest and browser processes under it). */
function stopAll(by: string) {
  stoppedBy ??= by
  for (const child of running) {
    try {
      process.kill(-child.pid!, 'SIGKILL')
    } catch {}
  }
}
const ERROR_LINES = 40
const FAILURES_PER_FILE = 5

function clip(message: string, lines = ERROR_LINES) {
  const all = stripVTControlCharacters(message)
    .trimEnd()
    .split('\n')
    .filter((line) => !/^\s+at .*node_modules/.test(line))
  return all.length > lines
    ? [...all.slice(0, lines), `... ${all.length - lines} more lines`].join('\n')
    : all.join('\n')
}

/** Titles and clipped errors of the failed tests of one file, capped so a broken file stays readable. */
function collectFailures(
  assertions: { status: string; fullName?: string; title?: string; failureMessages?: string[] }[],
  fileMessage?: string,
): Failure[] {
  const found: Failure[] = assertions
    .filter((a) => a.status === 'failed')
    .map((a) => ({
      title: a.fullName ?? a.title ?? '',
      message: clip((a.failureMessages ?? []).join('\n')),
    }))
  if (fileMessage && !found.length)
    found.push({ title: '(file failed outside any test)', message: clip(fileMessage) })
  return found
    .slice(0, FAILURES_PER_FILE)
    .concat(
      found.length > FAILURES_PER_FILE
        ? [{ title: `... ${found.length - FAILURES_PER_FILE} more failing tests`, message: '' }]
        : [],
    )
}

function printFailures(id: string, attempt: string, failures: Record<string, Failure[]>) {
  for (const [file, list] of Object.entries(failures)) {
    const body = list
      .map((f) => `  x ${f.title}${f.message ? `\n${f.message.replace(/^/gm, '      ')}` : ''}`)
      .join('\n')
    console.log(`FAILURE DETAIL ${id} (${attempt}): ${file}\n${body}`)
  }
}

const failing = (job: Job, outcome: Outcome) =>
  (!job.suite.gaps && (outcome.failed > 0 || outcome.failedFiles.length > 0)) ||
  !!outcome.error ||
  outcome.unhandled > 0

function vitest(job: Job, files: string[], tag: string): Promise<Outcome> {
  if (stoppedBy) return Promise.resolve({ ...blank(job.id), error: STOPPED })
  const dir = resolve(WORK, `${job.id.replace(/\W+/g, '_')}${tag}`)
  // The module and optimizer caches stay between runs (BN-341); `--cold` starts them afresh.
  if (cold)
    for (const cache of ['modules', 'vite'])
      rmSync(resolve(dir, cache), { recursive: true, force: true })
  for (const file of ['report.json', 'output.log']) rmSync(resolve(dir, file), { force: true })
  mkdirSync(dir, { recursive: true })
  const report = resolve(dir, 'report.json')
  const args = [
    'vitest',
    'run',
    '--config',
    VITEST_CONFIG,
    ...(files.length ? files : (job.files ?? job.list ?? [])),
    ...job.suite.projects.flatMap((project) => ['--project', project]),
    // A narrowed run's files can all be ones the project leaves out in this environment.
    ...(job.files ? ['--passWithNoTests'] : []),
    '--reporter=json',
    // Its output lists unhandled errors and the file each came from; the JSON report has neither.
    '--reporter=dot',
    `--outputFile.json=${report}`,
    `--fsModuleCachePath=${resolve(dir, 'modules')}`,
    `--maxWorkers=${job.quarantine ? 1 : maxWorkers}`,
    // A gap suite's known failures mostly time out; at 10s each, one file took 12 minutes.
    `--testTimeout=${job.suite.gaps ? 4000 : 10000}`,
    '--hookTimeout=10000',
    ...(job.shard ? [`--shard=${job.shard}`] : []),
  ]
  const started = Date.now()
  return new Promise((done) => {
    const child = spawn('bunx', args, {
      cwd: ROOT,
      env: {
        ...process.env,
        ...job.suite.env,
        ...job.vars,
        TZ: 'UTC',
        BASE_UI_VITE_CACHE_DIR: resolve(dir, 'vite'),
        VITEST_ENV: job.env === 'jsdom' ? '' : job.env,
        // Collect Chromium's leaked test documents after every file; otherwise a long run loses the page's network link (vitest #11702).
        ...(job.env === 'jsdom'
          ? {}
          : { VITEST_CHROMIUM_GC_FORCE: '1', VITEST_CHROMIUM_GC_DISK_THRESHOLD_GB: '1000000' }),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      // Its own process group, so `--fail-fast` can kill Vitest and its browser with it.
      detached: true,
    })
    running.add(child)
    let log = ''
    child.stdout.on('data', (d) => (log += d))
    child.stderr.on('data', (d) => (log += d))
    // A hung browser run never exits on its own.
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      child.kill('SIGKILL')
    }, 25 * 60_000)
    child.on('close', (code, signal) => {
      running.delete(child)
      clearTimeout(timer)
      writeFileSync(resolve(dir, 'output.log'), log)
      const seconds = Math.round((Date.now() - started) / 1000)
      if (stoppedBy) {
        done({ ...blank(job.id, seconds), error: STOPPED })
        return
      }
      if (!existsSync(report)) {
        done({
          id: job.id,
          seconds,
          passed: 0,
          failed: 0,
          skipped: 0,
          files: {},
          failedFiles: [],
          flaky: [],
          unhandled: 0,
          unhandledFiles: [],
          error: `no report (${noReportReason(code, signal, timedOut)}), see ${relative(ROOT, dir)}/output.log`,
        })
        console.log(
          `NO REPORT ${job.id}: ${noReportReason(code, signal, timedOut)}, end of its output:\n${logTail(log)}`,
        )
        return
      }
      const json = JSON.parse(readFileSync(report, 'utf8'))
      const byFile: Record<string, Counts> = {}
      const failures: Record<string, Failure[]> = {}
      const titles: Record<string, string[]> = {}
      let fileSeconds = 0
      for (const file of json.testResults as {
        name: string
        startTime?: number
        endTime?: number
        message?: string
        status?: string
        assertionResults: {
          status: string
          fullName?: string
          title?: string
          failureMessages?: string[]
        }[]
      }[]) {
        const path = relative(ROOT, file.name)
        const counts = (byFile[path] ??= { passed: 0, failed: 0, skipped: 0 })
        const passed = (titles[path] ??= [])
        if (file.status === 'failed' || file.assertionResults.some((a) => a.status === 'failed'))
          failures[path] = collectFailures(file.assertionResults, file.message)
        if (file.startTime && file.endTime) fileSeconds += (file.endTime - file.startTime) / 1000
        for (const { status, fullName, title } of file.assertionResults)
          if (status === 'passed') {
            counts.passed++
            passed.push(fullName ?? title ?? '')
          } else if (status === 'failed') counts.failed++
          else counts.skipped++
      }
      const failedFiles = (json.testResults as { name: string; status: string }[])
        .filter((file) => file.status === 'failed')
        .map((file) => relative(ROOT, file.name))
      const caught = log.match(/Vitest caught (\d+) unhandled errors?/)
      const unhandledFiles = [
        ...new Set([...log.matchAll(/This error originated in "([^"]+)"/g)].map((m) => m[1])),
      ]
      // Vitest exits non-zero on unhandled errors even when every test passed. The exit code
      // also covers a run whose output the pattern above would miss.
      const unhandled =
        Number(caught?.[1] ?? 0) ||
        (code !== 0 && failedFiles.length === 0 && json.numFailedTestSuites === 0 ? 1 : 0)
      if (!job.suite.gaps) printFailures(job.id, tag || 'first attempt', failures)
      done({
        id: job.id,
        seconds,
        failures,
        unhandled,
        unhandledFiles,
        infra: /Failed to fetch dynamically imported module|did not become ready within/.test(log),
        passed: json.numPassedTests,
        failed: json.numFailedTests,
        skipped: json.numPendingTests + json.numTodoTests,
        files: byFile,
        titles,
        fileSeconds,
        failedFiles,
        flaky: [],
        // A file that fails to load has no failed test but still fails the run.
        error:
          json.numFailedTestSuites > 0 && failedFiles.length === 0
            ? 'a suite failed outside any test'
            : json.numTotalTests === 0 && !job.files
              ? `no tests ran, see ${relative(ROOT, dir)}/output.log`
              : undefined,
      })
    })
  })
}

const soloGate = createGate()
const NO_REPORT = 'no report'

/**
 * A process with no report (BN-662) is run again alone, once: with every browser and worker of the
 * other processes gone, a kernel memory kill (`SIGKILL`, no `--fail-fast`) is not repeated. The
 * rerun's result is the process's, and its `note` says so.
 */
async function runJob(job: Job): Promise<Outcome> {
  let first = await soloGate.shared(() => vitest(job, [], ''))
  let retried: string | undefined
  if (first.error?.startsWith(NO_REPORT) && !first.error.includes('limit') && !stoppedBy) {
    console.log(`RETRY ALONE ${job.id}: ${first.error}`)
    retried = first.error
    first = await soloGate.exclusive(() => vitest(job, [], '-alone'))
  }
  const outcome = await rerunFailures(job, first)
  if (!retried) return outcome
  const note = `${retried.replace(/, see .*/, '')} in the parallel run; ran again alone${outcome.error?.startsWith(NO_REPORT) ? ' and gave none either' : ''}`
  return { ...outcome, note: outcome.note ? `${note}; ${outcome.note}` : note }
}

async function rerunFailures(job: Job, first: Outcome): Promise<Outcome> {
  // A gap suite's failures are expected, so rerunning them would only cost time.
  if (flag('no-rerun') || (job.suite.gaps && !first.unhandled)) return first
  if (first.failedFiles.length === 0 && !first.unhandled) return first
  // Unhandled errors name their file; with none named, the whole process reruns, its shard too,
  // and its counts replace the first run's: the first run may have stopped before most files (a
  // browser tester that never started ends the process).
  const files = [...new Set([...first.failedFiles, ...first.unhandledFiles])]
  if (files.length > maxReruns && !first.infra) {
    const note = `${files.length} failing files, more than --max-reruns ${maxReruns}: none run again`
    console.log(`NO RERUN ${job.id}: ${note}`)
    return { ...first, note }
  }
  // A process whose test runner failed (Vite re-optimizing, a tester that never started) may have
  // stopped before most of its files: it reruns whole, its shard too, whatever `--max-reruns` says.
  if (files.length === 0 || first.infra) {
    if (files.length)
      console.log(`RERUN ${job.id}: the test runner failed, the whole process again`)
    const whole = await vitest(job, [], '-rerun')
    const recovered = !whole.unhandled && whole.failedFiles.length === 0 && !whole.error
    const why = files.length
      ? '(the test runner failed; the whole process passed again)'
      : '(an unhandled error with no file named)'
    return { ...whole, flaky: recovered ? [why] : [] }
  }
  const again = await vitest({ ...job, shard: undefined }, files, '-rerun')
  const stillFailing = new Set([...again.failedFiles, ...again.unhandledFiles])
  const flaky = files.filter((file) => !stillFailing.has(file))
  // The rerun's counts replace the first run's for the rerun files only through their failures.
  const perFile = structuredClone(first.files)
  for (const [file, counts] of Object.entries(again.files)) {
    const before = (perFile[file] ??= { passed: 0, failed: 0, skipped: 0 })
    before.passed += before.failed - counts.failed
    before.failed = counts.failed
  }
  return {
    ...first,
    files: perFile,
    titles: { ...first.titles, ...again.titles },
    fileSeconds: (first.fileSeconds ?? 0) + (again.fileSeconds ?? 0),
    failed: again.failed,
    failedFiles: again.failedFiles,
    unhandled: again.unhandled,
    unhandledFiles: again.unhandledFiles,
    error: first.error ?? again.error,
    flaky,
    flakyFailures: Object.fromEntries(
      flaky.filter((file) => first.failures?.[file]).map((file) => [file, first.failures![file]]),
    ),
    passed: first.passed + (first.failed - again.failed),
  }
}

/** Bump to make every saved result miss (BN-351). */
const RESULT_CACHE_VERSION = '2'

/** A file list from the root, sorted: `vitest list` gives a quarantine job's list in any order. */
// oxlint-disable-next-line unicorn/no-array-sort -- a new array; `toSorted` is not in ES2021
const rel = (files?: string[]) => files?.map((file) => relative(ROOT, file)).sort()

/** The hash of each input group of a process (`testKey` in `scripts/ui/lib/reuse.ts` lists them). */
function resultKey(job: Job): Record<string, string> {
  const name = job.suite.name
  const pkg = SUITE_PACKAGES[name][0]
  const build = BUILDS[pkg]
  return testKey(ROOT, {
    suite: name,
    pkg,
    buildCommand:
      build && !build.optIn && !build.check && build.cwd.startsWith('packages/')
        ? build.command
        : undefined,
    env: JSON.stringify({ suite: job.suite.env, vars: job.vars, env: job.env, TZ: 'UTC' }),
    files: JSON.stringify({ files: rel(job.files), list: rel(job.list), shard: job.shard }),
    version: RESULT_CACHE_VERSION,
  })
}

let reused = 0
/** `--reuse`: the saved outcome of `job` when every input group matches, else undefined. */
function reusable(job: Job): Outcome | undefined {
  if (!reuse) return undefined
  const saved = readEntry<Outcome>('test-all', job.id)
  const key = resultKey(job)
  const differ = differing(saved?.key as Record<string, string> | undefined, key)
  if (differ.length) {
    process.stderr.write(`  reuse ${job.id}: miss (${differ.join(', ')})\n`)
    console.log(`reuse ${job.id}: miss (${differ.join(', ')})`)
    return undefined
  }
  const id = shortKey(key)
  console.log(`reuse ${job.id}: hit (key ${id})`)
  reused++
  return {
    ...saved!.value,
    id: job.id,
    seconds: 0,
    flaky: [],
    note: `reused (key ${id})`,
  }
}
/** Saves a passing, non-flaky process's outcome under its input hashes (only with `--reuse`). */
function saveResult(job: Job, outcome: Outcome) {
  if (!reuse || outcome.flaky.length || outcome.failed || outcome.unhandled || outcome.error) return
  // Titles are only for the manifest of a full run; the cache keeps the counts.
  writeEntry('test-all', job.id, resultKey(job), { ...outcome, titles: undefined, note: undefined })
}

/** A Chromium process takes a browser slot (`scripts/ui/lib/lock.ts`) for its run and its rerun. */
const needsSlot = (job: Job) => job.env !== 'jsdom'

/**
 * Runs `items` `size` at a time, in order, but a job that needs a browser slot while none is free
 * lets the next jsdom job go first; with only browser jobs left, a worker waits for a slot.
 */
async function pool(items: Job[], size: number, work: (job: Job) => Promise<Outcome>) {
  const results = new Map<Job, Outcome>()
  const left = [...items]
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (left.length) {
        // Set by another worker (`--fail-fast`).
        if (stoppedBy) break
        const browserAt = left.findIndex(needsSlot)
        let lease: Lease | undefined = browserAt === -1 ? undefined : tryAcquire(1, { priority })
        let at = lease ? browserAt : left.findIndex((job) => !needsSlot(job))
        if (at === -1) {
          lease = await acquire(1, { label: `test-all ${left[browserAt].id}`, priority })
          at = left.findIndex(needsSlot)
          if (at === -1) {
            lease.release()
            continue
          }
        }
        if (stoppedBy) {
          lease?.release()
          break
        }
        const [job] = left.splice(at, 1)
        try {
          results.set(job, await work(job))
        } finally {
          lease?.release()
        }
      }
    }),
  )
  return items.map((job) => results.get(job)!)
}

/**
 * The components a suite runs in a narrowed run: the selection's own, those reached in the
 * suite's adapter packages (in every package for a suite without one: core, dom), and those
 * reached in upstream.
 */
function suiteSelection(chosen: Selection, suite: string) {
  const out = new Set(chosen.components)
  const adapters = (SUITE_PACKAGES[suite] ?? []).filter((pkg) => COMPONENT_PACKAGES.includes(pkg))
  for (const [pkg, ids] of chosen.byPackage)
    if (pkg === 'react' || !adapters.length || adapters.includes(pkg))
      for (const id of ids) out.add(id)
  return out
}

/** A suite's test files in a narrowed run, with its component lists cut to the selection. */
function narrowSuite(suite: (typeof SUITES)[number]) {
  if (!selection || selection.all || selection.whole.has(suite.name)) return { files: undefined }
  const components = componentList()
  const wanted = suiteSelection(selection, suite.name)
  // The upstream folders of the test files named on their own.
  const folders = new Set(
    [...selection.files].flatMap(
      (file) => /^tests\/ui-upstream\/react\/src\/([^/]+)\//.exec(file)?.[1] ?? [],
    ),
  )
  const own = selection.suiteComponents.get(suite.name) ?? new Set<string>()
  const vars: Record<string, string> = {}
  for (const [key, list] of Object.entries(suite.env ?? {}))
    vars[key] = list
      .split(',')
      .filter((id) => wanted.has(id) || folders.has(id) || own.has(id))
      .join(',')
  // A mirror or neutral suite runs upstream's files of the components its list keeps.
  const listed = suite.env
    ? new Set(Object.values(vars).flatMap((list) => list.split(',')))
    : undefined
  const files = suiteRoots(suite.name)
    .flatMap((dir) => listFiles(resolve(ROOT, dir)))
    .filter((file) => {
      const path = relative(ROOT, file)
      if (!/\.(test|spec)\.[cm]?[jt]sx?$/.test(path)) return false
      const upstream = /^tests\/ui-upstream\/react\/src\/([^/]+)\//.exec(path)?.[1]
      if (upstream && listed && !listed.has(upstream)) return false
      // The layer's suites of a component (`behavior-tests/src/<id>/`) run only when the list has it.
      const layer = /^tests\/ui\/src\/([^/]+)\//.exec(path)?.[1]
      if (layer && listed && !listed.has(layer)) return false
      const component = componentOf(path, components)
      return selection.files.has(path) || wanted.has(component) || own.has(component)
    })
  return { files, vars }
}

/**
 * Quarantined test files (BN-344, `scripts/ui/test-quarantine.json`): each entry names a suite, an
 * environment, a file and the issue that tracks its flake. They still gate: they leave their
 * suite's processes and run after every other job, one process per suite and environment, with
 * `--maxWorkers=1` and every browser slot held. An entry without an issue fails the run at once.
 */
const QUARANTINE_FILE = resolve(ROOT, 'scripts/ui/test-quarantine.json')
interface Quarantined {
  suite: string
  env: string
  file: string
  issue: number
}
const quarantine: Quarantined[] = existsSync(QUARANTINE_FILE)
  ? JSON.parse(readFileSync(QUARANTINE_FILE, 'utf8')).files
  : []
{
  const unexplained = quarantine.filter((q) => !Number.isInteger(q.issue) || q.issue <= 0)
  for (const q of unexplained)
    console.log(
      `QUARANTINE ${q.suite}/${q.env}: ${q.file} has no issue number in ${relative(ROOT, QUARANTINE_FILE)}; a quarantined file needs the issue that tracks its flake.`,
    )
  if (unexplained.length) process.exit(1)
}
const quarantinedIn = (suite: string, env: string) =>
  quarantine.filter((q) => q.suite === suite && q.env === env).map((q) => resolve(ROOT, q.file))

/** The test files a suite's project runs in `env` (`vitest list`), absolute. */
function projectFiles(suite: (typeof SUITES)[number], env: string, vars?: Record<string, string>) {
  const out = resolve(WORK, `${suite.name}_${env}_list.json`)
  mkdirSync(WORK, { recursive: true })
  rmSync(out, { force: true })
  spawnSync(
    'bunx',
    [
      'vitest',
      'list',
      '--config',
      VITEST_CONFIG,
      '--filesOnly',
      `--json=${out}`,
      ...suite.projects.flatMap((project) => ['--project', project]),
    ],
    {
      cwd: ROOT,
      env: {
        ...process.env,
        ...suite.env,
        ...vars,
        TZ: 'UTC',
        VITEST_ENV: env === 'jsdom' ? '' : env,
      },
      stdio: 'ignore',
    },
  )
  if (!existsSync(out)) throw new Error(`vitest list wrote no file list for ${suite.name}/${env}`)
  return [
    ...new Set((JSON.parse(readFileSync(out, 'utf8')) as { file: string }[]).map((f) => f.file)),
  ]
}

/**
 * `scripts/ui/reports/test-env-manifest.json` (BN-350), written by a full `--save-baseline` run: each test
 * file of `MANIFEST_SUITES` by its passed titles in the two envs, `same` (equal), `jsdom-subset`
 * (jsdom's passed titles a subset of Chromium's) or `mixed` (Chromium's a subset of jsdom's, or
 * neither, a file one env does not run, or one that failed), with its passed count in each env.
 * Titles compare as multisets and the counts are the passed tests, not the distinct names
 * (BN-362): a conformance suite run once per part, or an `it.each` title vitest leaves unfilled
 * (`%p`), repeats a full name, and counting names made `MenuFilterParts.test.tsx` 18, not 213.
 * A run with failures writes it too (without the baseline).
 * `--env-dedupe` (only `verify.ts --tier change` passes it): a `same` file runs in jsdom only, a
 * `jsdom-subset` file in Chromium only, a `mixed` file or one the manifest lacks in both. The
 * per-component gate then takes the left-out files' passed counts off the row of that env. A
 * component whose manifest counts do not add up to its row runs in both envs (`manifestDrift`).
 */
const MANIFEST_FILE = resolve(ROOT, 'scripts/ui/reports/test-env-manifest.json')
const MANIFEST_SUITES = [
  'react-next-upstream',
  'neutral-vue',
  'neutral-svelte',
  'neutral-angular',
  'neutral-solid',
  'vue',
  'svelte',
]
type EnvClass = 'same' | 'jsdom-subset' | 'mixed'
interface ManifestEntry {
  class: EnvClass
  jsdom: number
  chromium: number
}
const envDedupe = flag('env-dedupe')
const envManifest: Record<string, Record<string, ManifestEntry>> = envDedupe &&
existsSync(MANIFEST_FILE)
  ? JSON.parse(readFileSync(MANIFEST_FILE, 'utf8')).suites
  : {}
if (envDedupe && !existsSync(MANIFEST_FILE))
  console.log(`--env-dedupe: no ${relative(ROOT, MANIFEST_FILE)}, every file runs in both envs`)
/** The per-component rows the gate compares with, read once for `manifestDrift`. */
const envRows: Record<string, Record<string, Counts>> = envDedupe && existsSync(BY_COMPONENT_FILE)
  ? JSON.parse(readFileSync(BY_COMPONENT_FILE, 'utf8')).components
  : {}
/**
 * The components whose manifest counts in `suite`/`env` do not add up to their row in
 * `scripts/ui/reports/tests-by-component.json` (BN-362). The gate takes a left-out file's manifest count off
 * the row, so a manifest that disagrees with the row (one written before BN-362 counted repeated
 * test names once; one older or newer than the rows) would show tests lost that were never run.
 * Such a component's files run in both envs until a `--save-baseline` writes both files again.
 */
function manifestDrift(
  suite: string,
  env: 'jsdom' | 'chromium',
  components: { id: string; component: string }[],
) {
  const sums = new Map<string, number>()
  for (const [file, entry] of Object.entries(envManifest[suite] ?? {})) {
    const id = componentOf(file, components)
    sums.set(id, (sums.get(id) ?? 0) + entry[env])
  }
  const drift = new Set<string>()
  for (const [id, sum] of sums) {
    const row = envRows[id]?.[`${suite}/${env}`]
    if (!row || row.passed === sum) continue
    drift.add(id)
    console.log(
      `--env-dedupe: ${id} in ${suite} (${env}): the manifest counts ${sum} passed, the row ${row.passed}; its files run in both envs`,
    )
  }
  return drift
}
/** The files (from the root) `--env-dedupe` leaves out of `suite` in `env`. */
function dedupedIn(suite: string, env: string) {
  const leave: EnvClass | undefined =
    env === 'chromium' ? 'same' : env === 'jsdom' ? 'jsdom-subset' : undefined
  if (!leave) return new Set<string>()
  const components = existsSync(COMPONENTS_FILE) ? componentList() : []
  const drift = manifestDrift(suite, env as 'jsdom' | 'chromium', components)
  return new Set(
    Object.entries(envManifest[suite] ?? {})
      .filter(([file, entry]) => entry.class === leave && !drift.has(componentOf(file, components)))
      .map(([file]) => file),
  )
}
/** Per suite and env (`vue/jsdom`), the files `--env-dedupe` left out. */
const leftOut = new Map<string, string[]>()

const quarantineJobs: Job[] = []
// `--builds-only`: no test process.
const jobsList: Job[] = (buildsOnly ? [] : envs).flatMap((env) =>
  SUITES.filter(
    (suite) => (!only || only.includes(suite.name)) && (!suite.envs || suite.envs.includes(env)),
  ).flatMap((suite) => {
    const cut = narrowSuite(suite)
    const { vars } = cut
    let { files } = cut
    let list: string[] | undefined
    const held = quarantinedIn(suite.name, env)
    if (held.length) {
      // A narrowed run's quarantined files, or those of the whole suite the project runs.
      const all = files ?? projectFiles(suite, env, vars)
      const quarantined = all.filter((file) => held.includes(file))
      if (files) files = files.filter((file) => !held.includes(file))
      else list = all.filter((file) => !held.includes(file))
      if (quarantined.length)
        quarantineJobs.push({
          id: `${suite.name}/${env}#quarantine`,
          suite,
          env,
          list: quarantined,
          vars,
          quarantine: true,
        })
    }
    if (envDedupe) {
      // `--env-dedupe` (BN-350): the files the manifest runs in the other env only.
      const skip = dedupedIn(suite.name, env)
      if (skip.size) {
        const before = files ?? list ?? projectFiles(suite, env, vars)
        const kept = before.filter((file) => !skip.has(relative(ROOT, file)))
        const out = before.filter((file) => skip.has(relative(ROOT, file)))
        if (files) files = kept
        else list = kept
        if (out.length)
          leftOut.set(
            `${suite.name}/${env}`,
            out.map((file) => relative(ROOT, file)),
          )
      }
    }
    if (files?.length === 0 || list?.length === 0) return []
    // A narrowed suite has at most one process per file.
    const n = Math.min(env === 'jsdom' ? 1 : (suite.shards ?? shards), files?.length ?? Infinity)
    return Array.from({ length: n }, (_, i) => ({
      id: `${suite.name}/${env}${n > 1 ? `#${i + 1}` : ''}`,
      suite,
      env,
      shard: n > 1 ? `${i + 1}/${n}` : undefined,
      files,
      list,
      vars,
    }))
  }),
)
/**
 * Vitest's workers per process (BN-340): half the cores but two, whatever the number of processes
 * at once. Splitting the cores between the processes (3 each on 14 cores) made the full run 535 to
 * 644 s against 467 s with this (Phase A, measured, in docs/design/log/tooling.md): most processes
 * spend their time waiting on a browser or on imports, so a strict split leaves cores idle.
 */
const maxWorkers = Number(
  arg('workers', String(Math.max(2, Math.floor((availableParallelism() - 2) / 2)))),
)
// Gap suites and browser runs are the long ones; start them first so they do not end the run alone.
const weight = (job: Job) => Number(!!job.suite.gaps) * 2 + Number(job.env !== 'jsdom')
jobsList.sort((a, b) => weight(b) - weight(a))

for (const [suite, files] of leftOut) {
  console.log(`--env-dedupe: ${suite} leaves out ${files.length} files the other env runs`)
  for (const file of files) console.log(`  ${file}`)
}

// `--dry-run`: the processes and their files, without running them.
if (flag('dry-run')) {
  // With `--reuse`, each process's hit or miss (and why) is printed too, nothing run.
  if (reuse) {
    for (const job of jobsList) reusable(job)
    console.log(`reused: ${reused} of ${jobsList.length} processes would be reused`)
  }
  for (const job of [...jobsList, ...quarantineJobs]) {
    const vars = Object.entries(job.vars ?? {}).map(([key, list]) => `${key}=${list || '(none)'}`)
    const what = job.files
      ? `${job.files.length} files`
      : job.quarantine
        ? `${job.list!.length} quarantined files, alone`
        : job.list
          ? `every file but the quarantined (${job.list.length})`
          : 'every file'
    console.log(`${job.id}: ${what} ${vars.join(' ')}`)
    for (const file of job.files ?? (job.quarantine ? job.list! : []))
      console.log(`  ${relative(ROOT, file)}`)
  }
  process.exit(0)
}

/**
 * The hash of a package build's inputs (BN-343), or undefined for a check row. The inputs are the
 * files git tracks or would track (`git ls-files -co --exclude-standard`, so generated folders such
 * as Angular's `ng-entries/` are left out) among:
 * - the package's `src/` and the files at its root but the `vitest*` configs (`package.json`, the
 *   build configs `tsdown.config.ts`, `tsconfig*.json`, `ng-package.json`, README, LICENSE);
 * - the `src/` and `package.json` of every workspace package it depends on (dependencies, peer and
 *   dev dependencies), transitively;
 * - what the build runs and extends: `scripts/ui/release/`, `tsconfig/ui-base.json`, `bun.lock`;
 * and the build's command.
 */
function buildHash(name: string): string | undefined {
  const { cwd, command, optIn, check } = BUILDS[name]
  if (optIn || check || !cwd.startsWith('packages/')) return undefined
  return buildInputHash(ROOT, cwd, command)
}

const BUILDS_FILE = resolve(WORK, 'builds.json')
/** The input hash of each package's last green build. */
function lastGreen(): Record<string, string> {
  try {
    return JSON.parse(readFileSync(BUILDS_FILE, 'utf8'))
  } catch {
    return {}
  }
}
function recordBuild(name: string, hash: string | undefined) {
  withMutex(() => {
    const next = lastGreen()
    if (hash) next[name] = hash
    else delete next[name]
    mkdirSync(WORK, { recursive: true })
    writeFileSync(BUILDS_FILE, `${JSON.stringify(next, null, 2)}\n`)
  })
}

function build(name: string): Promise<Outcome> {
  const { cwd, command, optIn, check, row } = BUILDS[name]
  const id = row ? `${name}/${row}` : optIn || check ? `${name}/check` : `${name}/build`
  const dir = resolve(WORK, `${name}_build`)
  const hash = buildHash(name)
  // Skipped when its inputs equal those of its last green build and its output is still there.
  if (hash && !cold && lastGreen()[name] === hash && existsSync(resolve(ROOT, cwd, 'dist'))) {
    process.stderr.write(`  ${id}: skipped (hash unchanged)\n`)
    return Promise.resolve({
      id,
      seconds: 0,
      passed: 1,
      failed: 0,
      skipped: 0,
      files: {},
      failedFiles: [],
      flaky: [],
      unhandled: 0,
      unhandledFiles: [],
      note: 'skipped (hash unchanged)',
    })
  }
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  const started = Date.now()
  return new Promise((done) => {
    const child = spawn(command[0], command.slice(1), {
      cwd: resolve(ROOT, cwd),
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let log = ''
    child.stdout.on('data', (d) => (log += d))
    child.stderr.on('data', (d) => (log += d))
    child.on('close', (code) => {
      writeFileSync(resolve(dir, 'output.log'), log)
      const seconds = Math.round((Date.now() - started) / 1000)
      process.stderr.write(`  ${id}: ${code === 0 ? 'passed' : 'failed'}, ${seconds}s\n`)
      // A failed build is not recorded (and forgets the last green one), so the next run builds.
      if (hash) recordBuild(name, code === 0 ? hash : undefined)
      done({
        id,
        seconds,
        passed: code === 0 ? 1 : 0,
        failed: code === 0 ? 0 : 1,
        skipped: 0,
        files: {},
        failedFiles: [],
        flaky: [],
        unhandled: 0,
        unhandledFiles: [],
        error:
          code === 0
            ? undefined
            : `${id.endsWith('/build') ? 'build' : 'check'} failed, see ${relative(ROOT, dir)}/output.log`,
      })
    })
  })
}

// The showcase's tsconfig extends the file `hamur typegen` writes, and Vitest reads it for every file of the app a test imports.
const SHOWCASE = resolve(ROOT, 'apps/ui-showcase')
if (jobsList.length && !existsSync(resolve(SHOWCASE, '.hamur/tsconfig.json'))) {
  const typegen = spawnSync(
    'bun',
    [resolve(ROOT, 'packages/hamur/bin/hamur.ts'), 'typegen', SHOWCASE],
    {
      encoding: 'utf8',
    },
  )
  if (typegen.status !== 0) {
    process.stderr.write(
      `hamur typegen failed in ${relative(ROOT, SHOWCASE)}\n${typegen.stdout}${typegen.stderr}`,
    )
    process.exit(1)
  }
}

const started = Date.now()
const startLoad = loadavg().map((n) => Math.round(n * 100) / 100)
const builds = Promise.all(
  Object.keys(BUILDS)
    .filter(
      (name) =>
        (!only || only.includes(name)) &&
        !noBuilds &&
        (!buildsOnly || (!BUILDS[name].check && !BUILDS[name].optIn)) &&
        (!BUILDS[name].optIn || flag(BUILDS[name].optIn!)) &&
        // A narrowed run builds the packages it touched; the quick checks always run.
        (!selection || selection.builds.has(name) || !!BUILDS[name].quick || !!BUILDS[name].optIn),
    )
    .map(build),
)
const report = (job: Job, outcome: Outcome) =>
  process.stderr.write(
    `  ${job.id}: ${outcome.passed} passed, ${outcome.failed} failed, ${outcome.skipped} skipped, ${outcome.seconds}s\n`,
  )
// `--reuse`: the processes whose saved result still holds take no slot and no time.
const hits = new Map<Job, Outcome>()
for (const job of jobsList) {
  const hit = reusable(job)
  if (hit) hits.set(job, hit)
}
const toRun = jobsList.filter((job) => !hits.has(job))
const runOutcomes = await pool(toRun, jobs, async (job) => {
  const outcome = await runJob(job)
  report(job, outcome)
  if (failFast && !stoppedBy && failing(job, outcome)) stopAll(job.id)
  else if (!stoppedBy && !failing(job, outcome)) saveResult(job, outcome)
  return outcome
})
// A job `--fail-fast` never started counts as stopped.
const outcomes = jobsList.map(
  (job) => hits.get(job) ?? runOutcomes[toRun.indexOf(job)] ?? { ...blank(job.id), error: STOPPED },
)
// The quarantine lane: after every other job, one at a time, with every browser slot.
for (const job of stoppedBy ? [] : quarantineJobs) {
  const lease = await acquire(SLOTS, { label: `test-all ${job.id}`, priority })
  try {
    const outcome = await runJob(job)
    report(job, outcome)
    outcomes.push(outcome)
  } finally {
    lease.release()
  }
}

// Shards of one suite add up to the suite.
const totals = new Map<string, Outcome>()
for (const outcome of [...outcomes, ...(await builds)]) {
  const id = outcome.id.replace(/#\w+$/, '')
  const total = totals.get(id)
  if (!total) totals.set(id, { ...outcome, id })
  else {
    for (const [file, counts] of Object.entries(outcome.files)) {
      const sum = (total.files[file] ??= { passed: 0, failed: 0, skipped: 0 })
      sum.passed += counts.passed
      sum.failed += counts.failed
      sum.skipped += counts.skipped
    }
    total.passed += outcome.passed
    total.failed += outcome.failed
    total.skipped += outcome.skipped
    total.seconds = Math.max(total.seconds, outcome.seconds)
    total.failedFiles.push(...outcome.failedFiles)
    total.unhandled += outcome.unhandled
    total.unhandledFiles.push(...outcome.unhandledFiles)
    total.flaky.push(...outcome.flaky)
    total.flakyFailures = { ...total.flakyFailures, ...outcome.flakyFailures }
    total.titles = { ...total.titles, ...outcome.titles }
    total.fileSeconds = (total.fileSeconds ?? 0) + (outcome.fileSeconds ?? 0)
    total.error ??= outcome.error
  }
}

/** A check row's baseline (BN-345) also has its outcome and seconds. */
interface BaselineRow extends Counts {
  outcome?: 'passed' | 'failed'
  seconds?: number
}
const baseline: Record<string, BaselineRow> = existsSync(BASELINE_FILE)
  ? JSON.parse(readFileSync(BASELINE_FILE, 'utf8'))
  : {}
/** The check rows (`docs/check`, `logic-budget/check`, `ui/registry`, `size/check`). */
const checkRows = new Set(
  Object.entries(BUILDS)
    .filter(([, b]) => b.check || b.optIn || b.row)
    .map(([name, b]) => (b.row ? `${name}/${b.row}` : `${name}/check`)),
)
const lines = [
  '| Suite | Passed | Failed | Skipped | Flaky | Seconds | Against baseline |',
  '| --- | --- | --- | --- | --- | --- | --- |',
]
let bad = false
/** What set `bad`, one line each (BN-666), so `verify.ts`'s summary names the cause of exit 1. */
const exitReasons: string[] = []
/** Suites a narrowed run ran in part: their rows compare per component (`countByComponent`). */
const partial = new Set(
  jobsList.filter((job) => job.files).map((job) => `${job.suite.name}/${job.env}`),
)
for (const t of [...totals.values()].toSorted((a, b) => a.id.localeCompare(b.id))) {
  const base = baseline[t.id]
  const change = partial.has(t.id)
    ? 'in part, per component below'
    : !base
      ? 'new'
      : base.passed === t.passed && base.failed === t.failed && base.skipped === t.skipped
        ? 'same'
        : `passed ${t.passed - base.passed >= 0 ? '+' : ''}${t.passed - base.passed}, failed ${t.failed - base.failed >= 0 ? '+' : ''}${t.failed - base.failed}, skipped ${t.skipped - base.skipped >= 0 ? '+' : ''}${t.skipped - base.skipped}`
  const gaps = SUITES.find((suite) => t.id.startsWith(`${suite.name}/`))?.gaps
  // A file that fails to load counts no failed test, so a file still failing on its rerun counts.
  const worse = gaps ? !!base && t.failed > base.failed : t.failed > 0 || t.failedFiles.length > 0
  bad ||= worse || !!t.error || t.unhandled > 0
  if (worse)
    exitReasons.push(
      `${t.id}: ${t.failed} failed tests${t.failedFiles.length ? `, ${t.failedFiles.length} failed files` : ''}`,
    )
  if (t.error) exitReasons.push(`${t.id}: ${t.error}`)
  if (t.unhandled > 0) exitReasons.push(`${t.id}: ${t.unhandled} unhandled error(s)`)
  lines.push(
    `| ${t.id} | ${t.passed} | ${t.failed} | ${t.skipped} | ${t.flaky.length} | ${t.seconds} | ${t.error ?? (t.unhandled ? `${t.unhandled} unhandled error(s)` : t.note ? `${change}, ${t.note}` : change)} |`,
  )
}
console.log(lines.join('\n'))
for (const t of totals.values()) {
  if (!SUITES.find((suite) => t.id.startsWith(`${suite.name}/`))?.gaps)
    for (const file of t.failedFiles) console.log(`FAILED ${t.id}: ${file}`)
  if (t.unhandled)
    console.log(
      `UNHANDLED ${t.id}: ${t.unhandled} error(s) in ${t.unhandledFiles.join(', ') || 'unknown files'}, see ${relative(ROOT, resolve(WORK, t.id.replace(/\W+/g, '_')))}*/output.log`,
    )
  for (const file of t.flaky) console.log(`flaky ${t.id}: ${file} (failed, then passed alone)`)
  // A check row that fails names its baseline.
  if (checkRows.has(t.id) && t.failed) {
    const base = baseline[t.id]
    console.log(
      `FAILED ${t.id}: failed after ${t.seconds}s; ${base ? `the baseline has it ${base.outcome ?? (base.failed ? 'failed' : 'passed')}${base.seconds === undefined ? '' : ` in ${base.seconds}s`}` : 'no baseline row'} (${t.error})`,
    )
  }
}
if (stoppedBy) {
  const stopped = [...totals.values()].filter((t) => t.error === STOPPED).length
  console.log(
    `FAIL FAST: ${stoppedBy} failed; ${stopped} suites stopped or not started, the per-component gate left out`,
  )
  bad = true
  exitReasons.push(`--fail-fast stopped the run after ${stoppedBy} failed`)
} else if (!buildsOnly) {
  const fewer = countByComponent()
  if (fewer) exitReasons.push('a component has fewer passed tests than its row (FEWER lines)')
  bad = fewer || bad
  // A run cut short or with no test does not count in the flaky ledger's last-10-runs window.
  writeLedger()
}
if (bad) for (const reason of exitReasons) console.log(`EXIT 1: ${reason}`)
console.log(`\nreused: ${reused} of ${jobsList.length} processes${reuse ? '' : ' (no --reuse)'}`)
console.log(
  `${jobsList.length + quarantineJobs.length} processes, ${jobs} at a time, ${maxWorkers} workers each, at most ${SLOTS} in a browser, ${Math.round((Date.now() - started) / 1000)}s, ${Math.round(outcomes.reduce((sum, o) => sum + (o.fileSeconds ?? 0), 0))} file-seconds`,
)

if (flag('save-baseline')) {
  if (narrowed || buildsOnly || noBuilds) {
    console.log(
      'Not saving the baseline: a narrowed run, or one with --no-builds or --builds-only, does not run every row.',
    )
  } else if (bad) {
    console.log('Not saving the baseline: the run has failures.')
    // The manifest still holds: a file that failed in either env is `mixed` (it runs in both).
    writeManifest()
  } else {
    const next = { ...baseline }
    for (const t of totals.values())
      next[t.id] = {
        passed: t.passed,
        failed: t.failed,
        skipped: t.skipped,
        ...(checkRows.has(t.id)
          ? { outcome: t.failed ? ('failed' as const) : ('passed' as const), seconds: t.seconds }
          : {}),
      }
    writeFileSync(BASELINE_FILE, `${JSON.stringify(next, null, 2)}\n`)
    console.log(`Baseline saved: ${relative(ROOT, BASELINE_FILE)}`)
    writeManifest()
  }
}
process.exitCode = bad ? 1 : 0

/**
 * The component a test file belongs to: upstream's folder when the path has one, else the file
 * name's first part (`dialog`, `DialogRoot`, `selectTrigger`) matched against the ids and the
 * component names, the longest that ends on a word boundary.
 */
function componentOf(file: string, components: { id: string; component: string }[]) {
  const ids = new Set(components.map((c) => c.id))
  const folder = file.match(/(?:^|\/)tests\/ui-upstream\/react\/src\/([^/]+)\//)?.[1]
  if (folder) return ids.has(folder) ? folder : '_other'
  const name = file.split('/').pop()!.split('.')[0]
  let best: { id: string; length: number } | undefined
  for (const { id, component } of components) {
    for (const key of [id, component]) {
      const next = name[key.length]
      const fits =
        name.toLowerCase().startsWith(key.toLowerCase()) &&
        (next === undefined || (key === id ? next === '-' : /[A-Z]/.test(next)))
      if (fits && key.length > (best?.length ?? 0)) best = { id, length: key.length }
    }
  }
  return best?.id ?? '_other'
}

/** Writes `scripts/ui/reports/tests-by-component.json`; true when a suite's components miss its row. */
function countByComponent() {
  if (!existsSync(COMPONENTS_FILE)) {
    console.log(`No ${relative(ROOT, COMPONENTS_FILE)}: run bun scripts/ui/docs/gen.ts first.`)
    return true
  }
  const components: { id: string; component: string }[] = JSON.parse(
    readFileSync(COMPONENTS_FILE, 'utf8'),
  ).components
  const previous: Record<string, Record<string, Counts>> = existsSync(BY_COMPONENT_FILE)
    ? JSON.parse(readFileSync(BY_COMPONENT_FILE, 'utf8')).components
    : {}
  // Test suites only: a build row has no test files.
  const suiteIds = new Set(jobsList.map((job) => `${job.suite.name}/${job.env}`))
  const ran = [...totals.values()].filter((t) => suiteIds.has(t.id))
  const rows: Record<string, Record<string, Counts>> = {}
  for (const [id, suites] of Object.entries(previous))
    for (const [suite, counts] of Object.entries(suites))
      if (!ran.some((t) => t.id === suite)) (rows[id] ??= {})[suite] = counts
  let mismatch = false
  for (const t of ran) {
    const sum = { passed: 0, failed: 0, skipped: 0 }
    for (const [file, counts] of Object.entries(t.files)) {
      if (counts.passed + counts.failed + counts.skipped === 0) continue
      const row = ((rows[componentOf(file, components)] ??= {})[t.id] ??= {
        passed: 0,
        failed: 0,
        skipped: 0,
      })
      for (const key of ['passed', 'failed', 'skipped'] as const) {
        row[key] += counts[key]
        sum[key] += counts[key]
      }
    }
    if (sum.passed !== t.passed || sum.failed !== t.failed || sum.skipped !== t.skipped) {
      mismatch = true
      console.log(
        `COUNT ${t.id}: components add up to ${sum.passed} passed, ${sum.failed} failed, ${sum.skipped} skipped; the suite counts ${t.passed}, ${t.failed}, ${t.skipped}`,
      )
    }
  }
  if (mismatch) {
    console.log(`Not writing ${relative(ROOT, BY_COMPONENT_FILE)}: its counts would not add up.`)
    return true
  }
  if (narrowed) return compareByComponent(ran, components, previous)
  if (process.env.GITHUB_ACTIONS) {
    // `scripts/ui/docs/tests-from-verify.ts` reads these lines from the job log.
    for (const t of ran) {
      const byId: Record<string, [number, number, number]> = {}
      for (const [id, suites] of Object.entries(rows)) {
        const c = suites[t.id]
        if (c) byId[id] = [c.passed, c.failed, c.skipped]
      }
      console.log(`BY_COMPONENT ${t.id} ${JSON.stringify(byId)}`)
    }
  }
  const sorted = (record: Record<string, Counts>) =>
    Object.fromEntries(Object.entries(record).toSorted(([a], [b]) => a.localeCompare(b)))
  const out = Object.fromEntries(
    [...components.map((c) => c.id), '_other'].map((id) => [id, sorted(rows[id] ?? {})]),
  )
  writeFileSync(
    BY_COMPONENT_FILE,
    `${JSON.stringify({ generatedBy: 'bun scripts/ui/test-all.ts', components: out }, null, 2)}\n`,
  )
  console.log(`Per component: ${relative(ROOT, BY_COMPONENT_FILE)}`)
  return false
}

/**
 * A narrowed run's gate: each component it ran, in each suite it ran (or left out: no file there),
 * against that component's row in `scripts/ui/reports/tests-by-component.json`. Fewer passing tests than the
 * row fails the run (a test lost, or a file the selection missed); a component or suite with no
 * row is listed without a gate. True when the run fails.
 */
function compareByComponent(
  ran: Outcome[],
  components: { id: string; component: string }[],
  previous: Record<string, Record<string, Counts>>,
) {
  const suiteIds = envs.flatMap((env) =>
    SUITES.filter(
      (suite) => (!only || only.includes(suite.name)) && (!suite.envs || suite.envs.includes(env)),
    ).map((suite) => `${suite.name}/${env}`),
  )
  const table = [
    '| Component | Suite | Passed | Failed | Skipped | Row in tests-by-component.json | Gate |',
    '| --- | --- | --- | --- | --- | --- | --- |',
  ]
  let fewer = false
  for (const suite of suiteIds) {
    const outcome = ran.find((t) => t.id === suite)
    const counts: Record<string, Counts> = {}
    for (const [file, c] of Object.entries(outcome?.files ?? {})) {
      const row = (counts[componentOf(file, components)] ??= { passed: 0, failed: 0, skipped: 0 })
      row.passed += c.passed
      row.failed += c.failed
      row.skipped += c.skipped
    }
    // A suite run in full gates every component; one run in part, the selected components.
    const gated = new Set(
      partial.has(suite) || !outcome
        ? [...selection!.components, ...(selection!.suiteComponents.get(suite.split('/')[0]) ?? [])]
        : [...Object.keys(previous), ...Object.keys(counts)].filter((id) => id !== '_other'),
    )
    // oxlint-disable-next-line unicorn/no-array-sort
    for (const id of [...new Set([...gated, ...Object.keys(counts)])].sort()) {
      const now = counts[id] ?? { passed: 0, failed: 0, skipped: 0 }
      const [name, env] = suite.split('/')
      // `--env-dedupe`: the row without the passed tests of the files this env left out (BN-350).
      const off = (leftOut.get(suite) ?? [])
        .filter((file) => componentOf(file, components) === id)
        .reduce(
          (sum, file) => sum + (envManifest[name]?.[file]?.[env as 'jsdom' | 'chromium'] ?? 0),
          0,
        )
      const full = previous[id]?.[suite]
      const row = full && off ? { ...full, passed: full.passed - off } : full
      if (!row && now.passed + now.failed + now.skipped === 0) continue
      let gate = off ? `${off} passed left out by --env-dedupe; ` : ''
      if (gated.has(id) && row) {
        const lost = now.passed < row.passed
        fewer ||= lost
        // One line per fall or rise, naming component, suite and env, for `verify.ts`'s summary.
        if (now.passed !== row.passed)
          console.log(
            `${lost ? 'FEWER' : 'MORE'} ${id} in ${name} (${env}): ${now.passed} passed, the row has ${row.passed}`,
          )
        gate += lost
          ? `FEWER: ${row.passed - now.passed} fewer passed`
          : now.passed === row.passed && now.skipped === row.skipped
            ? 'same'
            : `passed +${now.passed - row.passed}, skipped ${now.skipped - row.skipped >= 0 ? '+' : ''}${now.skipped - row.skipped}`
      } else if (gated.has(id)) gate += 'no row'
      else gate += 'no gate'
      table.push(
        `| ${id} | ${suite} | ${now.passed} | ${now.failed} | ${now.skipped} | ${row ? `${row.passed}/${row.failed}/${row.skipped}` : '-'} | ${gate} |`,
      )
    }
  }
  console.log(`\nPer component (not written to ${relative(ROOT, BY_COMPONENT_FILE)}):`)
  console.log(table.join('\n'))
  return fewer
}

/**
 * `scripts/ui/reports/flaky.json` (BN-344, gitignored): every run appends itself (date, commit, the load
 * average at its start, the suites it ran) and each file that failed and then passed alone, with
 * suite, environment, file, date, commit and load. A file flaky in 3 of the last 10 runs of its
 * suite and environment is printed as a quarantine candidate.
 */
function writeLedger() {
  const FLAKY_FILE = resolve(ROOT, 'scripts/ui/reports/flaky.json')
  interface Ledger {
    runs: { id: string; date: string; commit: string; load: number[]; suites: string[] }[]
    flaky: {
      run: string
      suite: string
      env: string
      file: string
      date: string
      commit: string
      load: number[]
      failures?: Failure[]
    }[]
  }
  let ledger: Ledger = { runs: [], flaky: [] }
  try {
    if (existsSync(FLAKY_FILE)) ledger = JSON.parse(readFileSync(FLAKY_FILE, 'utf8'))
  } catch {}
  const date = new Date(started).toISOString()
  const run = `${date}-${process.pid}`
  const commit =
    spawnSync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: ROOT,
      encoding: 'utf8',
    }).stdout.trim() || 'unknown'
  const suites = [
    ...new Set([...jobsList, ...quarantineJobs].map((job) => `${job.suite.name}/${job.env}`)),
  ]
  ledger.runs.push({ id: run, date, commit, load: startLoad, suites })
  for (const t of totals.values()) {
    const [suite, env] = t.id.split('/')
    for (const file of t.flaky)
      ledger.flaky.push({
        run,
        suite,
        env,
        file,
        date,
        commit,
        load: startLoad,
        failures: t.flakyFailures?.[file],
      })
  }
  // The newest 500 runs, and the flakes of those runs.
  ledger.runs = ledger.runs.slice(-500)
  const kept = new Set(ledger.runs.map((r) => r.id))
  ledger.flaky = ledger.flaky.filter((f) => kept.has(f.run))
  writeFileSync(FLAKY_FILE, `${JSON.stringify(ledger, null, 2)}\n`)
  const candidates = new Map<string, number>()
  for (const f of ledger.flaky) {
    const key = `${f.suite}/${f.env}`
    const last = new Set(
      ledger.runs
        .filter((r) => r.suites.includes(key))
        .slice(-10)
        .map((r) => r.id),
    )
    if (!last.has(f.run)) continue
    const id = `${key}|${f.file}`
    candidates.set(id, (candidates.get(id) ?? 0) + 1)
  }
  for (const [id, count] of candidates) {
    const [key, file] = id.split('|')
    const [suite, env] = key.split('/')
    // A file deleted since is no candidate.
    const path = resolve(ROOT, file)
    if (count < 3 || !existsSync(path) || quarantinedIn(suite, env).includes(path)) continue
    console.log(
      `QUARANTINE CANDIDATE ${key}: ${file} was flaky in ${count} of the last 10 runs of ${key} (${relative(ROOT, FLAKY_FILE)}); add it to ${relative(ROOT, QUARANTINE_FILE)} with an issue.`,
    )
  }
}

/** True when each name in `a` occurs in `b` at least as often (multisets, BN-362). */
function subset(a: string[], b: string[]) {
  const left = new Map<string, number>()
  for (const t of b) left.set(t, (left.get(t) ?? 0) + 1)
  return a.every((t) => {
    const n = left.get(t) ?? 0
    left.set(t, n - 1)
    return n > 0
  })
}

/** Writes `scripts/ui/reports/test-env-manifest.json` from a full run's passed titles (BN-350). */
function writeManifest() {
  if (!envs.includes('jsdom') || !envs.includes('chromium')) {
    console.log(`Not writing ${relative(ROOT, MANIFEST_FILE)}: the run did not cover both envs.`)
    return
  }
  const suites: Record<string, Record<string, ManifestEntry>> = {}
  for (const suite of MANIFEST_SUITES) {
    const jt = totals.get(`${suite}/jsdom`)
    const ct = totals.get(`${suite}/chromium`)
    const j = jt?.titles
    const c = ct?.titles
    const failed = new Set([...(jt?.failedFiles ?? []), ...(ct?.failedFiles ?? [])])
    if (!j || !c) continue
    const out: Record<string, ManifestEntry> = {}
    // oxlint-disable-next-line unicorn/no-array-sort -- a new array; `toSorted` is not in ES2021
    for (const file of [...new Set([...Object.keys(j), ...Object.keys(c)])].sort()) {
      const inJ = j[file] ?? []
      const inC = c[file] ?? []
      const both = file in j && file in c && !failed.has(file)
      out[file] = {
        class: !both
          ? 'mixed'
          : subset(inJ, inC) && subset(inC, inJ)
            ? 'same'
            : subset(inJ, inC)
              ? 'jsdom-subset'
              : 'mixed',
        jsdom: inJ.length,
        chromium: inC.length,
      }
    }
    suites[suite] = out
  }
  const head = spawnSync('git', ['rev-parse', '--short', 'HEAD'], {
    cwd: ROOT,
    encoding: 'utf8',
  }).stdout.trim()
  writeFileSync(
    MANIFEST_FILE,
    `${JSON.stringify({ generatedBy: 'bun scripts/ui/test-all.ts --save-baseline', commit: head, suites }, null, 2)}\n`,
  )
  const counts = { same: 0, 'jsdom-subset': 0, mixed: 0 }
  for (const files of Object.values(suites))
    for (const entry of Object.values(files)) counts[entry.class]++
  console.log(
    `Env manifest saved: ${relative(ROOT, MANIFEST_FILE)} (${counts.same} same, ${counts['jsdom-subset']} jsdom-subset, ${counts.mixed} mixed)`,
  )
}
