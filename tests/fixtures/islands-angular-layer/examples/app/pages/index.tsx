import { Island } from "@hamur/adapter-react"
import Counter from "#examples/islands/angular/Counter"
import DialogDetachedTriggersSimple from "#examples/islands/angular/DialogDetachedTriggersSimple"
import Tabs from "#examples/islands/angular/Tabs"

export default function Home() {
  return (
    <main>
      <h1>Examples</h1>
      <Island component={Counter} props={{ start: 4 }} />
      <Island component={DialogDetachedTriggersSimple} />
      <Island component={Tabs} />
    </main>
  )
}
