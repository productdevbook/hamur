import { Accordion } from '@base-ui/react/accordion'
import { AlertDialog } from '@base-ui/react/alert-dialog'
import { Autocomplete } from '@base-ui/react/autocomplete'
import { Collapsible } from '@base-ui/react/collapsible'
import { Combobox } from '@base-ui/react/combobox'
import { ContextMenu } from '@base-ui/react/context-menu'
import { Dialog } from '@base-ui/react/dialog'
import { Drawer } from '@base-ui/react/drawer'
import { Menu } from '@base-ui/react/menu'
import { Popover } from '@base-ui/react/popover'
import { PreviewCard } from '@base-ui/react/preview-card'
import { Select } from '@base-ui/react/select'
import { Switch } from '@base-ui/react/switch'
import { Tooltip } from '@base-ui/react/tooltip'
import { install } from './common'
import { reactAdapter } from './react-bench'

install(
  reactAdapter('upstream-react', {
    Accordion,
    AlertDialog,
    Autocomplete,
    Collapsible,
    Combobox,
    ContextMenu,
    Dialog,
    Drawer,
    Menu,
    Popover,
    PreviewCard,
    Select,
    Switch,
    Tooltip,
  }),
)
