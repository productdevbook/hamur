import type { ReactNode } from "react"
import { CopyButton } from "../../../ui/app/components/parts.tsx"
import { BUN, DIFFERS, HOSTS, LIBRARIES, NODE, PLUGINS, frameworkOf } from "../../data/frameworks.ts"
import { Marked } from "./Marked.tsx"

const listed = (names: string[], word: string) => `${names.slice(0, -1).join(", ")} ${word} ${names.at(-1)}`

const SERVERS = HOSTS.filter(({ id }) => id !== "static").map(({ id, name }) =>
  id === "node" ? `${name} ${NODE} or newer` : name,
)

const QUESTIONS = [
  [
    "Can I go back?",
    "Yes, until you merge. The work is on a new branch, main is not touched, and `git switch main` opens the old app. Old code waits in `old/` and is deleted only after you say yes.",
  ],
  [
    "How long does it take?",
    "We have no number to give: it depends on the app. Where there is a codemod you can find out first. `bunx hamur migrate next` changes nothing in your app: it writes a list of every use, with its file and line, and says which ones are left to do by hand.",
  ],
  [
    "What is not moved?",
    "What the guides mark “none”: Hamur has no equivalent for it today. In SvelteKit that is, for example, `applyAction`: `useAction(fn)` holds the result. Your packages stay the ones you have, your data stays where it is, and a backend in another language keeps running.",
  ],
  [
    "Can it go live in parts?",
    "Yes. A `proxy` route rule sends the URLs that have not moved to the old deployment. Choose “Part by part” above and the prompt says so.",
  ],
  [
    "Do I need Bun?",
    `Yes, ${BUN} or newer, to develop and build. The finished app runs on ${listed(SERVERS, "or")}, or as static files.`,
  ],
  [
    "Is my framework missing?",
    `Press ${frameworkOf("other").key}. There is no guide then, so the agent makes the list itself from the docs. Hamur runs ${listed(
      LIBRARIES.map(({ name }) => name),
      "and",
    )}. With another UI library the agent stops and asks.`,
  ],
] as const

const Plugin = ({ agent, commands }: (typeof PLUGINS)[number]): ReactNode => (
  <>
    <h3>{agent}</h3>
    <div className="u-codeblock">
      <CopyButton text={commands.join("\n")} said="Commands copied" aria-label={`Copy the commands for ${agent}`} />
      <div className="u-code">
        <pre tabIndex={0} role="region" aria-label={`Commands for ${agent}`}>
          <code>{commands.join("\n")}</code>
        </pre>
      </div>
    </div>
  </>
)

export const Questions = () => (
  <>
    <div>
      <h2>Before you paste it</h2>
      <details id="differs" className="u-details" open>
        <summary>What is different after the move?</summary>
        <p>A few things, by design. The agent lists where your app meets them:</p>
        <ul>
          {DIFFERS.map((line) => (
            <li key={line}>
              <Marked>{line}</Marked>
            </li>
          ))}
        </ul>
      </details>
      {QUESTIONS.map(([question, answer]) => (
        <details key={question} className="u-details">
          <summary>{question}</summary>
          <p>
            <Marked>{answer}</Marked>
          </p>
        </details>
      ))}
    </div>
    <div className="mv-plugin">
      <h2>With the plugin</h2>
      <p>The prompt works without it. With it, the agent has the skill on your machine and starts from one command.</p>
      {PLUGINS.map((plugin) => (
        <Plugin key={plugin.agent} {...plugin} />
      ))}
    </div>
  </>
)
