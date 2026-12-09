/** Privacy and terms: what the site stores now, in plain words. */
import { footer, header } from '../layout'

const section = (id: string, n: string, title: string, body: string) => `
  <section aria-labelledby="${id}" class="grid gap-4 border-b border-line py-10 md:grid-cols-[200px_minmax(0,1fr)] md:gap-8">
    <p class="label m-0 text-dim">(${n})</p>
    <div class="flex max-w-[680px] flex-col gap-4">
      <h2 id="${id}" class="m-0 text-[clamp(28px,3vw,40px)] leading-none font-semibold tracking-[-0.04em]">${title}</h2>
      ${body}
    </div>
  </section>`
const p = (text: string) => `<p class="m-0 text-base leading-relaxed text-body">${text}</p>`
const list = (items: string[]) =>
  `<ul class="m-0 flex list-none flex-col border-t border-line p-0">${items
    .map(
      (item) =>
        `<li class="border-b border-line py-3 text-base leading-relaxed text-body">${item}</li>`,
    )
    .join('')}</ul>`

export function render(root: HTMLElement) {
  document.title = 'Privacy and terms'
  root.innerHTML = `
  <div class="min-h-screen bg-ground text-ink">
    ${header('privacy')}
    <main class="px-4 pt-[clamp(48px,6vw,96px)] pb-10 sm:px-[clamp(16px,3vw,40px)]">
      <p class="label m-0 text-dim">Privacy · Terms</p>
      <h1 class="m-0 mt-4 mb-8 text-[clamp(48px,6vw,96px)] leading-[0.88] font-semibold tracking-poster">What we <span class="accent">keep.</span></h1>
      ${section(
        'stored',
        '01',
        'What we store',
        `${p('There is no account and no sign-in. We store only what you type into a form here:')}
        ${list([
          '<strong class="text-ink">An application</strong>: your email, the frameworks you picked, your GitHub username and a name idea if you gave them, whether you agreed to emails, and when you applied.',
          '<strong class="text-ink">A name suggestion</strong>: the name and when it was added. If you voted from this browser, the email you vote with is kept with it so the board can mark it as yours; it is never shown.',
          '<strong class="text-ink">Votes</strong>: the email you vote with, the names you voted for, and a cookie (<code>voter</code>, HttpOnly) that keeps you voting as that email in this browser.',
          '<strong class="text-ink">For rate limits</strong>: a one-way hash of your IP address with each form you send, so one address cannot flood the board. The address itself is not stored.',
        ])}
        ${p('We count visits with Yuva Analytics, which stores nothing on your device and keeps no address.')}`,
      )}
      ${section(
        'use',
        '02',
        'How we use it',
        `${p('Applications decide who gets early access first. If you agreed, we write to your email when components open up for your frameworks; reply to any of those emails and we stop. With a GitHub username we may invite you to the repository.')}
        ${p('Name suggestions and vote counts are public on the name board. Emails are never shown to anyone else and never sold or shared.')}`,
      )}
      ${section(
        'delete',
        '03',
        'Changing or deleting it',
        p(
          'Send the application again with the same email to change your answers. To have your application, suggestions and votes deleted, write to the address in the emails we send, or open an issue at <a class="text-ink" href="https://github.com/productdevbook" rel="noreferrer">github.com/productdevbook</a> without your email in it and we will reach out.',
        ),
      )}
      ${section(
        'terms',
        '04',
        'Terms',
        `${p('This is an early preview, provided as it is. It can change or stop at any time, and the packages are not published under their final name.')}
        ${p('Suggest names in good faith. We hide names that are offensive, impersonate someone or are spam, and the shortlist is checked for npm, GitHub and trademark conflicts before any vote counts.')}`,
      )}
      <div class="pt-6">${footer()}</div>
    </main>
  </div>`
  return () => {}
}
