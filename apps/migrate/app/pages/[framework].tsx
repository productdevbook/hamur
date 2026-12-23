import { Link, useRoute } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import { Command } from "../../../ui/app/components/parts.tsx"
import { PAGES, choicesOf, fromOf, guideUrl, libraryOf, pagePath, type Framework } from "../../data/frameworks.ts"
import { FRAMEWORK_PAGES, type FrameworkPage } from "../../data/pages.ts"
import { Marked } from "../components/Marked.tsx"
import { Picker } from "../components/Picker.tsx"
import { Closing, Hero, NameMap, Section } from "../components/Sections.tsx"
import { Shell } from "../components/Shell.tsx"

export const meta = {
  validate: ({ params }) => PAGES.some(({ id }) => id === params.framework),
} satisfies PageMeta

const RUNS = [
  ["", "The report", "Writes hamur-migration.md: every use, with file and line, and what replaces it."],
  [" --write --dry-run", "The dry run", "Shows each file it would rewrite, move or delete. Read the deletes."],
  [" --write", "The move", "Does it. Committed alone, so git can bring back every file."],
] as const

function screensOf(framework: Framework) {
  if (framework.rules) return "stay as they are: only the rules move"
  if (framework.library) {
    const { name, adapter } = libraryOf(framework.library)
    return (
      <>
        stay in {name}, with <code>{adapter}</code>
      </>
    )
  }
  const names = choicesOf(framework).map(({ name }) => name)
  return names.length > 0
    ? `in ${names.slice(0, -1).join(", ")} or ${names.at(-1)}`
    : "the agent reads them from the code"
}

function Facts({ framework }: { framework: Framework }) {
  const guide = guideUrl(framework)
  return (
    <dl className="mv-info">
      <div>
        <dt>About</dt>
        <dd>{framework.about}</dd>
      </div>
      <div>
        <dt>Screens</dt>
        <dd>{screensOf(framework)}</dd>
      </div>
      <div>
        <dt>Codemod</dt>
        <dd>
          {framework.codemod ? <code>bunx hamur migrate {framework.codemod}</code> : "None. The move is by hand."}
        </dd>
      </div>
      <div>
        <dt>Guide</dt>
        <dd>
          {guide ? (
            <a href={guide}>{guide.replace("https://", "")}</a>
          ) : (
            "None. The agent makes the list from your code."
          )}
        </dd>
      </div>
    </dl>
  )
}

const Points = ({ title, items }: { title: string; items: string[] }) => (
  <div>
    <h3>{title}</h3>
    <ul>
      {items.map((item) => (
        <li key={item}>
          <Marked>{item}</Marked>
        </li>
      ))}
    </ul>
  </div>
)

function Work({ framework, page }: { framework: Framework; page: FrameworkPage }) {
  if (framework.codemod && page.codemod)
    return (
      <Section
        ground="night"
        title="What the codemod does"
        lead="Three commands, in this order. The first two change nothing in your app."
      >
        <ul className="mv-runs">
          {RUNS.map(([flags, name, text]) => (
            <li key={name}>
              <Command command={`bunx hamur migrate ${framework.codemod}${flags}`} label={name} />
              <h3>{name}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ul>
        <div className="mv-share">
          <Points title="It does" items={page.codemod.does} />
          <Points title="It leaves to the agent" items={page.codemod.leaves} />
        </div>
      </Section>
    )
  return (
    <Section ground="night" className="mv-by-hand">
      <div>
        <h2>No codemod for this one</h2>
        <p className="mv-lead">
          {framework.rules
            ? "Nothing is rewritten by a command. The agent carries the rules over by hand, and tests each one."
            : "Nothing is rewritten by a command. The agent moves the files by hand, one part at a time, and checks each part before the next."}
        </p>
      </div>
      <ol>
        {page.order?.map((step) => (
          <li key={step}>
            <Marked>{step}</Marked>
          </li>
        ))}
      </ol>
    </Section>
  )
}

export default function From() {
  const { params } = useRoute()
  const at = PAGES.findIndex(({ id }) => id === params.framework)
  const framework = PAGES[at]
  if (!framework) return null
  const next = PAGES[(at + 1) % PAGES.length]!
  const page = FRAMEWORK_PAGES[framework.id as keyof typeof FRAMEWORK_PAGES]
  const guide = guideUrl(framework)
  return (
    <Shell>
      <Hero
        crumb={
          <>
            <Link to="/">All frameworks</Link>
            <span>{framework.name}</span>
          </>
        }
        title={fromOf(framework)}
        lead={<Marked>{page.lead}</Marked>}
      >
        <Picker framework={framework}>
          <Facts framework={framework} />
        </Picker>
      </Hero>
      <Section
        title="What becomes what"
        lead={
          guide ? (
            <>
              A few rows. <a href={guide}>The guide has all of them</a>, with worked examples.
            </>
          ) : (
            "There is no guide for this one. These are the rows the agent starts from; it makes the rest from your code and the docs."
          )
        }
      >
        <NameMap rows={page.becomes} />
      </Section>
      <Work framework={framework} page={page} />
      <Section ground="soft" title="What goes wrong most">
        <ul className="mv-wrong">
          {page.wrong.map(({ title, text }) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>
                <Marked>{text}</Marked>
              </p>
            </li>
          ))}
        </ul>
      </Section>
      <Closing title="Paste it, then read the branch.">
        <a className="u-btn" data-variant="primary" href="#main">
          Back to the prompt
        </a>
        <Link className="u-btn" data-size="lg" to={pagePath(next)}>
          {fromOf(next)}
        </Link>
      </Closing>
    </Shell>
  )
}
