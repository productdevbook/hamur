/** The heading whose section is at the top: the last one that has passed this line. */
const TOP = 130
/** A step of Getting started has begun when its heading is in the upper half of the screen. */
const BEGUN = 0.55

function markSection(): void {
  const links = [...document.querySelectorAll<HTMLAnchorElement>(".toc a")]
  const headings = links.flatMap((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))) ?? [])
  let here = headings.findLast((heading) => heading.getBoundingClientRect().top <= TOP)
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) here = headings.at(-1)
  for (const link of links) {
    const on = !!here && decodeURIComponent(link.hash.slice(1)) === here.id
    if (on === link.hasAttribute("aria-current")) continue
    if (on) link.setAttribute("aria-current", "location")
    else link.removeAttribute("aria-current")
    const box = link.closest(".rail, .lside")
    if (on && box && box.scrollHeight > box.clientHeight) box.scrollTop = link.offsetTop - box.clientHeight / 2
  }
  const place = document.querySelector("[data-here]")
  if (place) place.textContent = here ? `#${here.id}` : ""
  for (const file of document.querySelectorAll<HTMLElement>("[data-from]")) {
    const heading = document.getElementById(file.dataset.from!)
    file.classList.toggle("on", !!heading && heading.getBoundingClientRect().top <= innerHeight * BEGUN)
  }
}

/** Opens the side menu at the page the reader is on. */
function showCurrentPage(): void {
  const side = document.querySelector<HTMLElement>(".side")
  const page = side?.querySelector("[aria-current=page]")
  if (side && page)
    side.scrollTop = page.getBoundingClientRect().top - side.getBoundingClientRect().top - side.clientHeight / 2
}

export default function () {
  let frame = 0
  const onScroll = () => {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0
        markSection()
      })
  }
  showCurrentPage()
  markSection()
  window.addEventListener("scroll", onScroll, { passive: true })
  window.addEventListener("resize", onScroll)
  return () => {
    cancelAnimationFrame(frame)
    window.removeEventListener("scroll", onScroll)
    window.removeEventListener("resize", onScroll)
  }
}
