import { Tabs } from "@hamur/ui-react/tabs"
import { Case } from "../../../ui/app/components/parts.tsx"
import { Marked } from "./Marked.tsx"

const STEPS = [
  {
    name: "Look",
    text: "The framework, the host, every URL, the checks. If something is uncommitted, it shows you and waits.",
    says: "It reads. What each URL answers today is saved in a file outside the repository.",
  },
  {
    name: "Ask once",
    text: "One message with only what the code does not say: what goes first, where it deploys, what must stay. Each question comes with the answer it would assume.",
    says: "It asks. Nothing is written yet.",
  },
  {
    name: "Set up",
    text: "A new branch. The codemod, where there is one, writes a report first, then shows a dry run, then does it.",
    says: "The codemod moved the pages. What it does not rewrite waits in `old/`, in the same folders.",
  },
  {
    name: "Move",
    text: "Config, layout, all pages, forms, endpoints, login, tests, deploy files. After each part: typecheck, build, the tests of the app, the saved URLs, a commit.",
    says: "`old/` is empty when the last part is moved. Every part is a commit.",
  },
  {
    name: "Finish",
    text: "Every URL answers as before, but for the few things that differ by design. It lists what moved, what is different, new variables and what can go. It asks before it deletes.",
    says: "`git switch main` still opens the old app. You merge, you deploy.",
  },
]

/** A file of the example app: where it is on main, after the setup, and after the move. */
const FILES = [
  ["app/page.tsx", "app/pages/index.tsx", "app/pages/index.tsx"],
  ["app/blog/[slug]/page.tsx", "app/pages/blog/[slug].tsx", "app/pages/blog/[slug].tsx"],
  ["app/layout.tsx", "old/app/layout.tsx", "app/layouts/default.tsx"],
  ["app/api/hello/route.ts", "old/app/api/hello/route.ts", "server/hello.ts"],
  ["middleware.ts", "old/middleware.ts", "server/index.ts"],
  ["next.config.ts", "old/next.config.ts", "hamur.config.ts"],
] as const

const SET_UP = 2
const FINISH = 4

function branchAt(step: number) {
  const files = FILES.map(([, setUp, moved]) => (step < SET_UP ? undefined : step === SET_UP ? setUp : moved))
  const waiting = files.filter((file) => file?.startsWith("old/")).length
  const rest = waiting ? `, ${waiting} wait in old/` : step === FINISH ? ", old/ waits for your yes" : ""
  return { files, state: step < SET_UP ? "no branch yet" : `${files.length - waiting} on Hamur${rest}` }
}

function Repository({ step }: { step: number }) {
  const { files, state } = branchAt(step)
  return (
    <Case className="mv-repo">
      <div className="mv-repo-head">
        <p>
          <b>main</b> an example Next.js app
        </p>
        <p>
          <b>the branch</b> {state}
        </p>
      </div>
      <ul>
        {FILES.map(([from], i) => {
          const file = files[i]
          const old = file?.startsWith("old/")
          return (
            <li key={from}>
              <code className="u-cap">{from}</code>
              <code
                className="u-cap"
                data-none={file ? undefined : ""}
                data-off={old ? "" : undefined}
                data-lit={file && !old ? "" : undefined}
              >
                {file ?? "no branch yet"}
              </code>
            </li>
          )
        })}
        <li>
          <code className="u-cap" data-none="">
            .env
          </code>
          <code className="u-cap" data-none="">
            never touched
          </code>
        </li>
      </ul>
      <p className="mv-says">
        <Marked>{STEPS[step]!.says}</Marked>
      </p>
    </Case>
  )
}

export const Steps = () => (
  <Tabs.Root defaultValue={SET_UP} orientation="vertical" className="mv-steps">
    <div>
      <h2>What the agent does</h2>
      <Tabs.List className="mv-step-list" aria-label="Steps" activateOnFocus>
        {STEPS.map(({ name, text }, i) => (
          <Tabs.Tab key={name} value={i} className="mv-step">
            <span className="u-cap" aria-hidden="true">
              {i + 1}
            </span>
            <span>
              <b>{name}</b> <span>{text}</span>
            </span>
          </Tabs.Tab>
        ))}
      </Tabs.List>
    </div>
    {STEPS.map(({ name }, i) => (
      <Tabs.Panel key={name} value={i} className="mv-step-panel">
        <Repository step={i} />
      </Tabs.Panel>
    ))}
  </Tabs.Root>
)
