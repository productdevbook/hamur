import { describe, expect, test } from "bun:test"
import { createEntityStore, evaluate, type AuthzRequest, type Entity, type PolicyEntry } from "./evaluate.ts"
import { parsePolicies } from "./parse.ts"
import { residual, type Facts } from "./residual.ts"
import { CedarSet, kindOf, type EntityRef, type Value } from "./values.ts"

const FILE = "server/policies/docs.cedar"

const uid = (type: string, id: string): EntityRef => ({ type, id })
const record = (entries: Record<string, Value>) => new Map<string, Value>(Object.entries(entries))
const entity = (
  ref: EntityRef,
  attrs: Record<string, Value> = {},
  parents: EntityRef[] = [],
  tags?: Record<string, Value>,
) => ({ uid: ref, attrs: record(attrs), parents, ...(tags ? { tags: record(tags) } : {}) }) satisfies Entity

const alice = uid("User", "alice")
const doc = uid("Document", "d1")
const view = uid("Action", "view")

const store = createEntityStore([
  entity(alice, { name: "Alice", age: 30n }, [uid("Group", "staff")]),
  entity(uid("User", "bob"), { name: "Bob" }, [uid("Group", "guests")]),
  entity(uid("Group", "staff"), {}, [uid("Group", "all")]),
  entity(uid("Group", "all"), {}, [uid("Group", "staff")]),
  entity(
    doc,
    { owner: alice, public: false, labels: new CedarSet(["a", "b"]), meta: record({ size: 3n }) },
    [uid("Folder", "f1")],
    { env: "prod" },
  ),
  entity(uid("Folder", "f1"), {}, [uid("Folder", "root")]),
  entity(view, {}, [uid("Action", "read")]),
  entity(uid("Action", "read"), {}, [uid("Action", "any")]),
])

const REQUEST: AuthzRequest = {
  principal: alice,
  action: view,
  resource: doc,
  context: record({ n: 5n, flags: record({ admin: true }) }),
}

const entries = (source: string): PolicyEntry[] =>
  parsePolicies(source, FILE).map((policy) => ({
    id: policy.annotations.find((annotation) => annotation.key === "id")?.value ?? `docs.cedar:${policy.loc.line}`,
    policy,
  }))

const decide = (source: string, request: AuthzRequest = REQUEST) => evaluate(request, entries(source), store)

function outcome(body: string): boolean | string {
  const result = decide(`@id("p") permit (principal, action, resource) when { ${body} };`)
  if (result.errors.length > 0) return result.errors[0]!.message
  return result.decision === "allow"
}

const holds = (body: string) => expect(outcome(body)).toBe(true)
const fails = (body: string) => expect(outcome(body)).toBe(false)
const errs = (body: string, message: string) => expect(outcome(body)).toBe(message)

