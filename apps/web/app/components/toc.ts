/** The heading whose section is at the top: the last one that has passed this line. */
const TOP = 120

function markSection(): void {
  const links = [...document.querySelectorAll<HTMLAnchorElement>(".ds-toc a")]
  if (!links.length) return
  let current = links[0]
  for (const link of links) {
    const heading = document.getElementById(decodeURIComponent(link.hash.slice(1)))
    if (heading && heading.getBoundingClientRect().top <= TOP) current = link
  }
  for (const link of links) {
    if (link === current) link.setAttribute("aria-current", "location")
    else link.removeAttribute("aria-current")
  }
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
  markSection()
  window.addEventListener("scroll", onScroll, { passive: true })
  window.addEventListener("resize", onScroll)
  return () => {
    cancelAnimationFrame(frame)
    window.removeEventListener("scroll", onScroll)
    window.removeEventListener("resize", onScroll)
  }
}
