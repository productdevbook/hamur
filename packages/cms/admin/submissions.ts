import { formFields } from "../src/form.ts"
import { collectionLabel } from "../src/label.ts"
import type { AdminCollection } from "../src/server/admin/types.ts"
import type { FormRoom } from "../src/server/form-room.ts"
import type { Submission } from "../src/server/submissions.ts"
import { segment } from "./api.ts"
import type { DashboardContext } from "./dashboard.ts"
import { el } from "./dom.ts"
import { isFilling, receivedPage, roomLine } from "./received.ts"

const textOf = (value: unknown): string => {
  if (typeof value === "string") return value
  if (typeof value === "boolean") return value ? "Yes" : "No"
  return Array.isArray(value) ? value.map(textOf).join(", ") : JSON.stringify(value)
}

/** The messages visitors sent with a form. */
export function submissionsPage({ collection, ...ctx }: DashboardContext & { collection: AdminCollection }): {
  element: HTMLElement
  loaded: Promise<void>
} {
  const { doc } = ctx
  const labels = new Map(formFields(collection.schema).map(({ name, label }) => [name, label]))
  return receivedPage<Submission, FormRoom>({
    ctx,
    title: collectionLabel(collection),
    path: `forms/${segment(collection.name)}`,
    noun: "message",
    place: "this form",
    statuses: [
      ["new", "New"],
      ["done", "Done"],
      ["spam", "Spam"],
    ],
    show: ({ data }) =>
      el(
        doc,
        "dl",
        {},
        Object.entries(data).flatMap(([name, value]) => [
          el(doc, "dt", {}, [labels.get(name) ?? name]),
          el(doc, "dd", { class: "cms-message" }, [textOf(value)]),
        ]),
      ),
    room: {
      // The site is told of once its forms together are 80 % full.
      text: ({ form, site }) =>
        roomLine(
          isFilling(site)
            ? [
                ["", form],
                ["all forms of the site: ", site],
              ]
            : [["", form]],
          "message",
        ),
      warns: ({ form, site }) => isFilling(form) || isFilling(site),
      count: ({ form, site }, _status, by) => ({
        form: { ...form, count: form.count + by },
        site: { ...site, count: site.count + by },
      }),
    },
  })
}
