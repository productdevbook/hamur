import {
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperList,
  StepperNext,
  StepperPanel,
  StepperPrevious,
  StepperRoot,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
  StepperValue,
} from '../../../../src/stepper'
import { STEPPER_ROOT } from '../../../../src/stepper/context'
import { converter, currentHostInjector } from '../../adapter'
import { boundInput } from '../../renderer'
import type { HostDef, PartDef } from '../../renderer'
import { useSignalValue } from '../../signalHook'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

const button = part(StepperTrigger, 'button')
const link = part(StepperTrigger, 'a')

/** A Trigger is a link when the Root has `getStepHref` in `'list'`: the template applies it to an `a`. The Root's inputs are read as bound: the first render runs before they are applied. */
const Trigger: HostDef = {
  kind: 'host',
  fn(props: Record<string, unknown>) {
    const injector = currentHostInjector()
    const root = injector.get(STEPPER_ROOT)
    const rootDirective = injector.get(StepperRoot)
    const appliedHref = useSignalValue(root.getStepHref, injector)
    const appliedPattern = useSignalValue(root.pattern, injector)
    const getStepHref = boundInput(rootDirective, 'getStepHref')?.value ?? appliedHref
    const pattern = boundInput(rootDirective, 'pattern')?.value ?? appliedPattern
    const { children, ...rest } = props
    return converter.build(
      getStepHref && pattern === 'list' ? link : button,
      rest,
      [children ?? []].flat(),
      null,
    )
  },
}

export const Stepper = {
  Root: part(StepperRoot, 'div', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
  }),
  List: part(StepperList, 'ol'),
  Item: part(StepperItem, 'li'),
  Trigger,
  Indicator: part(StepperIndicator, 'span'),
  Title: part(StepperTitle, 'span'),
  Description: part(StepperDescription, 'span'),
  Separator: part(StepperSeparator, 'div'),
  Panel: part(StepperPanel, 'div'),
  Previous: part(StepperPrevious, 'button'),
  Next: part(StepperNext, 'button'),
  Value: part(StepperValue, 'span'),
}
