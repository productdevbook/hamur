const log = ((window as unknown as { pageScripts?: string[] }).pageScripts ??= [])
log.push("top")

export default function copy(): () => void {
  log.push("start " + location.pathname)
  const onClick = (event: MouseEvent) => {
    const button = (event.target as Element).closest<HTMLElement>("button[data-copy]")
    if (button) button.dataset.copied = "yes"
  }
  document.addEventListener("click", onClick)
  return () => {
    log.push("stop")
    document.removeEventListener("click", onClick)
  }
}
