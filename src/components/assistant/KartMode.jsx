import { useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX, X } from 'lucide-react'

// Bumper karts: the arrow keys drive a little kart across the screen with
// Pip in the passenger seat. It screeches round corners, leaves skid marks
// and shoves the page's boxes (cards, headings, buttons) out of the way.
// Esc or the X top right stops it and everything slides back home.
//
// Purely visual: boxes only get a CSS transform, which is taken off again
// at the end. Nothing is clicked, typed or saved, and the page still takes
// clicks as normal while you drive. Arrow keys typed into a field stay with
// the field.

const R = 24 // kart's bumper radius
const MAX_SPEED = 720
const MAX_REVERSE = 260
const ACCEL = 900
const BRAKE = 1400
const DRAG = 1.2
const TURN = 3.4
const GRIP = 5.5

const BOX_SELECTOR = 'main [class*="rounded-2xl"], main [class*="rounded-xl"], main h1, main h2, main h3, main button, main a, main img, main p, main li, main input, aside a, header button'

function collectBoxes() {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const list = [...document.querySelectorAll(BOX_SELECTOR)]
    .filter(el => !el.closest('[data-kart-ignore]'))
    .map(el => ({ el, r: el.getBoundingClientRect() }))
    .filter(({ r }) => r.width >= 24 && r.height >= 14 && r.width * r.height < vw * vh * 0.3 && r.bottom > -200 && r.top < vh + 400)
    .sort((a, b) => b.r.width * b.r.height - a.r.width * a.r.height)
  const kept = []
  for (const item of list) {
    if (kept.some(k => k.el.contains(item.el) || item.el.contains(k.el))) continue
    kept.push(item)
    if (kept.length >= 80) break
  }
  return kept.map(({ el }) => ({ el, dx: 0, dy: 0, vx: 0, vy: 0, rot: 0, vr: 0, original: el.style.transform, transition: el.style.transition }))
}

