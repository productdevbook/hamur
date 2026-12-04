import { getCookie, type HamurEvent } from "hamur/server"

export const signedIn = (event: HamurEvent) => getCookie(event, "k78") === "ok"
