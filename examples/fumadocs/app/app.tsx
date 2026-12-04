import { Outlet } from "@hamur/adapter-react"
import { HamurProvider } from "@hamur/fumadocs"
import { RootProvider } from "fumadocs-ui/provider/base"
import "./app.css"

export default function App() {
  return (
    <HamurProvider>
      <RootProvider>
        <Outlet />
      </RootProvider>
    </HamurProvider>
  )
}
