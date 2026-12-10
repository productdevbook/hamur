/**
 * The live parts of the component page (Main3 board, BN-334): the preview (thick framework tabs,
 * the stage with the registered example, "Rendered by …", the Root's state, the
 * code bar with the example's files), each example's block (its own live demo and its code
 * clamped to 148px), the highlighted code and copy feedback (our Toast).
 *
 * Every example renders on the server in each library (`Stage`) and hydrates in the browser, as
 * it is. Nothing is transformed or contained: popups portal into the document, as upstream's do, and a modal's backdrop covers the
 * page.
 */
import { Button } from '@hamur/ui-react/button'
import { Collapsible } from '@hamur/ui-react/collapsible'
import { Tabs } from '@hamur/ui-react/tabs'
import { Toast } from '@hamur/ui-react/toast'
import { useEffect, useId, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { track } from '../../../ui-showcase/src/api'
import { withoutPlay } from '../../../ui-showcase/src/examples/play-source'
import { frameworks } from '../../../ui-showcase/src/site'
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
import { hasExample, setPlay, type Library } from '../lib/examples'
import { runtimeVersion } from '../lib/runtimes'
import { animationCss, type Ctx, type ExampleTab } from '../lib/sections'
import { shownSource } from '../lib/source'
import { hasWebExample, isWeb, mountWeb, readWebExample, webFramework, type DocsFramework } from '../lib/web'
import { Stage } from './Stage'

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

/* Web. */

/** Mounts a Web example's markup and script into `host` in the browser; Web has no server render. */
function useWeb(fw: DocsFramework, file: string | null, host: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const box = host.current
    if (!box || !file || !isWeb(fw)) return
    let live = true
    let cleanup: (() => void) | undefined
    void (async () => {
      const html = await readWebExample(file)
      if (!live) return
      const target = document.createElement('div')
      target.className = 'cp-host'
      box.replaceChildren(target)
      const done = await mountWeb(target, html)
      if (live) cleanup = done
      else done()
    })().catch((error) => console.error(error))
    return () => {
      live = false
      cleanup?.()
      box.replaceChildren()
    }
  }, [fw, file, host])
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
  const file =
    ctx.comp.file && (web ? hasWebExample(ctx.comp.file) : hasExample(fw.id as Library, ctx.comp.file))
      ? ctx.comp.file
      : null
  const root = data ? rootOf(data, ctx.tree) : ''
  const pairs = useMemo(
    () => (data && root ? statePairs(data, root, ctx.fwId) : []),
    [data, root, ctx.fwId],
  )
  const tabs = useMemo(
    () => [
      ...byBoardOrder(frameworks),
      ...(hasWebExample(ctx.comp.file) ? [webFramework] : []),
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
  const onEventRef = useRef(onEvent)
  onEventRef.current = onEvent
  useEffect(() => {
    if (web || !data || !root) return
    const library = fw.id as Library
    setPlay(library, rootPlan(data, root, library, (label, args) => onEventRef.current(label, args)))
    return () => setPlay(library, {})
  }, [fw.id, web, data, root])
  useWeb(fw, web ? file : null, hostRef)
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
          {web ? (
            <div ref={hostRef} className="cp-mount" />
          ) : (
            ctx.comp.file && <Stage file={ctx.comp.file} library={fw.id} className="cp-mount" />
          )}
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
              </span>
            </p>
          )}
          {file && readout && (
            <span className="cp-readout" data-state="">
              {readout}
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
  const hostRef = useRef<HTMLDivElement>(null)
  const codeId = useId()
  const [expanded, setExpanded] = useState(false)
  const source = tab.extra?.source[fw.id] ?? ''
  const file = source ? tab.extra!.file : null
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
    const stage = hostRef.current
    const host = stage?.querySelector(`[data-library="${fw.id}"]`)
    setOpen(null)
    if (!host || !openName) return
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
  }, [fw.id, openName])

  return (
    <div className="u-card cp-example" data-example={tab.key}>
      <div ref={hostRef} className="u-stage cp-stage cp-stage-example" data-ex-stage={tab.key}>
        {tab.extra && <Stage file={tab.extra.file} library={fw.id} className="cp-mount" />}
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
