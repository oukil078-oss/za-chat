'use client';

import { accentFor, cn, initials } from '@/lib/utils';

interface AvatarProps {
  name: string;
  src?: string | null;
  accent?: string | null;
  size?: number;
  className?: string;
  ring?: boolean;
}

export function Avatar({ name, src, accent, size = 40, className, ring }: AvatarProps) {
  const color = accent || accentFor(name);
  return (
    <div
      className={cn(
        'relative shrink-0 rounded-full overflow-hidden flex items-center justify-center font-semibold text-white select-none',
        ring && 'ring-2 ring-white/10',
        className,
      )}
      style={{
        width: size,
        height: size,
        background: src ? undefined : `linear-gradient(135deg, ${color}, ${color}99)`,
        fontSize: size * 0.38,
      }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} className="w-full h-full object-cover" />
      ) : (
        initials(name)
      )}
    </div>
  );
}

interface PresenceAvatarProps extends AvatarProps {
  online?: boolean;
}

export function PresenceAvatar({ online, size = 40, ...props }: PresenceAvatarProps) {
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <Avatar size={size} {...props} />
      {online !== undefined && (
        <span
          className={cn(
            'absolute bottom-0 right-0 rounded-full border-2 border-surface-2',
            online ? 'bg-emerald-500' : 'bg-zinc-500',
          )}
          style={{ width: size * 0.3, height: size * 0.3 }}
        />
      )}
    </div>
  );
}
