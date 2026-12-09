/** Name it: the live import line, the public board, suggestions and votes (three per email). */
import { api, track } from '../api'
import { header } from '../layout'
import { EMAIL, NAME, SCOPE_NAME, esc, frameworks } from '../site'

interface NameRow {
  name: string
  votes: number
  createdAt: string
  voted: boolean
  mine: boolean
}
interface Board {
  names: NameRow[]
  voter: { email: string; votes: string[] } | null
  maxVotes: number
}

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

function age(iso: string) {
  const minutes = Math.max(0, (Date.now() - Date.parse(iso)) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${Math.floor(minutes)}m ago`
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}h ago`
  return `${Math.floor(minutes / 60 / 24)}d ago`
}

const monoLabel = 'label flex justify-between text-dim'

export function render(root: HTMLElement) {
  document.title = 'Name it: suggest and vote'
  let board: Board = { names: [], voter: null, maxVotes: 3 }
  let sort: 'top' | 'new' = 'top'
  let focus = ''
  let loaded = false
  let loadError = ''
  let disposed = false

  root.innerHTML = `
  <div class="min-h-screen bg-ground text-ink">
    ${header('names')}
    <section aria-labelledby="name-title" class="cols flex flex-col gap-8 border-b border-line px-4 pt-[clamp(48px,6vw,96px)] pb-10 sm:px-[clamp(16px,3vw,40px)]">
      <div class="flex flex-wrap items-end justify-between gap-6">
        <div class="flex flex-col gap-4">
          <p class="label m-0 text-dim">(05) Name it · open now</p>
          <h1 id="name-title" class="m-0 text-[clamp(48px,6vw,96px)] leading-[0.88] font-semibold tracking-poster">It needs a <span class="accent">name.</span></h1>
        </div>
        <p class="m-0 max-w-[420px] text-[17px] leading-normal text-dim"><span class="text-ink">Suggest one. Vote for three.</span> Hover any name to see it in your code.</p>
      </div>
      <figure class="m-0 border border-line bg-ground" aria-label="The name in an import">
        <div class="border-b border-line p-[clamp(16px,3vw,40px)]">
          <code class="block overflow-hidden text-[clamp(17px,3.6vw,56px)] leading-[1.15] tracking-[-0.03em] text-ellipsis whitespace-nowrap text-dim">import { Dialog } from '<span class="text-ink">@</span><span data-preview class="bg-ink px-[0.15em] text-ground"></span><span class="text-ink">/react</span>'</code>
        </div>
        <div class="grid grid-cols-2 md:grid-cols-4">
          ${frameworks
            .map(
              (f) =>
                `<div class="flex min-w-0 items-center gap-2.5 border-r border-b border-line px-[18px] py-3.5 md:border-b-0"><span aria-hidden="true" class="h-0.5 w-3.5 flex-none" style="background:${f.color}"></span><code class="truncate text-[13px] text-body">@<span data-preview></span>/${f.id}</code></div>`,
            )
            .join('')}
        </div>
      </figure>
    </section>

    <div class="flex flex-wrap">
      <section aria-labelledby="board-title" class="min-w-0 flex-[999_1_640px] lg:border-r lg:border-line">
        <div class="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b border-line pl-4 sm:pl-[clamp(16px,3vw,40px)]">
          <h2 id="board-title" class="label m-0 font-normal text-dim" data-count>(A) The board</h2>
          <div role="group" aria-label="Sort" class="flex" data-sorts>
            <button type="button" data-sort="top" aria-pressed="true" class="label h-14 border-0 border-l border-line bg-transparent px-[18px] text-dim aria-pressed:bg-ink aria-pressed:text-ground">Top</button>
            <button type="button" data-sort="new" aria-pressed="false" class="label h-14 border-0 border-l border-line bg-transparent px-[18px] text-dim aria-pressed:bg-ink aria-pressed:text-ground">New</button>
          </div>
        </div>
        <p data-vote-note role="status" class="m-0 empty:hidden border-b border-line px-4 py-3 text-sm text-warn sm:px-[clamp(16px,3vw,40px)]"></p>
        <ol data-rows class="m-0 list-none p-0"></ol>
      </section>

      <aside aria-label="Suggest and vote" class="flex min-w-0 flex-[1_1_340px] flex-col lg:max-w-[460px]">
        <form novalidate data-suggest class="flex flex-col gap-3.5 border-b border-line px-4 py-7 sm:px-[clamp(16px,2.5vw,32px)]">
          <label for="sg" class="${monoLabel}"><span>(B) Suggest a name</span><span data-len>0 / 24</span></label>
          <div class="line-field flex items-center gap-1" data-draft-line>
            <code aria-hidden="true" class="text-[22px] text-faint">@</code>
            <input id="sg" type="text" spellcheck="false" autocomplete="off" maxlength="24" placeholder="your-idea" aria-describedby="sg-help sg-error" class="h-[60px] min-w-0 flex-1 border-0 bg-transparent p-0 font-mono text-[22px] text-ink outline-none">
          </div>
          <p id="sg-error" role="alert" class="m-0 text-[13px] text-error empty:hidden"></p>
          <p id="sg-help" class="m-0 text-[13px] leading-normal text-dim">Lowercase letters, numbers and dashes, 2 to 24 long. We check npm and GitHub before the shortlist.</p>
          <button type="submit" class="flex h-14 items-center justify-between border-0 bg-ink px-5 text-base font-semibold text-ground disabled:opacity-60">Add to the board<span aria-hidden="true" class="text-[22px] font-light">↗</span></button>
        </form>

        <div class="flex flex-col gap-3.5 border-b border-line px-4 py-7 sm:px-[clamp(16px,2.5vw,32px)]">
          <p class="${monoLabel} m-0"><span>(C) Your votes</span><span data-left></span></p>
          <form novalidate data-voter class="flex flex-col gap-2.5">
            <label for="ve" class="text-sm leading-normal text-body">No sign-in. Use your email so each person counts once. Votes send no email; we only check them by hand.</label>
            <div class="flex border border-edge focus-within:border-ink">
              <input id="ve" type="email" autocomplete="email" maxlength="254" placeholder="name@example.com" aria-describedby="ve-error" class="h-12 min-w-0 flex-1 border-0 bg-transparent px-3.5 text-[15px] text-ink outline-none">
              <button type="submit" class="label h-12 border-0 border-l border-edge bg-transparent px-4 text-ink">Start voting</button>
            </div>
            <p id="ve-error" role="alert" class="m-0 text-[13px] text-error empty:hidden"></p>
          </form>
          <div data-voting hidden class="flex flex-col gap-2.5">
            <p class="m-0 text-sm text-body">Voting as <span data-voter-email class="break-all text-ink"></span> · <button type="button" data-change class="border-0 bg-transparent p-0 text-sm text-ink underline">change</button></p>
            <div data-slots class="grid grid-cols-3 border-t border-l border-line"></div>
          </div>
        </div>

        <div class="flex flex-col gap-3.5 px-4 py-7 sm:px-[clamp(16px,2.5vw,32px)]">
          <h2 class="label m-0 font-normal text-dim">(D) How it is decided</h2>
          <ol class="m-0 list-none border-t border-line p-0">
            ${[
              'Anyone suggests and votes while the board is open. It is open now.',
              'The top ten are checked for npm, GitHub and trademark conflicts.',
              'A final vote on the shortlist, announced on this page.',
            ]
              .map(
                (text, i) =>
                  `<li class="grid grid-cols-[40px_minmax(0,1fr)] border-b border-line py-3.5 text-sm leading-normal text-body"><code class="text-xs text-dim">0${i + 1}</code>${text}</li>`,
              )
              .join('')}
          </ol>
        </div>
      </aside>
    </div>
  </div>`

  const q = <T extends HTMLElement = HTMLElement>(selector: string) =>
    root.querySelector<T>(selector)!
  const draft = q<HTMLInputElement>('#sg')
  const voterEmail = q<HTMLInputElement>('#ve')
  const rowsBox = q('[data-rows]')
  const voteNote = q('[data-vote-note]')

  const sorted = () =>
    board.names.toSorted((a, b) =>
      sort === 'top'
        ? b.votes - a.votes || a.createdAt.localeCompare(b.createdAt)
        : b.createdAt.localeCompare(a.createdAt),
    )

  function drawPreview() {
    const top = sorted()[0]?.name
    const value = focus || draft.value || top || SCOPE_NAME
    for (const node of root.querySelectorAll<HTMLElement>('[data-preview]'))
      node.textContent = value
  }

  function drawBoard() {
    const names = sorted()
    const mineLocal = readMine()
    q('[data-count]').textContent =
      `(A) The board · ${names.length} ${names.length === 1 ? 'name' : 'names'}`
    for (const button of root.querySelectorAll<HTMLElement>('[data-sort]')) {
      button.setAttribute('aria-pressed', String(button.dataset.sort === sort))
    }
    if (!loaded) {
      rowsBox.innerHTML = `<li class="px-4 py-10 text-dim sm:px-[clamp(16px,3vw,40px)]">Loading the board…</li>`
      return
    }
    if (loadError) {
      rowsBox.innerHTML = `<li role="alert" class="flex flex-col items-start gap-3 px-4 py-10 sm:px-[clamp(16px,3vw,40px)]"><span>${esc(loadError)}</span><button type="button" data-retry class="h-10 border border-edge bg-transparent px-4 text-sm text-ink">Try again</button></li>`
      rowsBox.querySelector('[data-retry]')!.addEventListener('click', () => void load())
      return
    }
    if (!names.length) {
      rowsBox.innerHTML = `<li class="px-4 py-16 sm:px-[clamp(16px,3vw,40px)]"><p class="m-0 text-[clamp(26px,3vw,40px)] leading-tight font-semibold tracking-[-0.04em]">No names yet.</p><p class="m-0 mt-2 text-[17px] text-dim"><span class="accent text-[22px] text-ink">Be the first.</span> Suggest one on the right.</p></li>`
      return
    }
    const max = Math.max(1, ...names.map((n) => n.votes))
    rowsBox.innerHTML = names
      .map((n, i) => {
        const mine = n.mine || mineLocal.includes(n.name)
        return `
        <li data-name="${esc(n.name)}" class="relative grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-3 border-b border-rule px-4 py-[18px] hover:bg-hover sm:grid-cols-[56px_minmax(0,1fr)_auto] sm:gap-4 sm:px-[clamp(16px,3vw,40px)]">
          <code class="text-xs text-soon">${String(i + 1).padStart(2, '0')}</code>
          <div class="flex min-w-0 flex-col gap-2">
            <div class="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
              <span class="text-[clamp(24px,3vw,40px)] leading-none font-semibold tracking-[-0.04em] break-all">${esc(n.name)}</span>
              <code class="text-xs break-all text-dim">@${esc(n.name)}/react</code>
              ${mine ? '<code class="border border-ink px-1.5 py-0.5 text-[10px] tracking-[0.08em] uppercase">Yours</code>' : ''}
            </div>
            <div class="flex items-center gap-3">
              <span aria-hidden="true" class="h-0.5 max-w-[360px] flex-1 bg-rule"><span class="bar block h-0.5" style="width:${Math.round((n.votes / max) * 100)}%;background:${n.voted ? '#F2F2EE' : '#5E5E64'}"></span></span>
              <code class="text-[11px] whitespace-nowrap text-soon">added ${age(n.createdAt)}</code>
            </div>
          </div>
          <button type="button" data-vote="${esc(n.name)}" aria-pressed="${n.voted}" aria-label="${n.voted ? 'Remove vote for' : 'Vote for'} ${esc(n.name)}, ${n.votes} ${n.votes === 1 ? 'vote' : 'votes'}" class="flex h-[52px] min-w-[84px] items-center justify-between gap-3.5 border px-4 font-mono text-sm sm:min-w-[112px] ${n.voted ? 'border-ink bg-ink text-ground' : 'border-edge bg-transparent text-ink hover:border-ink'}">
            <span>${n.votes}</span><span aria-hidden="true" class="text-base">${n.voted ? '✓' : '↑'}</span>
          </button>
        </li>`
      })
      .join('')
  }

  function drawVoter() {
    const voter = board.voter
    q('[data-voter]').hidden = Boolean(voter)
    q('[data-voting]').hidden = !voter
    const left = voter ? board.maxVotes - voter.votes.length : board.maxVotes
    q('[data-left]').textContent = `${left} left`
    if (!voter) return
    q('[data-voter-email]').textContent = voter.email
    q('[data-slots]').innerHTML = Array.from({ length: board.maxVotes }, (_, i) => {
      const name = voter.votes[i]
      return `<code class="grid h-14 min-w-0 place-items-center truncate border-r border-b border-line px-2 text-[13px] ${name ? 'bg-ink text-ground' : 'text-soon'}">${name ? esc(name) : '<span aria-label="empty">—</span>'}</code>`
    }).join('')
  }

  const draw = () => {
    drawBoard()
    drawVoter()
    drawPreview()
  }

  async function load() {
    try {
      board = await api<Board>(`/api/names?sort=${sort}`)
      loadError = ''
    } catch (error) {
      loadError = (error as Error).message
    }
    loaded = true
    if (!disposed) draw()
  }

  // Hover or focus a name to see it in the import.
  rowsBox.addEventListener('mouseover', (event) => {
    const name = (event.target as Element).closest<HTMLElement>('[data-name]')?.dataset.name
    if (name && name !== focus) {
      focus = name
      drawPreview()
    }
  })
  rowsBox.addEventListener('focusin', (event) => {
    const name = (event.target as Element).closest<HTMLElement>('[data-name]')?.dataset.name
    if (name) {
      focus = name
      drawPreview()
    }
  })

  // Voting.
  rowsBox.addEventListener('click', async (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('[data-vote]')
    if (!button) return
    const name = button.dataset.vote!
    const row = board.names.find((n) => n.name === name)!
    voteNote.textContent = ''
    if (!board.voter) {
      voteNote.textContent =
        'Enter your email under (C) Your votes first, so each person counts once.'
      voterEmail.focus()
      return
    }
    if (!row.voted && board.voter.votes.length >= board.maxVotes) {
      voteNote.textContent = `You have used your ${board.maxVotes} votes. Remove one to vote for another.`
      return
    }
    button.disabled = true
    try {
      const result = await api<{ voted: boolean; votes: number; voter: Board['voter'] }>(
        `/api/names/${encodeURIComponent(name)}/vote`,
        'POST',
        {},
      )
      track(result.voted ? 'name_vote' : 'name_unvote', { name })
      row.voted = result.voted
      row.votes = result.votes
      board.voter = result.voter
      draw()
      root.querySelector<HTMLElement>(`[data-vote="${CSS.escape(name)}"]`)?.focus()
    } catch (error) {
      voteNote.textContent = (error as Error).message
      button.disabled = false
    }
  })

  for (const button of root.querySelectorAll<HTMLElement>('[data-sort]')) {
    button.addEventListener('click', () => {
      sort = button.dataset.sort as typeof sort
      drawBoard()
    })
  }

  // Suggesting.
  const draftError = q('#sg-error')
  draft.addEventListener('input', () => {
    const clean = draft.value.toLowerCase().replace(/[^a-z0-9-]/g, '')
    if (clean !== draft.value) draft.value = clean
    q('[data-len]').textContent = `${draft.value.length} / 24`
    draftError.textContent = ''
    q('[data-draft-line]').style.borderColor = ''
    draft.removeAttribute('aria-invalid')
    focus = ''
    drawPreview()
  })
  draft.addEventListener('focus', () => {
    focus = ''
    drawPreview()
  })
  const fail = (message: string) => {
    draftError.textContent = message
    q('[data-draft-line]').style.borderColor = '#FF7A70'
    draft.setAttribute('aria-invalid', 'true')
    draft.focus()
  }
  q<HTMLFormElement>('[data-suggest]').addEventListener('submit', async (event) => {
    event.preventDefault()
    const name = draft.value
    if (!NAME.test(name)) return fail('Use 2 to 24 lowercase letters, numbers or dashes.')
    if (board.names.some((n) => n.name === name))
      return fail('That name is already on the board. Vote for it instead.')
    const submit = (event.currentTarget as HTMLFormElement).querySelector<HTMLButtonElement>(
      'button[type=submit]',
    )!
    submit.disabled = true
    try {
      const result = await api<{ name: NameRow }>('/api/names', 'POST', { name })
      track('name_suggest', { name })
      addMine(name)
      board.names.push(result.name)
      sort = 'new'
      focus = name
      draft.value = ''
      q('[data-len]').textContent = '0 / 24'
      draw()
      root.querySelector<HTMLElement>(`[data-vote="${CSS.escape(name)}"]`)?.focus()
    } catch (error) {
      fail((error as Error).message)
    } finally {
      submit.disabled = false
    }
  })

  // The voter: an email once, then an HttpOnly cookie the server sets.
  const voterError = q('#ve-error')
  q<HTMLFormElement>('[data-voter]').addEventListener('submit', async (event) => {
    event.preventDefault()
    const email = voterEmail.value.trim()
    voterError.textContent = ''
    if (!EMAIL.test(email)) {
      voterError.textContent = 'Enter an email address like name@example.com.'
      voterEmail.setAttribute('aria-invalid', 'true')
      voterEmail.focus()
      return
    }
    voterEmail.removeAttribute('aria-invalid')
    try {
      await api('/api/voter', 'POST', { email })
      voteNote.textContent = ''
      await load()
      q<HTMLElement>('[data-change]').focus()
    } catch (error) {
      voterError.textContent = (error as Error).message
    }
  })
  q('[data-change]').addEventListener('click', async () => {
    try {
      await api('/api/voter', 'DELETE')
    } catch {}
    voterEmail.value = ''
    await load()
    voterEmail.focus()
  })

  draw()
  void load()
  return () => {
    disposed = true
  }
}
