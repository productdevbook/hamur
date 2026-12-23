import { useRoute, useRouter } from "@hamur/adapter-react"
import { PickSheet, type PickGroup, type PickItem } from "../../../ui/app/components/PickSheet.tsx"
import { uiPath } from "../../data/choices.ts"
import { FRAMEWORKS, TARGETS, UI_LIBRARIES, fromOf, pagePath } from "../../data/frameworks.ts"

interface Item extends PickItem {
  href: string
}

const item = (group: string, label: string, href: string, mark: string): Item => ({
  id: href,
  label,
  group,
  mark,
  href,
})

const GROUPS: PickGroup<Item>[] = [
  {
    value: "Frameworks",
    items: FRAMEWORKS.map((framework) =>
      item(
        "Frameworks",
        fromOf(framework),
        pagePath(framework),
        framework.codemod ? "Codemod" : framework.guide ? "Guide" : "By hand",
      ),
    ),
  },
  {
    value: "UI libraries",
    items: UI_LIBRARIES.map(({ id, name }) =>
      item("UI libraries", `From ${name}`, uiPath({ library: id, to: TARGETS[0]!.id }), ""),
    ),
  },
  {
    value: "Site",
    items: [item("Site", "Questions", "/#questions", ""), item("Site", "What the agent does", "/#steps", "")],
  },
]

export default function SearchSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { navigate } = useRouter()
  const { path } = useRoute()
  return (
    <PickSheet<Item>
      label="Search"
      field="Framework or library"
      empty={(query) => `Nothing named “${query}”. “Another one” has a prompt for it.`}
      count={`${FRAMEWORKS.length - 1} frameworks, ${UI_LIBRARIES.length} UI libraries`}
      groups={GROUPS}
      here={GROUPS[0]!.items.find(({ href }) => href === path) ?? null}
      open={open}
      onOpenChange={onOpenChange}
      onPick={({ href }) => void navigate(href)}
    />
  )
}
