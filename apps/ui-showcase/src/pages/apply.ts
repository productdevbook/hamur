/** Apply: early access with an email, the frameworks, and optionally a GitHub username and a name. */
import { api, track } from '../api'
import { header } from '../layout'
import { EMAIL, GITHUB, NAME, SCOPE_NAME, esc, frameworks } from '../site'

const fieldLabel = 'label flex justify-between text-dim'

export function render(root: HTMLElement) {
  document.title = 'Apply for early access'
  const state = { picked: new Set<string>(), tried: false, sending: false }

  root.innerHTML = `
  <div class="cols flex min-h-screen flex-col bg-ground text-ink">
    ${header('apply')}
    <div class="grid flex-1 grid-cols-1 lg:grid-cols-12">
      <div class="flex flex-col justify-between gap-12 border-b border-line px-4 py-12 sm:px-12 sm:py-14 lg:col-span-6 lg:border-r lg:border-b-0">
        <div class="flex flex-col gap-7">
          <p class="label m-0 text-xs text-dim">(06) Early access</p>
          <h1 class="m-0 text-[clamp(88px,9.2vw,132px)] leading-[0.84] font-semibold tracking-[-0.065em]">Apply<span class="accent">.</span></h1>
          <p class="m-0 max-w-[460px] text-xl leading-[1.45] text-dim"><span class="text-ink">No account. No sign-in.</span> Two answers, and you have your place in line. Two more, if you like.</p>
        </div>
        <ol class="m-0 list-none border-t border-line p-0">
          ${[
            'We read every application, by hand.',
            'When your framework gets new components, we write to you.',
            'With a GitHub username, we can invite you to the repository.',
          ]
            .map(
              (text, i) =>
                `<li class="grid grid-cols-[48px_minmax(0,1fr)] border-b border-line py-4 text-[15px] text-body"><code class="text-xs text-dim">0${i + 1}</code>${text}</li>`,
            )
            .join('')}
        </ol>
      </div>

      <div class="flex flex-col justify-center px-4 py-12 sm:px-12 sm:py-14 lg:col-span-6" data-side>
        <form novalidate data-form class="flex max-w-[560px] flex-col gap-8">
          <div class="flex flex-col gap-2.5">
            <label for="email" class="${fieldLabel}"><span>(A) Email</span><span>Required</span></label>
            <div class="line-field" data-email-line>
              <input id="email" name="email" type="email" required autocomplete="email" maxlength="254" placeholder="name@example.com" aria-describedby="email-error" class="h-14 w-full border-0 bg-transparent p-0 text-[clamp(22px,2.4vw,28px)] font-medium tracking-[-0.02em] text-ink outline-none">
            </div>
            <p id="email-error" role="alert" hidden class="m-0 text-[13px] text-error">Enter an email address like name@example.com.</p>
          </div>

          <fieldset class="m-0 flex flex-col gap-2.5 border-0 p-0" aria-describedby="fw-error">
            <legend class="${fieldLabel} mb-2.5 w-full p-0"><span>(B) Frameworks you are interested in</span><span>One or more</span></legend>
            <div class="grid grid-cols-2 border-t border-l border-line">
              ${frameworks
                .map(
                  (f) => `
                <button type="button" data-fw="${f.id}" aria-pressed="false" class="flex h-[72px] items-center gap-3 border-0 border-r border-b border-line bg-transparent px-[18px] text-left text-body aria-pressed:bg-ink aria-pressed:text-ground">
                  <span aria-hidden="true" class="size-2.5 flex-none rounded-full" style="background:${f.color}"></span>
                  <span class="min-w-0 flex-1 text-[clamp(17px,2vw,22px)] font-medium tracking-[-0.02em]">${f.label}</span>
                  <code aria-hidden="true" data-mark class="label hidden sm:inline">Add</code>
                </button>`,
                )
                .join('')}
            </div>
            <p id="fw-error" role="alert" hidden class="m-0 text-[13px] text-error">Pick at least one framework.</p>
          </fieldset>

          <div class="flex flex-col gap-2.5">
            <label for="gh" class="${fieldLabel}"><span>(C) GitHub username</span><span>Optional</span></label>
            <div class="line-field flex items-center gap-1">
              <code aria-hidden="true" class="text-[clamp(15px,1.6vw,20px)] text-faint">github.com/</code>
              <input id="gh" name="github" type="text" autocomplete="username" spellcheck="false" maxlength="40" placeholder="your-handle" aria-describedby="gh-note gh-error" class="h-14 min-w-0 flex-1 border-0 bg-transparent p-0 font-mono text-[clamp(15px,1.6vw,20px)] text-ink outline-none">
            </div>
            <p id="gh-note" class="m-0 text-[13px] text-dim">Only used to invite you to the repository.</p>
            <p id="gh-error" role="alert" hidden class="m-0 text-[13px] text-error">Use a GitHub username: letters, numbers and single dashes, up to 39.</p>
          </div>

          <div class="flex flex-col gap-2.5">
            <label for="nm" class="${fieldLabel}"><span>(D) Suggest a name</span><span>Optional</span></label>
            <div class="line-field flex items-center gap-1">
              <code aria-hidden="true" class="text-[clamp(15px,1.6vw,20px)] text-faint">@</code>
              <input id="nm" name="name" type="text" spellcheck="false" autocomplete="off" maxlength="24" placeholder="${SCOPE_NAME}" aria-describedby="nm-note nm-error" class="h-14 min-w-0 flex-1 border-0 bg-transparent p-0 font-mono text-[clamp(15px,1.6vw,20px)] text-ink outline-none">
              <code aria-hidden="true" class="text-[clamp(15px,1.6vw,20px)] text-faint">/react</code>
            </div>
            <p id="nm-note" class="m-0 text-[13px] text-dim">It goes on the public <a href="/names" class="text-ink">name board</a>, where others can vote for it.</p>
            <p id="nm-error" role="alert" hidden class="m-0 text-[13px] text-error">Use 2 to 24 lowercase letters, numbers or dashes.</p>
          </div>

          <label class="flex items-start gap-3 text-sm leading-normal text-body">
            <input type="checkbox" name="consent" checked class="mt-px size-[18px] flex-none accent-ink">
            <span>Email me about early access. Reply to any email and we stop. <a href="/privacy" class="text-ink">Privacy</a></span>
          </label>

          <p data-server-error role="alert" hidden class="m-0 text-sm text-error"></p>
          <button type="submit" class="flex h-16 items-center justify-between border-0 bg-ink px-6 text-lg font-semibold tracking-[-0.01em] text-ground disabled:opacity-60">
            <span data-submit-label>Send application</span><span aria-hidden="true" class="text-2xl font-light">↗</span>
          </button>
        </form>
        <div data-done hidden role="status" tabindex="-1" class="flex max-w-[560px] flex-col gap-7 outline-none"></div>
      </div>
    </div>
  </div>`

  const form = root.querySelector<HTMLFormElement>('[data-form]')!
  const done = root.querySelector<HTMLElement>('[data-done]')!
  const input = (name: string) => form.elements.namedItem(name) as HTMLInputElement
  const show = (id: string, on: boolean) => {
    root.querySelector<HTMLElement>(`#${id}`)!.hidden = !on
  }
  const serverError = root.querySelector<HTMLElement>('[data-server-error]')!

  const values = () => ({
    email: input('email').value.trim(),
    github: input('github').value.trim().replace(/^@/, ''),
    name: input('name').value.trim(),
    consent: input('consent').checked,
  })
  function validate() {
    const v = values()
    const emailOk = EMAIL.test(v.email) && v.email.length <= 254
    const fwOk = state.picked.size > 0
    const ghOk = !v.github || GITHUB.test(v.github)
    const nameOk = !v.name || NAME.test(v.name)
    if (state.tried) {
      show('email-error', !emailOk)
      input('email').setAttribute('aria-invalid', String(!emailOk))
      root.querySelector<HTMLElement>('[data-email-line]')!.style.borderColor = emailOk
        ? ''
        : '#FF7A70'
      show('fw-error', !fwOk)
      show('gh-error', !ghOk)
      input('github').setAttribute('aria-invalid', String(!ghOk))
      show('nm-error', !nameOk)
      input('name').setAttribute('aria-invalid', String(!nameOk))
    }
    return { ok: emailOk && fwOk && ghOk && nameOk, emailOk, fwOk, ghOk, nameOk }
  }

  for (const button of root.querySelectorAll<HTMLElement>('[data-fw]')) {
    button.addEventListener('click', () => {
      const id = button.dataset.fw!
      if (state.picked.has(id)) state.picked.delete(id)
      else state.picked.add(id)
      const on = state.picked.has(id)
      button.setAttribute('aria-pressed', String(on))
      button.querySelector('[data-mark]')!.textContent = on ? 'Selected' : 'Add'
      validate()
    })
  }
  input('name').addEventListener('input', () => {
    const el = input('name')
    const clean = el.value.toLowerCase().replace(/[^a-z0-9-]/g, '')
    if (clean !== el.value) el.value = clean
  })
  form.addEventListener('input', () => validate())

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (state.sending) return
    state.tried = true
    const check = validate()
    if (!check.ok) {
      const first = !check.emailOk
        ? input('email')
        : !check.fwOk
          ? root.querySelector<HTMLElement>('[data-fw]')!
          : !check.ghOk
            ? input('github')
            : input('name')
      first.focus()
      return
    }
    const v = values()
    state.sending = true
    serverError.hidden = true
    root.querySelector('[data-submit-label]')!.textContent = 'Sending…'
    form.querySelector<HTMLButtonElement>('button[type=submit]')!.disabled = true
    try {
      const result = await api<{
        name: { name: string; status: 'added' | 'exists' | 'unavailable' } | null
      }>('/api/applications', 'POST', {
        email: v.email,
        frameworks: [...state.picked],
        github: v.github || null,
        name: v.name || null,
        consent: v.consent,
      })
      track('apply', {
        frameworks: [...state.picked].sort().join(','),
        github: v.github ? 'yes' : 'no',
        name: v.name ? 'yes' : 'no',
      })
      showDone(v, result.name)
    } catch (error) {
      serverError.textContent = (error as Error).message
      serverError.hidden = false
    } finally {
      state.sending = false
      root.querySelector('[data-submit-label]')!.textContent = 'Send application'
      form.querySelector<HTMLButtonElement>('button[type=submit]')!.disabled = false
    }
  })

  function showDone(v: ReturnType<typeof values>, name: { name: string; status: string } | null) {
    const picked = frameworks.filter((f) => state.picked.has(f.id)).map((f) => f.label)
    const nameText = !name
      ? 'None, vote on the board ↗'
      : name.status === 'unavailable'
        ? `@${name.name} could not be added ↗`
        : `@${name.name}${name.status === 'exists' ? ', already on the board' : ''} ↗`
    const row = (label: string, value: string) =>
      `<div class="flex justify-between gap-3 border-b border-line py-3.5 text-sm"><code class="label text-dim">${label}</code>${value}</div>`
    done.innerHTML = `
      <code class="label text-xs text-ok">● Received</code>
      <h2 class="m-0 text-[clamp(52px,5vw,72px)] leading-[0.9] font-semibold tracking-[-0.05em]">You are <span class="accent">in</span> line.</h2>
      <p class="m-0 text-[17px] leading-relaxed text-dim">${
        v.consent
          ? `Saved for <span class="text-ink">${esc(v.email)}</span>. We write to that address when components open up for ${esc(picked.join(', '))}. Nothing is sent before then.`
          : `Saved for <span class="text-ink">${esc(v.email)}</span>. You chose no emails, so check back here for new components.`
      }</p>
      <div class="border-t border-line">
        ${row('Frameworks', `<span class="text-right">${esc(picked.join(', '))}</span>`)}
        ${row('GitHub', `<code class="truncate">${v.github ? `@${esc(v.github)}` : 'Not given'}</code>`)}
        ${row('Your name idea', `<a href="/names" class="truncate font-mono">${esc(nameText)}</a>`)}
      </div>
      <p class="m-0 text-[15px] leading-relaxed text-dim">This is an early preview and much of it is still research. What you tell us decides what comes next.<br><span class="accent text-[22px] text-ink">productdevbook</span></p>
      <div class="flex flex-wrap">
        <a href="/docs" class="flex h-14 flex-1 items-center justify-between bg-ink px-5 text-[15px] font-semibold whitespace-nowrap text-ground no-underline">Back to docs<span aria-hidden="true">↗</span></a>
        <button type="button" data-edit class="h-14 border border-edge bg-transparent px-5 text-[15px] text-ink">Edit answers</button>
      </div>`
    form.hidden = true
    done.hidden = false
    done.focus()
    done.querySelector('[data-edit]')!.addEventListener('click', () => {
      done.hidden = true
      form.hidden = false
      input('email').focus()
    })
  }

  return () => {}
}
