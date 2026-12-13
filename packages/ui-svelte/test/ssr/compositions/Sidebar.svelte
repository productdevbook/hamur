<script lang="ts">
  import { Sidebar } from '../../../src/sidebar'
</script>

<Sidebar.Root drawerQuery={null}>
  <Sidebar.Trigger />
  <Sidebar.Panel>
    <Sidebar.Header>Acme</Sidebar.Header>
    <Sidebar.Content>
      <Sidebar.Nav aria-label="Main">
        <Sidebar.Group>
          <Sidebar.GroupLabel>Platform</Sidebar.GroupLabel>
          <Sidebar.GroupTrigger>Toggle</Sidebar.GroupTrigger>
          <Sidebar.GroupContent>
            <Sidebar.Menu>
              <Sidebar.MenuItem>
                <Sidebar.MenuButton href="#home" active>
                  <Sidebar.MenuLabel>Home</Sidebar.MenuLabel>
                </Sidebar.MenuButton>
                <Sidebar.MenuBadge>3</Sidebar.MenuBadge>
                <Sidebar.MenuAction>More</Sidebar.MenuAction>
              </Sidebar.MenuItem>
              <Sidebar.MenuItem defaultOpen>
                <Sidebar.SubmenuTrigger>
                  <Sidebar.MenuLabel>Settings</Sidebar.MenuLabel>
                </Sidebar.SubmenuTrigger>
                <Sidebar.Submenu>
                  <Sidebar.Menu>
                    <Sidebar.MenuItem>
                      <Sidebar.MenuButton href="#profile">
                        <Sidebar.MenuLabel>Profile</Sidebar.MenuLabel>
                      </Sidebar.MenuButton>
                    </Sidebar.MenuItem>
                  </Sidebar.Menu>
                </Sidebar.Submenu>
              </Sidebar.MenuItem>
            </Sidebar.Menu>
          </Sidebar.GroupContent>
        </Sidebar.Group>
      </Sidebar.Nav>
    </Sidebar.Content>
    <Sidebar.Footer>Account</Sidebar.Footer>
    <Sidebar.Close />
  </Sidebar.Panel>
  <Sidebar.ResizeHandle />
</Sidebar.Root>
<p>after</p>
