const FIRST = 60
const MORE = 200

interface Code {
  item: HTMLLIElement
  code: string
  retired: boolean
  text: string
}

/** The codes page: its areas, or the codes that hold most words of what the reader pasted. */
export default () => {
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
  const field = find<HTMLInputElement>("[data-error-search]")
  const retired = find<HTMLInputElement>("[data-show-retired]")
  const matches = find("[data-matches]")
  const list = matches.querySelector("ul")!
  const more = matches.querySelector("button")!
  const areas = find("[data-areas]")
  const count = matches.querySelector("h2")!
  const codes: Code[] = [...document.querySelectorAll<HTMLLIElement>("[data-area] li")].map((item) => ({
    item,
    code: item.querySelector("code")!.textContent!.toLowerCase(),
    retired: "retired" in item.dataset,
    text: item.textContent!.toLowerCase(),
  }))
  let limit = FIRST
  let loading: Promise<void> | undefined

  const search = (value: string): Code[] => {
    const digits = /[ew](\d{1,4})\b/.exec(value)?.[1] ?? /^\d{1,4}$/.exec(value)?.[0]
    if (digits) return codes.filter(({ code }) => code.slice("hamur_e".length).startsWith(digits))
    const words = value.split(/[^\p{L}\p{N}.@/_-]+/u).filter((word) => word.length > 1)
    const need = Math.max(1, Math.ceil(words.length * 0.6))
    return codes
      .filter((entry) => retired.checked || !entry.retired)
      .map((entry) => ({ entry, hits: words.filter((word) => entry.text.includes(word)).length }))
      .filter(({ hits }) => hits >= need)
      .sort((a, b) => b.hits - a.hits)
      .map(({ entry }) => entry)
  }

  const show = () => {
    const value = field.value.trim().toLowerCase()
    areas.hidden = value !== ""
    matches.hidden = !value
    document.documentElement.toggleAttribute("data-retired-shown", retired.checked)
    if (!value) return
    const found = search(value)
    list.replaceChildren(...found.slice(0, limit).map(({ item }) => item.cloneNode(true)))
    more.hidden = found.length <= limit
    more.textContent = `Show ${Math.min(MORE, found.length - limit)} more`
    count.textContent = found.length
      ? `${found.length} ${found.length === 1 ? "code" : "codes"}`
      : "No code matches. Type a word of the message."
  }

  const loadMessages = () =>
    (loading ??= fetch(field.dataset.messages!)
      .then((response) => (response.ok ? response.json() : {}))
      .then((messages: Record<string, string>) => {
        for (const entry of codes) entry.text += ` ${messages[entry.code.toUpperCase()]?.toLowerCase() ?? ""}`
        show()
      })
      .catch(() => {
        loading = undefined
      }))

  const onInput = () => {
    limit = FIRST
    void loadMessages()
    show()
  }
  const onMore = () => {
    const from = limit
    limit += MORE
    show()
    list.querySelectorAll("a")[from]?.focus()
  }
  /** An address with the id of an area opens it. */
  const openArea = () => {
    const area = document.getElementById(decodeURIComponent(location.hash.slice(1)))
    if (area instanceof HTMLDetailsElement) area.open = true
  }
  openArea()
  show()
  if (field.value) void loadMessages()
  field.addEventListener("focus", loadMessages)
  field.addEventListener("input", onInput)
  retired.addEventListener("change", show)
  more.addEventListener("click", onMore)
  window.addEventListener("hashchange", openArea)
  return () => window.removeEventListener("hashchange", openArea)
}