describe("evaluate: the decision", () => {
  test("no policy denies", () => {
    expect(evaluate(REQUEST, [], store)).toEqual({ decision: "deny", determining: [], errors: [] })
  })

  test("a satisfied permit allows and determines", () => {
    expect(decide(`@id("a") permit (principal, action, resource);`)).toEqual({
      decision: "allow",
      determining: ["a"],
      errors: [],
    })
  })

  test("a permit whose condition is false denies with nothing determining", () => {
    expect(decide(`@id("a") permit (principal, action, resource) when { false };`)).toEqual({
      decision: "deny",
      determining: [],
      errors: [],
    })
  })

  test("a satisfied forbid overrides every permit and is the only one determining", () => {
    const source = `
      @id("p1") permit (principal, action, resource);
      @id("f") forbid (principal, action, resource) when { resource.public == false };
      @id("p2") permit (principal == User::"alice", action, resource);
    `
    expect(decide(source)).toEqual({ decision: "deny", determining: ["f"], errors: [] })
  })

  test("every satisfied permit determines an allow, unsatisfied ones do not", () => {
    const source = `
      @id("z") permit (principal, action, resource);
      @id("a") permit (principal in Group::"staff", action, resource);
      @id("no") permit (principal == User::"bob", action, resource);
      @id("f") forbid (principal, action, resource) unless { principal has name };
    `
    expect(decide(source)).toEqual({ decision: "allow", determining: ["a", "z"], errors: [] })
  })

  test("an erring forbid does not deny; it is reported and the permit decides", () => {
    const result = decide(`
      @id("f") forbid (principal, action, resource) when { resource.locked };
      @id("p") permit (principal, action, resource);
    `)
    expect(result).toEqual({
      decision: "allow",
      determining: ["p"],
      errors: [{ policy: "f", message: `attribute "locked" is missing`, entity: doc }],
    })
  })

  test("an erring permit does not allow", () => {
    expect(decide(`@id("p") permit (principal, action, resource) when { context.n + "1" == 6 };`)).toEqual({
      decision: "deny",
      determining: [],
      errors: [{ policy: "p", message: `type mismatch: "+" takes Long, got String` }],
    })
  })

  test("the order of policies never changes the answer", () => {
    const policies = entries(`
      @id("p1") permit (principal, action, resource) when { principal.age > 18 };
      @id("p2") permit (principal in Group::"all", action, resource);
      @id("e1") permit (principal, action, resource) when { principal.missing };
      @id("f1") forbid (principal, action, resource) when { resource.public };
      @id("e2") forbid (principal, action, resource) when { 9223372036854775807 + context.n > 0 };
    `)
    const permutations = (items: PolicyEntry[]): PolicyEntry[][] =>
      items.length <= 1
        ? [items]
        : items.flatMap((item, i) =>
            permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest]),
          )
    const expected = evaluate(REQUEST, policies, store)
    expect(expected.decision).toBe("allow")
    expect(expected.determining).toEqual(["p1", "p2"])
    expect(expected.errors.map((error) => error.policy)).toEqual(["e1", "e2"])
    for (const order of permutations(policies)) expect(evaluate(REQUEST, order, store)).toEqual(expected)
  })

  test("the scope is checked before the conditions, so a policy that does not apply cannot err", () => {
    expect(decide(`@id("p") permit (principal == User::"bob", action, resource) when { principal.missing };`)).toEqual({
      decision: "deny",
      determining: [],
      errors: [],
    })
  })

  test("a store refuses an entity given twice", () => {
    expect(() => createEntityStore([entity(alice), entity(alice)])).toThrow(
      /^HAMUR_E2459 entity User::"alice" is given twice/,
    )
  })
})

describe("evaluate: scopes", () => {
  const applies = (scope: string, request: AuthzRequest = REQUEST) =>
    decide(`permit (${scope});`, request).decision === "allow"

  test("principal and resource: ==, in, is, is … in", () => {
    expect(applies(`principal == User::"alice", action, resource`)).toBe(true)
    expect(applies(`principal == User::"bob", action, resource`)).toBe(false)
    expect(applies(`principal in Group::"all", action, resource`)).toBe(true)
    expect(applies(`principal in Group::"guests", action, resource`)).toBe(false)
    expect(applies(`principal is User, action, resource is Document`)).toBe(true)
    expect(applies(`principal is Group, action, resource`)).toBe(false)
    expect(applies(`principal is User in Group::"staff", action, resource in Folder::"root"`)).toBe(true)
    expect(applies(`principal is User in Group::"guests", action, resource`)).toBe(false)
    expect(applies(`principal, action, resource == Document::"d1"`)).toBe(true)
  })

  test("action: ==, in an entity, in a list, through action groups", () => {
    expect(applies(`principal, action == Action::"view", resource`)).toBe(true)
    expect(applies(`principal, action == Action::"read", resource`)).toBe(false)
    expect(applies(`principal, action in Action::"any", resource`)).toBe(true)
    expect(applies(`principal, action in [Action::"edit", Action::"read"], resource`)).toBe(true)
    expect(applies(`principal, action in [Action::"edit"], resource`)).toBe(false)
    expect(applies(`principal, action in [], resource`)).toBe(false)
  })

  test("a template applies through the values of its slots", () => {
    const [template] = entries(`@id("t") permit (principal in ?principal, action, resource == ?resource);`)
    const linked = { ...template!, principal: uid("Group", "staff"), resource: doc }
    expect(evaluate(REQUEST, [linked], store).decision).toBe("allow")
    expect(evaluate(REQUEST, [{ ...linked, resource: uid("Document", "d2") }], store).decision).toBe("deny")
    expect(evaluate(REQUEST, [template!], store)).toEqual({
      decision: "deny",
      determining: [],
      errors: [{ policy: "t", message: "the template has no value for ?principal" }],
    })
  })
})

