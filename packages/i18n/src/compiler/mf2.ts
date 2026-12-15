import type { ArgKind, CompileOptions, CompiledCatalog } from "./compile.ts"
import { FUNCTIONS, parseMf2, type Call, type Expression, type Message, type Part } from "./mf2-parse.ts"
import { MessageSyntaxError } from "./parse.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E5807 } from "../diagnostics/HAMUR_E5807.ts"
import { HAMUR_E5808 } from "../diagnostics/HAMUR_E5808.ts"

const PRELUDE_CORE = String.raw`const R = (a, k) => {
  let v = Object.hasOwn(a, k) ? a[k] : undefined;
  if (v === undefined) for (const n of Object.keys(a)) if (n.normalize("NFC") === k) v = a[n];
  return v === undefined ? { x: 1, t: "{$" + k + "}" } : { v, t: "{$" + k + "}" };
};
const D = (x, n) => ({ ...x, t: "{$" + n + "}" });
const O = (x) => (x.x ? undefined : x.v);
const T = (x, f) => {
  if (x.x) return x.t;
  try {
    const v = x.v;
    if (x.k === "number" || x.k === "integer") return f.n(v, x.i);
    if (x.k === "datetime" || x.k === "date" || x.k === "time") return f.d(x.d, x.i);
    if (x.k === "string") return v;
    return typeof v === "number" || typeof v === "bigint" ? f.n(v) : v instanceof Date ? f.d(v) : String(v);
  } catch {
    return x.t;
  }
};
`

const PRELUDE_OPTIONS = String.raw`const en = (l) => (v) => (l.includes(String(v)) ? String(v) : undefined);
const ds = (v, lo, hi) => {
  v = String(v);
  if (!/^(0|[1-9][0-9]?)$/.test(v)) return undefined;
  v = Number(v);
  return v >= lo && v <= hi ? v : undefined;
};
`

const PRELUDE_STRING = String.raw`const S = (x, t) => (x === undefined || x.x ? { x: 1, t } : { k: "string", v: String(x.v), t });
`

const PRELUDE_NUMBER = String.raw`const NUM = /^-?(0|[1-9][0-9]*)(\.[0-9]+)?([eE][+-]?[0-9]+)?$/;
const NO = {
  select: en(["plural", "ordinal", "exact"]),
  signDisplay: en(["auto", "always", "exceptZero", "negative", "never"]),
  useGrouping: en(["auto", "always", "never", "min2"]),
  minimumIntegerDigits: (v) => ds(v, 1, 21),
  minimumFractionDigits: (v) => ds(v, 0, 99),
  maximumFractionDigits: (v) => ds(v, 0, 99),
  minimumSignificantDigits: (v) => ds(v, 1, 21),
  maximumSignificantDigits: (v) => ds(v, 1, 21),
  trailingZeroDisplay: en(["auto", "stripIfInteger"]),
  roundingPriority: en(["auto", "morePrecision", "lessPrecision"]),
  roundingIncrement: (v) => ([1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000].includes(Number(v)) ? Number(v) : undefined),
  roundingMode: en(["ceil", "floor", "expand", "trunc", "halfCeil", "halfFloor", "halfExpand", "halfTrunc", "halfEven"]),
};
const NK = ["select", "signDisplay", "useGrouping", "minimumIntegerDigits", "maximumSignificantDigits"];
const NI = (fn, x, o, t) => {
  const bad = { x: 1, t };
  if (x === undefined || x.x || x.k === "datetime" || x.k === "date" || x.k === "time") return bad;
  let v = x.v;
  if (typeof v === "string" && NUM.test(v)) v = Number(v);
  if (typeof v !== "number" && typeof v !== "bigint") return bad;
  const keys = fn === "integer" ? NK : Object.keys(NO);
  const r = {};
  let ns = x.n || 0;
  if (x.r) {
    for (const k of keys) if (k !== "select" && x.r[k] !== undefined) r[k] = x.r[k];
    if (x.r.select !== undefined) ns = 1;
  }
  for (const k of keys) {
    if (!Object.hasOwn(o, k)) continue;
    const raw = o[k];
    if (k === "select") {
      if (Array.isArray(raw)) ns = 1;
      else if (NO.select(raw) !== undefined) {
        r.select = NO.select(raw);
        ns = 0;
      }
      continue;
    }
    const val = NO[k](Array.isArray(raw) ? raw[0] : raw);
    if (val !== undefined) r[k] = val;
  }
  if (fn === "integer") v = typeof v === "bigint" ? v : Math.trunc(v) || 0;
  const i = {};
  for (const k in r) if (k !== "select") i[k] = k === "useGrouping" && r[k] === "never" ? false : r[k];
  if (fn === "integer") i.maximumFractionDigits = 0;
  return { k: fn, v, r, i, n: ns, t };
};
`

