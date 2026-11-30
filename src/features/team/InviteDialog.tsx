import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { Check, Copy, Link2 } from 'lucide-react';
import { toast } from 'sonner';
import { errorMessage } from '@/lib/utils';
import { inviteSchema } from '@/lib/validation/schemas';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input, Select } from '@/components/ui/form';
import { useWorkspace } from '@/features/workspaces/WorkspaceContext';
import { useCreateInvitation } from './api';

type Values = z.infer<typeof inviteSchema>;

export function InviteDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const { workspace, can } = useWorkspace();
  const create = useCreateInvitation(workspace.id);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { email: '', role: 'member', expiresHours: '168' },
  });

  const close = (o: boolean) => {
    onOpenChange(o);
    if (!o) {
      setLink(null);
      setCopied(false);
      setError(null);
      form.reset();
    }
  };

  const onSubmit = form.handleSubmit(async (v) => {
    setError(null);
    try {
      const res = await create.mutateAsync({
        email: v.email || undefined,
        role: v.role,
        expiresHours: Number(v.expiresHours),
      });
      setLink(res.link);
    } catch (e) {
      setError(errorMessage(e, 'Could not create the invitation.'));
    }
  });

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast.success('Invitation link copied');
    } catch {
      toast.error('Copy failed — select the link and copy it manually.');
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={`Invite to ${workspace.name}`}
      description="Create a single-use link. Share it privately — anyone with the link (and, if set, the matching email) can join."
    >
      {link ? (
        <div className="space-y-4">
          <div className="rounded-3xl bg-lime-soft p-5">
            <p className="flex items-center gap-2 text-sm font-medium">
              <Link2 className="h-4 w-4" aria-hidden /> Invitation link
            </p>
            <Input
              readOnly
              value={link}
              className="mt-3 font-mono text-xs"
              onFocus={(e) => e.currentTarget.select()}
              aria-label="Invitation link"
            />
            <p className="mt-3 text-xs text-subtle-2">
              This link is shown only once — FlowSpace stores just a hash of it. Email delivery
              isn’t enabled in this release, so send it yourself.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={copy}>
              {copied ? (
                <Check className="h-4 w-4" aria-hidden />
              ) : (
                <Copy className="h-4 w-4" aria-hidden />
              )}{' '}
              {copied ? 'Copied' : 'Copy link'}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setLink(null);
                setCopied(false);
                form.reset();
              }}
            >
              Create another
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          <FormError message={error} />
          <Field
            label="Email (recommended)"
            error={form.formState.errors.email?.message}
            hint="If set, only an account with this verified email can accept."
          >
            {(p) => (
              <Input
                {...p}
                type="email"
                placeholder="teammate@company.com"
                {...form.register('email')}
              />
            )}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Role" error={form.formState.errors.role?.message}>
              {(p) => (
                <Select {...p} {...form.register('role')}>
                  {can.owner && <option value="admin">Admin — manages members & content</option>}
                  <option value="member">Member — creates and edits work</option>
                  <option value="viewer">Viewer — read-only</option>
                </Select>
              )}
            </Field>
            <Field label="Expires after">
              {(p) => (
                <Select {...p} {...form.register('expiresHours')}>
                  <option value="24">1 day</option>
                  <option value="72">3 days</option>
                  <option value="168">7 days</option>
                  <option value="720">30 days</option>
                </Select>
              )}
            </Field>
          </div>
          <Button type="submit" className="w-full" size="lg" loading={form.formState.isSubmitting}>
            Create invitation link
          </Button>
        </form>
      )}
    </Dialog>
  );
}
