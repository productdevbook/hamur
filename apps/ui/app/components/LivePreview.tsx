/**
 * The live parts of a component's page: the stage with the registered example, what renders it,
 * the Root's state and its last event, the keys under it; its code under the framework tabs; and
 * each example's block (its own live demo and its code, clamped to 148px).
 *
 * Every example renders on the server (`Stage`, in the page's library) and hydrates in the
 * browser, as it is. `lib/stage.ts` says how it stands.
 */
import { Collapsible } from '@hamur/ui-react/collapsible'
import { Tabs } from '@hamur/ui-react/tabs'
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react'
import { track } from '../../../ui-showcase/src/api'
import { frameworks } from '../../../ui-showcase/src/shared'
import { exampleCode, previewFiles } from '../lib/code-blocks'
import { byBoardOrder, rootOf, rootPlan, showValue, statePairs, stateValue } from '../lib/live'
import { setPlay, type Library } from '../lib/examples'
import type { KeyRow } from '../lib/keys'
import { runtimeVersion } from '../lib/runtimes'
import type { Ctx, ExampleTab } from '../lib/sections'
import { initialOf, opensBeside, optionOf, stagePlan, zoomOf } from '../lib/stage'
import { hasWebExample, isWeb, webFramework, type DocsFramework } from '../lib/web'
import { Code } from './Code'
import { Keyboard } from './Keyboard'
import { useMountedMs } from './mounted'
import { CodeBlock, CopyButton } from './parts'
import { Stage } from './Stage'
import { useServed, Wait } from './Wait'

/** A copy of code counts as the showcase's `code_copy`. */
const counted = (ctx: Ctx) => () =>
  track('code_copy', { framework: ctx.fwId, component: ctx.comp.id })

export function Preview({
  ctx,
  fw,
  raw,
  shape,
  keys,
  ids,
}: {
  ctx: Ctx
  shape: string[]
  /** The page's framework: the context's, or Web, whose data is the context's (React's). */
  fw: DocsFramework
  raw: string
  /** The keyboard tables of the components on the stage. */
  keys: KeyRow[]
  /** Those components, the page's first. */
  ids: string[]
}) {
  const web = isWeb(fw)
  const served = useServed()
  const id = ctx.comp.id
  const data = web ? null : ctx.data
  const file =
    ctx.comp.file && (web ? hasWebExample(ctx.comp.file) : raw !== '') ? ctx.comp.file : null
  const root = data ? rootOf(data, ctx.tree) : ''
  const pairs = useMemo(
    () => (data && root ? statePairs(data, root, ctx.fwId) : []),
    [data, root, ctx.fwId],
  )
  const [state, setState] = useState<Record<string, unknown>>({})
  const [event, setEvent] = useState('')
  const [optionOn, setOptionOn] = useState(false)
  const option = optionOf(id, fw.id)
  // A new mount starts from the example's own state.
  useEffect(() => {
    setState({})
    setEvent('')
  }, [fw.id, id])
  const stage = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!data || !root) return
    const library = fw.id as Library
    const onEvent = (label: string, args: unknown[]) => {
      const pair = pairs.find((p) => p.event === label)
      const value = pair ? stateValue(args, pair.key) : args[0]
      if (pair) setState((s) => ({ ...s, [pair.key]: value }))
      setEvent(`${label.replace(/^\(|\)$/g, '')}: ${showValue(value)}`)
    }
    const plan = stagePlan(data, id, library, stage.current, optionOn)
    for (const [part, props] of Object.entries(rootPlan(data, root, library, onEvent)))
      plan[part] = { ...plan[part], ...props }
    setPlay(library, plan)
    return () => setPlay(library, {})
  }, [fw.id, data, root, pairs, id, optionOn])
  const ms = useMountedMs(stage, fw.id, `${fw.id}/${id}`)
  const zoom = zoomOf(id)

  return (
    <section className="cp-preview" aria-label={`${ctx.comp.label} preview`}>
      <div className="cp-screen">
        <Tabs.Panel
          value={fw.id}
          className="cp-stage cp-stage-main"
          aria-label={`${ctx.comp.label} in ${fw.label}`}
          data-stage=""
          data-top={opensBeside(ctx.data) ? '' : undefined}
          style={zoom ? ({ '--zoom': zoom } as CSSProperties) : undefined}
          ref={stage}
        >
          {ctx.comp.file && (
            <Wait shape={shape} served={served}>
              <Stage page={id} file={ctx.comp.file} library={fw.id} className="cp-mount" />
            </Wait>
          )}
          {!file && (
            <p className="cp-stage-note">
              {ctx.comp.file
                ? `Not built yet for ${fw.label}`
                : `${ctx.comp.label} renders nothing to look at; its usage is in the code.`}
            </p>
          )}
          {file && (
            <div className="cp-status">
              <p role="status" className="u-rendered">
                <b>{web ? 'Custom elements' : `${fw.label} ${runtimeVersion[fw.id]}`}</b>{' '}
                {web ? 'render this' : 'renders this'}
                {ms != null && <span> · mounted in {ms} ms</span>}
              </p>
              {pairs.length > 0 && (
                <code className="cp-readout" data-state="">
                  {pairs.map((p, i) => (
                    <span key={p.key}>
                      {i > 0 && ' · '}
                      {p.name} ={' '}
                      <b data-changed={p.key in state ? '' : undefined}>
                        {showValue(p.key in state ? state[p.key] : initialOf(raw, p))}
                      </b>
                    </span>
                  ))}
                </code>
              )}
              {data && <span className="cp-event">{event || 'No event yet'}</span>}
            </div>
          )}
        </Tabs.Panel>
        {option && (
          <label className="cp-option">
            <input
              type="checkbox"
              checked={optionOn}
              onChange={(e) => setOptionOn(e.currentTarget.checked)}
            />
            {option.label}
          </label>
        )}
      </div>
      {file && <Keyboard stage={stage} rows={keys} ids={ids} label={ctx.comp.label} />}
    </section>
  )
}

