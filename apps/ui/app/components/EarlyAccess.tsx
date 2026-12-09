/**
 * The early-access form on `/apply` (`Apply.dc.html`, BN-336): email and the frameworks (both
 * required), a GitHub username (optional), the consent checkbox; the received
 * state once saved. The logic is the old sheet's, ported from the showcase's `src/pages/apply.ts`:
 * the same `POST /api/applications` payload (only the fields the worker stores), the same checks
 * and messages, the same `apply` event. The first invalid answer takes focus on submit; the
 * received state takes it once saved, and Edit answers gives it back to the email.
 */
import { Button } from '@hamur/ui-react/button'
import { Checkbox } from '@hamur/ui-react/checkbox'
import { Field } from '@hamur/ui-react/field'
import { Fieldset } from '@hamur/ui-react/fieldset'
import { Toggle } from '@hamur/ui-react/toggle'
import { ToggleGroup } from '@hamur/ui-react/toggle-group'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, track } from '../../../ui-showcase/src/api'
import { EMAIL, GITHUB, frameworkById, frameworks } from '../../../ui-showcase/src/site'
import { Icon } from './icons'

/**
 * All five in the boards' order (07 · Visual rules); the worker accepts the same (`FRAMEWORKS` in
 * `apps/ui-showcase/worker/index.ts`).
 */
const choices = ['react', 'vue', 'svelte', 'solid', 'angular'].map((id) => frameworkById(id)!)

function ErrorMark() {
  return <Icon name="alert" size={14} />
}

interface Sent {
  email: string
  consent: boolean
  picked: string[]
}

