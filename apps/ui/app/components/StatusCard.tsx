/**
 * The status card under the preview (Main3 board, BN-334): this component's tests passing in the
 * framework, large; Size, the measured timings and Memory, small; who worked on it and its commit
 * count; Compare frameworks and Recent commits as our Collapsible. Every number comes from
 * `scripts/ui/reports/` and every commit from `scripts/ui/reports/docs/history.json`; a value nobody measured reads "Not
 * measured yet", and Memory and Speed are left out for a component no framework measures. Compared with our own frameworks only.
 */
import { Avatar } from '@hamur/ui-react/avatar'
import { Button } from '@hamur/ui-react/button'
import { Collapsible } from '@hamur/ui-react/collapsible'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import { frameworkById, frameworks } from '../../../ui-showcase/src/site'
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
import { useCopyText } from './LivePreview'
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
const initials = (name: string) => name.slice(0, 2).toUpperCase()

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
    <section id="status" aria-label="Status" className="u-card u-mt">
      <div className="u-stats cp-stats">
        <div className="u-stat" data-metric="tests" data-fw={fw} data-value={tests?.passed ?? ''}>
          <b className="u-stat-v">{tests ? nf(tests.passed) : NOT_MEASURED}</b>
          <span className="u-stat-k">
            Tests passing in {ctx.fw.label}
            {tests ? ` · ${nf(tests.failed)} failing` : ''}
          </span>
        </div>
        {small.map((m) => {
          const v = m.get(fw)
          return (
            <div key={m.id} className="u-stat" data-metric={m.id} data-fw={fw} data-value={v ?? ''}>
              <b className="u-stat-v" data-mono="" data-none={v == null || undefined}>
                {v == null ? NOT_MEASURED : m.show(v)}
              </b>
              <span className="u-stat-k">{m.label}</span>
            </div>
          )
        })}
      </div>
      <div className="u-row cp-people">
        {hist ? (
          <>
            <span className="cp-avatars" aria-hidden="true">
              {hist.contributors.slice(0, 3).map((p) => (
                <Avatar.Root key={p.name} className="cp-avatar">
                  <Avatar.Fallback>{initials(p.name)}</Avatar.Fallback>
                </Avatar.Root>
              ))}
              {hist.upstreamAuthors > 0 && (
                <Avatar.Root className="cp-avatar cp-avatar-more">
                  <Avatar.Fallback>+{hist.upstreamAuthors}</Avatar.Fallback>
                </Avatar.Root>
              )}
            </span>
            <span className="cp-people-text" data-history="">
              <span>
                {hist.contributors.map((p, i) => (
                  <span key={p.name}>
                    {i > 0 && ', '}
                    <a href={`https://github.com/${p.name}`} rel="noreferrer">
                      {p.name}
                    </a>
                  </span>
                ))}
                {hist.upstreamAuthors > 0 && (
                  <span className="cp-muted"> and {nf(hist.upstreamAuthors)} upstream authors</span>
                )}
              </span>
              <span className="cp-muted" data-commits={hist.commits}>
                {nf(hist.commits)} {hist.commits === 1 ? 'commit' : 'commits'} · last{' '}
                <time dateTime={hist.updated}>{day(hist.updated)}</time>
              </span>
            </span>
          </>
        ) : (
          <span className="cp-people-text cp-muted">[N] commits</span>
        )}
        <span className="ds-grow" />
        <Collapsible.Root className="cp-disclose" data-disclose="compare">
          <Collapsible.Trigger className="u-btn cp-disclose-btn" data-variant="ghost">
            Compare frameworks <PlusMinus />
          </Collapsible.Trigger>
          <Collapsible.Panel className="cp-disclose-panel">
            <CompareTable ctx={ctx} small={small} note={note} />
          </Collapsible.Panel>
        </Collapsible.Root>
        <Collapsible.Root className="cp-disclose" data-disclose="commits">
          <Collapsible.Trigger
            className="u-btn cp-disclose-btn"
            data-variant="ghost"
            disabled={!hist?.changes.length}
          >
            Recent commits <PlusMinus />
          </Collapsible.Trigger>
          <Collapsible.Panel className="cp-disclose-panel">
            {hist && <Commits ctx={ctx} />}
          </Collapsible.Panel>
        </Collapsible.Root>
      </div>
    </section>
  )
}

