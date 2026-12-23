import { useRoute } from "@hamur/adapter-react"
import type { ReactNode } from "react"
import { Case } from "../../../ui/app/components/parts.tsx"
import { useShortcutsOn } from "../../../ui/app/lib/shortcuts.ts"
import { appTextPath, frameworkPath, pickerPath, readAppChoice, type AppChoice } from "../../data/choices.ts"
import { FRAMEWORKS, factsOf, frameworkOf, guideUrl, titleOf, type Framework } from "../../data/frameworks.ts"
import { appPrompt } from "../../data/prompt.ts"
import { AppOptions } from "./AppOptions.tsx"
import { FrameworkCaps } from "./FrameworkCaps.tsx"
import { PromptLinks } from "./PromptLinks.tsx"
import { PromptPane } from "./PromptPane.tsx"
import { useAddress, useCaseKeys, useTextAlternate } from "./usePicker.ts"

/** The choices, and the prompt they make. On the page of one `framework` its facts take the place of the caps. */
export function Picker({ framework: only, children }: { framework?: Framework; children?: ReactNode }) {
  const choice = readAppChoice(useRoute().query, only?.id)
  const framework = frameworkOf(choice.from)
  const go = useAddress()
  const board = useCaseKeys()
  const pathOf = only ? frameworkPath : pickerPath
  const set = (next: AppChoice) => go(pathOf(next))
  useTextAlternate(appTextPath(choice))
  return (
    <Case join ref={board} className="mv-pick">
      <div className="mv-left" data-info={only ? "" : undefined}>
        {only ? (
          children
        ) : (
          <FrameworkCaps letters list={FRAMEWORKS} value={choice.from} onPick={(from) => set({ ...choice, from })} />
        )}
        <AppOptions choice={choice} onChange={set}>
          {!only && <LetterKeys />}
        </AppOptions>
      </div>
      <PromptPane
        subject={choice.from}
        text={appPrompt(choice)}
        title={titleOf(framework)}
        facts={factsOf(framework)}
        letter="C"
      >
        <PromptLinks path={pathOf(choice)} textPath={appTextPath(choice)} guide={guideUrl(framework)} />
      </PromptPane>
    </Case>
  )
}

function LetterKeys() {
  const [on, set] = useShortcutsOn()
  return (
    <button type="button" className="mv-letters" onClick={() => set(!on)}>
      Letter keys: {on ? "on" : "off"}
    </button>
  )
}
