import { AnimatePresence, motion } from 'framer-motion'
import IceCream from './IceCream'

// Pip: a little penguin in a space suit. Bobs gently, blinks now and then,
// the antenna light pulses; `thinking` speeds the light and tilts the head,
// `offering` brings an ice cream cone out from behind him, and
// helmet="racing" swaps the space helmet for his bumper karts one.

export default function Penguin({ size = 64, thinking = false, offering = false, waving = false, helmet = 'space' }) {
  return (
    <motion.svg
      width={size}
      height={size * 1.125}
      viewBox="0 0 64 72"
      aria-hidden="true"
      animate={{ y: [0, -2.5, 0] }}
      transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
      style={{ overflow: 'visible' }}
    >
      {/* Ice cream, behind him until he offers it */}
      <motion.g
        initial={false}
        animate={offering ? { x: 22, y: -6, rotate: 12, opacity: 1 } : { x: 0, y: 8, rotate: 0, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 160, damping: 14 }}
        style={{ originX: '40px', originY: '50px' }}
      >
        <g transform="translate(34 22) scale(0.55)"><IceCream /></g>
      </motion.g>

      {/* Backpack */}
      <rect x="15" y="36" width="34" height="24" rx="6" fill="#D9DCE1" />

      {/* Suit body */}
      <path d="M17 44c0-8 6.5-12 15-12s15 4 15 12v12c0 6-5 9-15 9s-15-3-15-9z" fill="#F7F7F8" stroke="#C9CDD3" strokeWidth="1" />
      {/* Belly window */}
      <ellipse cx="32" cy="51" rx="8" ry="9" fill="#1A1A1A" />
      <ellipse cx="32" cy="52.5" rx="6" ry="7" fill="#FFFFFF" />
      {/* Chest badge */}
      <circle cx="40" cy="42" r="2.2" fill="#E8806A" />
      {/* Coral suit stripe */}
      <path d="M18 46h6M40 46h6" stroke="#E8806A" strokeWidth="2" strokeLinecap="round" />

      {/* Flippers */}
      <motion.path
        d="M18 44c-5 2-7 7-6 11 3-1 6-4 7-8z"
        fill="#F7F7F8" stroke="#C9CDD3" strokeWidth="1"
        animate={waving ? { rotate: [0, -25, 5, -25, 0] } : { rotate: 0 }}
        transition={{ duration: 1.2 }}
        style={{ originX: '18px', originY: '45px' }}
      />
      <motion.path
        d="M46 44c5 2 7 7 6 11-3-1-6-4-7-8z"
        fill="#F7F7F8" stroke="#C9CDD3" strokeWidth="1"
        animate={offering ? { rotate: -35 } : { rotate: 0 }}
        transition={{ type: 'spring', stiffness: 160, damping: 14 }}
        style={{ originX: '46px', originY: '45px' }}
      />

      {/* Feet */}
      <ellipse cx="25" cy="66" rx="5" ry="2.6" fill="#E8806A" />
      <ellipse cx="39" cy="66" rx="5" ry="2.6" fill="#E8806A" />

      {/* Head, in the helmet */}
      <motion.g
        animate={{ rotate: thinking ? [0, -8, 0, 8, 0] : 0 }}
        transition={thinking ? { duration: 2.4, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.3 }}
        style={{ originX: '32px', originY: '24px' }}
      >
        <circle cx="32" cy="22" r="13" fill="#1A1A1A" />
        <path d="M23 24c0-5 4-8 9-8s9 3 9 8-4 9-9 9-9-4-9-9z" fill="#FFFFFF" />
        {/* Eyes, blinking */}
        <motion.g
          animate={{ scaleY: [1, 1, 0.1, 1, 1] }}
          transition={{ duration: 4.5, times: [0, 0.9, 0.93, 0.96, 1], repeat: Infinity }}
          style={{ originX: '32px', originY: '22px' }}
        >
          <circle cx="28" cy="22" r="2" fill="#1A1A1A" />
          <circle cx="36" cy="22" r="2" fill="#1A1A1A" />
          <circle cx="28.7" cy="21.3" r="0.6" fill="#FFFFFF" />
          <circle cx="36.7" cy="21.3" r="0.6" fill="#FFFFFF" />
        </motion.g>
        {/* Cheeks and beak */}
        <circle cx="25.5" cy="26" r="1.4" fill="#F2A090" opacity="0.7" />
        <circle cx="38.5" cy="26" r="1.4" fill="#F2A090" opacity="0.7" />
        <path d="M29.5 26h5l-2.5 3z" fill="#F2A090" stroke="#E8806A" strokeWidth="0.6" strokeLinejoin="round" />

        <AnimatePresence initial={false} mode="wait">
          {helmet === 'racing' ? (
            <motion.g key="racing" initial={{ y: -24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -24, opacity: 0 }} transition={{ duration: 0.35 }}>
              {/* Driving helmet: coral shell, white stripe, tinted visor */}
              <path d="M15 24c0-10 7.5-17 17-17s17 7 17 17v6c0 2-1.5 3-3 3h-3c0-6-4-9-11-9s-11 3-11 9h-3c-1.5 0-3-1-3-3z" fill="#E8806A" stroke="#D66B55" strokeWidth="1" />
              <path d="M32 7v10" stroke="#FFFFFF" strokeWidth="3" />
              <path d="M20 17.5c3-2.5 7-3.5 12-3.5s9 1 12 3.5l-1.5 3c-3-1.5-6.5-2.2-10.5-2.2s-7.5.7-10.5 2.2z" fill="#1A1A1A" fillOpacity="0.75" />
              <path d="M22 17c2-1.2 4-1.8 6-2" stroke="#FFFFFF" strokeWidth="1" strokeLinecap="round" opacity="0.7" />
              <circle cx="18" cy="27" r="2" fill="#FFFFFF" stroke="#D66B55" strokeWidth="0.8" />
              <circle cx="46" cy="27" r="2" fill="#FFFFFF" stroke="#D66B55" strokeWidth="0.8" />
              <rect x="21" y="36" width="22" height="4" rx="2" fill="#C9CDD3" />
            </motion.g>
          ) : (
            <motion.g key="space" initial={{ y: -24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -24, opacity: 0 }} transition={{ duration: 0.35 }}>
              {/* Antenna */}
              <line x1="32" y1="5" x2="32" y2="-1" stroke="#9CA3AF" strokeWidth="1.4" />
              <motion.circle
                cx="32" cy="-2.5" r="2.4" fill="#E8806A"
                animate={{ opacity: thinking ? [1, 0.25, 1] : [1, 0.55, 1] }}
                transition={{ duration: thinking ? 0.6 : 2.4, repeat: Infinity }}
              />

              {/* Glass helmet */}
              <circle cx="32" cy="22" r="17" fill="#BFE3F5" fillOpacity="0.28" stroke="#A9CFE3" strokeWidth="1.5" />
              <path d="M20 15c2-4 6-6.5 10-7" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.85" />
              <circle cx="19.5" cy="19" r="1.1" fill="#FFFFFF" opacity="0.8" />
              {/* Helmet collar */}
              <rect x="21" y="36" width="22" height="4" rx="2" fill="#C9CDD3" />
            </motion.g>
          )}
        </AnimatePresence>
      </motion.g>
    </motion.svg>
  )
}
