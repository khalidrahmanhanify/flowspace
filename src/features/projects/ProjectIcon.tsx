import {
  BookOpen,
  Camera,
  Code2,
  Folder,
  Heart,
  LayoutTemplate,
  Leaf,
  Megaphone,
  Palette,
  Rocket,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ProjectColor } from '@/lib/supabase/types';

export const PROJECT_ICONS: Record<string, LucideIcon> = {
  folder: Folder,
  rocket: Rocket,
  palette: Palette,
  code: Code2,
  layout: LayoutTemplate,
  megaphone: Megaphone,
  book: BookOpen,
  leaf: Leaf,
  camera: Camera,
  heart: Heart,
};

export const COLOR_TILE: Record<ProjectColor, string> = {
  lime: 'bg-lime text-ink',
  lavender: 'bg-lavender text-white',
  ink: 'bg-ink text-white',
  coral: 'bg-coral text-white',
  sky: 'bg-sky text-ink',
  amber: 'bg-amber text-ink',
  mint: 'bg-mint text-ink',
};

export const COLOR_SWATCH: Record<ProjectColor, string> = {
  lime: 'bg-lime',
  lavender: 'bg-lavender',
  ink: 'bg-ink',
  coral: 'bg-coral',
  sky: 'bg-sky',
  amber: 'bg-amber',
  mint: 'bg-mint',
};

export function ProjectIcon({
  icon,
  color,
  size = 52,
  className,
}: {
  icon: string;
  color: ProjectColor;
  size?: number;
  className?: string;
}) {
  const Icon = PROJECT_ICONS[icon] ?? Folder;
  return (
    <span
      aria-hidden
      className={cn('grid shrink-0 place-items-center rounded-2xl', COLOR_TILE[color], className)}
      style={{ width: size, height: size }}
    >
      <Icon style={{ width: size * 0.42, height: size * 0.42 }} strokeWidth={1.8} />
    </span>
  );
}
