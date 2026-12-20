import { expect, test } from "bun:test"
import { senderOf } from "./sender.ts"

test("a sender is an IPv4 address or the /64 of an IPv6 one, without a port or a zone", () => {
  for (const [address, sender] of [
    ["203.0.113.7", "203.0.113.7"],
    ["203.0.113.7:51342", "203.0.113.7"],
    ["::ffff:203.0.113.7", "203.0.113.7"],
    ["::FFFF:cb00:7107", "203.0.113.7"],
    ["2001:db8:1:2::1", "2001:db8:1:2::/64"],
    ["2001:DB8:1:2:ffff:eeee:dddd:cccc", "2001:db8:1:2::/64"],
    ["[2001:db8:1:2::9]:443", "2001:db8:1:2::/64"],
    ["2001:db8:1:3::1", "2001:db8:1:3::/64"],
    ["2001:db8::1", "2001:db8:0:0::/64"],
    ["fe80::1%eth0", "fe80:0:0:0::/64"],
    ["::1", "0:0:0:0::/64"],
    ["unix", "unix"],
    ["a:b:not", "a:b:not"],
  ] as const)
    expect(senderOf(address), address).toBe(sender)
})
