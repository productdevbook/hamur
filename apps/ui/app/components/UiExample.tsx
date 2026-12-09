/**
 * A `/ui` preview (10 · Docs: Preview/Code): an example of `app/ui-examples/<framework>/` live on
 * the stage, its file under Code. React renders it in the page's own tree; Vue, Svelte, Angular
 * and Solid mount as islands with the showcase's mount code, as the component pages do. An example
 * imports the styled layer as an app does (`@/components/ui/button`), which the site resolves to
 * `packages/ui/<framework>/` (`lib/ui-vite.ts`).
 */
import { Button } from '@hamur/ui-react/button'
import { Collapsible } from '@hamur/ui-react/collapsible'
import { Tabs } from '@hamur/ui-react/tabs'
import {
  Suspense,
  lazy,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react'
import { frameworks, type FrameworkInfo } from '../../../ui-showcase/src/site'
import { byBoardOrder } from '../lib/live'
import { runtimeVersion } from '../lib/runtimes'
import { reloadIfStale } from '../lib/stale'
import { Code, useCopyText } from './LivePreview'
import '../lib/ui-tailwind.css'

type Load = () => Promise<any>

const modules: Record<string, Record<string, Load>> = {
  react: import.meta.glob('../ui-examples/react/*.tsx'),
  vue: import.meta.glob('../ui-examples/vue/*.vue'),
  svelte: import.meta.glob('../ui-examples/svelte/*.svelte'),
  angular: import.meta.glob('../ui-examples/angular/*.ts'),
  solid: import.meta.glob('../ui-examples/solid/*.tsx'),
}
const sources = {
  react: import.meta.glob<string>('../ui-examples/react/*.tsx', {
    query: '?raw',
    import: 'default',
  }),
  vue: import.meta.glob<string>('../ui-examples/vue/*.vue', { query: '?raw', import: 'default' }),
  svelte: import.meta.glob<string>('../ui-examples/svelte/*.svelte', {
    query: '?raw',
    import: 'default',
  }),
  angular: import.meta.glob<string>('../ui-examples/angular/*.ts', {
    query: '?raw',
    import: 'default',
  }),
  solid: import.meta.glob<string>('../ui-examples/solid/*.tsx', {
    query: '?raw',
    import: 'default',
  }),
} as Record<string, Record<string, () => Promise<string>>>

const pathOf = (fw: FrameworkInfo, id: string) => `../ui-examples/${fw.id}/${id}.${fw.ext}`

/** Whether the example exists in the framework. */
export const hasUiExample = (fw: FrameworkInfo, id: string) => pathOf(fw, id) in modules[fw.id]

/** The example's file, as the Code tab shows it (and the page's Markdown has it). */
export function useUiSource(fw: FrameworkInfo, id: string) {
  const [code, setCode] = useState('')
  useEffect(() => {
    let live = true
    setCode('')
    const read = sources[fw.id][pathOf(fw, id)]
    if (read) void read().then((text) => live && setCode(text))
    return () => {
      live = false
    }
  }, [fw, id])
  return code
}

/** After hydration: the prerendered HTML has no preview (it depends on the reader's framework). */
function useHydrated() {
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => setHydrated(true), [])
  return hydrated
}

const lazyReact = new Map<string, ComponentType>()
function reactExample(path: string) {
  let component = lazyReact.get(path)
  if (!component) {
    component = lazy(() => modules.react[path]())
    lazyReact.set(path, component)
  }
  return component
}

/** Tells the stage when React has committed the example. */
function Committed({ onCommit, children }: { onCommit: () => void; children: ReactNode }) {
  useEffect(onCommit, [onCommit])
  return children
}

/** An island: the example mounted into `host` by the framework's own mount code. */
function useIsland(fw: FrameworkInfo, id: string, enabled: boolean, onMounted: () => void) {
  const host = useRef<HTMLDivElement>(null)
  const done = useRef(onMounted)
  done.current = onMounted
  useEffect(() => {
    const element = host.current
    const load = modules[fw.id][pathOf(fw, id)]
    if (!element || !enabled || fw.id === 'react' || !load) return
    let live = true
    let cleanup: (() => void) | undefined
    void (async () => {
      // Angular's examples are compiled just in time: the compiler loads before their decorators.
      if (fw.id === 'angular') await import('@angular/compiler')
      const mod = await load()
      const { mounters } = await import('../../../ui-showcase/src/mount')
      if (!live) return
      const target = document.createElement('div')
      element.replaceChildren(target)
      const stop = await mounters[fw.id](target, fw.id === 'angular' ? mod.Example : mod.default)
      if (live) {
        cleanup = stop
        done.current()
      } else stop()
    })().catch((error) => reloadIfStale(error) || console.error(error))
    return () => {
      live = false
      const stop = cleanup
      if (stop) setTimeout(stop, 0)
      element.replaceChildren()
    }
  }, [fw, id, enabled])
  return host
}

/**
 * The example alone, live: React's in the page's tree, any other framework as an island. For a
 * page that shows several at once (the `/ui` landing's preview); `onMounted` runs once it is on
 * the page.
 */
