export default function () {
  const onClick = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return
    const target = event.target
    const sheet = document.querySelector<HTMLDialogElement>("dialog[data-nav]")
    if (target.closest("[data-nav-open]")) return sheet?.showModal()
    if (
      sheet?.open &&
      (target === sheet || target.closest("[data-nav-close]") || target.closest("dialog[data-nav] a[href]"))
    )
      sheet.close()
  }
  document.addEventListener("click", onClick)
  return () => document.removeEventListener("click", onClick)
}
