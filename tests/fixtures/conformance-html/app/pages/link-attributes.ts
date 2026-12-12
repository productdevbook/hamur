import { Link } from "@hamur/adapter-html"

export default function Page(): string {
  return `<main><h1>Link attributes</h1>${Link({
    to: "/about",
    replace: true,
    prefetchOn: "visibility",
    viewTransition: true,
    pendingClass: "busy",
    prefetchedClass: "ready",
    scroll: false,
    prefetchDelay: 150,
    mask: "/",
    unmaskOnReload: false,
    children: "Attributes probe",
  })}</main>`
}
