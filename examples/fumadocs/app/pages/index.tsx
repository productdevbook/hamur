import { Link, useHead } from "@hamur/adapter-react"
import { HomeLayout } from "fumadocs-ui/layouts/home"
import { baseOptions } from "#app/lib/layout.shared.tsx"

export default function Home() {
  useHead({ title: "Fumadocs on Hamur" })

  return (
    <HomeLayout {...baseOptions()}>
      <div className="p-4 flex flex-col items-center justify-center text-center flex-1">
        <h1 className="text-xl font-bold mb-2">Fumadocs on Hamur.</h1>
        <p className="text-fd-muted-foreground mb-4">The truly flexible docs framework on React.js.</p>
        <Link
          className="text-sm bg-fd-primary text-fd-primary-foreground rounded-full font-medium px-4 py-2.5"
          to="/docs"
        >
          Open Docs
        </Link>
      </div>
    </HomeLayout>
  )
}
