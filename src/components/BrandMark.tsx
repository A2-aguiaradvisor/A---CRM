import { cn } from '@/lib/utils'

export function BrandMark({
  compact = false,
  light = false,
  className,
}: {
  compact?: boolean
  light?: boolean
  className?: string
}) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <svg viewBox="0 0 48 48" aria-label="A²" className="h-10 w-10 shrink-0">
        <path
          d="M7 39 22 7l15 32h-7l-3.2-7H16.6l-3 7H7Zm12.2-13h5l-2.5-6.2L19.2 26Z"
          fill={light ? '#fff' : '#0E1C35'}
        />
        <path
          d="M33 8c0-2.7 2-4.7 5-4.7 2.8 0 4.8 1.6 4.8 4 0 1.9-1.2 3.2-3.4 4.8l-1.8 1.3H43V17H32.8v-3l4.1-3.1c1.5-1.1 2.1-1.9 2.1-2.9 0-.8-.6-1.4-1.4-1.4-1 0-1.6.8-1.6 2.1L33 8Z"
          fill="#F2C94C"
        />
      </svg>
      {!compact && (
        <div className={cn('leading-tight', light ? 'text-white' : 'text-[#0E1C35]')}>
          <p className="font-heading text-base font-bold tracking-tight">Aguiar Advisory</p>
          <p
            className={cn(
              'text-[10px] font-medium uppercase tracking-[0.18em]',
              light ? 'text-slate-300' : 'text-slate-500',
            )}
          >
            Sales Intelligence
          </p>
        </div>
      )}
    </div>
  )
}
