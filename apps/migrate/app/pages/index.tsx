import { Link } from "@hamur/adapter-react"
import { Cap } from "../../../ui/app/components/Cap.tsx"
import { uiPath } from "../../data/choices.ts"
import { FRAMEWORKS, REPOSITORY_URL, SERVER_URL, TARGETS, UI_LIBRARIES, pagePath } from "../../data/frameworks.ts"
import { Picker } from "../components/Picker.tsx"
import { Questions } from "../components/Questions.tsx"
import { Closing, Hero, Section } from "../components/Sections.tsx"
import { Shell } from "../components/Shell.tsx"
import { StaysYours } from "../components/StaysYours.tsx"
import { Steps } from "../components/Steps.tsx"

const codemods = FRAMEWORKS.filter(({ codemod }) => codemod).length
const guides = FRAMEWORKS.filter(({ guide, rules }) => guide && !rules).length

export default function Home() {
  return (
    <Shell>
      <Hero
        title="What does your app run on?"
        lead={
          <>
            Press it, copy the prompt, paste it into your coding agent.{" "}
            <span className="mv-wide">It moves the app to Hamur, on a new branch.</span>
          </>
        }
      >
        <Picker />
      </Hero>
      <Section id="steps" ground="soft">
        <Steps />
      </Section>
      <Section className="mv-yours">
        <StaysYours />
      </Section>
      <Section
        id="frameworks"
        ground="night"
        title="What there is for each"
        lead={`${codemods} have a codemod, ${guides} have a guide for the whole app. For the rest the skill says how to go on without one.`}
      >
        <ul className="mv-facts">
          {FRAMEWORKS.map((framework) => (
            <li key={framework.id}>
              <Link to={pagePath(framework)}>
                <span className="u-cap" aria-hidden="true">
                  {framework.key}
                </span>
                <b>{framework.name}</b>
                <span className="mv-about">{framework.about}</span>
                <span className="mv-guide" data-none={framework.guide ? undefined : ""}>
                  {framework.guide ? "Guide" : "No guide"}
                </span>
                {framework.codemod ? <code>hamur migrate {framework.codemod}</code> : <span>No codemod, by hand</span>}
              </Link>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Already moved" className="mv-moved">
        <div>
          <figure>
            <a href="https://fumadocs.hamur.dev">
              <img
                src="/moved/fumadocs.webp"
                width={1280}
                height={800}
                alt="The Fumadocs docs on Hamur"
                loading="lazy"
              />
            </a>
            <figcaption>
              <h3>The Fumadocs docs, from Next.js</h3>
              1,400 prerendered pages in three languages, from one Cloudflare Worker. A port, not the official site.{" "}
              <a href="https://fumadocs.hamur.dev">fumadocs.hamur.dev</a>
            </figcaption>
          </figure>
          <ul>
            <li>
              <h3>A bookstore, from Next.js</h3>
              The Next.js books demo, with search and filters, on one Cloudflare Worker and D1.{" "}
              <a href="https://books.hamur.dev">books.hamur.dev</a>
            </li>
            <li>
              <h3>hamur.dev, from React Router</h3>
              The site of Hamur UI ran on React Router and Vite.{" "}
              <a href={`${REPOSITORY_URL}/blob/main/apps/ui/MOVING.md`}>What the move changed</a>
            </li>
            <li>
              <h3>A small app you can read</h3>A React Router app after its move, built in CI with every change.{" "}
              <a href={`${REPOSITORY_URL}/tree/main/examples/from-react-router`}>examples/from-react-router</a>
            </li>
          </ul>
        </div>
      </Section>
      <Section ground="soft" className="mv-only">
        <div>
          <h2>Only the components?</h2>
          <p>An app can keep its framework and move its component library to Hamur UI. That is another prompt.</p>
        </div>
        <div>
          {UI_LIBRARIES.map(({ id, name }) => (
            <Cap key={id} href={uiPath({ library: id, to: TARGETS[0]!.id })} lit style={{ width: "auto" }}>
              {name}
            </Cap>
          ))}
        </div>
      </Section>
      <Section id="questions" className="mv-ask">
        <Questions />
      </Section>
      <Closing title="Your app, on a branch.">
        <a className="u-btn" data-variant="primary" href="#main">
          Pick your framework
        </a>
        <a className="u-btn" data-size="lg" href={SERVER_URL}>
          What Hamur is
        </a>
      </Closing>
    </Shell>
  )
}
