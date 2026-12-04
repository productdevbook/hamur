import { defineDevtoolsApp } from "hamur/app"
import type { MailListAnswer } from "./build/devtools.ts"
import type { MailSummary, OutboxRecord } from "./build/outbox.ts"
import { emlFileName, framedDocument, MAIL_CSP, parseProps } from "./devtools-model.ts"

type Part = "outbox" | "templates"
type Shown = "html" | "text" | "headers"

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
const BUTTON = `inline-flex items-center gap-1.5 h-6 px-2 rounded-md border-0 bg-transparent text-fg-2 ring-1 ring-inset ring-line-strong font-medium text-sm whitespace-nowrap cursor-pointer hover:bg-hover hover:text-fg disabled:opacity-40 disabled:cursor-default ${FOCUS}`
const TAB = (on: boolean) =>
  `inline-flex items-center h-7 px-0.5 mr-3.5 border-0 border-b-2 bg-transparent text-sm cursor-pointer ${FOCUS} ${on ? "border-fg text-fg" : "border-transparent text-fg-3 hover:text-fg"}`
const PILL = (on: boolean) =>
  `inline-flex items-center h-6 px-2 rounded-md border-0 font-medium text-xs whitespace-nowrap cursor-pointer ${FOCUS} ${on ? "bg-active text-fg" : "bg-transparent text-fg-3 hover:bg-hover hover:text-fg"}`
const TEXTAREA = `block w-full min-h-20 px-2 py-1.5 rounded-md border-0 bg-field ring-1 ring-inset ring-line font-mono text-xs text-fg placeholder:text-fg-4 ${FOCUS}`
const NOTICE = "m-0 p-4 text-sm text-fg-3"
const FAIL = "text-xs text-red"
const LABEL = "text-xs font-medium text-fg-3"

const element = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] => {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children)
  return node
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

function frame(html: string): HTMLIFrameElement {
  const iframe = element("iframe", {
    className: "block w-full flex-1 min-h-64 border-0 rounded-md bg-white",
    title: "Message HTML",
    srcdoc: framedDocument(html),
    referrerPolicy: "no-referrer",
  })
  iframe.setAttribute("sandbox", "")
  iframe.setAttribute("csp", MAIL_CSP)
  return iframe
}

const pre = (text: string): HTMLElement =>
  element(
    "pre",
    {
      className:
        "m-0 px-3 py-2 rounded-lg bg-field font-mono text-xs text-fg-2 whitespace-pre-wrap break-words overflow-auto",
    },
    text,
  )

