import { expect, test } from "bun:test"
import { privateAddress } from "./private-address.ts"

test("privateAddress names every refused IPv4 range, the documentation ranges included", () => {
  const blocked = [
    "0.0.0.0",
    "0.255.1.1",
    "10.1.2.3",
    "100.64.0.1",
    "100.127.255.255",
    "127.0.0.1",
    "169.254.169.254",
    "172.16.0.1",
    "172.31.255.255",
    "192.0.0.8",
    "192.0.2.1",
    "192.168.1.1",
    "198.18.0.1",
    "198.19.255.255",
    "198.51.100.7",
    "203.0.113.9",
    "224.0.0.1",
    "239.255.255.250",
    "240.0.0.1",
    "255.255.255.255",
  ]
  const allowed = [
    "8.8.8.8",
    "1.1.1.1",
    "100.63.255.255",
    "100.128.0.0",
    "172.15.255.255",
    "172.32.0.0",
    "192.0.1.1",
    "192.169.0.1",
    "198.17.255.255",
    "198.20.0.0",
    "203.0.114.1",
    "223.255.255.255",
  ]
  expect(blocked.filter((address) => !privateAddress(address))).toEqual([])
  expect(allowed.filter((address) => privateAddress(address))).toEqual([])
})

test("privateAddress names every refused IPv6 range, and checks the IPv4 address inside IPv4-mapped, NAT64 and 6to4 ones, bracketed or with a zone", () => {
  const blocked = [
    "::",
    "::1",
    "0:0:0:0:0:0:0:1",
    "::8.8.8.8",
    "::808:808",
    "fc00::1",
    "fd12:3456::1",
    "fe80::1",
    "fe80::1%eth0",
    "febf::1",
    "ff02::1",
    "ff0e::fb",
    "2001:db8::1",
    "3fff::1",
    "64:ff9b:1::808:808",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "::ffff:169.254.169.254",
    "64:ff9b::127.0.0.1",
    "64:ff9b::a00:1",
    "64:ff9b::c0a8:101",
    "2002:7f00:1::1",
    "2002:a9fe:a9fe::",
    "2002:c0a8:0101:1::5",
    "fec0::1",
    "fefe::1",
    "[::1]",
    "[fe80::1%25eth0]",
    "not an address",
  ]
  const allowed = [
    "2606:4700::1111",
    "[2606:4700::1111]",
    "::ffff:8.8.8.8",
    "64:ff9b::8.8.8.8",
    "64:ff9b::808:808",
    "2002:808:808::1",
    "2001:db9::1",
    "4000::1",
  ]
  expect(blocked.filter((address) => !privateAddress(address))).toEqual([])
  expect(allowed.filter((address) => privateAddress(address))).toEqual([])
})
