import { useId } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import IceCream from './IceCream'

// Pip: a chibi penguin in a space suit. Bobs gently, blinks now and then,
// the antenna light pulses; `thinking` speeds the light and tilts the head,
// `offering` brings an ice cream cone out from behind him, and
// helmet="racing" swaps the space helmet for his bumper karts one.

export default function Penguin({ size = 64, thinking = false, offering = false, waving = false, helmet = 'space' }) {
  const uid = useId().replace(/:/g, '')
  const id = (name) => `pip-${uid}-${name}`
  const url = (name) => `url(#${id(name)})`

  return (
    <motion.svg
      width={size}
      height={size * 1.1}
      viewBox="0 0 100 110"
      aria-hidden="true"
      animate={{ y: [0, -3, 0] }}
      transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
      style={{ overflow: 'visible' }}
    >
      <defs>
        <linearGradient id={id('suit')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E4E7EC" />
        </linearGradient>
        <radialGradient id={id('head')} cx="0.38" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#3A3F4A" />
          <stop offset="0.6" stopColor="#1E2129" />
          <stop offset="1" stopColor="#111317" />
        </radialGradient>
        <radialGradient id={id('face')} cx="0.5" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#EEF0F3" />
        </radialGradient>
        <radialGradient id={id('glass')} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#E6F6FF" stopOpacity="0.45" />
          <stop offset="0.75" stopColor="#9FD6F2" stopOpacity="0.22" />
          <stop offset="1" stopColor="#6FB8DE" stopOpacity="0.45" />
        </radialGradient>
        <linearGradient id={id('coral')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F29A86" />
          <stop offset="1" stopColor="#D66B55" />
        </linearGradient>
        <linearGradient id={id('beak')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFC48A" />
          <stop offset="1" stopColor="#F08F5A" />
        </linearGradient>
        <linearGradient id={id('metal')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E3E6EB" />
          <stop offset="1" stopColor="#A9AFB9" />
        </linearGradient>
        <radialGradient id={id('bulb')} cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#FFE3DA" />
          <stop offset="0.5" stopColor="#F29A86" />
          <stop offset="1" stopColor="#D66B55" />
        </radialGradient>
        <linearGradient id={id('visor')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4B5563" />
          <stop offset="1" stopColor="#111317" />
        </linearGradient>
      </defs>

      {/* Soft shadow */}
      <ellipse cx="50" cy="106" rx="26" ry="3.5" fill="#1A1A1A" opacity="0.12" />

      {/* Ice cream, behind him until he offers it */}
      <motion.g
        initial={false}
        animate={offering ? { x: 26, y: -12, rotate: 14, opacity: 1 } : { x: 0, y: 10, rotate: 0, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 160, damping: 14 }}
        style={{ originX: '66px', originY: '74px' }}
      >
        <g transform="translate(54 50) scale(0.95)"><IceCream /></g>
      </motion.g>

      {/* Backpack */}
      <rect x="22" y="60" width="56" height="34" rx="10" fill={url('metal')} />
      <rect x="27" y="56" width="10" height="8" rx="3" fill="#C9CDD3" />
      <rect x="63" y="56" width="10" height="8" rx="3" fill="#C9CDD3" />

      {/* Feet */}
      <ellipse cx="38" cy="101" rx="9" ry="4.5" fill={url('coral')} />
      <ellipse cx="62" cy="101" rx="9" ry="4.5" fill={url('coral')} />
      <ellipse cx="36" cy="99.5" rx="4" ry="1.3" fill="#FFFFFF" opacity="0.45" />
      <ellipse cx="60" cy="99.5" rx="4" ry="1.3" fill="#FFFFFF" opacity="0.45" />

      {/* Suit body */}
      <path d="M26 74c0-10 10.5-16 24-16s24 6 24 16v14c0 8-9 13-24 13s-24-5-24-13z" fill={url('suit')} stroke="#C9CDD3" strokeWidth="1.2" />
      {/* Belly window */}
      <ellipse cx="50" cy="83" rx="13" ry="13.5" fill="#1E2129" />
      <ellipse cx="50" cy="85" rx="10.5" ry="11" fill={url('face')} />
      {/* Coral belt */}
      <path d="M27 90c7 3.5 15 5 23 5s16-1.5 23-5" stroke={url('coral')} strokeWidth="3.4" strokeLinecap="round" fill="none" />
      {/* Chest lights and badge */}
      <circle cx="33" cy="72" r="1.6" fill="#8BD3A8" />
      <circle cx="33" cy="77" r="1.6" fill="#F5C542" />
      <circle cx="67" cy="73" r="3.4" fill={url('coral')} stroke="#FFFFFF" strokeWidth="1" />
      <path d="M65.6 73l1 1 2-2.2" stroke="#FFFFFF" strokeWidth="1" fill="none" strokeLinecap="round" strokeLinejoin="round" />

      {/* Flippers */}
      <motion.g
        animate={waving ? { rotate: [0, -30, 6, -30, 0] } : { rotate: 0 }}
        transition={{ duration: 1.2 }}
        style={{ originX: '28px', originY: '72px' }}
      >
        <path d="M28 70c-8 3-12 11-10 18 5-1 10-6 12-12z" fill={url('suit')} stroke="#C9CDD3" strokeWidth="1.2" />
        <path d="M18.6 85.5c2-.4 4.5-1.8 6.5-3.8" stroke={url('coral')} strokeWidth="2.6" strokeLinecap="round" />
      </motion.g>
      <motion.g
        animate={offering ? { rotate: -40 } : { rotate: 0 }}
        transition={{ type: 'spring', stiffness: 160, damping: 14 }}
        style={{ originX: '72px', originY: '72px' }}
      >
        <path d="M72 70c8 3 12 11 10 18-5-1-10-6-12-12z" fill={url('suit')} stroke="#C9CDD3" strokeWidth="1.2" />
        <path d="M81.4 85.5c-2-.4-4.5-1.8-6.5-3.8" stroke={url('coral')} strokeWidth="2.6" strokeLinecap="round" />
      </motion.g>

      {/* Head, in the helmet */}
      <motion.g
        animate={{ rotate: thinking ? [0, -8, 0, 8, 0] : 0 }}
        transition={thinking ? { duration: 2.4, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.3 }}
        style={{ originX: '50px', originY: '50px' }}
      >
        <circle cx="50" cy="38" r="23" fill={url('head')} />
        {/* Two-cheek white face */}
        <path d="M50 28c-3-4-8-5.5-12-4-6 2-8.5 8-8 14 .6 7.5 7 13.5 15 14.5 2 .3 3.5.3 5 .3s3 0 5-.3c8-1 14.4-7 15-14.5.5-6-2-12-8-14-4-1.5-9 0-12 4z" fill={url('face')} />

        {/* Eyes, blinking */}
        <motion.g
          animate={{ scaleY: [1, 1, 0.08, 1, 1] }}
          transition={{ duration: 4.5, times: [0, 0.9, 0.93, 0.96, 1], repeat: Infinity }}
          style={{ originX: '50px', originY: '38px' }}
        >
          <ellipse cx="41" cy="38" rx="4.2" ry="5" fill="#1A1A1A" />
          <ellipse cx="59" cy="38" rx="4.2" ry="5" fill="#1A1A1A" />
          <circle cx="42.6" cy="36" r="1.7" fill="#FFFFFF" />
          <circle cx="60.6" cy="36" r="1.7" fill="#FFFFFF" />
          <circle cx="40" cy="40.4" r="0.8" fill="#FFFFFF" opacity="0.8" />
          <circle cx="58" cy="40.4" r="0.8" fill="#FFFFFF" opacity="0.8" />
        </motion.g>

        {/* Blush and beak */}
        <ellipse cx="35" cy="45" rx="3.6" ry="2.2" fill="#F2A090" opacity="0.6" />
        <ellipse cx="65" cy="45" rx="3.6" ry="2.2" fill="#F2A090" opacity="0.6" />
        <path d="M45.5 44.5c0-1.4 2-2.2 4.5-2.2s4.5.8 4.5 2.2c0 1.8-2.6 4-4.5 4s-4.5-2.2-4.5-4z" fill={url('beak')} />
        <path d="M47.5 43.6c.8-.4 1.6-.5 2.5-.5" stroke="#FFFFFF" strokeWidth="0.8" strokeLinecap="round" opacity="0.7" />

        <AnimatePresence initial={false} mode="wait">
          {helmet === 'racing' ? (
            <motion.g key="racing" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -30, opacity: 0 }} transition={{ duration: 0.35 }}>
              {/* Driving helmet: coral shell, white stripe, visor flipped up */}
              <path d="M22 40c0-17 12.5-29 28-29s28 12 28 29v5c0 2.5-2 4-4 4h-3.5c0-1-.4-6-2-8.5H29.5c-1.6 2.5-2 7.5-2 8.5H24c-2 0-4-1.5-4-4z" fill={url('coral')} stroke="#C25A45" strokeWidth="1.2" />
              <path d="M50 11.2v17" stroke="#FFFFFF" strokeWidth="5" />
              <path d="M44 11.8v16M56 11.8v16" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.6" />
              <path d="M28 27c5-4 13-6 22-6s17 2 22 6l-2 4.5c-5-2.8-12-4-20-4s-15 1.2-20 4z" fill={url('visor')} />
              <path d="M31 26c3-1.8 7-3 11-3.4" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" opacity="0.6" />
              <circle cx="25" cy="40" r="3" fill="#FFFFFF" stroke="#C25A45" strokeWidth="1" />
              <circle cx="75" cy="40" r="3" fill="#FFFFFF" stroke="#C25A45" strokeWidth="1" />
              <path d="M24 17c3-4 7-6.5 11-7.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.5" />
              <rect x="32" y="57" width="36" height="6" rx="3" fill={url('metal')} />
            </motion.g>
          ) : (
            <motion.g key="space" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -30, opacity: 0 }} transition={{ duration: 0.35 }}>
              {/* Antenna */}
              <line x1="50" y1="6" x2="50" y2="-3" stroke="#A9AFB9" strokeWidth="2" strokeLinecap="round" />
              <motion.circle
                cx="50" cy="-5.5" r="4" fill={url('bulb')}
                animate={{ opacity: thinking ? [1, 0.3, 1] : [1, 0.6, 1] }}
                transition={{ duration: thinking ? 0.6 : 2.4, repeat: Infinity }}
              />
              <circle cx="48.8" cy="-6.8" r="1.1" fill="#FFFFFF" opacity="0.9" />

              {/* Glass helmet */}
              <circle cx="50" cy="37" r="31" fill={url('glass')} stroke="#9CCBE3" strokeWidth="2" />
              <path d="M27 24c3.5-7 10-11.5 17-13" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" fill="none" opacity="0.85" />
              <circle cx="25" cy="31" r="1.8" fill="#FFFFFF" opacity="0.85" />
              <path d="M73 52c2.5-3 4-6.5 4.6-10" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" fill="none" opacity="0.5" />
              {/* Little sparkle */}
              <path d="M78 14l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" fill="#FFFFFF" opacity="0.9" />
              {/* Helmet collar */}
              <rect x="30" y="62" width="40" height="7" rx="3.5" fill={url('metal')} />
            </motion.g>
          )}
        </AnimatePresence>
      </motion.g>
    </motion.svg>
  )
}
