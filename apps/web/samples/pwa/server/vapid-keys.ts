import { generateVapidKeys } from "@hamur/pwa/server"

const { publicKey, privateKey } = await generateVapidKeys()

console.log(`VAPID_PUBLIC_KEY=${publicKey}`)
console.log(`VAPID_PRIVATE_KEY=${privateKey}`)
