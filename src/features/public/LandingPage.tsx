import { Link } from 'react-router';
import {
  BarChart3,
  CalendarClock,
  Clock3,
  KanbanSquare,
  Lock,
  Users,
  ArrowRight,
  Bell,
  Search,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PublicLayout } from './PublicLayout';

const features = [
  {
    icon: KanbanSquare,
    title: 'Board, list & timeline',
    body: 'Move work across a keyboard-friendly Kanban board, scan it as a list, or plan it hour by hour on a timeline.',
  },
  {
    icon: Users,
    title: 'Workspaces with real roles',
    body: 'Owners, admins, members and viewers — enforced in the database, not just hidden buttons.',
  },
  {
    icon: CalendarClock,
    title: 'Events that stay in sync',
    body: 'Schedule meetings and milestones; the next one is always front and centre on the dashboard.',
  },
  {
    icon: Clock3,
    title: 'Lightweight time tracking',
    body: 'Start a timer from any task or log time afterwards. Averages are computed from what you actually tracked.',
  },
  {
    icon: BarChart3,
    title: 'Honest analytics',
    body: 'Completion charts come straight from completion timestamps. Export the underlying rows as CSV any time.',
  },
  {
    icon: Lock,
    title: 'Private by default',
    body: 'Each workspace’s data is isolated with Postgres row-level security. Invitations are single-use and expire.',
  },
];

export default function LandingPage() {
  return (
    <PublicLayout>
      <section className="grid items-center gap-10 py-14 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:py-20">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-lime px-4 py-1.5 text-sm font-medium text-ink">
            Free to use · No credit card
          </p>
          <h1 className="mt-6 text-5xl leading-[1.02] font-medium tracking-tight text-text sm:text-6xl lg:text-7xl">
            Where your team’s work finds its flow.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-subtle-2">
            FlowSpace brings projects, tasks, an hourly timeline, events and your team into one calm
            workspace — so everyone can see what’s happening without hopping between five tools.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/signup">
                Create your workspace <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link to="/login">Sign in</Link>
            </Button>
          </div>
        </div>
        <HeroPreview />
      </section>

      <section aria-labelledby="features-title" className="py-8">
        <h2 id="features-title" className="text-3xl font-medium tracking-tight sm:text-4xl">
          Everything a small team needs. Nothing it doesn’t.
        </h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <li key={f.title} className="rounded-[28px] bg-surface p-6">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-muted">
                <f.icon className="h-5 w-5" aria-hidden />
              </span>
              <h3 className="mt-5 text-lg font-medium">{f.title}</h3>
              <p className="mt-2 text-subtle-2">{f.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-12 overflow-hidden rounded-[32px] bg-ink p-8 text-white sm:p-12">
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div>
            <h2 className="text-3xl font-medium tracking-tight sm:text-4xl">
              Start with one workspace. Add more any time.
            </h2>
            <p className="mt-3 max-w-xl text-white/65">
              Run your own projects, join a client’s workspace, and switch between them from the
              header. Each one keeps its own members, projects and history.
            </p>
          </div>
          <div className="flex lg:justify-end">
            <Button asChild variant="lime" size="lg">
              <Link to="/signup">Get started free</Link>
            </Button>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

/** Illustrative product preview (decorative — not real data). */
function HeroPreview() {
  return (
    <div aria-hidden className="relative select-none">
      <div className="rounded-[32px] bg-surface p-5 shadow-pop">
        <div className="flex items-center justify-between">
          <div className="flex gap-2">
            <span className="rounded-full bg-ink px-4 py-2 text-xs text-white">Dashboard</span>
            <span className="rounded-full bg-muted px-4 py-2 text-xs">Tasks</span>
          </div>
          <div className="flex gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-muted">
              <Search className="h-3.5 w-3.5" />
            </span>
            <span className="grid h-8 w-8 place-items-center rounded-full bg-muted">
              <Bell className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-3">
          <div className="space-y-3">
            <div className="rounded-3xl bg-lavender p-4 text-ink">
              <p className="text-2xl font-medium">Time</p>
              <p className="text-xs opacity-70">tracked per day</p>
            </div>
            <div className="rounded-3xl bg-ink p-4 text-white">
              <p className="text-sm">Next event</p>
              <span className="mt-2 inline-block rounded-full bg-lime px-3 py-1 text-xs text-ink">
                Planning
              </span>
            </div>
          </div>
          <div className="space-y-2.5 rounded-3xl bg-muted-2 p-3">
            <div className="hatch flex w-[70%] items-center gap-2 rounded-xl bg-ink p-2 text-xs text-white">
              <span className="rounded-lg bg-white px-1.5 py-0.5 text-ink">Done</span> Research
            </div>
            <div className="ml-[30%] flex items-center gap-2 rounded-xl bg-lime p-2 text-xs">
              <span className="rounded-lg bg-ink px-1.5 py-0.5 text-white">Now</span> Build
            </div>
            <div className="ml-[45%] flex items-center gap-2 rounded-xl bg-lavender p-2 text-xs">
              <span className="rounded-lg bg-ink px-1.5 py-0.5 text-white">Next</span> Review
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
