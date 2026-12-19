import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'

const tones = {
  pink: 'bg-pink text-white',
  ink: 'bg-ink text-white',
  white: 'bg-white text-ink',
}

/**
 * The brand's arrow-in-a-disc affordance, for a card or row that opens
 * something. Decorative: the surrounding Link or button carries the action.
 */
export function CircleArrow({ tone = 'pink', size = 'md', className }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full transition-colors',
        size === 'sm' ? 'h-8 w-8' : 'h-10 w-10',
        tones[tone] || tones.pink,
        className
      )}
    >
      <ArrowRight className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} />
    </span>
  )
}
