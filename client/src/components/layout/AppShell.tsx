import { Link, Outlet } from '@tanstack/react-router';
import { GraduationCap, LogOut, Menu, UserRound } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useLogout, useUser } from '@/hooks/useAuth';
import { homeFor } from '@/lib/redirect';

import type { NavItem } from './nav';

const linkBase =
  'inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-bold text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground';
const linkActive = 'bg-success-surface text-primary-strong hover:bg-success-surface';

function NavLinks({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  return (
    <>
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          activeOptions={{ exact: item.exact ?? false }}
          className={linkBase}
          activeProps={{ className: linkActive, 'aria-current': 'page' }}
          onClick={onNavigate}
        >
          {item.label}
        </Link>
      ))}
    </>
  );
}

/** Top bar with role links and a user menu; the links move into a sheet below `md`. */
export function AppShell({ items }: { items: NavItem[] }) {
  const user = useUser();
  const logout = useLogout();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-background px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b-2 border-border bg-background">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
                <Menu aria-hidden />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-4">
              <SheetHeader className="p-0">
                <SheetTitle>Menu</SheetTitle>
                <SheetDescription className="sr-only">Site navigation</SheetDescription>
              </SheetHeader>
              <nav aria-label="Main" className="flex flex-col gap-1">
                <NavLinks items={items} onNavigate={() => setOpen(false)} />
              </nav>
            </SheetContent>
          </Sheet>

          <Link
            to={homeFor(user)}
            className="mr-4 flex min-h-11 items-center gap-2 rounded-lg text-xl font-extrabold text-primary-strong"
          >
            <GraduationCap aria-hidden className="size-7" />
            Harvee
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            <NavLinks items={items} />
          </nav>

          <div className="ml-auto">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="secondary" size="sm" className="normal-case tracking-normal">
                  <UserRound aria-hidden />
                  <span className="max-w-40 truncate">{user.name}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel className="space-y-0.5">
                  <p className="truncate font-bold text-foreground">{user.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                  <p className="text-xs font-bold text-muted-foreground uppercase">{user.role}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="min-h-11 cursor-pointer font-bold"
                  disabled={logout.isPending}
                  onSelect={() => logout.mutate()}
                >
                  <LogOut aria-hidden /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 outline-none"
      >
        <Outlet />
      </main>
    </div>
  );
}