export default function KartMode({ onExit }) {
  const kartRef = useRef(null)
  const skidRef = useRef(null)
  const [muted, setMuted] = useState(false)
  const mutedRef = useRef(false)
  mutedRef.current = muted

  useEffect(() => {
    const keys = new Set()
    const state = { x: window.innerWidth / 2, y: window.innerHeight - 140, angle: 0, speed: 0, vx: 0, vy: 0 }
    const boxes = collectBoxes()
    let raf = 0
    let last = performance.now()

    // Skid marks
    const skid = skidRef.current
    const dpr = window.devicePixelRatio || 1
    const sizeSkid = () => {
      skid.width = window.innerWidth * dpr
      skid.height = window.innerHeight * dpr
      skid.style.width = `${window.innerWidth}px`
      skid.style.height = `${window.innerHeight}px`
    }
    sizeSkid()
    const sctx = skid.getContext('2d')

    // Engine and screech, made up on the spot (no files)
    let audio = null
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)()
      const engine = ctx.createOscillator()
      engine.type = 'sawtooth'
      const engineFilter = ctx.createBiquadFilter()
      engineFilter.type = 'lowpass'
      engineFilter.frequency.value = 500
      const engineGain = ctx.createGain()
      engineGain.gain.value = 0
      engine.connect(engineFilter).connect(engineGain).connect(ctx.destination)
      engine.start()
      const noise = ctx.createBufferSource()
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const ch = buf.getChannelData(0)
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1
      noise.buffer = buf
      noise.loop = true
      const band = ctx.createBiquadFilter()
      band.type = 'bandpass'
      band.frequency.value = 2400
      band.Q.value = 6
      const screechGain = ctx.createGain()
      screechGain.gain.value = 0
      noise.connect(band).connect(screechGain).connect(ctx.destination)
      noise.start()
      audio = { ctx, engine, engineGain, screechGain }
    } catch { /* no sound, still fun */ }

    const typing = () => {
      const a = document.activeElement
      return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable)
    }
    const onDown = e => {
      if (e.key === 'Escape') { onExit(); return }
      if (!e.key.startsWith('Arrow') || typing()) return
      e.preventDefault()
      keys.add(e.key)
      audio?.ctx.resume?.()
    }
    const onUp = e => keys.delete(e.key)
    window.addEventListener('keydown', onDown, true)
    window.addEventListener('keyup', onUp, true)
    window.addEventListener('resize', sizeSkid)

    const tick = t => {
      const dt = Math.min(0.033, (t - last) / 1000)
      last = t
      const s = state
      const up = keys.has('ArrowUp')
      const down = keys.has('ArrowDown')
      const steer = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)

      if (up) s.speed += ACCEL * dt
      if (down) s.speed -= (s.speed > 0 ? BRAKE : ACCEL * 0.6) * dt
      s.speed -= s.speed * DRAG * dt
      s.speed = Math.max(-MAX_REVERSE, Math.min(MAX_SPEED, s.speed))
      const grip = Math.min(1, Math.abs(s.speed) / 140)
      s.angle += steer * TURN * grip * Math.sign(s.speed || 1) * dt

      // Velocity lags the heading: that's the drift
      const hx = Math.sin(s.angle)
      const hy = -Math.cos(s.angle)
      const k = Math.min(1, GRIP * dt)
      s.vx += (hx * s.speed - s.vx) * k
      s.vy += (hy * s.speed - s.vy) * k
      s.x += s.vx * dt
      s.y += s.vy * dt

      const W = window.innerWidth
      const H = window.innerHeight
      if (s.x < R) { s.x = R; s.vx = Math.abs(s.vx) * 0.5; s.speed *= 0.6 }
      if (s.x > W - R) { s.x = W - R; s.vx = -Math.abs(s.vx) * 0.5; s.speed *= 0.6 }
      if (s.y < R) { s.y = R; s.vy = Math.abs(s.vy) * 0.5; s.speed *= 0.6 }
      if (s.y > H - R) { s.y = H - R; s.vy = -Math.abs(s.vy) * 0.5; s.speed *= 0.6 }

      // Shove boxes
      for (const b of boxes) {
        const r = b.el.getBoundingClientRect()
        if (!r.width) continue
        const cx = Math.max(r.left, Math.min(s.x, r.right))
        const cy = Math.max(r.top, Math.min(s.y, r.bottom))
        let nx = s.x - cx
        let ny = s.y - cy
        let d = Math.hypot(nx, ny)
        if (d >= R) continue
        if (d < 0.01) {
          // Inside the box: push out the way we came in
          const v = Math.hypot(s.vx, s.vy) || 1
          nx = -s.vx / v; ny = -s.vy / v; d = 0
        } else { nx /= d; ny /= d }
        const into = -(s.vx * nx + s.vy * ny)
        const area = Math.max(1, (r.width * r.height) / 4000)
        const shove = (Math.max(0, into) * 1.1 + 40) / Math.sqrt(area)
        b.vx -= nx * shove
        b.vy -= ny * shove
        b.vr += (Math.random() - 0.5) * shove * 0.08
        s.x += nx * (R - d)
        s.y += ny * (R - d)
        if (into > 0) {
          s.vx += nx * into * 0.8
          s.vy += ny * into * 0.8
          s.speed *= 0.85
          if (into > 200) bonk(audio, into)
        }
      }
      for (const b of boxes) {
        if (!b.vx && !b.vy && !b.vr) continue
        const f = Math.exp(-3.2 * dt)
        b.dx += b.vx * dt
        b.dy += b.vy * dt
        b.rot += b.vr * dt
        b.vx *= f; b.vy *= f; b.vr *= f
        b.rot = Math.max(-25, Math.min(25, b.rot))
        if (Math.abs(b.vx) < 1 && Math.abs(b.vy) < 1 && Math.abs(b.vr) < 0.1) { b.vx = 0; b.vy = 0; b.vr = 0 }
        b.el.style.transition = 'none'
        b.el.style.transform = `${b.original || ''} translate(${b.dx}px, ${b.dy}px) rotate(${b.rot}deg)`
        b.el.style.willChange = 'transform'
      }

      // Skids when sliding sideways or braking hard
      const slip = Math.abs(s.vx * hy * -1 + s.vy * hx) // sideways speed
      const skidding = slip > 140 || (down && s.speed > 250)
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      sctx.globalCompositeOperation = 'destination-out'
      sctx.fillStyle = 'rgba(0,0,0,0.012)'
      sctx.fillRect(0, 0, W, H)
      sctx.globalCompositeOperation = 'source-over'
      if (skidding) {
        sctx.fillStyle = 'rgba(40,40,40,0.28)'
        for (const side of [-1, 1]) {
          const wx = s.x - hx * 16 + -hy * side * 13
          const wy = s.y - hy * 16 + hx * side * 13
          sctx.beginPath(); sctx.arc(wx, wy, 2.6, 0, Math.PI * 2); sctx.fill()
        }
      }

      if (audio) {
        audio.muted = mutedRef.current
        const on = !mutedRef.current
        const now = audio.ctx.currentTime
        audio.engine.frequency.setTargetAtTime(55 + Math.abs(s.speed) * 0.22, now, 0.05)
        audio.engineGain.gain.setTargetAtTime(on ? 0.02 + Math.min(0.03, Math.abs(s.speed) / 20000) : 0, now, 0.05)
        audio.screechGain.gain.setTargetAtTime(on && skidding ? Math.min(0.06, slip / 6000) : 0, now, 0.03)
      }

      const kart = kartRef.current
      if (kart) kart.style.transform = `translate(${s.x - 30}px, ${s.y - 40}px) rotate(${s.angle}rad)`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', onDown, true)
      window.removeEventListener('keyup', onUp, true)
      window.removeEventListener('resize', sizeSkid)
      try { audio?.ctx.close() } catch { /* already closed */ }
      // Everything slides back where it was
      for (const b of boxes) {
        b.el.style.transition = 'transform 0.6s cubic-bezier(.2,.8,.2,1)'
        b.el.style.transform = b.original || ''
        b.el.style.willChange = ''
        setTimeout(() => { b.el.style.transition = b.transition || '' }, 700)
      }
    }
  }, [onExit])

  return (
    <div data-kart-ignore>
      <canvas ref={skidRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[44]" />
      <div ref={kartRef} aria-hidden="true" className="pointer-events-none fixed left-0 top-0 z-[46]" style={{ width: 60, height: 80, transformOrigin: '30px 40px' }}>
        <Kart />
      </div>
      <div className="fixed right-4 top-4 z-[70] flex items-center gap-1.5 rounded-full border border-sage-line bg-white/95 py-1 pl-3 pr-1 text-xs text-gray-600 shadow-lg backdrop-blur">
        <span className="hidden sm:inline">Bumper karts: arrow keys to drive, Esc to stop</span>
        <button type="button" onClick={() => setMuted(m => !m)} className="rounded-full p-1.5 hover:bg-cream hover:text-charcoal" title={muted ? 'Sound on' : 'Sound off'} aria-label={muted ? 'Sound on' : 'Sound off'}>
          {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
        </button>
        <button type="button" onClick={onExit} className="rounded-full bg-charcoal p-1.5 text-white hover:bg-coral" title="Stop bumper karts" aria-label="Stop bumper karts">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}

function bonk(audio, force) {
  if (!audio || audio.muted) return
  try {
    const { ctx } = audio
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'triangle'
    o.frequency.setValueAtTime(180, ctx.currentTime)
    o.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 0.15)
    g.gain.setValueAtTime(Math.min(0.12, force / 4000), ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18)
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.2)
  } catch { /* fine */ }
}