const PRELUDE_DATE = String.raw`const DTL = /^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])(T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]{1,3})?(Z|[+-]((0[0-9]|1[0-3]):[0-5][0-9]|14:00))?)?$/;
const dv = (v) => {
  if (v instanceof Date) return isNaN(v.getTime()) ? undefined : { ms: v.getTime() };
  if (typeof v === "number") return isFinite(v) ? { ms: v } : undefined;
  if (typeof v !== "string" || !DTL.test(v)) return undefined;
  const at = v.indexOf("T");
  const date = at < 0 ? v : v.slice(0, at);
  let time = at < 0 ? "00:00:00" : v.slice(at + 1);
  let om;
  const z = /(Z|[+-][0-9]{2}:[0-9]{2})$/.exec(time);
  if (z) {
    time = time.slice(0, -z[1].length);
    om = z[1] === "Z" ? 0 : (z[1][0] === "-" ? -1 : 1) * (Number(z[1].slice(1, 3)) * 60 + Number(z[1].slice(4)));
  }
  const ms = Date.parse(date + "T" + time + "Z");
  if (isNaN(ms)) return undefined;
  return om === undefined ? { ms, fl: 1 } : { ms: ms - om * 60000, om };
};
const DO = {
  fields: en(["weekday", "day-weekday", "month-day", "month-day-weekday", "year-month-day", "year-month-day-weekday"]),
  length: en(["long", "medium", "short"]),
  precision: en(["hour", "minute", "second"]),
  timeZoneStyle: en(["long", "short"]),
  timeZone: (v) => {
    v = String(v);
    if (v === "input" || v === "UTC") return v;
    try {
      new Intl.DateTimeFormat("en", { timeZone: v });
      return v;
    } catch {
      return undefined;
    }
  },
  hour12: en(["true", "false"]),
  calendar: (v) => {
    v = String(v);
    try {
      new Intl.DateTimeFormat("en", { calendar: v });
      return v;
    } catch {
      return undefined;
    }
  },
};
const DA = { dateFields: "fields", dateLength: "length", timePrecision: "precision" };
const DT = (fn, x, o, t) => {
  const bad = { x: 1, t };
  if (x === undefined || x.x || x.k === "number" || x.k === "integer") return bad;
  const d = x.k === "datetime" || x.k === "date" || x.k === "time" ? { ms: x.v, om: x.om, fl: x.fl } : dv(x.v);
  if (!d) return bad;
  const r = {};
  if (x.r) for (const k of ["timeZone", "hour12", "calendar"]) if (x.r[k] !== undefined) r[k] = x.r[k];
  for (const n of Object.keys(o)) {
    const key = DA[n] || n;
    const raw = o[n];
    const over = key === "timeZone" || key === "hour12" || key === "calendar";
    if (Array.isArray(raw) && !over) continue;
    const val = DO[key](Array.isArray(raw) ? raw[0] : raw);
    if (val !== undefined) r[key] = val;
  }
  const i = {};
  if (fn !== "time") {
    const p = (r.fields || "year-month-day").split("-");
    const l = r.length || "medium";
    if (p.includes("year")) i.year = l === "short" ? "2-digit" : "numeric";
    if (p.includes("month")) i.month = l === "long" ? "long" : l === "medium" ? "short" : "numeric";
    if (p.includes("day")) i.day = "numeric";
    if (p.includes("weekday")) i.weekday = l === "long" ? "long" : "short";
  }
  if (fn !== "date") {
    const p = r.precision || "minute";
    i.hour = "numeric";
    if (p !== "hour") i.minute = "2-digit";
    if (p === "second") i.second = "2-digit";
  }
  if (r.timeZoneStyle) i.timeZoneName = r.timeZoneStyle;
  if (r.hour12 !== undefined) i.hour12 = r.hour12 === "true";
  if (r.calendar) i.calendar = r.calendar;
  let shown = d.ms;
  if (r.timeZone === "UTC") i.timeZone = "UTC";
  else if (r.timeZone === "input") {
    if (d.om !== undefined) {
      i.timeZone = "UTC";
      shown += d.om * 60000;
    } else if (d.fl) i.timeZone = "UTC";
  } else if (r.timeZone) i.timeZone = r.timeZone;
  else if (d.fl) i.timeZone = "UTC";
  return { k: fn, v: d.ms, om: d.om, fl: d.fl, r, i, d: shown, t };
};
`

