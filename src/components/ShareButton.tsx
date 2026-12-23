'use client';

import { Link2, Mail, MessageCircle, Send, Share2, Twitter } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  canNativeShare,
  copyLink,
  nativeShare,
  shareTargets,
  type SharePayload,
} from '@/lib/share';
import { cn } from '@/lib/utils';

const TARGET_ICONS = {
  whatsapp: MessageCircle,
  telegram: Send,
  x: Twitter,
  email: Mail,
} as const;

interface ShareButtonProps {
  /** A function is read at tap time, so live counts are never stale. */
  payload: SharePayload | (() => SharePayload);
  label?: string;
  /** Round icon button; the label becomes its accessible name. */
  iconOnly?: boolean;
  variant?: ComponentProps<typeof Button>['variant'];
  size?: ComponentProps<typeof Button>['size'];
  className?: string;
}

/**
 * Phones get their own share sheet (WhatsApp, Telegram, Instagram, X,
 * iMessage, anything installed). Browsers without one, mostly desktop, get a
 * small menu with Copy link and the common apps.
 */
export default function ShareButton({
  payload,
  label = 'Share',
  iconOnly = false,
  variant = 'outline',
  size,
  className,
}: ShareButtonProps) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState<SharePayload | null>(null);

  const read = () => (typeof payload === 'function' ? payload() : payload);

  async function handleClick(event: React.MouseEvent) {
    const next = read();
    setCurrent(next);
    if (!canNativeShare(next)) return; // let the popover open
    event.preventDefault(); // stops Radix toggling the popover
    const result = await nativeShare(next);
    if (result === 'failed') setOpen(true);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={variant}
          size={iconOnly ? 'icon' : size}
          onClick={handleClick}
          aria-label={iconOnly ? label : undefined}
          className={cn(
            'press-scale',
            iconOnly ? 'h-11 w-11 shrink-0 rounded-full' : 'rounded-full',
            className
          )}
        >
          <Share2 className="h-4 w-4" />
          {!iconOnly && label}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-60 rounded-[18px] border bg-surface p-1.5 shadow-lg">
        {current && (
          <ul className="flex flex-col" role="menu" aria-label="Share to">
            <li role="none">
              <button
                type="button"
                role="menuitem"
                onClick={async () => {
                  await copyLink(current);
                  setOpen(false);
                }}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-[12px] px-3 text-left text-sm font-medium transition-colors hover:bg-secondary"
              >
                <Link2 className="h-4 w-4 text-muted" />
                Copy link
              </button>
            </li>
            {shareTargets(current).map((target) => {
              const Icon = TARGET_ICONS[target.id];
              return (
                <li role="none" key={target.id}>
                  <a
                    role="menuitem"
                    href={target.href}
                    target={target.id === 'email' ? undefined : '_blank'}
                    rel="noopener noreferrer"
                    onClick={() => setOpen(false)}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-[12px] px-3 text-sm font-medium transition-colors hover:bg-secondary"
                  >
                    <Icon className="h-4 w-4 text-muted" />
                    {target.label}
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
