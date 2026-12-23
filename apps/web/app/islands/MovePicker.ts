import { defineIsland } from "@hamur/adapter-html"
import { FRAMEWORKS, factsOf, frameworkOf, titleOf } from "@hamur/migrate-site/data/frameworks"
import type { Framework, FrameworkId } from "@hamur/migrate-site/data/frameworks"
import { appPrompt } from "@hamur/migrate-site/data/prompt"
import { escapeHtml } from "../../lib/html.ts"
import { cap, command } from "../../lib/parts.ts"
import { one, pickOne } from "../utils/dom.ts"

interface Props extends Record<string, unknown> {
  /** The address of the home page: `app.baseURL`. */
  home: string
  /** Says in a sentence what there is for the framework, and shows its command. */
  full?: boolean
}

const helpFor = ({ guide, codemod, rules }: Framework): string =>
  codemod
    ? "A guide, and a command that lists what to change."
    : rules
      ? "A guide for the permission rules, not for a whole app."
      : guide
        ? "A guide. The move is by hand, or by your coding agent."
        : "No guide of its own yet. The prompt works from your code."

const prompt = (framework: Framework, { home, full }: Props): string => {
  const { id, guide, codemod } = framework
  return `<header><b>${escapeHtml(titleOf(framework))}</b><span>${escapeHtml(full ? helpFor(framework) : factsOf(framework))}</span></header>${full && codemod ? `<div class="sv-mv-cmd">${command(`bunx hamur migrate ${codemod}`)}</div>` : ""}<div class="sv-prompt-text" data-copy-box><pre tabindex="0" aria-label="The prompt">${escapeHtml(appPrompt({ from: id }))}</pre><footer><button type="button" class="u-btn" data-variant="primary" data-copy>Copy the prompt</button>${guide ? `<a href="${escapeHtml(home + guide)}">Read the guide</a>` : ""}</footer></div>`
}

/** The framework an app comes from, and the prompt that moves it. */
export default defineIsland<Props>({
  render(props) {
    const first = FRAMEWORKS[0]!
    return `<div class="sv-move"${props.full ? " data-full" : ""}><div class="sv-from" role="group" aria-label="Your app runs on">${FRAMEWORKS.map(({ id, name }) => cap(escapeHtml(name), undefined, { "aria-pressed": String(id === first.id), "data-from": id })).join("")}</div><div class="sv-prompt" data-prompt>${prompt(first, props)}</div></div>`
  },
  hydrate(el, props) {
    const box = one("[data-prompt]", el)
    pickOne(one(".sv-from", el), (key) => {
      box.innerHTML = prompt(frameworkOf(key.dataset.from as FrameworkId), props)
    })
  },
})
