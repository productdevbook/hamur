import { defineDevtoolsApp } from "hamur/app"
import type { AuthzExplanation } from "hamur/server"
import type { ActionRow, EntityTypeRow, PoliciesAnswer, PolicyRow } from "../dev/authz.ts"
import { element, tab, UI } from "../panel/ui.ts"
import { sourceLink } from "../source-link.ts"
import type { DecisionRow } from "../server/authz.ts"
import { contextValue, mergeDecisions, uidText } from "./authz-model.ts"

type Part = "policies" | "schema" | "decisions" | "explain"

const PARTS: Array<[Part, string]> = [
  ["policies", "Policies"],
  ["schema", "Schema"],
  ["decisions", "Decisions"],
  ["explain", "Explain"],
]
const OUTCOME_COLORS: Record<string, string> = { allow: "text-green", deny: "text-red", missing: "text-amber" }
const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))
const time = (epoch: number): string => new Date(epoch).toLocaleTimeString()

async function load<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init)
  const answer = (await response.json().catch(() => ({}))) as T & { error?: string }
  if (!response.ok) throw new Error(answer.error ?? `${url} answered ${response.status}`)
  return answer
}

const effectChip = (effect: string): HTMLElement =>
  element("span", { className: `${UI.chip} ${effect === "forbid" ? "text-red" : "text-green"}` }, effect)