function PlusMinus() {
  return (
    <svg className="cp-pm" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <path d="M1 5h8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path
        className="cp-pm-v"
        d="M5 1v8"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** The same numbers by framework, the page's framework marked. */
function CompareTable({ ctx, small, note }: { ctx: Ctx; small: Metric[]; note: string }) {
  const input = ctx.metrics
  return (
    <div className="cp-compare">
      <ScrollBox label={`${ctx.comp.label} by framework`} className="u-scroll">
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
                    <span className="u-row cp-fwname">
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
    </div>
  )
}

/** The component's commits, grouped by date, as GitHub lists them. */
function Commits({ ctx }: { ctx: Ctx }) {
  const hist = ctx.hist!
  const copy = useCopyText()
  // history.json names no author per commit; with one contributor, every commit is theirs.
  const author = hist.contributors.length === 1 ? hist.contributors[0].name : null
  const groups: { date: string; items: typeof hist.changes }[] = []
  for (const c of hist.changes) {
    const last = groups[groups.length - 1]
    if (last && last.date === c.date) last.items.push(c)
    else groups.push({ date: c.date, items: [c] })
  }
  return (
    <div className="cp-commits">
      {groups.map((g) => (
        <section key={g.date} className="cp-commit-group" aria-label={`Commits on ${day(g.date)}`}>
          <h3 className="u-row cp-commit-date">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <circle cx="8" cy="8" r="3" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <path d="M8 0v5M8 11v5" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            Commits on <time dateTime={g.date}>{day(g.date)}</time>
          </h3>
          <ol className="u-list u-box">
            {g.items.map((c) => (
              <li key={c.commit} className="u-row cp-commit">
                <div className="ds-grow">
                  <p className="cp-commit-title">
                    <span className="u-row cp-scope">
                      <span
                        className="ds-dot"
                        aria-hidden="true"
                        style={{ background: frameworkById(c.scope)?.color ?? 'var(--muted2)' }}
                      />
                      {c.scope}
                    </span>
                    {c.summary}
                  </p>
                  <p className="u-row cp-commit-meta">
                    {author && (
                      <>
                        <Avatar.Root aria-hidden="true" className="cp-avatar cp-avatar-sm">
                          <Avatar.Fallback>{initials(author)}</Avatar.Fallback>
                        </Avatar.Root>
                        <b>{author}</b>{' '}
                      </>
                    )}
                    committed <time dateTime={c.date}>{day(c.date)}</time>
                  </p>
                </div>
                <span className="u-row cp-sha">
                  <a href={`${GITHUB_URL}/commit/${c.commit}`} rel="noreferrer" className="u-row">
                    {c.commit.slice(0, 7)}
                  </a>
                  <Button
                    className="u-row"
                    aria-label="Copy commit hash"
                    onClick={() => void copy(c.commit, 'Commit hash copied')}
                  >
                    <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true">
                      <rect
                        x="5"
                        y="5"
                        width="8.5"
                        height="8.5"
                        rx="1.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.4"
                      />
                      <path
                        d="M11 3H4a1.5 1.5 0 0 0-1.5 1.5V11"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                      />
                    </svg>
                  </Button>
                </span>
              </li>
            ))}
          </ol>
        </section>
      ))}
      <a className="cp-all-commits" href={`${GITHUB_URL}/commits/HEAD`} rel="noreferrer">
        View all {nf(hist.commits)} commits
      </a>
    </div>
  )
}
