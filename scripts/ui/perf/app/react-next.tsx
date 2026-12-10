import { Accordion } from '@hamur/ui-react/accordion'
import { AlertDialog } from '@hamur/ui-react/alert-dialog'
import { Autocomplete } from '@hamur/ui-react/autocomplete'
import { Collapsible } from '@hamur/ui-react/collapsible'
import { Combobox } from '@hamur/ui-react/combobox'
import { ContextMenu } from '@hamur/ui-react/context-menu'
import { Dialog } from '@hamur/ui-react/dialog'
import { Drawer } from '@hamur/ui-react/drawer'
import { Menu } from '@hamur/ui-react/menu'
import { Popover } from '@hamur/ui-react/popover'
import { PreviewCard } from '@hamur/ui-react/preview-card'
import { Select } from '@hamur/ui-react/select'
import { Switch } from '@hamur/ui-react/switch'
import { Tooltip } from '@hamur/ui-react/tooltip'
import { install } from './common'
import { reactAdapter } from './react-bench'

install(
  reactAdapter('next-react', {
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
