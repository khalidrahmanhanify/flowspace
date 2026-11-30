import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import { Dialog as D } from 'radix-ui';
import {
  Check,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  Plus,
  Search,
  Settings,
  Star,
  UserRound,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { LogoMark, LogoPill } from '@/components/shared/Logo';
import { IconButton } from '@/components/ui/button';
import { Avatar } from '@/components/ui/misc';
import { Menu, MenuItem, MenuLabel, MenuSeparator } from '@/components/ui/menu';
import { Dialog } from '@/components/ui/dialog';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWorkspace, ROLE_LABEL } from '@/features/workspaces/WorkspaceContext';
import { FAVORITES_KEY, readLocal, useMyWorkspaces } from '@/features/workspaces/api';
import { CreateWorkspaceForm } from '@/features/workspaces/CreateWorkspaceForm';
import { NotificationsButton, ActivityButton } from '@/features/notifications/HeaderPanels';
import { SearchDialog } from '@/features/search/SearchDialog';

const NAV = [
  { to: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: 'projects', label: 'Projects' },
  { to: 'tasks', label: 'Tasks' },
  { to: 'team', label: 'Team' },
  { to: 'settings', label: 'Settings' },
] as const;

const pill =
  'inline-flex h-14 items-center gap-2 rounded-full px-6 text-[16px] transition-colors focus-visible:outline-offset-2';

export function AppHeader() {
  const { base } = useWorkspace();
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <header className="flex items-center gap-3">
      <Link
        to={`${base}/dashboard`}
        aria-label="FlowSpace dashboard"
        className="shrink-0 rounded-full"
      >
        <LogoPill className="hidden sm:inline-flex" />
        <span className="sm:hidden">
          <LogoMark size={44} />
        </span>
      </Link>

      <nav aria-label="Workspace" className="ml-3 hidden items-center gap-2.5 xl:flex">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={`${base}/${item.to}`}
            className={({ isActive }) =>
              cn(
                pill,
                isActive ? 'bg-ink text-white' : 'bg-muted text-text hover:bg-[#dfe1e0]',
                item.to === 'dashboard' && 'px-9',
              )
            }
          >
            {'icon' in item && <item.icon className="h-5 w-5" aria-hidden />}
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-2 sm:gap-2.5">
        <IconButton
          label="Search (Ctrl+K)"
          className="h-12 w-12 sm:h-14 sm:w-14"
          onClick={() => setSearchOpen(true)}
        >
          <Search className="h-[22px] w-[22px]" aria-hidden />
        </IconButton>
        <NotificationsButton />
        <ActivityButton />
        <ProfileMenu />
        <IconButton
          label="Open navigation"
          className="h-12 w-12 xl:hidden"
          onClick={() => setMobileOpen(true)}
        >
          <MenuIcon className="h-5 w-5" aria-hidden />
        </IconButton>
      </div>

      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      <MobileNav open={mobileOpen} onOpenChange={setMobileOpen} />
    </header>
  );
}

function MobileNav({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { base } = useWorkspace();
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-ink/35" />
        <D.Content className="fixed inset-y-0 right-0 z-50 flex w-[min(86vw,340px)] flex-col gap-2 bg-shell p-5 shadow-pop focus:outline-none">
          <div className="mb-4 flex items-center justify-between">
            <D.Title className="text-lg font-medium">Menu</D.Title>
            <D.Description className="sr-only">Workspace navigation</D.Description>
            <D.Close
              className="grid h-10 w-10 place-items-center rounded-full bg-muted"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </D.Close>
          </div>
          <nav aria-label="Workspace" className="flex flex-col gap-2">
            {[
              ...NAV,
              { to: 'events', label: 'Events' },
              { to: 'analytics', label: 'Analytics' },
              { to: 'integrations', label: 'Integrations' },
            ].map((item) => (
              <NavLink
                key={item.to}
                to={`${base}/${item.to}`}
                onClick={() => onOpenChange(false)}
                className={({ isActive }) =>
                  cn(
                    'rounded-full px-5 py-3.5 text-base',
                    isActive ? 'bg-ink text-white' : 'bg-muted text-text',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

function ProfileMenu() {
  const { profile, user, signOut } = useAuth();
  const { workspace } = useWorkspace();
  const workspaces = useMyWorkspaces();
  const navigate = useNavigate();
  const [createOpen, setCreateOpen] = useState(false);
  const favorites = readLocal<string[]>(FAVORITES_KEY, []);
  const sorted = [...(workspaces.data ?? [])].sort(
    (a, b) =>
      Number(favorites.includes(b.id)) - Number(favorites.includes(a.id)) ||
      a.name.localeCompare(b.name),
  );

  return (
    <>
      <Menu
        className="w-72"
        trigger={
          <button
            className="rounded-full ring-offset-2 focus-visible:ring-2 focus-visible:ring-ink"
            aria-label="Account and workspaces"
          >
            <Avatar
              profile={
                profile ??
                (user ? { id: user.id, display_name: user.email ?? '', avatar_url: null } : null)
              }
              size={56}
              className="h-12 w-12 sm:h-14 sm:w-14"
            />
          </button>
        }
      >
        <div className="px-3 py-2.5">
          <p className="truncate font-medium">{profile?.display_name || 'Your account'}</p>
          <p className="truncate text-sm text-subtle">{user?.email}</p>
        </div>
        <MenuSeparator />
        <MenuLabel>Workspaces</MenuLabel>
        <div className="max-h-64 overflow-y-auto">
          {sorted.map((w) => (
            <MenuItem
              key={w.id}
              icon={
                w.id === workspace.id ? <Check /> : favorites.includes(w.id) ? <Star /> : <span />
              }
              onSelect={() => navigate(`/app/${w.slug}/dashboard`)}
            >
              <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                <span className="truncate">{w.name}</span>
                <span className="text-xs text-subtle">{ROLE_LABEL[w.role]}</span>
              </span>
            </MenuItem>
          ))}
        </div>
        <MenuItem icon={<Plus />} onSelect={() => setCreateOpen(true)}>
          New workspace
        </MenuItem>
        <MenuSeparator />
        <MenuItem icon={<UserRound />} onSelect={() => navigate('/app/profile')}>
          Profile & account
        </MenuItem>
        <MenuItem icon={<Settings />} onSelect={() => navigate(`/app/${workspace.slug}/settings`)}>
          Workspace settings
        </MenuItem>
        <MenuItem
          icon={<LogOut />}
          onSelect={async () => {
            await signOut();
            navigate('/login', { replace: true });
          }}
        >
          Sign out
        </MenuItem>
      </Menu>
      <Dialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="New workspace"
        description="You’ll be the owner. Invite people once it’s created."
      >
        <CreateWorkspaceForm
          onCreated={(ws) => {
            setCreateOpen(false);
            navigate(`/app/${ws.slug}/dashboard`);
          }}
        />
      </Dialog>
    </>
  );
}
