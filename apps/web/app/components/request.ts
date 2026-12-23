const EDGES = /^\/+|\/+$/g

/** The page that no file answers: shows the path that was asked for and lets the reader ask for another. */
export default () => {
  const form = document.querySelector<HTMLFormElement>("[data-request]")!
  const field = form.querySelector("input")!
  const home = document.querySelector<HTMLAnchorElement>(".logo")!.href
  const name = () => {
    document.querySelector("[data-missing-file]")!.textContent = `${field.value.replace(EDGES, "") || "index"}.tsx`
  }
  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    location.assign(new URL(field.value.replace(/^\/+/, "").split("/").map(encodeURIComponent).join("/"), home))
  }
  if (location.href.startsWith(home)) {
    try {
      field.value = decodeURIComponent(location.href.slice(home.length).replace(/[?#].*$/, ""))
    } catch {}
  }
  name()
  field.addEventListener("input", name)
  form.addEventListener("submit", onSubmit)
  return () => {
    field.removeEventListener("input", name)
    form.removeEventListener("submit", onSubmit)
  }
}
