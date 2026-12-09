/**
 * Stands in for upstream modules that have no port yet (AlertDialog, Popover, Select, ...) and for
 * React-only internals. Importing them works; rendering or calling them throws, so only the tests
 * that use them fail and the rest of the file still runs.
 */
function missing(name: string): any {
  const fail = () => {
    throw new Error(`${name} has no port for this adapter`)
  }
  return new Proxy(fail, {
    get: (_, property) =>
      property === 'then' ? undefined : missing(`${name}.${String(property)}`),
    apply: fail,
  })
}

export const AlertDialog = missing('AlertDialog')
export const Popover = missing('Popover')
export const Select = missing('Select')
export const Combobox = missing('Combobox')
export const NumberField = missing('NumberField')
export const ScrollArea = missing('ScrollArea')
export const DialogStore = missing('DialogStore')
export const DialogInteractions = missing('DialogInteractions')
export const useDialogRootContext = missing('useDialogRootContext')
export const MenuRootContext = missing('MenuRootContext')
export const useMenuRootContext = missing('useMenuRootContext')
export const useMenubarContext = missing('useMenubarContext')
export const MenuGroupContext = missing('MenuGroupContext')
export const MenuRadioGroupContext = missing('MenuRadioGroupContext')
export const ToolbarRootContext = missing('ToolbarRootContext')
export const useToolbarRootContext = missing('useToolbarRootContext')
export const DirectionProvider = missing('DirectionProvider')
export const Menubar = missing('Menubar')
export const ContextMenu = missing('ContextMenu')
export const Toolbar = missing('Toolbar')
export const Tooltip = missing('Tooltip')
export const Checkbox = missing('Checkbox')
export const Radio = missing('Radio')
export const Input = missing('Input')
export const useFieldRootContext = missing('useFieldRootContext')
export const useFieldsetRootContext = missing('useFieldsetRootContext')
export const CheckboxGroup = missing('CheckboxGroup')
export const RadioGroup = missing('RadioGroup')
export const Slider = missing('Slider')
export const ToggleGroup = missing('ToggleGroup')
// What an adapter without ports (Solid before BN-199) has none of yet.
export const Switch = missing('Switch')
export const Field = missing('Field')
export const Fieldset = missing('Fieldset')
export const Form = missing('Form')
export const Dialog = missing('Dialog')
export const Menu = missing('Menu')
export const Separator = missing('Separator')
export const Button = missing('Button')
export const Toggle = missing('Toggle')
export const Avatar = missing('Avatar')
export const Progress = missing('Progress')
export const Meter = missing('Meter')
export const Collapsible = missing('Collapsible')
export const CSPProvider = missing('CSPProvider')
export const useRender = missing('useRender')
export const useMediaQuery = missing('useMediaQuery')
// The Floating Panel suite hands the namespace to Dialog's shared suites, which read its parts
// while registering the tests.
export const FloatingPanel = missing('FloatingPanel')
// What the inputs' suites (BN-705) render besides their component: a SearchField in a TagsInput,
// an Editable in a DataTable cell.
export const TagsInput = missing('TagsInput')
export const DataTable = missing('DataTable')
export const Tree = missing('Tree')
