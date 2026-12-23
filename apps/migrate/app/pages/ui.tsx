import { Link, useRoute } from "@hamur/adapter-react"
import { Cap } from "../../../ui/app/components/Cap.tsx"
import { Case } from "../../../ui/app/components/parts.tsx"
import { readUiChoice, uiPath, uiTextPath, type UiChoice } from "../../data/choices.ts"
import { TARGETS, UI_LIBRARIES, UI_URL, libraryOf, uiLibraryOf, type LibraryId } from "../../data/frameworks.ts"
import { uiPrompt } from "../../data/prompt.ts"
import { BASE_UI_NOTES, FROM_BASE_UI, FROM_SHADCN } from "../../data/ui-pages.ts"
import { Closing, Hero, NameMap, Section } from "../components/Sections.tsx"
import { PromptLinks } from "../components/PromptLinks.tsx"
import { PromptPane } from "../components/PromptPane.tsx"
import { Shell } from "../components/Shell.tsx"
import { useAddress, useCaseKeys, useTextAlternate } from "../components/usePicker.ts"

function UiPicker({ choice }: { choice: UiChoice }) {
  const go = useAddress()
  const board = useCaseKeys()
  const set = (next: UiChoice) => go(uiPath(next))
  useTextAlternate(uiTextPath(choice))
  return (
    <Case join ref={board} className="mv-pick">
      <div className="mv-left">
        <div className="mv-libraries" role="group" aria-label="Component library">
          {UI_LIBRARIES.map(({ id, key, name, about }) => (
            <Cap
              key={id}
              width={1}
              className="mv-cap"
              data-key={key}
              aria-pressed={id === choice.library}
              aria-keyshortcuts={key}
              onClick={() => set({ ...choice, library: id })}
            >
              <b aria-hidden="true">{key}</b>
              <span>{name}</span>
              <small>{about}</small>
            </Cap>
          ))}
        </div>
        <label className="mv-field">
          <span>The app is in</span>
          <select value={choice.to} onChange={(e) => set({ ...choice, to: e.target.value as LibraryId })}>
            {TARGETS.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <p className="mv-info">
          No command does either move. The agent goes component by component, and tries each one with the keyboard.
        </p>
      </div>
      <PromptPane
        subject={choice.library}
        text={uiPrompt(choice)}
        title={`${uiLibraryOf(choice.library).name} to Hamur UI`}
        facts={`In ${libraryOf(choice.to).name}, no codemod, by hand`}
        letter="C"
      >
        <PromptLinks path={uiPath(choice)} textPath={uiTextPath(choice)} />
      </PromptPane>
    </Case>
  )
}

export default function UiLibraries() {
  const choice = readUiChoice(useRoute().query)
  return (
    <Shell>
      <Hero
        title="What are your components?"
        lead="Two libraries have pages in the docs that say what changes. For those two there is a prompt."
      >
        <UiPicker choice={choice} />
      </Hero>
      <Section
        title="From Base UI"
        lead={`Hamur UI is a port of it. ${BASE_UI_NOTES} component pages also name a small difference, such as a popup that no longer needs its Portal.`}
      >
        <p>
          <b>In {libraryOf(choice.to).name}</b>
        </p>
        <NameMap rows={FROM_BASE_UI[choice.to] ?? []} />
      </Section>
      <Section
        ground="soft"
        title="From shadcn/ui"
        lead={
          <>
            The same names, variants and tokens. An app that ran <code>shadcn init</code> has the tokens already. These
            six work differently.
          </>
        }
      >
        <NameMap rows={FROM_SHADCN} />
      </Section>
      <Section className="mv-why">
        <div>
          <h2>Every other library</h2>
          <p>
            Radix UI, Headless UI, MUI and the rest: no page of the docs says what their components become, so there is
            no prompt here.
          </p>
          <p>
            <a href={`${UI_URL}/components`}>The component docs</a> show what each Hamur component takes, if you want to
            do it by hand.
          </p>
        </div>
        <div>
          <h2>Why not both in one prompt</h2>
          <p>
            The rule of the move is that no package is swapped on the way. When a page breaks, there is one place to
            look.
          </p>
          <p>So the app moves first, is merged, and then its components.</p>
        </div>
      </Section>
      <Closing title="First the app, then the buttons.">
        <Link className="u-btn" data-variant="primary" to="/">
          Move the app
        </Link>
        <a className="u-btn" data-size="lg" href={UI_URL}>
          See Hamur UI
        </a>
      </Closing>
    </Shell>
  )
}
