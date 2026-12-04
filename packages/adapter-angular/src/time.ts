import {
  Directive,
  afterRenderEffect,
  booleanAttribute,
  computed,
  inject,
  input,
  numberAttribute,
  signal,
} from "@angular/core"
import { timeView, watchTime } from "hamur/adapter"
import type { TimeInput } from "hamur/adapter"
import { HAMUR_APP, HAMUR_ROUTE, required } from "./context.ts"

type Format = Intl.DateTimeFormatOptions

const optionalBoolean = (value: unknown): boolean | undefined =>
  value === undefined ? undefined : booleanAttribute(value)
const optionalNumber = (value: unknown): number | undefined =>
  value === undefined ? undefined : numberAttribute(value)

/**
 * `<time [hamurTime]="date">` writes the `datetime`, `data-locale` and `data-time-zone` attributes and the formatted text;
 * `relative` refreshes the text every `relativeInterval` ms in the browser. The other inputs are the `Intl.DateTimeFormat` options.
 */
@Directive({
  selector: "time[hamurTime]",
  host: {
    "[attr.datetime]": "view().iso",
    "[attr.data-locale]": "view().locale",
    "[attr.data-time-zone]": "view().timeZone",
    "[textContent]": "view().text",
  },
})
export class Time {
  readonly datetime = input.required<Date | number | string>({ alias: "hamurTime" })
  readonly locale = input<string>()
  readonly timeZone = input<string>()
  readonly relative = input(false, { transform: booleanAttribute })
  readonly relativeInterval = input<number | undefined, unknown>(undefined, { transform: optionalNumber })
  readonly calendar = input<Format["calendar"]>()
  readonly dayPeriod = input<Format["dayPeriod"]>()
  readonly numberingSystem = input<Format["numberingSystem"]>()
  readonly dateStyle = input<Format["dateStyle"]>()
  readonly timeStyle = input<Format["timeStyle"]>()
  readonly hourCycle = input<Format["hourCycle"]>()
  readonly hour12 = input<boolean | undefined, unknown>(undefined, { transform: optionalBoolean })
  readonly localeMatcher = input<Format["localeMatcher"]>()
  readonly formatMatcher = input<Format["formatMatcher"]>()
  readonly weekday = input<Format["weekday"]>()
  readonly era = input<Format["era"]>()
  readonly year = input<Format["year"]>()
  readonly month = input<Format["month"]>()
  readonly day = input<Format["day"]>()
  readonly hour = input<Format["hour"]>()
  readonly minute = input<Format["minute"]>()
  readonly second = input<Format["second"]>()
  readonly fractionalSecondDigits = input<Format["fractionalSecondDigits"], unknown>(undefined, {
    transform: optionalNumber as (value: unknown) => Format["fractionalSecondDigits"],
  })
  readonly timeZoneName = input<Format["timeZoneName"]>()

  private readonly app = required(HAMUR_APP, "Time")
  private readonly route = inject(HAMUR_ROUTE, { optional: true })
  private readonly now = signal<number | undefined>(undefined)

  private readonly props = computed<TimeInput>(() => {
    const given: Record<string, unknown> = {
      datetime: this.datetime(),
      locale: this.locale(),
      timeZone: this.timeZone(),
      relative: this.relative(),
      relativeInterval: this.relativeInterval(),
      calendar: this.calendar(),
      dayPeriod: this.dayPeriod(),
      numberingSystem: this.numberingSystem(),
      dateStyle: this.dateStyle(),
      timeStyle: this.timeStyle(),
      hourCycle: this.hourCycle(),
      hour12: this.hour12(),
      localeMatcher: this.localeMatcher(),
      formatMatcher: this.formatMatcher(),
      weekday: this.weekday(),
      era: this.era(),
      year: this.year(),
      month: this.month(),
      day: this.day(),
      hour: this.hour(),
      minute: this.minute(),
      second: this.second(),
      fractionalSecondDigits: this.fractionalSecondDigits(),
      timeZoneName: this.timeZoneName(),
    }
    return Object.fromEntries(Object.entries(given).filter(([, value]) => value !== undefined)) as unknown as TimeInput
  })

  protected readonly view = computed(() => timeView(this.app, this.route?.().path ?? "/", this.props(), this.now()))

  private readonly interval = computed(() => this.view().interval)

  constructor() {
    afterRenderEffect((onCleanup) => {
      const interval = this.interval()
      if (interval === undefined) return
      onCleanup(watchTime(interval, (next) => this.now.set(next)))
    })
  }
}
