import { all, one } from "../utils/dom.ts"

/** The field over the table of hosts: only the rows with what was typed stay. */
export default () => {
  const field = one<HTMLInputElement>("[data-host-field]")
  const table = one("[data-hosts]")
  const rows = all("tbody tr", table)
  const say = one("[data-host-say]")
  const first = say.textContent
  const find = () => {
    const typed = field.value.trim().toLowerCase()
    const shown = rows.filter((row) => {
      const text = `${row.textContent} ${one("[data-host]", row).dataset.host}`.toLowerCase()
      row.hidden = !text.includes(typed)
      return !row.hidden
    })
    table.hidden = !shown.length
    one("[data-host-none]").hidden = shown.length > 0
    say.textContent = typed ? `${shown.length} of ${first}` : first
  }
  field.addEventListener("input", find)
  field.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || !field.value.trim()) return
    event.preventDefault()
    rows
      .find((row) => !row.hidden)
      ?.querySelector("a")
      ?.click()
  })
  if (field.value) find()
}
