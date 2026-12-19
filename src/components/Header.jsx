import { Menu, LogOut, User, Eye, EyeOff, Users } from 'lucide-react'
import { cn } from '../lib/utils'
import { useClientView } from '../hooks/useClientView'
import { Feature, useAccess } from '../hooks/useAccess'
import { Avatar, AvatarFallback } from './ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu'

/**
 * The one switch between the team's screens and the client's. Platform
 * wide: on, every client tab shows what the client sees, as a report, with
 * nothing to edit; off, the tools. Coral while it is on so nobody forgets
 * which way it is set.
 */
export function ClientViewSwitch({ className }) {
  const { clientView, toggle } = useClientView()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={clientView}
      onClick={toggle}
      title={clientView ? 'Client view is on: every client screen shows what the client sees. Click to go back to the tools.' : 'Show every client screen the way the client sees it, for walking a client through their plan.'}
      className={cn(
        'inline-flex h-9 items-center gap-2 rounded-full border pl-3 pr-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink/50 focus-visible:ring-offset-2',
        clientView ? 'border-pink bg-pink text-white hover:bg-pink-dark hover:border-pink-dark' : 'border-sage-line bg-white text-ink-soft hover:border-ink hover:text-ink',
        className
      )}
    >
      {clientView ? <Eye size={15} /> : <EyeOff size={15} />}
      <span>Client view</span>
      <span className={cn('relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors', clientView ? 'bg-white/30' : 'bg-sage-deep')} aria-hidden="true">
        <span className={cn('inline-block h-4 w-4 rounded-full bg-white shadow transition-transform', clientView ? 'translate-x-[18px]' : 'translate-x-0.5')} />
      </span>
    </button>
  )
}

/**
 * Team view, for admins only: draws the whole platform the way the team
 * sees it (their Team access switches), to check what they can see or to
 * show the team without logging in as someone else. Coral while it is on,
 * with a strip under the header saying whose view it is.
 */
export function TeamViewSwitch({ className }) {
  const { realIsAdmin, viewAs, setViewAs } = useAccess()
  if (!realIsAdmin) return null
  const on = !!viewAs
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => setViewAs(on ? '' : 'team')}
      title={on ? 'Team view is on: you are seeing what the team sees. Click to go back to your admin view.' : 'See the platform exactly as the team sees it, with their Team access switches.'}
      className={cn(
        'inline-flex h-9 items-center gap-2 rounded-full border pl-3 pr-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink/50 focus-visible:ring-offset-2',
        on ? 'border-pink bg-pink text-white hover:bg-pink-dark hover:border-pink-dark' : 'border-sage-line bg-white text-ink-soft hover:border-ink hover:text-ink',
        className
      )}
    >
      <Users size={15} />
      <span className="hidden sm:inline">Team view</span>
      <span className={cn('relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors', on ? 'bg-white/30' : 'bg-sage-deep')} aria-hidden="true">
        <span className={cn('inline-block h-4 w-4 rounded-full bg-white shadow transition-transform', on ? 'translate-x-[18px]' : 'translate-x-0.5')} />
      </span>
    </button>
  )
}

/** Under the header while Team view is on: whose view it is, pick one person, or go back. */
function TeamViewStrip() {
  const { realIsAdmin, viewAs, setViewAs, people } = useAccess()
  if (!realIsAdmin || !viewAs) return null
  const person = people.find(p => p.id === viewAs)
  return (
    <div className="bg-pink text-white text-sm px-4 py-2 flex flex-wrap items-center gap-x-3 gap-y-1">
      <Users size={15} className="shrink-0" />
      <span>
        {person
          ? <>You’re seeing what <strong>{person.name || person.email}</strong> sees.</>
          : <>You’re seeing what the team sees: the Everyone switches in Team access.</>}
      </span>
      {people.length > 0 && (
        <label className="inline-flex items-center gap-1.5">
          <span className="text-white/80">View as</span>
          <select
            value={person ? person.id : 'team'}
            onChange={e => setViewAs(e.target.value)}
            className="h-7 rounded-md border border-white/60 bg-white/10 px-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-white/60 [&>option]:text-charcoal"
          >
            <option value="team">The team (Everyone)</option>
            {people.map(p => <option key={p.id} value={p.id}>{p.name || p.email}</option>)}
          </select>
        </label>
      )}
      <button
        type="button"
        onClick={() => setViewAs('')}
        className="ml-auto rounded-full border border-white px-3 py-0.5 text-sm font-medium hover:bg-white hover:text-pink transition-colors"
      >
        Back to admin view
      </button>
    </div>
  )
}

export function Header({ onMenuToggle, user, onSignOut }) {
  const initials = user?.name?.split(' ').map(n => n[0]).join('') || '?'

  return (
    <>
    <header className="sticky top-0 z-30 h-14 bg-white border-b border-border border-t-2 border-t-coral flex items-center justify-between px-4">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuToggle}
          className="lg:hidden text-gray-500 hover:text-gray-700 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Logo visible only on mobile (desktop shows in sidebar) */}
        <div className="flex items-center gap-2 lg:hidden">
          <img
            src="/logos/distl-type-coral.svg"
            alt="Distl"
            className="h-4 w-auto"
          />
        </div>
      </div>

      <div className="flex items-center gap-3 sm:gap-4">
      <TeamViewSwitch />
      <Feature name="client_view"><ClientViewSwitch /></Feature>
      {user && (
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2.5 outline-none">
            <span className="text-sm text-gray-600 hidden sm:inline">{user.name}</span>
            <Avatar>
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel className="font-normal">
              <p className="text-sm font-medium">{user.name}</p>
              {user.email && (
                <p className="text-xs text-muted-foreground">{user.email}</p>
              )}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled>
              <User className="w-4 h-4 mr-2" />
              Profile
            </DropdownMenuItem>
            {onSignOut && (
              <DropdownMenuItem onClick={onSignOut} className="text-red-600 focus:text-red-600">
                <LogOut className="w-4 h-4 mr-2" />
                Sign out
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      </div>
    </header>
    <TeamViewStrip />
    </>
  )
}
