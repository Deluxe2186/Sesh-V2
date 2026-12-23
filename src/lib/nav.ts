import { Compass, Flame, Plus, Settings, User, type LucideIcon } from 'lucide-react';

export interface NavLink {
  href: string;
  label: string;
  /** Used where there is room for it, instead of `label`. */
  longLabel?: string;
  icon: LucideIcon;
  /** data-tour value, for the welcome tour's spotlight. */
  tour?: string;
}

export const MAIN_LINKS: NavLink[] = [
  { href: '/explore', label: 'Explore', icon: Compass, tour: 'tab-explore' },
  { href: '/heatmap', label: 'Heatmap', icon: Flame, tour: 'tab-heatmap' },
  { href: '/add-spot', label: 'Add', longLabel: 'Add a spot', icon: Plus, tour: 'tab-add' },
];

export const ACCOUNT_LINKS: NavLink[] = [
  { href: '/profile', label: 'Profile', icon: User },
  { href: '/settings', label: 'Settings', icon: Settings },
];

/** Spot pages belong to Explore. */
export function isActiveLink(href: string, pathname: string): boolean {
  return pathname.startsWith(href) || (href === '/explore' && pathname.startsWith('/spot'));
}
