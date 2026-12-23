import { CopyButton } from "../../../ui/app/components/parts.tsx"
import { SITE_URL } from "../../data/frameworks.ts"

/** Beside the copy button: the address of these choices, the prompt as plain text, and the guide. */
export function PromptLinks({ path, textPath, guide }: { path: string; textPath: string; guide?: string }) {
  return (
    <>
      <CopyButton text={`${SITE_URL}${path}`} said="Link copied" done="Link copied" className="mv-link">
        Copy link
      </CopyButton>
      <a href={textPath} data-text="">
        As text
      </a>
      {guide && <a href={guide}>Guide</a>}
    </>
  )
}
