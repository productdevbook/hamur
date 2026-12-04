import Counter from "../islands/Counter.ts"

export default function Full(): string {
  return `<article><h1>Full</h1>${Counter.render({ start: 2, label: "Likes" })}</article>`
}