const list = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`

export function EarlyAccess() {
  const [email, setEmail] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const [github, setGithub] = useState('')
  const [consent, setConsent] = useState(true)
  const [tried, setTried] = useState(false)
  const [sending, setSending] = useState(false)
  const [serverError, setServerError] = useState('')
  const [done, setDone] = useState<Sent | null>(null)
  const emailInput = useRef<HTMLInputElement>(null)
  const firstFw = useRef<HTMLButtonElement>(null)
  const githubInput = useRef<HTMLInputElement>(null)
  const doneRef = useRef<HTMLDivElement>(null)
  const editing = useRef(false)

  const v = { email: email.trim(), github: github.trim().replace(/^@/, '') }
  const emailOk = EMAIL.test(v.email) && v.email.length <= 254
  const fwOk = picked.length > 0
  const ghOk = !v.github || GITHUB.test(v.github)
  const show = (ok: boolean) => tried && !ok

  useEffect(() => {
    if (done) doneRef.current?.focus()
    else if (editing.current) {
      editing.current = false
      emailInput.current?.focus()
    }
  }, [done])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (sending) return
    setTried(true)
    if (!(emailOk && fwOk && ghOk)) {
      const first = !emailOk ? emailInput : !fwOk ? firstFw : githubInput
      first.current?.focus()
      return
    }
    setSending(true)
    setServerError('')
    // In the showcase's order, as its page sent them; the worker stores its own order anyway.
    const order = frameworks.map((f) => f.id).filter((id) => picked.includes(id))
    try {
      await api('/api/applications', 'POST', {
        email: v.email,
        frameworks: order,
        github: v.github || null,
        consent,
      })
      track('apply', {
        frameworks: picked.toSorted().join(','),
        github: v.github ? 'yes' : 'no',
      })
      setDone({ email: v.email, consent, picked: order })
    } catch (error) {
      setServerError((error as Error).message)
    } finally {
      setSending(false)
    }
  }

  if (done) {
    const labels = choices.filter((f) => done.picked.includes(f.id)).map((f) => f.label)
    return (
      <div ref={doneRef} role="status" tabIndex={-1} className="u-card tp-done" data-done="">
        <div className="u-row tp-done-head">
          <span aria-hidden="true" className="u-row tp-done-mark">
            <Icon name="check" size={12} />
          </span>
          <h3 className="u-h3">You are in line.</h3>
        </div>
        <p className="u-p">
          {done.consent ? (
            <>
              We write to <b className="tp-break">{done.email}</b> when a testing build is ready for{' '}
              {list(labels)}. Nothing is sent before then.
            </>
          ) : (
            <>
              Saved for <b className="tp-break">{done.email}</b>. You chose no emails, so check back
              here for testing builds.
            </>
          )}
        </p>
        <Button
          className="u-btn"
          data-edit=""
          onClick={() => {
            editing.current = true
            setDone(null)
          }}
        >
          Edit answers
        </Button>
      </div>
    )
  }

  return (
    <form noValidate className="u-card tp-form" onSubmit={(e) => void submit(e)}>
      <Field.Root invalid={show(emailOk)} className="tp-field">
        <Field.Label className="u-row tp-label">
          <span>Email</span>
          <span className="tp-req">Required</span>
        </Field.Label>
        <Field.Control
          ref={emailInput}
          id="tp-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          maxLength={254}
          placeholder="name@example.com"
          className="u-input"
          data-size="lg"
          value={email}
          onChange={(e) => setEmail(e.currentTarget.value)}
        />
        {show(emailOk) && (
          <Field.Error match role="alert" className="u-row tp-error">
            <ErrorMark />
            Enter an email address like name@example.com.
          </Field.Error>
        )}
      </Field.Root>

      <Fieldset.Root
        className="u-list tp-fieldset"
        data-invalid={show(fwOk) ? '' : undefined}
        aria-describedby={show(fwOk) ? 'tp-fw-error' : undefined}
      >
        <Fieldset.Legend className="u-row tp-label">
          <span>Frameworks you would test</span>
          <span className="tp-req">One or more</span>
        </Fieldset.Legend>
        <ToggleGroup
          multiple
          value={picked}
          onValueChange={(next) => setPicked([...next] as string[])}
          className="u-row tp-chips"
          aria-label="Frameworks"
        >
          {choices.map((f, i) => (
            <Toggle
              key={f.id}
              value={f.id}
              ref={i === 0 ? firstFw : undefined}
              data-fw={f.id}
              className="u-btn tp-chip"
            >
              <span aria-hidden="true" className="ds-dot" style={{ background: f.color }} />
              {f.label}
              <span aria-hidden="true" className="u-meta">
                {picked.includes(f.id) ? '✓' : '+'}
              </span>
            </Toggle>
          ))}
        </ToggleGroup>
        {show(fwOk) && (
          <p id="tp-fw-error" role="alert" className="u-row tp-error">
            <ErrorMark />
            Pick at least one framework.
          </p>
        )}
      </Fieldset.Root>

      <Field.Root invalid={show(ghOk)} className="tp-field">
        <Field.Label className="u-row tp-label">
          <span>GitHub username</span>
          <span className="tp-req">Optional</span>
        </Field.Label>
        <div className="u-row u-field" data-affix="">
          <span aria-hidden="true">github.com/</span>
          <Field.Control
            ref={githubInput}
            id="tp-gh"
            name="github"
            type="text"
            autoComplete="username"
            spellCheck={false}
            maxLength={40}
            placeholder="your-handle"
            value={github}
            onChange={(e) => setGithub(e.currentTarget.value)}
          />
        </div>
        {show(ghOk) && (
          <Field.Error match role="alert" className="u-row tp-error">
            <ErrorMark />
            Use a GitHub username: letters, numbers and single dashes, up to 39.
          </Field.Error>
        )}
        <Field.Description className="u-note">
          With it, we can invite you to the repository.
        </Field.Description>
      </Field.Root>

      <label className="tp-consent">
        <Checkbox.Root
          id="tp-consent"
          name="consent"
          checked={consent}
          onCheckedChange={(next) => setConsent(next)}
          className="u-row tp-check"
          aria-labelledby="tp-consent-label"
        >
          <Checkbox.Indicator className="tp-checkmark">
            <Icon name="check" size={12} />
          </Checkbox.Indicator>
        </Checkbox.Root>
        <span id="tp-consent-label">
          Email me about early access. Reply to any email and we stop.
        </span>
      </label>

      {serverError && (
        <p role="alert" className="u-row tp-error" data-server-error="">
          <ErrorMark />
          {serverError}
        </p>
      )}
      <div className="u-row tp-submitrow">
        <Button
          type="submit"
          className="u-btn"
          data-variant="primary"
          aria-disabled={sending || undefined}
        >
          {sending ? 'Sending…' : 'Apply for early access'}
        </Button>
        <span className="u-note">We read every application by hand.</span>
      </div>
    </form>
  )
}
