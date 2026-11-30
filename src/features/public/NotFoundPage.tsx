import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { LogoMark } from '@/components/shared/Logo';

export default function NotFoundPage({
  inApp,
  title,
  message,
}: {
  inApp?: boolean;
  title?: string;
  message?: string;
}) {
  return (
    <main
      className={
        inApp ? 'grid place-items-center py-24' : 'grid min-h-dvh place-items-center bg-canvas p-6'
      }
    >
      <div className="max-w-md text-center">
        <LogoMark size={56} className="mx-auto" />
        <h1 className="mt-6 text-3xl font-medium tracking-tight">{title ?? 'Page not found'}</h1>
        <p className="mt-2 text-subtle">
          {message ?? 'The page you’re looking for doesn’t exist or you don’t have access to it.'}
        </p>
        <Button asChild className="mt-6">
          <Link to={inApp ? '/app' : '/'}>{inApp ? 'Back to my workspaces' : 'Go home'}</Link>
        </Button>
      </div>
    </main>
  );
}