export default defineDevtoolsApp({
  async init(canvas, ctx) {
    canvas.className = "flex flex-col flex-1 min-h-0"
    const strip = element("div", {
      className: "flex-none flex gap-0.5 px-3 pt-1 border-b border-line overflow-x-auto",
      role: "tablist",
    })
    strip.setAttribute("aria-label", "Authorization views")
    const note = element("p", { className: `m-0 px-4 py-1 ${UI.fail} empty:hidden` })
    note.dataset.error = ""
    const body = element("div", { className: "flex-1 min-h-0 overflow-auto" })
    canvas.append(strip, note, body)

    let part: Part = "policies"
    let set: PoliciesAnswer = { policies: [], entityTypes: [], actions: [] }
    let decisions: DecisionRow[] = []
    const form = { principal: "", action: "", resource: "", context: "" }
    let result: Node | undefined

    function paintStrip(): void {
      strip.replaceChildren(
        ...PARTS.map(([name, title]) => {
          const button = element("button", { type: "button", role: "tab", className: tab(name === part) }, title)
          button.dataset.part = name
          button.setAttribute("aria-selected", String(name === part))
          button.addEventListener("click", () => {
            part = name
            paint()
          })
          return button
        }),
      )
    }

    function policyItem(policy: PolicyRow): HTMLElement {
      const item = element(
        "details",
        { className: "border-b border-line" },
        element(
          "summary",
          { className: "flex items-center gap-3 min-h-9 px-4 cursor-pointer hover:bg-hover text-sm" },
          effectChip(policy.effect),
          element("strong", { className: "flex-none font-mono text-sm font-medium text-fg" }, policy.id),
          ...(policy.template ? [element("span", { className: UI.chip }, "template")] : []),
          element(
            "span",
            { className: "flex-1 min-w-0 font-mono text-xs text-fg-3 truncate" },
            `principal ${policy.principal} · action ${policy.action} · resource ${policy.resource}`,
          ),
          element("code", { className: "flex-none font-mono text-xs text-fg-3" }, sourceLink(policy.file, policy.line)),
        ),
        element(
          "pre",
          { className: "m-0 mx-4 mb-2 px-3 py-2 rounded-lg bg-field font-mono text-xs overflow-auto text-fg-2" },
          policy.text,
        ),
      )
      item.dataset.id = policy.id
      return item
    }

    function entityItem(type: EntityTypeRow): HTMLElement {
      const item = element(
        "li",
        { className: "flex flex-col gap-1 px-4 py-2.5 border-b border-line" },
        element("strong", { className: "font-mono text-sm font-medium text-fg" }, type.name),
        ...(type.parents.length ? [element("span", { className: UI.hint }, `in ${type.parents.join(", ")}`)] : []),
        ...(type.enum ? [element("span", { className: UI.hint }, `one of ${type.enum.join(", ")}`)] : []),
        ...type.attributes.map(({ name, type: text, required }) =>
          element("code", { className: "font-mono text-xs text-fg-2" }, `${name}${required ? "" : "?"}: ${text}`),
        ),
        ...(type.tags ? [element("code", { className: "font-mono text-xs text-fg-2" }, `tags: ${type.tags}`)] : []),
      )
      item.dataset.entity = type.name
      return item
    }

    function actionItem(action: ActionRow): HTMLElement {
      const item = element(
        "li",
        { className: "flex flex-col gap-1 px-4 py-2.5 border-b border-line" },
        element("strong", { className: "font-mono text-sm font-medium text-fg" }, action.name),
        ...(action.groups.length ? [element("span", { className: UI.hint }, `in ${action.groups.join(", ")}`)] : []),
        ...(action.appliesTo
          ? [
              element(
                "code",
                { className: "font-mono text-xs text-fg-2" },
                `appliesTo principal: ${action.appliesTo.principals.join(" | ")}, resource: ${action.appliesTo.resources.join(" | ")}, context: ${action.appliesTo.context}`,
              ),
            ]
          : []),
      )
      item.dataset.action = action.name
      return item
    }

    function decisionItem(row: DecisionRow): HTMLElement {
      const outcome = element(
        "span",
        { className: `flex-none w-14 font-mono text-xs ${OUTCOME_COLORS[row.outcome] ?? ""}` },
        row.outcome,
      )
      const cell = (width: string, text: string) =>
        element("span", { className: `flex-none ${width} font-mono text-xs text-fg-2 truncate`, title: text }, text)
      const item = element(
        "li",
        { className: "flex items-center gap-3 min-h-9 px-4 border-b border-line text-sm" },
        element("span", { className: "flex-none w-20 text-xs text-fg-3" }, time(row.time)),
        cell("w-16", row.requestId.slice(0, 8)),
        cell("w-36", row.principal ? uidText(row.principal) : "–"),
        cell("w-24", row.action),
        cell("w-40", uidText(row.resource)),
        outcome,
        cell("w-40", row.determining.map(({ id }) => id).join(", ") || "–"),
        cell("w-32", row.errors.map(({ id }) => id).join(", ") || "–"),
        element("span", { className: "flex-none w-10 text-xs text-fg-3" }, String(row.entities)),
        element("span", { className: "flex-none w-16 text-xs text-fg-3" }, `${row.ms.toFixed(1)} ms`),
      )
      item.dataset.outcome = row.outcome
      item.dataset.action = row.action
      item.dataset.resource = uidText(row.resource)
      return item
    }

    function explanation(answer: AuthzExplanation): HTMLElement {
      const policyOf = new Map(set.policies.map((policy) => [policy.id, policy]))
      const box = element(
        "div",
        { className: "flex flex-col gap-2 py-2" },
        element("strong", { className: `font-mono text-sm ${OUTCOME_COLORS[answer.decision] ?? ""}` }, answer.decision),
        element(
          "span",
          { className: UI.hint },
          `${answer.determining.length ? (answer.decision === "deny" ? "Forbidden by" : "Permitted by") : "No policy applies: denied by default"}; ${answer.entities} entities loaded, ${answer.ms.toFixed(1)} ms`,
        ),
        ...answer.determining.map((found) => {
          const policy = policyOf.get(found.id)
          const entry = element(
            "div",
            { className: "flex flex-col gap-1" },
            element(
              "div",
              { className: "flex items-center gap-2" },
              effectChip(found.effect),
              element("strong", { className: "font-mono text-sm text-fg" }, found.id),
              element("code", { className: "font-mono text-xs text-fg-3" }, sourceLink(found.file, found.line)),
            ),
            ...(policy
              ? [
                  element(
                    "pre",
                    { className: "m-0 px-3 py-2 rounded-lg bg-field font-mono text-xs overflow-auto text-fg-2" },
                    policy.text,
                  ),
                ]
              : []),
          )
          entry.dataset.policy = found.id
          return entry
        }),
        ...answer.errors.map(({ id, message }) => {
          const entry = element("span", { className: UI.fail }, `Policy ${JSON.stringify(id)} erred: ${message}`)
          entry.dataset.erring = id
          return entry
        }),
      )
      box.dataset.decision = answer.decision
      return box
    }

    function explainForm(): HTMLElement {
      const output = element("div", { className: "px-4" })
      output.dataset.result = ""
      if (result) output.append(result)
      const field = (name: keyof typeof form, label: string, placeholder: string, list?: string) => {
        const input = element("input", {
          className: UI.field,
          name,
          placeholder,
          value: form[name],
          autocomplete: "off",
        })
        if (list) input.setAttribute("list", list)
        input.addEventListener("input", () => (form[name] = input.value))
        return element(
          "label",
          { className: "flex flex-col gap-0.5" },
          element("span", { className: UI.label }, label),
          input,
        )
      }
      const context = element("textarea", {
        className: `${UI.textarea} min-h-12`,
        name: "context",
        rows: 2,
        placeholder: '{ "ip": "127.0.0.1" }',
        value: form.context,
      })
      context.addEventListener("input", () => (form.context = context.value))
      const actions = element("datalist", { id: "authz-actions" })
      actions.append(...set.actions.map(({ name }) => element("option", { value: name })))
      const submit = element("button", { type: "submit", className: UI.primary }, "Explain")
      const formNode = element(
        "form",
        { className: "flex flex-col gap-2 p-4" },
        field("principal", "Principal", 'User::"7"'),
        field("action", "Action", "update", "authz-actions"),
        field("resource", "Resource", 'Document::"42"'),
        element(
          "label",
          { className: "flex flex-col gap-0.5" },
          element("span", { className: UI.label }, "Context (JSON)"),
          context,
        ),
        actions,
        element("div", {}, submit),
      )
      formNode.dataset.explain = ""
      formNode.addEventListener("submit", (event) => {
        event.preventDefault()
        void (async () => {
          submit.disabled = true
          try {
            const answer = await load<AuthzExplanation>("api/authz/explain", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                principal: form.principal,
                action: form.action,
                resource: form.resource,
                context: contextValue(form.context),
              }),
            })
            note.textContent = ""
            result = explanation(answer)
          } catch (error) {
            note.textContent = messageOf(error)
            result = undefined
          }
          submit.disabled = false
          output.replaceChildren(...(result ? [result] : []))
        })()
      })
      return element("div", {}, formNode, output)
    }

    function paint(): void {
      paintStrip()
      if (part === "policies")
        body.replaceChildren(
          set.policies.length
            ? element("div", {}, ...set.policies.map(policyItem))
            : element("p", { className: UI.notice }, "No policy"),
        )
      else if (part === "schema")
        body.replaceChildren(
          element("span", { className: `block mx-4 mt-2 ${UI.label}` }, "Entity types"),
          element("ul", { className: "m-0 p-0 list-none" }, ...set.entityTypes.map(entityItem)),
          element("span", { className: `block mx-4 mt-2 ${UI.label}` }, "Actions"),
          element("ul", { className: "m-0 p-0 list-none" }, ...set.actions.map(actionItem)),
        )
      else if (part === "decisions")
        body.replaceChildren(
          decisions.length
            ? element("ul", { className: "m-0 p-0 list-none" }, ...decisions.map(decisionItem))
            : element("p", { className: UI.notice }, "No check yet"),
        )
      else body.replaceChildren(explainForm())
    }

    let queued: ReturnType<typeof setTimeout> | undefined
    const offPush = ctx.on("devtools:authz", (data) => {
      const pushed = (data as { decisions?: DecisionRow[] }).decisions
      if (!Array.isArray(pushed)) return
      decisions = mergeDecisions(decisions, pushed)
      if (part !== "decisions" || queued !== undefined) return
      queued = setTimeout(() => {
        queued = undefined
        if (part === "decisions") paint()
      }, 50)
    })

    async function refresh(): Promise<void> {
      try {
        set = await load<PoliciesAnswer>("api/authz/policies")
        decisions = (await load<{ decisions: DecisionRow[] }>("api/authz/decisions")).decisions
        note.textContent = ""
      } catch (error) {
        note.textContent = messageOf(error)
      }
      if (part !== "explain") paint()
    }
    const offStatus = ctx.on("devtools:status", (data) => {
      if ((data as { server?: string }).server === "ready") void refresh()
    })

    paint()
    await refresh()

    return () => {
      offPush()
      offStatus()
      clearTimeout(queued)
    }
  },
})
