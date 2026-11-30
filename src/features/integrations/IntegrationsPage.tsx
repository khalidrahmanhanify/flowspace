import { CalendarDays, GitBranch, MessageSquare, PenTool, Webhook, HardDrive } from 'lucide-react';
import { Badge, Card } from '@/components/ui/misc';
import { PageHeader } from '@/components/shared/PageHeader';

// Honest directory: nothing here is connected. Brand logos are intentionally not used.
const ITEMS = [
  {
    icon: MessageSquare,
    name: 'Team chat',
    body: 'Post task and event updates to a chat channel.',
  },
  { icon: PenTool, name: 'Design files', body: 'Attach live previews of design files to tasks.' },
  {
    icon: CalendarDays,
    name: 'Calendar sync',
    body: 'Two-way sync of FlowSpace events with your calendar.',
  },
  { icon: GitBranch, name: 'Code hosting', body: 'Link pull requests and issues to tasks.' },
  { icon: HardDrive, name: 'File storage', body: 'Attach documents from cloud storage.' },
  { icon: Webhook, name: 'Webhooks', body: 'Send workspace events to your own services.' },
];

export default function IntegrationsPage() {
  return (
    <>
      <PageHeader
        title="Integrations"
        description="Connections to other tools are planned for a later release. None are active yet, and FlowSpace will never ask for your password to another service."
      />
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {ITEMS.map((i) => (
          <li key={i.name}>
            <Card className="flex h-full items-start gap-4 p-6">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-muted">
                <i.icon className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-medium">{i.name}</h2>
                  <Badge className="bg-muted text-subtle-2">Coming soon</Badge>
                </div>
                <p className="mt-1 text-sm text-subtle-2">{i.body}</p>
                <p className="mt-3 text-xs text-subtle">Status: not connected</p>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </>
  );
}