/** The example's code under the framework tabs, and its animation sheet. */
export function PreviewCode({ ctx, fw, raw }: { ctx: Ctx; fw: DocsFramework; raw: string }) {
  const files = useMemo(() => previewFiles(ctx, fw, raw), [raw, ctx, fw])
  const file = files.find((f) => f.id === 'file')
  const sheet = files.find((f) => f.id === 'css')
  const tabs = [
    ...byBoardOrder(frameworks),
    ...(hasWebExample(ctx.comp.file) ? [webFramework] : []),
  ]
  return (
    <div className="cp-code">
      <CodeBlock
        code={file?.code ?? ''}
        lang={file?.lang ?? fw.lang}
        name={file?.label}
        onCopied={counted(ctx)}
        tabs={
          <Tabs.List className="u-tabs" aria-label="Framework">
            {tabs.map((f) => (
              <Tabs.Tab key={f.id} value={f.id} className="u-tab" data-framework={f.id}>
                {f.label}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        }
      />
      {sheet && (
        <details className="u-details">
          <summary>Animation stylesheet</summary>
          <CodeBlock code={sheet.code} lang={sheet.lang} name={sheet.label} />
        </details>
      )}
    </div>
  )
}

/* An example. */

/**
 * One row of the content file's `## Examples`: its live demo in the page's framework, the open
 * state read from its triggers' `aria-expanded` (the play marks are the preview's), and its code
 * clamped to 148px with Show code / Hide code.
 */
export function ExampleBlock({ ctx, tab, shape }: { ctx: Ctx; tab: ExampleTab; shape: string[] }) {
  const fw = ctx.fw
  const served = useServed()
  const hostRef = useRef<HTMLDivElement>(null)
  const codeId = useId()
  const [expanded, setExpanded] = useState(false)
  const source = tab.extra?.source[fw.id] ?? ''
  const file = source ? tab.extra!.file : null
  const code = useMemo(() => (source ? exampleCode(source) : ''), [source])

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
    <div className="cp-example" data-example={tab.key}>
      <div ref={hostRef} className="cp-stage cp-stage-example" data-ex-stage={tab.key}>
        {tab.extra && (
          <Wait shape={shape} served={served}>
            <Stage page={ctx.comp.id} file={tab.extra.file} library={fw.id} className="cp-mount" />
          </Wait>
        )}
        {!file && <p className="cp-stage-note">Not built yet for {fw.label}</p>}
        {file && open != null && (
          <code className="cp-chip" data-state="">
            {openName} = {String(open)}
          </code>
        )}
      </div>
      {file && (
        <div className="cp-example-code">
          <div className="u-codebar">
            <span className="u-codename">{`${file}.${fw.ext}`}</span>
            <CopyButton text={code} said={`${file}.${fw.ext} copied`} onCopied={counted(ctx)} />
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
    </div>
  )
}
