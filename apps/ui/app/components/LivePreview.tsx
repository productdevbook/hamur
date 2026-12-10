/**
 * The live parts of the component page (Main3 board, BN-334): the preview (thick framework tabs,
 * the stage with the registered example, "Rendered by … · mounted in N ms", the Root's state, the
 * code bar with the example's files), each example's block (its own live demo and its code
 * clamped to 148px), the highlighted code and copy feedback (our Toast).
 *
 * Every example mounts with the showcase's own mount code, as it is. Nothing is transformed or
 * contained: popups portal into the document, as upstream's do, and a modal's backdrop covers the
 * page.
 */
import { Button } from '@hamur/ui-react/button'
import { Collapsible } from '@hamur/ui-react/collapsible'
import { Tabs } from '@hamur/ui-react/tabs'
import { Toast } from '@hamur/ui-react/toast'
import { useEffect, useId, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { track } from '../../../ui-showcase/src/api'
import {
  hasExample,
  loadExample,
  readExample,
  withoutPlay,
} from '../../../ui-showcase/src/example-files'
import { frameworks } from '../../../ui-showcase/src/site'
import type { ComponentData, Fw } from '../lib/data'
import { highlightThemed } from '../lib/highlight'
import {
  byBoardOrder,
  named,
  rootOf,
  rootPlan,
  showValue,
  statePairs,
  stateValue,
} from '../lib/live'
import { setPlayFor } from '../lib/play'
import { runtimeVersion } from '../lib/runtimes'
import { animationCss, type Ctx, type ExampleTab } from '../lib/sections'
import { shownSource } from '../lib/source'
import { isWeb, mountWeb, webFramework, type DocsFramework } from '../lib/web'
import { reloadIfStale } from '../lib/stale'

/* Copy feedback. */

export function PageToasts({ children }: { children: ReactNode }) {
  return (
    <Toast.Provider timeout={1800}>
      {children}
      <ToastList />
    </Toast.Provider>
  )
}
function ToastList() {
  const { toasts } = Toast.useToastManager()
  return (
    <Toast.Portal>
      <Toast.Viewport className="cp-toasts">
        {toasts.map((t) => (
          <Toast.Root key={t.id} toast={t} className="cp-toast">
            <Toast.Title className="cp-toast-title" />
          </Toast.Root>
        ))}
      </Toast.Viewport>
    </Toast.Portal>
  )
}

/** Copies text and says so in a toast; a copy of code counts as the showcase's `code_copy`. */
export function useCopyText(ctx?: Ctx) {
  const toasts = Toast.useToastManager()
  return async (text: string, title = 'Copied') => {
    try {
      await navigator.clipboard.writeText(text)
      toasts.add({ title })
      if (ctx) track('code_copy', { framework: ctx.fwId, component: ctx.comp.id })
      return true
    } catch {
      toasts.add({ title: 'Copy was blocked: select the text and copy it' })
      return false
    }
  }
}

/* Code. */

/** Shiki's HTML for the code, both themes; the plain code until it is ready. */
export function Code({ code, lang, id }: { code: string; lang: string; id?: string }) {
  const [html, setHtml] = useState('')
  useEffect(() => {
    let live = true
    setHtml('')
    void highlightThemed(code, lang).then((out) => live && setHtml(out))
    return () => {
      live = false
    }
  }, [code, lang])
  return html ? (
    <div id={id} className="u-code" dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <div id={id} className="u-code">
      <pre className="shiki">
        <code>{code}</code>
      </pre>
    </div>
  )
}

/* Mounting. */

interface Watch {
  data: ComponentData
  root: string
  onEvent: (label: string, args: unknown[]) => void
}

/**
 * Mounts an example into `host` and measures it: loading the runtime and the file, then mounting,
 * in the reader's browser. With `watch`, the Root's events reach `onEvent` (the play marks; Angular:
 * its template, compiled again). The marks are one set per framework, so only the preview watches.
 */
function useLive(o: {
  fw: DocsFramework
  file: string | null
  host: RefObject<HTMLDivElement | null>
  watch: Watch | null
  enabled: boolean
}) {
  const [ready, setReady] = useState(false)
  const [ms, setMs] = useState<number | null>(null)
  const watch = useRef(o.watch)
  watch.current = o.watch
  const watching = !!o.watch
  const { fw, file, enabled } = o
  useEffect(() => {
    const host = o.host.current
    setReady(false)
    setMs(null)
    if (!host || !file || !enabled) return
    const start = performance.now()
    let live = true
    let cleanup: (() => void) | undefined
    const mounted = (done: () => void) => {
      if (live) {
        cleanup = done
        setReady(true)
        setMs(Math.round(performance.now() - start))
      } else done()
    }
    if (isWeb(fw)) {
      void (async () => {
        const html = await readExample(fw, file)
        if (!live) return
        const target = document.createElement('div')
        target.className = 'cp-host'
        host.replaceChildren(target)
        mounted(await mountWeb(target, html))
      })().catch((error) => reloadIfStale(error) || console.error(error))
      return () => {
        live = false
        cleanup?.()
        host.replaceChildren()
      }
    }
    const fwId = fw.id as Fw
    const w = watch.current
    void (async () => {
      let Component = await loadExample(fw, file)
      if (!live) return
      if (w) {
        const plan = rootPlan(w.data, w.root, fwId, (label, args) =>
          watch.current?.onEvent(label, args),
        )
        setPlayFor(fwId, plan.props)
        if (plan.angular) Component = await plan.angular(Component)
      }
      const { mounters } = await import('../../../ui-showcase/src/mount')
      if (!live) return
      const target = document.createElement('div')
      target.className = 'cp-host'
      host.replaceChildren(target)
      mounted(await mounters[fw.id](target, Component))
    })().catch((error) => reloadIfStale(error) || console.error(error))
    return () => {
      live = false
      // Unmount after React's commit: a React example's root cannot unmount synchronously while
      // this tree is still committing.
      const stop = cleanup
      if (stop) setTimeout(stop, 0)
      host.replaceChildren()
      if (w) setPlayFor(fwId, {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fw, file, enabled, watching])
  return { ready, ms }
}

/** True once the element comes near the window; examples mount then, not all at once. */
function useNear(ref: RefObject<HTMLElement | null>) {
  const [near, setNear] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || near) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setNear(true)
      },
      { rootMargin: '400px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref, near])
  return near
}

/* The preview. */

export function Preview({
  ctx,
  fw,
  raw,
  onFramework,
}: {
  ctx: Ctx
  /** The page's framework: the context's, or Web, whose data is the context's (React's). */
  fw: DocsFramework
  raw: string
  onFramework: (id: string) => void
}) {
  const web = isWeb(fw)
  const data = web ? null : ctx.data
  const hostRef = useRef<HTMLDivElement>(null)
  const file = ctx.comp.file && hasExample(fw, ctx.comp.file) ? ctx.comp.file : null
  const root = data ? rootOf(data, ctx.tree) : ''
  const pairs = useMemo(
    () => (data && root ? statePairs(data, root, ctx.fwId) : []),
    [data, root, ctx.fwId],
  )
  const tabs = useMemo(
    () => [
      ...byBoardOrder(frameworks),
      ...(ctx.comp.file && hasExample(webFramework, ctx.comp.file) ? [webFramework] : []),
    ],
    [ctx.comp.file],
  )
  const [state, setState] = useState<Record<string, unknown>>({})
  // A new mount starts from the example's own state.
  useEffect(() => setState({}), [fw.id, ctx.comp.id])
  const onEvent = (label: string, args: unknown[]) => {
    for (const p of pairs) {
      if (p.event === label) setState((s) => ({ ...s, [p.key]: stateValue(args, p.key) }))
    }
  }
  const { ready, ms } = useLive({
    fw,
    file,
    host: hostRef,
    watch: data && root ? { data, root, onEvent } : null,
    enabled: true,
  })
  const readout = pairs
    .map((p) => `${p.name} = ${showValue(p.key in state ? state[p.key] : p.initial)}`)
    .join(' · ')

  // The code bar: the example's file and, when the content file has one, its stylesheet.
  const component = data?.component ?? ''
  const files = useMemo(() => {
    const out: { id: string; label: string; code: string; lang: string }[] = []
    if (raw) {
      out.push({
        id: 'file',
        label: `${ctx.comp.file ?? (component || ctx.comp.id)}.${fw.ext}`,
        code: named(web ? raw : shownSource(raw, ctx.fwId, component, {}).code),
        lang: fw.lang,
      })
    }
    const css = web ? '' : animationCss(ctx)
    if (css) out.push({ id: 'css', label: `${ctx.comp.id}.css`, code: css, lang: 'css' })
    return out
  }, [raw, ctx, component, fw, web])
  const [tab, setTab] = useState('file')
  const current = files.find((f) => f.id === tab) ?? files[0]
  const [codeOpen, setCodeOpen] = useState(false)
  const codeId = useId()
  const copy = useCopyText(ctx)

  return (
    <section className="u-card u-mt cp-preview" aria-label={`${ctx.comp.label} preview`}>
      <Tabs.Root value={fw.id} onValueChange={(v) => v !== fw.id && onFramework(String(v))}>
        <Tabs.List className="u-tabs" aria-label="Preview framework">
          {tabs.map((f) => (
            <Tabs.Tab key={f.id} value={f.id} className="u-row u-tab" data-framework={f.id}>
              <span className="ds-dot" style={{ background: f.color }} aria-hidden="true" />
              {f.label}
            </Tabs.Tab>
          ))}
          <Tabs.Indicator className="u-tabs-indicator" />
        </Tabs.List>
        <Tabs.Panel
          value={fw.id}
          className="u-stage cp-stage cp-stage-main"
          aria-label={`${ctx.comp.label} in ${fw.label}`}
          data-stage=""
        >
          <div ref={hostRef} className="cp-mount" />
          {!file && (
            <p className="cp-stage-note">
              {ctx.comp.file
                ? `Not built yet for ${fw.label}`
                : `${ctx.comp.label} renders nothing to look at; its usage is in the code.`}
            </p>
          )}
          {file && (
            <p role="status" className="u-row u-rendered">
              <span aria-hidden="true" className="ds-live" />
              <span>
                Rendered by{' '}
                <b>{web ? 'custom elements' : `${fw.label} ${runtimeVersion[fw.id]}`}</b>
                {ms != null && ` · mounted in ${ms} ms`}
              </span>
            </p>
          )}
          {file && readout && (
            <span className="cp-readout" data-state="">
              {ready ? readout : `Loading ${fw.label}…`}
            </span>
          )}
        </Tabs.Panel>
      </Tabs.Root>
      {current && (
        <Tabs.Root
          className="cp-codebar"
          value={current.id}
          onValueChange={(v) => setTab(String(v))}
        >
          <div className="u-row cp-codehead">
            <Tabs.List className="u-row cp-filetabs" aria-label="Files">
              {files.map((f) => (
                <Tabs.Tab key={f.id} value={f.id} className="cp-filetab">
                  {f.label}
                </Tabs.Tab>
              ))}
              <Tabs.Indicator className="u-tabs-indicator" />
            </Tabs.List>
            <span className="ds-grow" />
            <Button
              className="u-btn"
              data-variant="ghost"
              onClick={() => void copy(current.code, `${current.label} copied`)}
            >
              Copy
            </Button>
          </div>
          <Tabs.Panel value={current.id}>
            {/* Clamped with Show code, like each example below and the /ui pages. */}
            <Collapsible.Root open={codeOpen} onOpenChange={setCodeOpen}>
              <div className="cp-clamp" data-expanded={codeOpen || undefined}>
                <Code code={current.code} lang={current.lang} id={codeId} />
                {!codeOpen && <div aria-hidden="true" className="cp-fade" />}
              </div>
              <div className="u-row cp-clamp-foot">
                <Collapsible.Trigger className="u-btn" data-variant="ghost" aria-controls={codeId}>
                  {codeOpen ? 'Hide code' : 'Show code'}
                </Collapsible.Trigger>
              </div>
            </Collapsible.Root>
          </Tabs.Panel>
        </Tabs.Root>
      )}
    </section>
  )
}

/* An example. */

/**
 * One row of the content file's `## Examples`: its live demo in the page's framework, the open
 * state read from its triggers' `aria-expanded` (the play marks are the preview's), and its code
 * clamped to 148px with Show code / Hide code.
 */
export function ExampleBlock({ ctx, tab }: { ctx: Ctx; tab: ExampleTab }) {
  const fw = ctx.fw
  const boxRef = useRef<HTMLDivElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const codeId = useId()
  const near = useNear(boxRef)
  const [expanded, setExpanded] = useState(false)
  const source = tab.extra?.source[fw.id] ?? ''
  const file = source ? tab.extra!.file : null
  const { ready } = useLive({ fw, file, host: hostRef, watch: null, enabled: near })
  const code = useMemo(() => (source ? named(withoutPlay(source)) : ''), [source])
  const copy = useCopyText(ctx)

  // The state readout: the Root's `open` in the framework's name, when the example has a trigger.
  const data = ctx.data
  const openName = useMemo(() => {
    if (!data) return null
    return statePairs(data, rootOf(data, ctx.tree), ctx.fwId).find((p) => p.key === 'open')?.name
  }, [data, ctx.tree, ctx.fwId])
  const [open, setOpen] = useState<boolean | null>(null)
  useEffect(() => {
    const host = hostRef.current
    setOpen(null)
    if (!host || !ready || !openName) return
    const update = () => {
      const triggers = [...host.querySelectorAll('[aria-expanded]')]
      setOpen(
        triggers.length ? triggers.some((t) => t.getAttribute('aria-expanded') === 'true') : null,
      )
    }
    const observer = new MutationObserver(update)
    observer.observe(host, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['aria-expanded'],
    })
    update()
    return () => observer.disconnect()
  }, [ready, openName])

  return (
    <div ref={boxRef} className="u-card cp-example" data-example={tab.key}>
      <div className="u-stage cp-stage cp-stage-example" data-ex-stage={tab.key}>
        <div ref={hostRef} className="cp-mount" />
        {!file && <p className="cp-stage-note">Not built yet for {fw.label}</p>}
        {file && open != null && (
          <code className="cp-chip" data-state="">
            {openName} = {String(open)}
          </code>
        )}
      </div>
      {file && (
        <div className="cp-codebar">
          <div className="u-row cp-codehead">
            <span className="cp-filetab" data-current="">
              {`${file}.${fw.ext}`}
            </span>
            <span className="ds-grow" />
            <Button
              className="u-btn"
              data-variant="ghost"
              onClick={() => void copy(code, `${file}.${fw.ext} copied`)}
            >
              Copy
            </Button>
          </div>
          {/* The code shows clamped while closed, so there is no Panel: the trigger controls it. */}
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
    </div>
  )
}
