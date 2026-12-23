/**
 * A `/ui` preview: an example of `lib/ui-examples.ts` live on a stage, and its file. React renders
 * it in the page's own tree; Vue, Svelte, Angular and Solid mount as islands, in the browser only,
 * since the preview follows the framework the reader chose. An example imports the styled layer as
 * an app does; its code shows with the app's own aliases (`shownExample`).
 */
import { Collapsible } from '@hamur/ui-react/collapsible'
import { Tabs } from '@hamur/ui-react/tabs'
import { useHydrated } from '@hamur/adapter-react'
import {
  Suspense,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import { frameworks, type FrameworkInfo } from '../../../ui-showcase/src/shared'
import type { KeyRow } from '../lib/keys'
import { byBoardOrder } from '../lib/live'
import { runtimeVersion } from '../lib/runtimes'
import { hasUiExample, readUiExample, uiExampleOf } from '../lib/ui-examples'
import { Code } from './Code'
import { Keyboard } from './Keyboard'
import { CodeBlock, CopyButton } from './parts'
import '../lib/component-page.css'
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

/** Tells the stage when React has committed the example. */
function Committed({ onCommit, children }: { onCommit: () => void; children: ReactNode }) {
  useEffect(onCommit, [onCommit])
  return children
}

/**
 * The example alone, live: React's in the page's tree, any other library as an island. For a
 * page that shows several at once; `onMounted` runs once it is on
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

/** The example on its stage, and what renders it. */
function Stage({
  fw,
  id,
  label,
  className,
  ref,
}: {
  fw: FrameworkInfo
  id: string
  label: string
  className: string
  ref?: RefObject<HTMLDivElement | null>
}) {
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
  return (
    <div
      ref={ref}
      className={`cp-stage ${className} ui-surface`}
      role="group"
      aria-label={`${label} in ${fw.label}`}
      data-ui-stage=""
    >
      {hasUiExample(fw.id, id) ? (
        <>
          <UiMount fw={fw} id={id} onMounted={mounted} />
          <div className="cp-status">
            <p role="status" className="u-rendered">
              Rendered by{' '}
              <b>
                {fw.label} {runtimeVersion[fw.id]}
              </b>
              {measured?.key === key && ` · mounted in ${measured.ms} ms`}
            </p>
          </div>
        </>
      ) : (
        <p className="cp-stage-note" data-ui-missing="">
          No {fw.label} preview of {label} yet. Its {fw.label} files are below.
        </p>
      )}
    </div>
  )
}

/** The first preview of a component's page, on the wall, with the keys its docs list. */
export function UiPreview({
  fw,
  id,
  label,
  keys,
  ids,
}: {
  fw: FrameworkInfo
  id: string
  label: string
  keys: KeyRow[]
  /** The headless components on the stage, by their docs id. */
  ids: string[]
}) {
  const stage = useRef<HTMLDivElement>(null)
  return (
    <section
      id="preview"
      className="cp-preview"
      aria-label={`${label} preview`}
      data-ui-main=""
      data-ui-example={id}
    >
      <Stage ref={stage} fw={fw} id={id} label={label} className="cp-stage-main" />
      {hasUiExample(fw.id, id) && <Keyboard stage={stage} rows={keys} ids={ids} label={label} />}
    </section>
  )
}

/** The first preview's code, under the framework tabs. */
export function UiPreviewCode({
  fw,
  id,
  onFramework,
}: {
  fw: FrameworkInfo
  id: string
  onFramework: (id: string) => void
}) {
  const code = useUiSource(fw, id)
  return (
    <Tabs.Root value={fw.id} onValueChange={(v) => v !== fw.id && onFramework(String(v))}>
      <Tabs.Panel value={fw.id} className="ui-preview-code">
        <CodeBlock
          code={code}
          lang={fw.lang}
          name={`${id}.${fw.ext}`}
          tabs={
            <Tabs.List className="u-tabs" aria-label="Framework">
              {byBoardOrder(frameworks).map((f) => (
                <Tabs.Tab key={f.id} value={f.id} className="u-tab" data-framework={f.id}>
                  {f.label}
                </Tabs.Tab>
              ))}
            </Tabs.List>
          }
        />
      </Tabs.Panel>
    </Tabs.Root>
  )
}

/** An example of a page, with its code clamped to Show code. */
export function UiExample({ fw, id, label }: { fw: FrameworkInfo; id: string; label: string }) {
  const code = useUiSource(fw, id)
  const codeId = useId()
  const [expanded, setExpanded] = useState(false)
  const fileName = `${id}.${fw.ext}`
  return (
    <section className="cp-example" aria-label={`${label} preview`} data-ui-example={id}>
      <Stage fw={fw} id={id} label={label} className="cp-stage-example" />
      {hasUiExample(fw.id, id) && (
        <div className="cp-example-code">
          <div className="u-codebar">
            <span className="u-codename">{fileName}</span>
            <CopyButton text={code} said={`${fileName} copied`} />
          </div>
          {/* The code shows clamped while closed, so there is no Panel: the trigger controls it. */}
          <Collapsible.Root open={expanded} onOpenChange={setExpanded}>
            <div className="cp-clamp" data-expanded={expanded || undefined}>
              <Code code={code} lang={fw.lang} id={codeId} />
              {!expanded && <div aria-hidden="true" className="cp-fade" />}
            </div>
            <div className="cp-clamp-foot">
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
