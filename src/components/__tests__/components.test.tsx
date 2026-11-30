import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatusChip, PriorityTag } from '@/features/tasks/TaskBits';
import { ConfigMissingPage } from '@/features/public/ConfigMissingPage';
import { Avatar, EmptyState } from '@/components/ui/misc';
import { Field, Input } from '@/components/ui/form';

describe('components', () => {
  it('status chips always carry a text label (not colour alone)', () => {
    render(<StatusChip status="cancelled" />);
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    render(<PriorityTag priority="urgent" />);
    expect(screen.getByText('Urgent')).toBeInTheDocument();
  });

  it('avatar falls back to initials with an accessible name', () => {
    render(<Avatar profile={{ id: '1', display_name: 'Grace Hopper', avatar_url: null }} />);
    expect(screen.getByRole('img', { name: 'Grace Hopper' })).toHaveTextContent('GH');
  });

  it('field wires label and error for assistive tech', () => {
    render(
      <Field label="Email" error="Enter a valid email">
        {(p) => <Input {...p} />}
      </Field>,
    );
    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid email');
  });

  it('shows a configuration screen instead of crashing without env', () => {
    render(<ConfigMissingPage />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/connected to a backend/);
    expect(screen.getByText(/Never use a secret or service-role key/)).toBeInTheDocument();
  });

  it('empty states render title and action', () => {
    render(<EmptyState title="No projects yet" action={<button>New project</button>} />);
    expect(screen.getByText('No projects yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New project' })).toBeInTheDocument();
  });
});
