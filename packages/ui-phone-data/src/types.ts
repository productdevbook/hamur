/** A way to group the national significant number, from libphonenumber's `numberFormat`. */
export interface PhoneNumberFormat {
  /** The groups of digits, such as `(\d{3})(\d{3})(\d{4})`. */
  pattern: string
  /** How the groups are written in the national format, such as `$1 $2 $3`. */
  format: string
  /** How the groups are written internationally, when it differs from `format`. */
  intlFormat?: string
  /** Patterns the leading digits must match, each over more digits than the last. */
  leadingDigits?: string[]
  /** How the first group is written with the national prefix, such as `0$1` or `(0$1)`. */
  nationalPrefixRule?: string
  /** Whether the national format may leave the national prefix out. */
  nationalPrefixOptional?: true
}

/**
 * One region, keyed by its region code (`TR`), or by `+` and the calling code for a
 * non-geographic entity (`+800`). The `codes` module carries the first four fields of every
 * region; a calling-code module carries every field of the regions of that code.
 */
export interface PhoneRegion {
  /** The country calling code, without `+`. */
  callingCode: string
  /** The international call prefix, as a pattern (`00`, `011`, `0(?:0|1[0-2])`). */
  internationalPrefix?: string
  /** The national (trunk) prefix, such as `0`. */
  nationalPrefix?: string
  /** Whether the region is the main one of a calling code that several regions share. */
  main?: true
  /** The possible lengths of the national significant number. */
  lengths?: number[]
  /** The pattern of the national prefix as it is read, when it is not `nationalPrefix` alone. */
  nationalPrefixForParsing?: string
  /** What replaces `nationalPrefixForParsing` when it captures a group. */
  nationalPrefixTransformRule?: string
  /** The leading digits of the national number that select this region of a shared calling code. */
  leadingDigits?: string
  /** The national numbers of this region of a shared calling code, when no leading digits tell it apart. */
  pattern?: string
  /** The formats, in the order they are tried. */
  formats?: PhoneNumberFormat[]
}

/** Regions by region code: `/codes`, a calling code's module, the whole set, or a merge of them. */
export type PhoneMetadata = Record<string, PhoneRegion>
