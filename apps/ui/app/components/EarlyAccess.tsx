/**
 * The early-access form on `/apply`: email and the frameworks (both required), a GitHub username
 * (optional), the consent checkbox; the received state once saved. It sends only the fields the
 * worker stores (`POST /api/applications`). The first invalid answer takes focus on submit; the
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
import { EMAIL, GITHUB, frameworkById, frameworks } from '../../../ui-showcase/src/shared'
import { Cap } from './Cap'
import { Icon } from './icons'
import { Case } from './parts'

/** The worker accepts the same (`FRAMEWORKS` in `apps/ui-showcase/worker/index.ts`). */
const choices = ['react', 'vue', 'svelte', 'solid', 'angular'].map((id) => frameworkById(id)!)

function ErrorMark() {
  return <Icon name="alert" size={18} />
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
      <Case ref={doneRef} role="status" tabIndex={-1} className="tp-case tp-done" data-done="">
        <h2>You are in line.</h2>
        <p>
          {done.consent ? (
            <>
              We write to <b>{done.email}</b> when a testing build is ready for {list(labels)}.
              Nothing is sent before then.
            </>
          ) : (
            <>
              Saved for <b>{done.email}</b>. You chose no emails, so check back here for testing
              builds.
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
      </Case>
    )
  }

  return (
    <Case className="tp-case">
      <form noValidate className="tp-form" onSubmit={(e) => void submit(e)}>
        <Field.Root invalid={show(emailOk)}>
          <Field.Label className="tp-label">Email</Field.Label>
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
            <Field.Error match role="alert" className="tp-error">
              <ErrorMark />
              Enter an email address like name@example.com.
            </Field.Error>
          )}
        </Field.Root>

        <Fieldset.Root
          className="tp-fieldset"
          aria-describedby={show(fwOk) ? 'tp-fw-error' : undefined}
        >
          <Fieldset.Legend className="tp-label">Frameworks you would test</Fieldset.Legend>
          <ToggleGroup
            multiple
            value={picked}
            onValueChange={(next) => setPicked([...next] as string[])}
            className="tp-picks"
            aria-label="Frameworks"
          >
            {choices.map((f, i) => (
              <Toggle
                key={f.id}
                value={f.id}
                ref={i === 0 ? firstFw : undefined}
                data-fw={f.id}
                className="u-cap"
                style={{ width: 'auto' }}
              >
                {f.label}
              </Toggle>
            ))}
          </ToggleGroup>
          {show(fwOk) && (
            <p id="tp-fw-error" role="alert" className="tp-error">
              <ErrorMark />
              Pick at least one framework.
            </p>
          )}
        </Fieldset.Root>

        <Field.Root invalid={show(ghOk)}>
          <Field.Label className="tp-label">GitHub username, if you have one</Field.Label>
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
              value={github}
              onChange={(e) => setGithub(e.currentTarget.value)}
            />
          </div>
          {show(ghOk) && (
            <Field.Error match role="alert" className="tp-error">
              <ErrorMark />
              Use a GitHub username: letters, numbers and single dashes, up to 39.
            </Field.Error>
          )}
        </Field.Root>

        <label className="tp-consent">
          <Checkbox.Root
            id="tp-consent"
            name="consent"
            checked={consent}
            onCheckedChange={(next) => setConsent(next)}
            className="tp-check"
            aria-labelledby="tp-consent-label"
          >
            <Checkbox.Indicator className="tp-checkmark">
              <Icon name="check" size={16} />
            </Checkbox.Indicator>
          </Checkbox.Root>
          <span id="tp-consent-label">Write to me when a build is ready for my frameworks</span>
        </label>

        {serverError && (
          <p role="alert" className="tp-error" data-server-error="">
            <ErrorMark />
            {serverError}
          </p>
        )}
        <div className="tp-send">
          <Cap type="submit" lit size={68} width={3.4} aria-disabled={sending || undefined}>
            {sending ? (
              'Sending…'
            ) : (
              <span className="tp-apply">
                Apply <Icon name="enter" />
              </span>
            )}
          </Cap>
          <span>
            No account. <a href="/privacy#stored">What we store</a>
          </span>
        </div>
      </form>
    </Case>
  )
}
