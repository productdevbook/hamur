import { prerenderRoutes } from "hamur/app"

export default function Home() {
  prerenderRoutes("/hidden")
  return <h1>Home</h1>
}
