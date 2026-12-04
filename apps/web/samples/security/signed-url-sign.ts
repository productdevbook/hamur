import { signURL } from "hamur/server"

export function unsubscribeLink(subscriberId: string): Promise<string> {
  return signURL(`/unsubscribe/${subscriberId}`, { purpose: "unsubscribe", ttl: 7 * 24 * 3600 })
}