describe("evaluate: operators", () => {
  test("literals, variables and context", () => {
    holds(`true`)
    fails(`false`)
    holds(`context.n == 5`)
    holds(`context.flags.admin`)
    holds(`context["flags"]["admin"]`)
    holds(`action == Action::"view"`)
    holds(`resource.owner == principal`)
  })

  test("== and != compare any two values and never err", () => {
    holds(`1 == 1`)
    fails(`1 == "1"`)
    holds(`1 != "1"`)
    fails(`true == 1`)
    holds(`User::"a" == User::"a"`)
    fails(`User::"a" == Group::"a"`)
    fails(`"a" == "A"`)
    holds(`"\\u{1F600}" == "😀"`)
  })

  test("sets are equal by their elements, records by their entries", () => {
    holds(`[1, 2, 2] == [2, 1]`)
    holds(`[[1], [2, 3]] == [[3, 2], [1]]`)
    fails(`[1] == [1, 2]`)
    holds(`[] == []`)
    holds(`{a: 1, b: [1, 2]} == {b: [2, 1], a: 1}`)
    fails(`{a: 1} == {a: 1, b: 2}`)
    fails(`{a: 1} == {a: "1"}`)
    holds(`resource.labels == ["b", "a"]`)
    holds(`resource.meta == {size: 3}`)
    holds(`[{a: User::"x"}] == [{a: User::"x"}, {a: User::"x"}]`)
  })

  test("<, <=, >, >= on Long", () => {
    holds(`1 < 2`)
    fails(`2 < 2`)
    holds(`2 <= 2`)
    holds(`3 > 2`)
    fails(`2 >= 3`)
    holds(`-9223372036854775808 < 9223372036854775807`)
    errs(`"a" < "b"`, `type mismatch: "<" takes Long, datetime or duration, got String`)
    errs(`1 <= "b"`, `type mismatch: "<=" takes Long, got String`)
  })

  test("+, -, * and unary - on Long", () => {
    holds(`1 + 2 * 3 == 7`)
    holds(`5 - 7 == -2`)
    holds(`-(3) == -3`)
    holds(`- -3 == 3`)
    holds(`9223372036854775807 + -1 == 9223372036854775806`)
    errs(`true + 1 == 2`, `type mismatch: "+" takes Long, got Bool`)
    errs(`-"a" == 1`, `type mismatch: "-" takes Long, got String`)
  })

  test("Long overflow at the 64-bit bounds errs", () => {
    errs(`9223372036854775807 + 1 == 0`, `Long overflow: 9223372036854775807 + 1 does not fit in 64 bits`)
    errs(`-9223372036854775808 - 1 == 0`, `Long overflow: -9223372036854775808 - 1 does not fit in 64 bits`)
    errs(`4611686018427387904 * 2 == 0`, `Long overflow: 4611686018427387904 * 2 does not fit in 64 bits`)
    errs(`-(-9223372036854775808) == 0`, `Long overflow: -(-9223372036854775808) does not fit in 64 bits`)
    holds(`4611686018427387904 * -2 == -9223372036854775808`)
  })

  test("&& and || short-circuit and want Bool on each side they read", () => {
    fails(`false && 1 + "a" == 2`)
    holds(`true || resource.missing`)
    fails(`false && 1`)
    holds(`true || 1`)
    errs(`true && 1`, `type mismatch: "&&" takes Bool, got Long`)
    errs(`false || "x"`, `type mismatch: "||" takes Bool, got String`)
    errs(`1 && false`, `type mismatch: "&&" takes Bool, got Long`)
  })

  test("! and if-then-else read only the branch taken", () => {
    holds(`!false`)
    errs(`!1`, `type mismatch: "!" takes Bool, got Long`)
    holds(`if context.n > 1 then true else resource.missing`)
    holds(`if false then resource.missing else true`)
    errs(`if 1 then true else false`, `type mismatch: the condition of "if" takes Bool, got Long`)
  })

  test("a condition must be Bool", () => {
    errs(`1`, `type mismatch: a "when" condition takes Bool, got Long`)
    expect(decide(`permit (principal, action, resource) unless { "x" };`).errors[0]!.message).toBe(
      `type mismatch: a "unless" condition takes Bool, got String`,
    )
  })

  test("in: the entity itself, transitive parents, a set, missing entities, cycles", () => {
    holds(`principal in principal`)
    holds(`principal in Group::"staff"`)
    holds(`principal in Group::"all"`)
    holds(`resource in Folder::"root"`)
    holds(`Group::"all" in Group::"staff"`)
    holds(`Group::"staff" in Group::"all"`)
    fails(`Group::"all" in Group::"other"`)
    holds(`principal in [Group::"none", Group::"all"]`)
    fails(`principal in []`)
    holds(`User::"ghost" in User::"ghost"`)
    fails(`User::"ghost" in Group::"all"`)
    fails(`User::"bob" in Group::"staff"`)
    errs(`1 in Group::"all"`, `type mismatch: "in" takes an entity, got Long`)
    errs(`principal in "x"`, `type mismatch: "in" takes an entity or a set of entities, got String`)
    errs(`principal in [Group::"all", 1]`, `type mismatch: "in" with a set takes an entity, got Long`)
  })

  test("has and . on entities and records, optional attributes included", () => {
    holds(`principal has name`)
    fails(`principal has missing`)
    holds(`principal has "name"`)
    holds(`resource has meta.size`)
    fails(`resource has meta.weight`)
    fails(`resource has missing.size`)
    fails(`User::"ghost" has name`)
    holds(`context has flags`)
    holds(`principal has missing && principal.missing == 1 || true`)
    holds(`principal.name == "Alice"`)
    holds(`resource.owner.name == "Alice"`)
    errs(`resource.missing == 1`, `attribute "missing" is missing`)
    errs(`User::"ghost".name == "x"`, `entity User::"ghost" does not exist`)
    errs(`context.nope == 1`, `attribute "nope" is missing from the record`)
    errs(`1 has a`, `type mismatch: "has" takes an entity or a record, got Long`)
    errs(`"s".length == 1`, `type mismatch: .length takes an entity or a record, got String`)
  })

  test("an error on an entity names it", () => {
    expect(decide(`@id("p") permit (principal, action, resource) when { User::"ghost".name == "x" };`).errors).toEqual([
      { policy: "p", message: `entity User::"ghost" does not exist`, entity: uid("User", "ghost") },
    ])
  })

  test("like: * is any run of characters, \\* a star", () => {
    holds(`"abc" like "a*"`)
    holds(`"abc" like "*c"`)
    holds(`"abc" like "*b*"`)
    holds(`"" like "*"`)
    holds(`"" like ""`)
    fails(`"a" like ""`)
    fails(`"abc" like "a*d"`)
    holds(`"a*b" like "a\\*b"`)
    fails(`"axb" like "a\\*b"`)
    holds(`"a*b" like "a*b"`)
    holds(`"aXbXc" like "a*b*c"`)
    fails(`"ac" like "a*b*c"`)
    holds(`"😀x" like "?x" || "😀x" like "*x"`)
    holds(`"x😀y" like "x*y"`)
    holds(`principal.name like "Al*"`)
    errs(`1 like "1"`, `type mismatch: "like" takes String, got Long`)
  })

  test("is and is … in", () => {
    holds(`principal is User`)
    fails(`principal is Group`)
    holds(`principal is User in Group::"all"`)
    fails(`principal is Group in 1`)
    errs(`principal is User in 1`, `type mismatch: "in" takes an entity or a set of entities, got Long`)
    errs(`1 is User`, `type mismatch: "is" takes an entity, got Long`)
  })

  test("contains, containsAll, containsAny, isEmpty", () => {
    holds(`[1, 2].contains(2)`)
    fails(`[1, 2].contains("2")`)
    holds(`[{a: 1}].contains({a: 1})`)
    holds(`resource.labels.contains("a")`)
    holds(`[1, 2, 3].containsAll([3, 1])`)
    fails(`[1, 2].containsAll([1, 4])`)
    holds(`[1].containsAll([])`)
    holds(`[1, 2].containsAny([4, 2])`)
    fails(`[1, 2].containsAny([])`)
    holds(`[].isEmpty()`)
    fails(`[1].isEmpty()`)
    errs(`"ab".contains("a")`, `type mismatch: contains takes Set, got String`)
    errs(`[1].containsAll(1)`, `type mismatch: containsAll takes Set, got Long`)
    errs(`{}.isEmpty()`, `type mismatch: isEmpty takes Set, got Record`)
  })

  test("getTag and hasTag", () => {
    holds(`resource.hasTag("env")`)
    fails(`resource.hasTag("owner")`)
    fails(`principal.hasTag("env")`)
    fails(`User::"ghost".hasTag("env")`)
    holds(`resource.getTag("env") == "prod"`)
    errs(`resource.getTag("x") == 1`, `tag "x" is missing`)
    errs(`User::"ghost".getTag("x") == 1`, `entity User::"ghost" does not exist`)
    errs(`resource.getTag(1) == 1`, `type mismatch: getTag takes String, got Long`)
    errs(`{}.hasTag("x")`, `type mismatch: hasTag takes an entity, got Record`)
  })
})

