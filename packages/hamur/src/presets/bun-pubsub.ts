import type { PubsubConfig } from "../config/types.ts"
import { pubsubUrl, startPubsub, type PubsubConnect } from "../server/pubsub.ts"

/** The `server.pubsub` client is Bun's `RedisClient`; Hamur reconnects it with its own backoff, and a command sent while it is down is not queued. */
export const bunRedis: PubsubConnect = (url, closed) => {
  const client = new Bun.RedisClient(url, { autoReconnect: false, enableOfflineQueue: false })
  client.onclose = (error) => closed(error)
  return client
}

export function startRelay(config: PubsubConfig) {
  return startPubsub({
    url: pubsubUrl(config, globalThis.process?.env ?? {}),
    channelPrefix: config.channelPrefix,
    connect: bunRedis,
  })
}
