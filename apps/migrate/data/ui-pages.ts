import type { LibraryId } from "./frameworks.ts"
import type { Mapping } from "./pages.ts"

const row = (from: string, to?: string, note?: string): Mapping => ({ from, to, note })

/** How many component pages of Hamur UI name a difference to Base UI. */
export const BASE_UI_NOTES = 28

/** What changes in a file that used Base UI, by the library the app is in. */
export const FROM_BASE_UI: Partial<Record<LibraryId, Mapping[]>> = {
  react: [
    row(
      "@base-ui/react/dialog",
      "@hamur/ui-react/dialog",
      "Nothing else changes: props, parts, data attributes and errors are the same.",
    ),
  ],
  vue: [
    row("@base-ui/react/dialog", "@hamur/ui-vue/dialog"),
    row("onOpenChange={fn}", '@open-change="fn"', "The arguments are the same."),
    row("children", "the default slot", "A function child becomes a scoped slot."),
    row("className={(state) => …}", ':className="(state) => …"', "A plain string can be `class`."),
    row("render={<a />}", ":render=\"h('a')\""),
    row("ref", "the instance", "Read the element from `$el`."),
  ],
  svelte: [
    row("@base-ui/react/dialog", "@hamur/ui-svelte/dialog"),
    row("className", "class"),
    row("onClick", "onclick", "Callbacks such as `onOpenChange` keep their names."),
    row("render={<a />}", "a render snippet", "It spreads `props`."),
    row("children", "the children snippet"),
    row("ref", "bind:ref"),
  ],
  solid: [
    row("@base-ui/react/dialog", "@hamur/ui-solid/dialog"),
    row("render={<a />}", "render={(props) => <a {...props} />}"),
    row('className="…"', 'class="…"', "The function form stays `className`."),
    row("ref", "ref", "It is not called with `null` on unmount."),
  ],
  angular: [
    row("@base-ui/react/switch", "@hamur/ui-angular/switch", "Add the imports array to your component."),
    row("<Switch.Root>", "<span hamurSwitchRoot>", "On the element you choose."),
    row("onCheckedChange={fn}", '(checkedChange)="fn($event.checked)"'),
    row("style={(state) => …}", "[styleFn]"),
    row("ref", "a template reference variable", "State is on `exportAs`."),
  ],
}

/** The items of shadcn/ui that work differently on Hamur UI. */
export const FROM_SHADCN: Mapping[] = [
  row("form: react-hook-form", "Form and Field of Hamur UI", "Neither react-hook-form nor zod is installed."),
  row('sonner: toast("Saved")', 'toast.add({ title: "Saved" })', "`toast` takes the place of the `sonner` item."),
  row("calendar: Date", '"2026-11-12"', "Values are strings. `selected` is `value`."),
  row("chart: Recharts", "Unovis", "The container takes the data itself."),
  row("command: cmdk", "items on Command", "`onSelect` of an item is `onClick`."),
  row("carousel: Embla", "CSS scroll snap", "No carousel package is installed."),
]