const PRELUDE_SELECT = String.raw`const CAT = { zero: "zero", one: "one", two: "two", few: "few", many: "many", other: "other" };
const K = (x, f) => {
  if (x.x) return [];
  if (x.k === "string") return [x.v.normalize("NFC")];
  if ((x.k !== "number" && x.k !== "integer") || x.n) return [];
  const n = typeof x.v === "bigint" ? Number(x.v) : x.v;
  const s = x.r.select || "plural";
  const keys = [String(n)];
  if (s !== "exact") keys.push(f.p(n, 0, CAT, s === "ordinal"));
  return keys;
};
const W = (s, vs) => {
  let best;
  let rank;
  for (const [k, b] of vs) {
    const r = [];
    for (let i = 0; i < s.length; i++) {
      const j = k[i] === null ? s[i].length : s[i].indexOf(k[i]);
      if (j < 0) break;
      r.push(j);
    }
    if (r.length < s.length) continue;
    let better = rank === undefined;
    for (let i = 0; !better && i < r.length && r[i] <= rank[i]; i++) better = r[i] < rank[i];
    if (better) {
      rank = r;
      best = b;
    }
  }
  return best();
};
`

const q = JSON.stringify
const literalFallback = (value: string) => "{|" + value.replace(/[\\|]/g, "\\$&") + "|}"

function argKind(call: Call | undefined): ArgKind {
  if (call?.name === "number" || call?.name === "integer") return "number"
  if (call?.name === "datetime" || call?.name === "date" || call?.name === "time") return "date"
  return "text"
}

