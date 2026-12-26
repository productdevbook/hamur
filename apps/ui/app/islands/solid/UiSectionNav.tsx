import { createSignal } from 'solid-js'
import {
  SectionNav,
  SectionNavList,
  SectionNavItem,
  SectionNavLink,
  SectionNavIndicator,
} from '@hamur/ui/solid/section-nav'

export default function SectionNavDemo() {
  const [current, setCurrent] = createSignal(0)
  return (
    <SectionNav class="max-w-sm" aria-label="On this page">
      <SectionNavList>
        <SectionNavItem>
          <SectionNavLink
            href="#installation"
            active={current() === 0}
            onClick={() => setCurrent(0)}
          >
            Install
          </SectionNavLink>
        </SectionNavItem>
        <SectionNavItem>
          <SectionNavLink href="#usage" active={current() === 1} onClick={() => setCurrent(1)}>
            Usage
          </SectionNavLink>
        </SectionNavItem>
        <SectionNavItem>
          <SectionNavLink href="#files" active={current() === 2} onClick={() => setCurrent(2)}>
            Files
          </SectionNavLink>
        </SectionNavItem>
        <SectionNavIndicator></SectionNavIndicator>
      </SectionNavList>
    </SectionNav>
  )
}