function download(name: string, eml: string): void {
  const url = URL.createObjectURL(new Blob([eml], { type: "message/rfc822" }))
  const link = element("a", { href: url, download: emlFileName(name) })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function shownTabs(
  current: Shown,
  choose: (next: Shown) => void,
  names: readonly Shown[] = ["html", "text", "headers"],
): HTMLElement {
  return element(
    "div",
    { className: "flex gap-1" },
    ...names.map((name) => {
      const button = element("button", { type: "button", className: PILL(name === current) }, name.toUpperCase())
      button.dataset.shown = name
      button.addEventListener("click", () => choose(name))
      return button
    }),
  )
}

export default defineDevtoolsApp({
  async init(canvas, ctx) {
    canvas.className = "flex flex-col flex-1 min-h-0"
    const strip = element("div", {
      className: "flex-none flex gap-0.5 px-3 pt-1 border-b border-line",
      role: "tablist",
    })
    strip.setAttribute("aria-label", "Mail views")
    const note = element("p", { className: `m-0 px-4 py-1 ${FAIL} empty:hidden` })
    note.dataset.error = ""
    const body = element("div", { className: "flex-1 flex min-h-0" })
    canvas.append(strip, note, body)

    let part: Part = "outbox"
    let messages: MailSummary[] = []
    let transport = "none"
    let templates: string[] = []
    let selected: string | undefined
    let shown: Shown = "html"
    let detail: { name: string; record: OutboxRecord; eml: string } | undefined
    let template: string | undefined
    let propsText = "{}"
    let preview: { html: string; text: string } | undefined
    let previewShown: Shown = "html"
    let previewError = ""
    let detailToken = 0

    const detailPane = element("div", { className: "flex-1 min-w-0 flex flex-col gap-2 p-3 overflow-auto" })
    const listPane = element("ul", {
      className: "flex-none w-72 m-0 p-1.5 list-none border-r border-line overflow-auto",
    })

    function paintStrip(): void {
      strip.replaceChildren(
        ...(
          [
            ["outbox", "Outbox"],
            ["templates", "Templates"],
          ] as const
        ).map(([name, title]) => {
          const button = element("button", { type: "button", role: "tab", className: TAB(name === part) }, title)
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

    function listItem(message: MailSummary): HTMLElement {
      const button = element(
        "button",
        {
          type: "button",
          className: `flex flex-col items-start gap-0.5 w-full px-2.5 py-1.5 border-0 rounded-md text-left cursor-pointer ${FOCUS} ${message.name === selected ? "bg-active" : "bg-transparent hover:bg-hover"}`,
        },
        element(
          "strong",
          { className: "block max-w-full truncate text-sm font-medium text-fg" },
          message.subject || "(no subject)",
        ),
        element("span", { className: "block max-w-full truncate text-xs text-fg-3" }, message.to.join(", ")),
        element("span", { className: "text-xs text-fg-4" }, new Date(message.date).toLocaleTimeString()),
      )
      button.addEventListener("click", () => void open(message.name))
      const item = element("li", {}, button)
      item.dataset.name = message.name
      return item
    }

    async function open(name: string): Promise<void> {
      selected = name
      const token = ++detailToken
      paintList()
      try {
        const found = await ctx.rpc<{ record: OutboxRecord; eml: string }>("mail:message", { name })
        if (token !== detailToken) return
        detail = { name, ...found }
        note.textContent = ""
      } catch (error) {
        if (token !== detailToken) return
        detail = undefined
        note.textContent = messageOf(error)
      }
      paintDetail()
    }

    function paintList(): void {
      listPane.replaceChildren(...messages.map(listItem))
    }

    function paintDetail(): void {
      if (!detail) {
        detailPane.replaceChildren(element("p", { className: NOTICE }, "Pick a message"))
        return
      }
      const { name, record, eml } = detail
      const save = element("button", { type: "button", className: BUTTON }, "Download .eml")
      save.addEventListener("click", () => download(name, eml))
      const line = (label: string, value: string) =>
        element(
          "div",
          { className: "flex gap-2 text-xs" },
          element("span", { className: `flex-none w-12 ${LABEL}` }, label),
          element("span", { className: "min-w-0 break-words text-fg" }, value),
        )
      const content =
        shown === "html"
          ? frame(record.html)
          : shown === "text"
            ? pre(record.text || "(no text part)")
            : pre(
                Object.entries(record.headers)
                  .map(([key, value]) => `${key}: ${value}`)
                  .join("\n") || "(no extra headers)",
              )
      detailPane.replaceChildren(
        element(
          "div",
          { className: "flex items-start gap-2" },
          element("strong", { className: "flex-1 min-w-0 text-sm font-semibold text-fg break-words" }, record.subject),
          save,
        ),
        line("From", record.from),
        line("To", record.to.join(", ")),
        ...(record.cc.length ? [line("Cc", record.cc.join(", "))] : []),
        ...(record.bcc.length ? [line("Bcc", record.bcc.join(", "))] : []),
        line("Date", new Date(record.date).toLocaleString()),
        ...(record.template ? [line("Template", record.template)] : []),
        ...(record.attachments.length
          ? [line("Files", record.attachments.map((file) => `${file.filename} (${file.size} B)`).join(", "))]
          : []),
        shownTabs(shown, (next) => {
          shown = next
          paintDetail()
        }),
        content,
      )
    }

    function paintOutbox(): void {
      if (!messages.length) {
        body.replaceChildren(
          element(
            "p",
            { className: NOTICE },
            transport === "outbox"
              ? "No mail sent yet"
              : `The outbox is off: mail.transport is ${transport}. Set it to { type: "outbox" } to read mail here.`,
          ),
        )
        return
      }
      paintList()
      paintDetail()
      body.replaceChildren(listPane, detailPane)
    }

    function paintTemplates(): void {
      if (!templates.length) {
        body.replaceChildren(element("p", { className: NOTICE }, "No template in app/mail/"))
        return
      }
      const choose = element("select", {
        className: `h-6 px-2 rounded-md border-0 bg-field ring-1 ring-inset ring-line text-xs text-fg ${FOCUS}`,
      })
      choose.setAttribute("aria-label", "Template")
      for (const name of templates) choose.append(element("option", { value: name, selected: name === template }, name))
      choose.addEventListener("change", () => {
        template = choose.value
        preview = undefined
        previewError = ""
        paintPreview()
      })
      template ??= templates[0]
      choose.value = template!
      const props = element("textarea", { className: TEXTAREA, rows: 6, value: propsText, spellcheck: false })
      props.setAttribute("aria-label", "Props (JSON)")
      props.addEventListener("input", () => {
        propsText = props.value
      })
      const render = element("button", { type: "button", className: BUTTON }, "Render")
      render.addEventListener("click", () => {
        void (async () => {
          const parsed = parseProps(propsText)
          if ("error" in parsed) {
            previewError = parsed.error
            paintPreview()
            return
          }
          render.disabled = true
          try {
            preview = await ctx.rpc<{ html: string; text: string }>("mail:render", { template, props: parsed.props })
            previewError = ""
          } catch (error) {
            preview = undefined
            previewError = messageOf(error)
          }
          render.disabled = false
          paintPreview()
        })()
      })
      const form = element(
        "div",
        { className: "flex-none w-80 flex flex-col gap-2 p-3 border-r border-line overflow-auto" },
        element("span", { className: LABEL }, "Template"),
        choose,
        element("span", { className: LABEL }, "Props (JSON)"),
        props,
        render,
        element("span", { className: "text-xs text-fg-3" }, "Rendering sends nothing."),
      )
      preview = undefined
      body.replaceChildren(form, previewPane)
      paintPreview()
    }

    const previewPane = element("div", { className: "flex-1 min-w-0 flex flex-col gap-2 p-3 overflow-auto" })
    function paintPreview(): void {
      if (previewError) {
        previewPane.replaceChildren(element("p", { className: `m-0 whitespace-pre-wrap ${FAIL}` }, previewError))
        previewPane.firstElementChild!.setAttribute("data-error", "")
        return
      }
      if (!preview) {
        previewPane.replaceChildren(element("p", { className: NOTICE }, "Render a template to see it"))
        return
      }
      previewPane.replaceChildren(
        shownTabs(
          previewShown,
          (next) => {
            previewShown = next
            paintPreview()
          },
          ["html", "text"],
        ),
        previewShown === "text" ? pre(preview.text || "(empty)") : frame(preview.html),
      )
    }

    function paint(): void {
      paintStrip()
      if (part === "outbox") paintOutbox()
      else paintTemplates()
    }

    const off = ctx.on("devtools:mail", (data) => {
      const pushed = (data as { messages?: MailSummary[] }).messages
      if (!Array.isArray(pushed)) return
      messages = pushed
      if (part === "outbox") {
        if (!selected && messages[0]) void open(messages[0].name)
        paintOutbox()
      }
    })

    try {
      const list = await ctx.rpc<MailListAnswer>("mail:list")
      messages = list.messages
      transport = list.transport
      templates = (await ctx.rpc<{ templates: string[] }>("mail:templates")).templates
      if (messages[0]) await open(messages[0].name)
    } catch (error) {
      note.textContent = messageOf(error)
    }
    paint()

    return off
  },
})
