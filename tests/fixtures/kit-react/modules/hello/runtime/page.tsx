import greeting from "#hamur/hello-greeting"

export const meta = { layout: "module" }

export default function FromModule() {
  return <h1>{greeting}</h1>
}
