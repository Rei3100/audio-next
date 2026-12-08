import { cn } from '@/lib/utils'

const bars = [[2, 5], [6.5, 12], [11, 19], [15.5, 14], [20, 7]]

/** The mark: five bars of a waveform. */
export function Logo({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden className={cn('size-6 text-brand', className)}>
    {bars.map(([x, height]) => <rect key={x} x={x} y={12 - height / 2} width={2.6} height={height} rx={1.3} fill="currentColor" />)}
  </svg>
}
