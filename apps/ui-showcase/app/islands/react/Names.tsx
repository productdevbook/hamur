import * as React from 'react'
import { Button } from '@hamur/ui-react/button'
import { Input } from '@hamur/ui-react/input'
import { Toggle } from '@hamur/ui-react/toggle'
import { ToggleGroup } from '@hamur/ui-react/toggle-group'
import { EMAIL, NAME, SCOPE_NAME, frameworks } from '../../../src/site'

interface NameRow {
  name: string
  votes: number
  createdAt: string
  voted: boolean
  mine: boolean
}
interface Voter {
  email: string
  votes: string[]
}
interface Board {
  names: NameRow[]
  voter: Voter | null
  maxVotes: number
}
type Sort = 'top' | 'new'

const MINE_KEY = 'names:mine'
const readMine = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(MINE_KEY) ?? '[]')
  } catch {
    return []
  }
}
const addMine = (name: string) => {
  try {
    localStorage.setItem(MINE_KEY, JSON.stringify([...new Set([...readMine(), name])]))
  } catch {}
}

const track = (name: string, props: Record<string, string>) => {
  const w = window as unknown as { yuvaq?: unknown[][] }
  ;(w.yuvaq = w.yuvaq || []).push(['track', name, { props }])
}

async function api<T = unknown>(path: string, method = 'GET', data?: unknown): Promise<T> {
  let response: Response
  try {
    const init: RequestInit = { method, credentials: 'same-origin' }
    if (data !== undefined) {
      init.headers = { 'content-type': 'application/json' }
      init.body = JSON.stringify(data)
    }
    response = await fetch(path, init)
  } catch {
    throw new Error('The server could not be reached. Check your connection and try again.')
  }
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error ?? 'Something went wrong. Try again.')
  return result as T
}

