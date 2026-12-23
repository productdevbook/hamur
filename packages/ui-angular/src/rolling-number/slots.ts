import { Directive, input } from '@angular/core'
import type {
  RollingNumberGlyph as Glyph,
  RollingNumberDigit,
  RollingNumberText,
} from '@hamur/ui-core'
import { rollingNumberPrimitive as PRIMITIVE } from '@hamur/ui-dom/rolling-number'
import { injectPart } from '../internals/primitive'

@Directive({
  selector: '[hamurRollingNumberValue]',
  host: { '[attr.data-slot]': "part.attr('data-slot')" },
})
export class RollingNumberValue {
  protected readonly part = injectPart(PRIMITIVE, 'value', this)
}

@Directive({
  selector: '[hamurRollingNumberDisplay]',
  host: {
    '[attr.data-slot]': "part.attr('data-slot')",
    '[attr.aria-hidden]': "part.attr('aria-hidden')",
    '[attr.dir]': "part.attr('dir')",
  },
})
export class RollingNumberDisplay {
  protected readonly part = injectPart(PRIMITIVE, 'display', this)
}

@Directive({
  selector: '[hamurRollingNumberDigitRun]',
  host: {
    '[attr.data-slot]': "part.attr('data-slot')",
    '[attr.dir]': "part.attr('dir')",
  },
})
export class RollingNumberDigitRun {
  protected readonly part = injectPart(PRIMITIVE, 'number', this)
}

@Directive({
  selector: '[hamurRollingNumberText]',
  host: {
    '[attr.data-slot]': "part.attr('data-slot')",
    '[attr.data-type]': "part.attr('data-type')",
  },
})
export class RollingNumberTextSlot {
  readonly place = input<RollingNumberText | undefined>(undefined)
  protected readonly part = injectPart(PRIMITIVE, 'text', this)
}

@Directive({
  selector: '[hamurRollingNumberDigit]',
  host: {
    '[attr.data-slot]': "part.attr('data-slot')",
    '[attr.data-type]': "part.attr('data-type')",
    '[attr.data-changing]': "part.attr('data-changing')",
  },
})
export class RollingNumberDigitSlot {
  readonly place = input<RollingNumberDigit | undefined>(undefined)
  protected readonly part = injectPart(PRIMITIVE, 'digit', this)
}

@Directive({
  selector: '[hamurRollingNumberGlyph]',
  host: {
    '[attr.data-slot]': "part.attr('data-slot')",
    '[attr.data-starting-style]': "part.attr('data-starting-style')",
    '[attr.data-ending-style]': "part.attr('data-ending-style')",
  },
})
export class RollingNumberGlyphSlot {
  readonly glyph = input<Glyph | undefined>(undefined)
  protected readonly part = injectPart(PRIMITIVE, 'glyph', this)
}

@Directive({
  selector: '[hamurRollingNumberStatus]',
  host: {
    '[attr.data-slot]': "part.attr('data-slot')",
    '[attr.role]': "part.attr('role')",
    '[attr.aria-live]': "part.attr('aria-live')",
    '[attr.aria-atomic]': "part.attr('aria-atomic')",
  },
})
export class RollingNumberStatus {
  protected readonly part = injectPart(PRIMITIVE, 'status', this)
}
