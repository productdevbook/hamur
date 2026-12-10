/**
 * A `/ui` preview (Preview/Code): an example of `lib/ui-examples.ts` live on the stage, its file
 * under Code. React renders it in the page's own tree; Vue, Svelte, Angular and Solid mount as
 * islands, in the browser only, since the preview follows the framework the reader chose. An
 * example imports the styled layer as an app does; the Code tab shows it with the app's own aliases
 * (`shownExample`).
 */
import { Button } from '@hamur/ui-react/button'
import { Collapsible } from '@hamur/ui-react/collapsible'
import { Tabs } from '@hamur/ui-react/tabs'
import { Suspense, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { frameworks, type FrameworkInfo } from '../../../ui-showcase/src/site'
import { byBoardOrder } from '../lib/live'
import { runtimeVersion } from '../lib/runtimes'
import { hasUiExample, readUiExample, uiExampleOf } from '../lib/ui-examples'
import { Code, useCopyText } from './LivePreview'
import '../lib/ui-tailwind.css'

/** The example's file, as the Code tab shows it (and the page's Markdown has it). */
export function useUiSource(fw: FrameworkInfo, id: string) {
  const [code, setCode] = useState('')
  useEffect(() => {
    let live = true
    setCode('')
    void readUiExample(fw.id, id).then((text) => live && setCode(text))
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

/** Tells the stage when React has committed the example. */
function Committed({ onCommit, children }: { onCommit: () => void; children: ReactNode }) {
  useEffect(onCommit, [onCommit])
  return children
}

/**
 * The example alone, live: React's in the page's tree, any other library as an island. For a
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
  const Example = uiExampleOf(fw.id, id)
  const host = useRef<HTMLDivElement>(null)
  const done = useRef(onMounted)
  done.current = onMounted
  const mounted = useMemo(() => () => done.current?.(), [])
  // An island is on the page when its element holds the library's output.
  useEffect(() => {
    const element = host.current
    if (!element || !hydrated || !Example || fw.id === 'react') return
    const ready = () => element.querySelector('hamur-island')?.firstElementChild
    if (ready()) return mounted()
    const observer = new MutationObserver(() => {
      if (!ready()) return
      observer.disconnect()
      mounted()
    })
    observer.observe(element, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [Example, fw.id, hydrated, mounted])
  return (
    <div ref={host} className="cp-mount">
      {hydrated && Example && (
        <Suspense fallback={null}>
          {fw.id === 'react' ? (
            <Committed onCommit={mounted}>
              <Example />
            </Committed>
          ) : (
            <Example />
          )}
        </Suspense>
      )}
    </div>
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
  const exists = hasUiExample(fw.id, id)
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