function age(iso: string) {
  const minutes = Math.max(0, (Date.now() - Date.parse(iso)) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${Math.floor(minutes)}m ago`
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}h ago`
  return `${Math.floor(minutes / 60 / 24)}d ago`
}

const STEPS = [
  'Anyone suggests and votes while the board is open. It is open now.',
  'The top ten are checked for npm, GitHub and trademark conflicts.',
  'A final vote on the shortlist, announced on this page.',
]

/** Name it: the live import line, the public board, suggestions and votes (three per email). */
export default function Names() {
  const [board, setBoard] = React.useState<Board>({ names: [], voter: null, maxVotes: 3 })
  const [sort, setSort] = React.useState<Sort>('top')
  const [loaded, setLoaded] = React.useState(false)
  const [loadError, setLoadError] = React.useState('')
  const [hover, setHover] = React.useState('')
  const [draft, setDraft] = React.useState('')
  const [draftError, setDraftError] = React.useState('')
  const [voterEmail, setVoterEmail] = React.useState('')
  const [voterError, setVoterError] = React.useState('')
  const [voteNote, setVoteNote] = React.useState('')
  const [busy, setBusy] = React.useState('')
  const [mine, setMine] = React.useState<string[]>([])
  const draftRef = React.useRef<HTMLElement>(null)
  const emailRef = React.useRef<HTMLElement>(null)

  const load = React.useCallback(async (by: Sort) => {
    try {
      setBoard(await api<Board>(`/api/names?sort=${by}`))
      setLoadError('')
    } catch (error) {
      setLoadError((error as Error).message)
    }
    setLoaded(true)
  }, [])

  React.useEffect(() => {
    setMine(readMine())
    void load('top')
  }, [load])

  const names = board.names.toSorted((a, b) =>
    sort === 'top'
      ? b.votes - a.votes || a.createdAt.localeCompare(b.createdAt)
      : b.createdAt.localeCompare(a.createdAt),
  )
  const preview = hover || draft || names[0]?.name || SCOPE_NAME
  const max = Math.max(1, ...names.map((n) => n.votes))
  const voter = board.voter
  const left = voter ? board.maxVotes - voter.votes.length : board.maxVotes

  const vote = async (row: NameRow) => {
    setVoteNote('')
    if (!voter) {
      setVoteNote('Enter your email under (C) Your votes first, so each person counts once.')
      emailRef.current?.focus()
      return
    }
    if (!row.voted && voter.votes.length >= board.maxVotes) {
      setVoteNote(`You have used your ${board.maxVotes} votes. Remove one to vote for another.`)
      return
    }
    setBusy(row.name)
    try {
      const result = await api<{ voted: boolean; votes: number; voter: Voter | null }>(
        `/api/names/${encodeURIComponent(row.name)}/vote`,
        'POST',
        {},
      )
      track(result.voted ? 'name_vote' : 'name_unvote', { name: row.name })
      setBoard((current) => ({
        ...current,
        voter: result.voter,
        names: current.names.map((n) => (n.name === row.name ? { ...n, voted: result.voted, votes: result.votes } : n)),
      }))
    } catch (error) {
      setVoteNote((error as Error).message)
    }
    setBusy('')
  }

  const suggest = async (event: React.FormEvent) => {
    event.preventDefault()
    const fail = (message: string) => {
      setDraftError(message)
      draftRef.current?.focus()
    }
    if (!NAME.test(draft)) return fail('Use 2 to 24 lowercase letters, numbers or dashes.')
    if (board.names.some((n) => n.name === draft)) return fail('That name is already on the board. Vote for it instead.')
    setBusy('suggest')
    try {
      const result = await api<{ name: NameRow }>('/api/names', 'POST', { name: draft })
      track('name_suggest', { name: draft })
      addMine(draft)
      setMine(readMine())
      setBoard((current) => ({ ...current, names: [...current.names, result.name] }))
      setSort('new')
      setHover(draft)
      setDraft('')
      setDraftError('')
    } catch (error) {
      fail((error as Error).message)
    }
    setBusy('')
  }

  const startVoting = async (event: React.FormEvent) => {
    event.preventDefault()
    const email = voterEmail.trim()
    setVoterError('')
    if (!EMAIL.test(email)) {
      setVoterError('Enter an email address like name@example.com.')
      emailRef.current?.focus()
      return
    }
    try {
      await api('/api/voter', 'POST', { email })
      setVoteNote('')
      await load(sort)
    } catch (error) {
      setVoterError((error as Error).message)
    }
  }

  const changeVoter = async () => {
    try {
      await api('/api/voter', 'DELETE')
    } catch {}
    setVoterEmail('')
    await load(sort)
    emailRef.current?.focus()
  }

  return (
    <div className="names">
      <section aria-labelledby="name-title" className="names-hero">
        <div className="names-hero-head">
          <div>
            <p className="label">(05) Name it · open now</p>
            <h1 id="name-title">
              It needs a <span className="accent">name.</span>
            </h1>
          </div>
          <p className="names-lead">
            <span>Suggest one. Vote for three.</span> Hover any name to see it in your code.
          </p>
        </div>
        <figure aria-label="The name in an import" className="names-import">
          <code className="names-import-line">
            import {'{ Dialog }'} from &apos;<b>@</b>
            <mark>{preview}</mark>
            <b>/react</b>&apos;
          </code>
          <div className="names-import-grid">
            {frameworks.map((f) => (
              <div key={f.id}>
                <span aria-hidden="true" style={{ background: f.color }} />
                <code>
                  @{preview}/{f.id}
                </code>
              </div>
            ))}
          </div>
        </figure>
      </section>

      <div className="names-body">
        <section aria-labelledby="board-title" className="names-board">
          <div className="names-board-head">
            <h2 id="board-title" className="label">
              (A) The board{loaded && !loadError ? ` · ${names.length} ${names.length === 1 ? 'name' : 'names'}` : ''}
            </h2>
            <ToggleGroup
              aria-label="Sort"
              className="names-sorts"
              value={[sort]}
              onValueChange={(next: string[]) => next[0] && setSort(next[0] as Sort)}
            >
              <Toggle className="names-sort" value="top">
                Top
              </Toggle>
              <Toggle className="names-sort" value="new">
                New
              </Toggle>
            </ToggleGroup>
          </div>
          {voteNote && (
            <p role="status" className="names-note">
              {voteNote}
            </p>
          )}
          <ol className="names-rows">
            {!loaded && <li className="names-empty">Loading the board…</li>}
            {loaded && loadError && (
              <li role="alert" className="names-empty">
                <span>{loadError}</span>
                <Button className="names-button" onClick={() => void load(sort)}>
                  Try again
                </Button>
              </li>
            )}
            {loaded && !loadError && names.length === 0 && (
              <li className="names-empty">
                <strong>No names yet.</strong>
                <span>
                  <em>Be the first.</em> Suggest one on the right.
                </span>
              </li>
            )}
            {loaded &&
              !loadError &&
              names.map((n, i) => (
                <li
                  key={n.name}
                  className="names-row"
                  onMouseOver={() => setHover(n.name)}
                  onFocus={() => setHover(n.name)}
                >
                  <code className="names-rank">{String(i + 1).padStart(2, '0')}</code>
                  <div className="names-main">
                    <div className="names-title">
                      <span className="names-name">{n.name}</span>
                      <code>@{n.name}/react</code>
                      {(n.mine || mine.includes(n.name)) && <code className="names-mine">Yours</code>}
                    </div>
                    <div className="names-meter">
                      <span aria-hidden="true">
                        <span
                          style={{ width: `${Math.round((n.votes / max) * 100)}%`, background: n.voted ? '#F2F2EE' : '#5E5E64' }}
                        />
                      </span>
                      <code>added {age(n.createdAt)}</code>
                    </div>
                  </div>
                  <Button
                    className="names-vote"
                    aria-pressed={n.voted}
                    disabled={busy === n.name}
                    aria-label={`${n.voted ? 'Remove vote for' : 'Vote for'} ${n.name}, ${n.votes} ${n.votes === 1 ? 'vote' : 'votes'}`}
                    onClick={() => void vote(n)}
                  >
                    <span>{n.votes}</span>
                    <span aria-hidden="true">{n.voted ? '✓' : '↑'}</span>
                  </Button>
                </li>
              ))}
          </ol>
        </section>

        <aside aria-label="Suggest and vote" className="names-side">
          <form noValidate onSubmit={suggest} className="names-panel">
            <label htmlFor="sg" className="label names-label">
              <span>(B) Suggest a name</span>
              <span>{draft.length} / 24</span>
            </label>
            <div className="names-line" data-invalid={draftError ? '' : undefined}>
              <code aria-hidden="true">@</code>
              <Input
                id="sg"
                ref={draftRef}
                type="text"
                spellCheck={false}
                autoComplete="off"
                maxLength={24}
                placeholder="your-idea"
                aria-describedby="sg-help sg-error"
                aria-invalid={draftError ? true : undefined}
                className="names-input"
                value={draft}
                onValueChange={(next: string) => {
                  setDraft(next.toLowerCase().replace(/[^a-z0-9-]/g, ''))
                  setDraftError('')
                  setHover('')
                }}
                onFocus={() => setHover('')}
              />
            </div>
            <p id="sg-error" role="alert" className="names-error">
              {draftError}
            </p>
            <p id="sg-help" className="names-help">
              Lowercase letters, numbers and dashes, 2 to 24 long. We check npm and GitHub before the shortlist.
            </p>
            <Button type="submit" className="names-submit" disabled={busy === 'suggest'}>
              Add to the board<span aria-hidden="true">↗</span>
            </Button>
          </form>

          <div className="names-panel">
            <p className="label names-label">
              <span>(C) Your votes</span>
              <span>{left} left</span>
            </p>
            {voter ? (
              <div className="names-voting">
                <p>
                  Voting as <span className="names-email">{voter.email}</span> ·{' '}
                  <Button className="names-link" onClick={() => void changeVoter()}>
                    change
                  </Button>
                </p>
                <div className="names-slots">
                  {Array.from({ length: board.maxVotes }, (_, i) => {
                    const name = voter.votes[i]
                    return (
                      <code key={i} data-filled={name ? '' : undefined}>
                        {name ?? <span aria-label="empty">—</span>}
                      </code>
                    )
                  })}
                </div>
              </div>
            ) : (
              <form noValidate onSubmit={startVoting} className="names-voter">
                <label htmlFor="ve">
                  No sign-in. Use your email so each person counts once. Votes send no email; we only check them by hand.
                </label>
                <div className="names-email-field">
                  <Input
                    id="ve"
                    ref={emailRef}
                    type="email"
                    autoComplete="email"
                    maxLength={254}
                    placeholder="name@example.com"
                    aria-describedby="ve-error"
                    aria-invalid={voterError ? true : undefined}
                    className="names-input"
                    value={voterEmail}
                    onValueChange={setVoterEmail}
                  />
                  <Button type="submit" className="names-button">
                    Start voting
                  </Button>
                </div>
                <p id="ve-error" role="alert" className="names-error">
                  {voterError}
                </p>
              </form>
            )}
          </div>

          <div className="names-panel">
            <h2 className="label">(D) How it is decided</h2>
            <ol className="names-steps">
              {STEPS.map((text, i) => (
                <li key={text}>
                  <code>0{i + 1}</code>
                  {text}
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  )
}