/** The module text of one locale from MessageFormat 2 messages, in the shape `compileCatalog` gives for MF1. */
export function compileMf2Catalog(
  messages: Record<string, string>,
  language: string,
  options: CompileOptions = {},
): CompiledCatalog {
  const entries: string[] = []
  const args: Record<string, Record<string, ArgKind>> = {}
  const tags: Record<string, string[]> = {}
  const needs = { rich: false, core: false, opt: false, str: false, num: false, date: false, sel: false }
  const where = (key: string) => {
    const file =
      typeof options.file === "function" ? options.file(key) : (options.file ?? "locales/" + language + ".json")
    return file + " " + q(key)
  }

  for (const [key, source] of Object.entries(messages)) {
    let message: Message
    try {
      message = parseMf2(source)
    } catch (error) {
      if (error instanceof MessageSyntaxError)
        throw new DiagnosticError(HAMUR_E5807, { cause: error.message }, { at: where(key) })
      throw error
    }

    const kinds: Record<string, ArgKind> = {}
    const scope = new Map<string, string>()
    let next = 0
    let dynamic = message.declarations.length > 0 || message.matcher !== undefined
    const use = (name: string, kind: ArgKind) => {
      const known = kinds[name]
      if (known === undefined || known === "text") kinds[name] = kind
      else if (kind !== "text" && known !== kind)
        throw new DiagnosticError(
          HAMUR_E5808,
          { name: q(name), known, kind },
          {
            at: where(key),
          },
        )
    }
    const ref = (name: string, kind: ArgKind): string => {
      const id = scope.get(name)
      if (id !== undefined) return id
      use(name, kind)
      needs.core = true
      return "R(a, " + q(name) + ")"
    }

    const expression = ({ operand, call }: Expression): string => {
      let x = "undefined"
      let t = "{:" + (call?.name ?? "") + "}"
      if (operand?.kind === "literal") {
        t = literalFallback(operand.value)
        x = "{ v: " + q(operand.value) + ", t: " + q(t) + " }"
      } else if (operand) {
        t = "{$" + operand.name + "}"
        x = ref(operand.name, argKind(call))
      }
      if (!call) return x
      const known = FUNCTIONS[call.name]!
      const given = call.options
        .filter((option) => known.includes(option.name))
        .map(
          (option) =>
            q(option.name) +
            ": " +
            (option.value.kind === "literal" ? q(option.value.value) : "[O(" + ref(option.value.name, "text") + ")]"),
        )
      const opts = "{ " + given.join(", ") + " }"
      needs.core = true
      if (call.name === "string") {
        needs.str = true
        return "S(" + x + ", " + q(t) + ")"
      }
      if (call.name === "number" || call.name === "integer") {
        needs.opt = needs.num = true
        return "NI(" + q(call.name) + ", " + x + ", " + opts + ", " + q(t) + ")"
      }
      needs.opt = needs.date = true
      return "DT(" + q(call.name) + ", " + x + ", " + opts + ", " + q(t) + ")"
    }

    const names = new Set<string>()
    const pattern = (parts: Part[]): string => {
      let pieces: string[] = []
      let text: string | undefined
      const open: { name: string; pieces: string[] }[] = []
      const flush = () => {
        if (text !== undefined) pieces.push(q(text))
        text = undefined
      }
      const closeTop = () => {
        const frame = open.pop()!
        const children = "J(" + pieces.join(", ") + ")"
        pieces = frame.pieces
        pieces.push("{ tag: " + q(frame.name) + ", children: " + children + " }")
      }
      const rich = parts.some((part) => part.type === "markup")
      if (rich) needs.rich = dynamic = true
      for (const part of parts) {
        if (part.type === "markup") {
          names.add(part.name)
          flush()
          if (part.kind === "open") {
            open.push({ name: part.name, pieces })
            pieces = []
          } else if (part.kind === "standalone") pieces.push("{ tag: " + q(part.name) + ", children: [] }")
          else if (open.some((frame) => frame.name === part.name)) {
            while (open[open.length - 1]!.name !== part.name) closeTop()
            closeTop()
          }
        } else if (part.type === "text") text = (text ?? "") + part.value
        else if (part.type === "expression") {
          const { operand, call } = part.expression
          if (!call && operand?.kind === "literal") text = (text ?? "") + operand.value
          else {
            flush()
            dynamic = true
            needs.core = true
            pieces.push("T(" + expression(part.expression) + ", f)")
          }
        }
      }
      flush()
      while (open.length) closeTop()
      if (rich) return "J(" + pieces.join(", ") + ")"
      return pieces.length ? pieces.join(" + ") : '""'
    }

    const lines: string[] = []
    for (const declaration of message.declarations) {
      const id = "d" + next++
      lines.push("const " + id + " = D(" + expression(declaration.expression) + ", " + q(declaration.name) + ");")
      scope.set(declaration.name, id)
      needs.core = true
    }
    let body: string
    const { matcher } = message
    if (matcher) {
      needs.sel = true
      const selectors = matcher.selectors.map((selector) => "K(" + scope.get(selector.name)! + ", f)")
      const variants = matcher.variants.map(
        (variant) =>
          "[[" +
          variant.keys.map((k) => (k === null ? "null" : q(k.normalize("NFC")))).join(", ") +
          "], () => " +
          pattern(variant.parts) +
          "]",
      )
      body = "W([" + selectors.join(", ") + "], [" + variants.join(", ") + "])"
    } else body = pattern(message.parts)

    args[key] = kinds
    if (names.size) tags[key] = [...names]
    let value: string
    if (!dynamic) value = body
    else if (lines.length === 0) value = "(a, f) => " + body
    else value = "(a, f) => { " + lines.join(" ") + " return " + body + "; }"
    entries.push("  " + q(key) + ": " + value + ",")
  }

  const prelude = [
    needs.rich ? "const J = (...p) => p.flat();\n" : "",
    needs.core ? PRELUDE_CORE : "",
    needs.opt ? PRELUDE_OPTIONS : "",
    needs.str ? PRELUDE_STRING : "",
    needs.num ? PRELUDE_NUMBER : "",
    needs.date ? PRELUDE_DATE : "",
    needs.sel ? PRELUDE_SELECT : "",
  ].join("")
  const body = entries.length ? "export default {\n" + entries.join("\n") + "\n};" : "export default {};"
  return { code: prelude + body + "\n", args, tags }
}