export function UiMount({
  fw,
  id,
  onMounted,
}: {
  fw: FrameworkInfo
  id: string
  onMounted?: () => void
}) {
  const hydrated = useHydrated()
  const exists = hasUiExample(fw, id)
  const done = useRef(onMounted)
  done.current = onMounted
  const mounted = useMemo(() => () => done.current?.(), [])
  const host = useIsland(fw, id, hydrated && exists, mounted)
  const Example = fw.id === 'react' && exists ? reactExample(pathOf(fw, id)) : null
  return Example && hydrated ? (
    <div className="cp-mount">
      <Suspense fallback={null}>
        <Committed onCommit={mounted}>
          <Example />
        </Committed>
      </Suspense>
    </div>
  ) : (
    <div ref={host} className="cp-mount" />
  )
}

export function UiExample({
  fw,
  id,
  label,
  main = false,
  onFramework,
}: {
  fw: FrameworkInfo
  /** The file name without extension: `button`, `button-variants`. */
  id: string
  label: string
  /** The page's first preview (taller stage). */
  main?: boolean
  /** Shows the framework tabs above the stage, as the docs pages' previews do. */
  onFramework?: (id: string) => void
}) {
  const exists = hasUiExample(fw, id)
  const code = useUiSource(fw, id)
  // A new framework or example measures again, from the render that starts loading it (in
  // render, not an effect: the example's own effects run before this component's).
  const key = `${fw.id}/${id}`
  const timing = useRef({ key: '', start: 0 })
  if (timing.current.key !== key) timing.current = { key, start: performance.now() }
  const [measured, setMeasured] = useState<{ key: string; ms: number } | null>(null)
  const mounted = useMemo(
    () => () =>
      setMeasured({
        key: timing.current.key,
        ms: Math.round(performance.now() - timing.current.start),
      }),
    [],
  )
  const ms = measured?.key === key ? measured.ms : null

  const copy = useCopyText()
  const codeId = useId()
  const [expanded, setExpanded] = useState(false)
  const fileName = `${id}.${fw.ext}`

  const stage = exists ? (
    <>
      <UiMount fw={fw} id={id} onMounted={mounted} />
      <p role="status" className="u-row u-rendered">
        <span aria-hidden="true" className="ds-live" />
        <span>
          Rendered by{' '}
          <b>
            {fw.label} {runtimeVersion[fw.id]}
          </b>
          {ms != null && ` · mounted in ${ms} ms`}
        </span>
      </p>
    </>
  ) : (
    <p className="cp-stage-note" data-ui-missing="">
      No {fw.label} preview of {label} yet. Installation below has the {fw.label} files.
    </p>
  )

  // The code bar as the docs pages have it: the file, Copy, and the code clamped to Show code.
  const codeHead = (
    <div className="u-row cp-codehead">
      <span className="cp-filetab" data-current="">
        {fileName}
      </span>
      <span className="ds-grow" />
      <Button
        className="u-btn"
        data-variant="ghost"
        onClick={() => void copy(code, `${fileName} copied`)}
      >
        Copy
      </Button>
    </div>
  )

  // The same parts as the docs pages' preview (`LivePreview`) and examples (`ExampleBlock`).
  return (
    <section
      className={`u-card ui-example ${main ? 'cp-preview' : 'cp-example'}`}
      aria-label={`${label} preview`}
      data-ui-example={id}
      data-ui-main={main || undefined}
      data-fw={fw.id}
    >
      {main && onFramework ? (
        <Tabs.Root value={fw.id} onValueChange={(v) => v !== fw.id && onFramework(String(v))}>
          <Tabs.List className="u-tabs" aria-label="Preview framework">
            {byBoardOrder(frameworks).map((f) => (
              <Tabs.Tab key={f.id} value={f.id} className="u-row u-tab" data-framework={f.id}>
                <span className="ds-dot" style={{ background: f.color }} aria-hidden="true" />
                {f.label}
              </Tabs.Tab>
            ))}
            <Tabs.Indicator className="u-tabs-indicator" />
          </Tabs.List>
          <Tabs.Panel
            value={fw.id}
            className="u-stage cp-stage cp-stage-main ui-surface"
            data-stage-size="main"
            aria-label={`${label} in ${fw.label}`}
            data-ui-stage=""
          >
            {stage}
          </Tabs.Panel>
        </Tabs.Root>
      ) : (
        <div
          className="u-stage cp-stage cp-stage-example ui-surface"
          data-stage-size={main ? 'main' : undefined}
          aria-label={`${label} in ${fw.label}`}
          data-ui-stage=""
        >
          {stage}
        </div>
      )}
      {exists && (
        <div className="cp-codebar">
          {codeHead}
          {/* Clamped with Show code, as Base UI's docs show a demo's code. */}
          <Collapsible.Root open={expanded} onOpenChange={setExpanded}>
            <div className="cp-clamp" data-expanded={expanded || undefined}>
              <Code code={code} lang={fw.lang} id={codeId} />
              {!expanded && <div aria-hidden="true" className="cp-fade" />}
            </div>
            <div className="u-row cp-clamp-foot">
              <Collapsible.Trigger className="u-btn" data-variant="ghost" aria-controls={codeId}>
                {expanded ? 'Hide code' : 'Show code'}
              </Collapsible.Trigger>
            </div>
          </Collapsible.Root>
        </div>
      )}
    </section>
  )
}
