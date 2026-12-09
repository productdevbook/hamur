import { PrimitiveHandle } from './primitiveHandle'

/**
 * The handle of an anchored popup (Popover, Menu, Tooltip, PreviewCard): `open(triggerId)` with no
 * trigger of that id throws, as the popup has nothing to anchor to.
 */
export class AnchoredHandle extends PrimitiveHandle {
  protected override missingTrigger(triggerId: string): never {
    throw new Error(
      `Base UI: ${this.componentName}Handle.open() was called with the trigger id "${triggerId}", ` +
        'but no matching trigger is registered with this handle. ' +
        'An anchored popup cannot open without a trigger to anchor to. ' +
        `Pass the id of a mounted ${this.componentName}.Trigger that has this handle set on its "handle" prop.`,
    )
  }
}
