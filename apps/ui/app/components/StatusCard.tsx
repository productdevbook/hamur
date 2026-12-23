/**
 * What is known about a component: its tests passing in the framework, Size, the measured timings
 * and Memory; the same by framework; who worked on it and its commits. Every number comes from
 * `scripts/ui/reports/` and every commit from `scripts/ui/reports/docs/history.json`; a value nobody
 * measured reads "Not measured yet", and Memory and Speed are left out for a component no framework
 * measures. Compared with our own frameworks only.
 */
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import { frameworks } from '../../../ui-showcase/src/shared'
import { METRIC_FWS, kib, nf, type Fw } from '../lib/data'
import { byBoardOrder } from '../lib/live'
import {
  NOT_MEASURED,
  memoryOf,
  sizeOf,
  testsOf,
  timingMetrics,
  timingOf,
  type MetricsInput,
} from '../lib/metrics'
import type { Ctx } from '../lib/sections'
import { Cap } from './Cap'
import { CopyButton, Section } from './parts'
import { ScrollBox } from './ScrollBox'

interface Metric {
  id: string
  label: string
  get: (fw: Fw) => number | null
  show: (v: number) => string
}

const ms = (v: number) => (v < 10 ? v.toFixed(2) : v.toFixed(1))
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const initial = (name: string) => name[0].toUpperCase()

/** Size, each timing measured for this component (Open, Close), Memory when any framework measures it. */
function smallMetrics(input: MetricsInput): Metric[] {
  return [
    {
      id: 'size',
      label: 'Size',
      get: (f) => sizeOf(input, f, 'gzip'),
      show: (v) => `${kib(v)} KiB`,
    },
    ...timingMetrics(input).map((m): Metric => ({
      id: m,
      label: cap(m),
      get: (f) => timingOf(input, f, m)?.median ?? null,
      show: (v) => `${ms(v)} ms`,
    })),
    ...(METRIC_FWS.some((f) => memoryOf(input, f.id))
      ? [
          {
            id: 'memory',
            label: 'Memory',
            get: (f: Fw) => memoryOf(input, f)?.heap ?? null,
            show: (v: number) => `${v.toFixed(2)} MiB`,
          },
        ]
      : []),
  ]
}

export function StatusCard({ ctx }: { ctx: Ctx }) {
  const input = ctx.metrics
  const fw = ctx.fwId
  const tests = testsOf(input, fw)
  const small = smallMetrics(input)
  const hist = ctx.hist
  const perf = input.perf
  const note = `Size is gzip with core and dom; timings are the median of ${perf.runtime.loads} page loads in Chromium ${perf.runtime.chromium} on ${input.perfMachine || 'one machine'}, measured ${day(perf.date)}; memory is the heap held after one open and close. Tests are ${input.label}'s own suites per framework.`

  return (
    <div id="status">
      <Section id="status-title" title="Status">
        <dl className="u-nums">
          <div data-metric="tests" data-fw={fw} data-value={tests?.passed ?? ''}>
            <dt>
              tests pass in {ctx.fw.label}
              {tests ? `, ${nf(tests.failed)} fail` : ''}
            </dt>
            <dd data-none={tests ? undefined : ''}>{tests ? nf(tests.passed) : NOT_MEASURED}</dd>
          </div>
          {small.map((m) => {
            const v = m.get(fw)
            return (
              <div key={m.id} data-metric={m.id} data-fw={fw} data-value={v ?? ''}>
                <dt>{m.label}</dt>
                <dd data-none={v == null ? '' : undefined}>
                  {v == null ? NOT_MEASURED : m.show(v)}
                </dd>
              </div>
            )
          })}
        </dl>
        <details className="u-details" data-disclose="compare">
          <summary>All frameworks</summary>
          <CompareTable ctx={ctx} small={small} note={note} />
        </details>
        {hist && (
          <>
            <div className="cp-people">
              <span className="cp-people-caps" aria-hidden="true">
                {hist.contributors.slice(0, 3).map((p) => (
                  <Cap key={p.name} size={46} lit>
                    {initial(p.name)}
                  </Cap>
                ))}
              </span>
              <p data-history="">
                {hist.contributors.map((p, i) => (
                  <span key={p.name}>
                    {i > 0 && ', '}
                    <a href={`https://github.com/${p.name}`} rel="noreferrer">
                      {p.name}
                    </a>
                  </span>
                ))}
                {hist.upstreamAuthors > 0 && ` and ${nf(hist.upstreamAuthors)} upstream authors`}
                <br />
                <span className="u-muted" data-commits={hist.commits}>
                  {nf(hist.commits)} {hist.commits === 1 ? 'commit' : 'commits'}, last{' '}
                  <time dateTime={hist.updated}>{day(hist.updated)}</time>
                </span>
              </p>
            </div>
            {hist.changes.length > 0 && (
              <details className="u-details" data-disclose="commits">
                <summary>Recent commits</summary>
                <Commits hist={hist} />
              </details>
            )}
          </>
        )}
      </Section>
    </div>
  )
}

/** The same numbers by framework, the page's framework marked. */
function CompareTable({ ctx, small, note }: { ctx: Ctx; small: Metric[]; note: string }) {
  const input = ctx.metrics
  return (
    <>
      <ScrollBox label={`${ctx.comp.label} by framework`}>
        <table className="u-tbl">
          <caption className="sr">{ctx.comp.label} by framework</caption>
          <thead>
            <tr>
              <th scope="col">Framework</th>
              <th scope="col">Tests</th>
              {small.map((m) => (
                <th key={m.id} scope="col">
                  {m.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {byBoardOrder(frameworks).map((f) => {
              const id = f.id as Fw
              const t = testsOf(input, id)
              const cur = id === ctx.fwId
              return (
                <tr key={f.id} data-current={cur || undefined}>
                  <th scope="row">
                    <span className="cp-fwname">
                      <span className="ds-dot" style={{ background: f.color }} aria-hidden="true" />
                      {f.label}
                      {cur && <span className="sr"> (this page)</span>}
                    </span>
                  </th>
                  <td data-metric="tests" data-fw={id} data-value={t?.passed ?? ''}>
                    <code data-none={!t || undefined}>{t ? nf(t.passed) : NOT_MEASURED}</code>
                  </td>
                  {small.map((m) => {
                    const v = m.get(id)
                    return (
                      <td key={m.id} data-metric={m.id} data-fw={id} data-value={v ?? ''}>
                        <code data-none={v == null || undefined}>
                          {v == null ? NOT_MEASURED : m.show(v)}
                        </code>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </ScrollBox>
      <p className="u-note">{note}</p>
    </>
  )
}

/** The component's last commits, as the repository has them. */
function Commits({ hist }: { hist: NonNullable<Ctx['hist']> }) {
  return (
    <>
      <ol className="cp-commits">
        {hist.changes.map((c) => (
          <li key={c.commit}>
            <a href={`${GITHUB_URL}/commit/${c.commit}`} rel="noreferrer">
              <code>{c.commit.slice(0, 7)}</code>
            </a>
            <span>
              {c.scope}: {c.summary}
            </span>
            <time dateTime={c.date}>{day(c.date)}</time>
            <CopyButton
              className="u-btn"
              data-variant="ghost"
              text={c.commit}
              said="Commit hash copied"
              aria-label={`Copy commit hash ${c.commit.slice(0, 7)}`}
            />
          </li>
        ))}
      </ol>
      <p>
        <a href={`${GITHUB_URL}/commits/HEAD`} rel="noreferrer">
          View all {nf(hist.commits)} commits
        </a>
      </p>
    </>
  )
}
