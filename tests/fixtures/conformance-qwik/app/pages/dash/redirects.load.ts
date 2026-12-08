import { redirect } from "hamur/app"

export const load = () => {
  throw redirect("/about")
}
