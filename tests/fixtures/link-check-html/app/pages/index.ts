import { Link } from "@hamur/adapter-html"

export default function Home(): string {
  const dynamic = `/${["missing", 2].join("-")}`
  return [
    "<main>",
    "<p>Link check home</p>",
    `<p>${Link({ to: "/abuot", children: "Typo" })}</p>`,
    `<p>${Link({ to: dynamic, children: "Dynamic" })}</p>`,
    `<p>${Link({ to: "/about", children: "About" })}</p>`,
    `<p>${Link({ to: "/note.txt", children: "Public file" })}</p>`,
    `<p>${Link({ to: "/skipped", external: true, children: "External flag" })}</p>`,
    `<p>${Link({ to: "https://example.com/elsewhere", children: "Other site" })}</p>`,
    "</main>",
  ].join("")
}
