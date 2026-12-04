import { memoryHistory } from "hamur/app"

const history = memoryHistory("/blog")
history.push("/blog/hello", null)
history.go(-1)
export const at = history.location
