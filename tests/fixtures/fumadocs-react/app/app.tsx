import { Outlet } from "@hamur/adapter-react"
import { HamurProvider } from "@hamur/fumadocs"
import { RootProvider } from "fumadocs-ui/provider/base"

export default function App() {
  return (
    <HamurProvider>
      <RootProvider search={{ enabled: false }} theme={{ enabled: false }}>
        <Outlet />
      </RootProvider>
    </HamurProvider>
  )
}