describe("evaluate: decimal", () => {
  test("four fractional digits, compared by value", () => {
    holds(`decimal("1.23") == decimal("1.2300")`)
    fails(`decimal("1.23") == decimal("1.231")`)
    holds(`decimal("1.23").lessThan(decimal("1.24"))`)
    holds(`decimal("-0.5").lessThan(decimal("0.0"))`)
    holds(`decimal("-0.0") == decimal("0.0")`)
    holds(`decimal("2.5").lessThanOrEqual(decimal("2.5"))`)
    holds(`decimal("3.0").greaterThan(decimal("-3.0"))`)
    fails(`decimal("3.0").greaterThanOrEqual(decimal("3.0001"))`)
    holds(`decimal("922337203685477.5807").greaterThan(decimal("-922337203685477.5808"))`)
  })

  test("a bad string or a wrong type errs", () => {
    errs(`decimal("1.23456") == decimal("1.0")`, `decimal("1.23456") is invalid: at most four digits follow the point`)
    errs(
      `decimal("1") == decimal("1.0")`,
      `decimal("1") is invalid: a decimal has digits on both sides of a point, such as 12.34`,
    )
    errs(
      `decimal("922337203685477.5808") == decimal("1.0")`,
      `decimal("922337203685477.5808") is invalid: a decimal lies between -922337203685477.5808 and 922337203685477.5807`,
    )
    errs(`decimal(1) == decimal("1.0")`, `type mismatch: decimal takes String, got Long`)
    errs(`decimal("1.0").lessThan(1)`, `type mismatch: lessThan takes decimal, got Long`)
    errs(`decimal("1.0") < decimal("2.0")`, `type mismatch: "<" takes Long, datetime or duration, got decimal`)
  })
})