// The kart from above, nose up. Australian: the driver's seat (empty: that's
// you) is on the right, Pip rides on the left in his driving helmet.
function Kart() {
  return (
    <svg width="60" height="80" viewBox="0 0 60 80" style={{ filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.25))' }}>
      {/* Wheels */}
      {[[4, 12], [48, 12], [3, 54], [47, 54]].map(([x, y], i) => <rect key={i} x={x} y={y} width="10" height="16" rx="3" fill="#1A1A1A" />)}
      {/* Bumper */}
      <rect x="8" y="2" width="44" height="8" rx="4" fill="#1A1A1A" />
      <rect x="8" y="70" width="44" height="7" rx="3.5" fill="#1A1A1A" />
      {/* Body */}
      <path d="M14 8h32c4 0 6 3 6 7v48c0 5-3 9-8 9H16c-5 0-8-4-8-9V15c0-4 2-7 6-7z" fill="#E8806A" />
      <path d="M18 10h24l-2 10H20z" fill="#F2A090" />
      <circle cx="30" cy="14" r="3" fill="#FFFFFF" />
      <text x="30" y="16" textAnchor="middle" fontSize="4.5" fontWeight="700" fill="#E8806A">1</text>
      {/* Seats */}
      <rect x="12" y="32" width="16" height="22" rx="6" fill="#1A1A1A" opacity="0.85" />
      <rect x="32" y="32" width="16" height="22" rx="6" fill="#1A1A1A" opacity="0.85" />
      {/* Steering wheel, driver's side (right) */}
      <circle cx="40" cy="30" r="5" fill="none" stroke="#333" strokeWidth="2" />
      {/* Pip from above: racing helmet, visor, beak */}
      <circle cx="20" cy="41" r="8" fill="#F7F7F8" stroke="#C9CDD3" strokeWidth="1" />
      <path d="M13.5 38a7 7 0 0 1 13 0" fill="#1A1A1A" />
      <path d="M18.5 33.5l1.5-2.5 1.5 2.5z" fill="#F2A090" />
      <path d="M12.5 43h15" stroke="#E8806A" strokeWidth="2" />
      {/* Flipper on the door */}
      <ellipse cx="10" cy="44" rx="2.2" ry="4.5" fill="#1A1A1A" />
      {/* Exhausts */}
      <circle cx="20" cy="76" r="1.6" fill="#666" />
      <circle cx="40" cy="76" r="1.6" fill="#666" />
    </svg>
  )
}