describe("evaluate: ipaddr", () => {
  test("IPv4 and IPv6, with and without a prefix", () => {
    holds(`ip("192.168.0.1").isIpv4()`)
    fails(`ip("192.168.0.1").isIpv6()`)
    holds(`ip("::1").isIpv6()`)
    holds(`ip("10.0.0.1") == ip("10.0.0.1/32")`)
    fails(`ip("10.0.0.1/24") == ip("10.0.0.0/24")`)
    holds(`ip("1:2:3:4:5:6:7::") == ip("1:2:3:4:5:6:7:0")`)
    holds(`ip("::") == ip("0:0:0:0:0:0:0:0")`)
    holds(`ip("FE80::1") == ip("fe80::1")`)
  })

  test("isLoopback and isMulticast take the prefix into account", () => {
    holds(`ip("127.0.0.1").isLoopback()`)
    holds(`ip("127.1.2.3/8").isLoopback()`)
    fails(`ip("127.0.0.1/7").isLoopback()`)
    holds(`ip("::1").isLoopback()`)
    fails(`ip("::1/127").isLoopback()`)
    fails(`ip("10.0.0.1").isLoopback()`)
    holds(`ip("224.0.0.1").isMulticast()`)
    holds(`ip("239.255.255.255/4").isMulticast()`)
    fails(`ip("224.0.0.1/3").isMulticast()`)
    holds(`ip("ff02::1").isMulticast()`)
    fails(`ip("fe02::1").isMulticast()`)
  })

  test("isInRange holds when the address is in any of its ranges", () => {
    holds(`ip("192.168.0.1").isInRange(ip("192.168.0.0/24"))`)
    fails(`ip("192.168.1.1").isInRange(ip("192.168.0.0/24"))`)
    holds(`ip("192.168.0.0/25").isInRange(ip("192.168.0.0/24"))`)
    fails(`ip("192.168.0.0/23").isInRange(ip("192.168.0.0/24"))`)
    holds(`ip("10.1.2.3").isInRange(ip("10.1.2.3"))`)
    fails(`ip("10.0.0.1").isInRange(ip("::/0"))`)
    holds(`ip("2001:db8::1").isInRange(ip("2001:db8::/32"))`)
    errs(`ip("10.0.0.1").isInRange("10.0.0.0/8")`, `type mismatch: isInRange takes ipaddr, got String`)
    holds(`ip("10.0.0.1").isInRange(ip("::1"), ip("192.168.0.0/16"), ip("10.0.0.0/8"))`)
    fails(`ip("10.0.0.1").isInRange(ip("::1"), ip("192.168.0.0/16"))`)
  })

  test("isInRange reads every range, so a bad one after a match errs", () => {
    errs(`ip("10.0.0.1").isInRange(ip("10.0.0.0/8"), "::1")`, `type mismatch: isInRange takes ipaddr, got String`)
  })

  test("a forbid over several ranges determines the decision instead of erring", () => {
    const source = `
      @id("p") permit (principal, action, resource);
      @id("f") forbid (principal, action, resource)
      when { ip("10.0.0.1").isInRange(ip("192.168.0.0/16"), ip("10.0.0.0/8")) };
    `
    expect(decide(source)).toEqual({ decision: "deny", determining: ["f"], errors: [] })
  })

  test("a wrong number of arguments errs, as in Cedar", () => {
    errs(`ip("10.0.0.1").isInRange()`, "isInRange takes at least 1 argument, found 0")
    errs(`decimal("1.0").lessThan(decimal("2.0"), decimal("3.0"))`, "lessThan takes 1 argument, found 2")
    errs(`ip("10.0.0.1").isIpv4(1)`, "isIpv4 takes 0 arguments, found 1")
    errs(`ip("10.0.0.1", "10.0.0.2").isIpv4()`, "ip takes 1 argument, found 2")
  })

  test("a bad string errs", () => {
    const invalid = (text: string, reason: string) =>
      errs(`ip("${text}").isIpv4()`, `ip(${JSON.stringify(text)}) is invalid: ${reason}`)
    const notAnAddress = "not an IPv4 or IPv6 address"
    invalid("::ffff:127.0.0.1", "an IPv4 address inside an IPv6 address is not taken")
    invalid("01.0.0.0", notAnAddress)
    invalid("256.0.0.0", notAnAddress)
    invalid("1.2.3", notAnAddress)
    invalid("1:2:3:4:5:6:7:8::", notAnAddress)
    invalid("12345::", notAnAddress)
    invalid(":1", notAnAddress)
    invalid("1::2::3", notAnAddress)
    invalid("1.2.3.4/33", "the prefix is a number from 0 to 32 without leading zeros")
    invalid("1.2.3.4/08", "the prefix is a number from 0 to 32 without leading zeros")
    invalid("::/129", "the prefix is a number from 0 to 128 without leading zeros")
    invalid("1.2.3.4/", "the prefix is a number from 0 to 32 without leading zeros")
  })
})

describe("evaluate: datetime and duration", () => {
  test("the string forms of a datetime", () => {
    holds(`datetime("2024-10-15") == datetime("2024-10-15T00:00:00Z")`)
    holds(`datetime("2024-10-15T12:00:00+0100") == datetime("2024-10-15T11:00:00Z")`)
    holds(`datetime("2024-10-15T11:00:00.500-0030") == datetime("2024-10-15T11:30:00.500Z")`)
    holds(`datetime("2024-02-29") < datetime("2024-03-01")`)
    holds(`datetime("1970-01-01").durationSince(datetime("1969-12-31")) == duration("1d")`)
    holds(`datetime("2000-03-01").durationSince(datetime("2000-02-28")) == duration("2d")`)
    holds(`datetime("1970-01-01T00:00:01.001Z").durationSince(datetime("1970-01-01")).toMilliseconds() == 1001`)
    holds(`datetime("0000-01-01") < datetime("9999-12-31T23:59:59.999Z")`)
  })

  test("a bad datetime string errs", () => {
    const invalid = (text: string, reason: string) =>
      errs(`datetime("${text}") == datetime("2024-01-01")`, `datetime(${JSON.stringify(text)}) is invalid: ${reason}`)
    invalid("2024-02-30", "2024-02-30 is not a date")
    invalid("2023-02-29", "2023-02-29 is not a date")
    invalid("2024-13-01", "2024-13-01 is not a date")
    invalid("24-01-01", "a datetime starts with YYYY-MM-DD")
    invalid("2024-01-01 10:00:00Z", "the date is followed by THH:MM:SS")
    invalid("2024-01-01T10:00:00", "the time ends with Z, .SSSZ, (+|-)hhmm or .SSS(+|-)hhmm")
    invalid("2024-01-01T10:00:00.12Z", "the time ends with Z, .SSSZ, (+|-)hhmm or .SSS(+|-)hhmm")
    invalid("2024-01-01T24:00:00Z", "24:00:00 is not a time of day")
    invalid("2024-01-01T10:00:00+2400", "an offset's hours are below 24 and its minutes below 60")
  })

  test("offset, durationSince, toDate and toTime", () => {
    holds(`datetime("2024-01-01").offset(duration("1d")) == datetime("2024-01-02")`)
    holds(`datetime("2024-01-01").offset(duration("-1ms")) == datetime("2023-12-31T23:59:59.999Z")`)
    holds(`datetime("2024-01-01T10:30:00Z").toDate() == datetime("2024-01-01")`)
    holds(`datetime("2024-01-01T10:30:00Z").toTime() == duration("10h30m")`)
    holds(`datetime("1969-12-31T12:00:00Z").toDate() == datetime("1969-12-31")`)
    holds(`datetime("1969-12-31T12:00:00Z").toTime() == duration("12h")`)
    holds(`datetime("1969-12-31").toTime() == duration("0ms")`)
    errs(
      `datetime("2024-01-01").offset(duration("9223372036854775807ms")) == datetime("2024-01-01")`,
      "offset overflows: the datetime in milliseconds does not fit in 64 bits",
    )
    errs(
      `datetime("2024-01-01").offset(datetime("2024-01-01")) == 1`,
      `type mismatch: offset takes duration, got datetime`,
    )
    errs(`duration("1d").toDate() == 1`, `type mismatch: toDate takes datetime, got duration`)
  })

  test("durations: forms, conversions toward zero, order and bounds", () => {
    holds(`duration("1d2h3m4s5ms").toMilliseconds() == 93784005`)
    holds(`duration("1m30s").toSeconds() == 90`)
    holds(`duration("-90s").toMinutes() == -1`)
    holds(`duration("-1h").toMinutes() == -60`)
    holds(`duration("49h").toDays() == 2`)
    holds(`duration("150m").toHours() == 2`)
    holds(`duration("5ms") == duration("0d5ms")`)
    holds(`duration("2h") > duration("90m")`)
    holds(`duration("-1ms") < duration("0ms")`)
    holds(`duration("-9223372036854775808ms").toMilliseconds() == -9223372036854775808`)
    errs(`datetime("2024-01-01") < duration("1d")`, `type mismatch: "<" takes datetime, got duration`)
    const invalid = (text: string, reason: string) =>
      errs(`duration("${text}") == duration("1s")`, `duration(${JSON.stringify(text)}) is invalid: ${reason}`)
    const pattern = "a duration is quantity-unit pairs in the order d, h, m, s, ms, such as 1h30m"
    invalid("", pattern)
    invalid("-", pattern)
    invalid("1h1d", pattern)
    invalid("1s1s", pattern)
    invalid("1.5h", pattern)
    invalid("9223372036854775808ms", "a duration in milliseconds fits in 64 bits")
    invalid("106751991167301d", "a duration in milliseconds fits in 64 bits")
  })
})

test("a Cedar value check and a template without a slot value throw a coded error", () => {
  expect(() => kindOf(Symbol("s") as never)).toThrow(/^HAMUR_E2461 Symbol\(s\) is not a Cedar value/)
  const [policy] = parsePolicies("permit (principal, action, resource == ?resource);", FILE)
  const facts = { resource: { name: "Document" }, scope: () => true } as unknown as Facts
  expect(() => residual(policy!, facts)).toThrow(/^HAMUR_E2460 the template has no value for \?resource/)
})
