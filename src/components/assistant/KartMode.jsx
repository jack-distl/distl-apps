import { useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX, X } from 'lucide-react'

// Bumper karts: the arrow keys fly a little spaceship across the screen with
// Pip at the controls. It drifts and skids round corners, Space fires rockets
// from the wing pods, and the page's boxes (cards, headings, buttons) get
// shoved and blasted out of the way. Esc or the X top right stops it and
// everything slides back home.
//
// Purely visual: boxes only get a CSS transform, which is taken off again
// at the end. Nothing is clicked, typed or saved, and the page still takes
// clicks as normal while you fly. Keys typed into a field stay with the field.

const R = 26 // ship's bumper radius
const ROCKET_SPEED = 950
const ROCKET_EVERY = 0.16 // seconds between rockets while Space is held
const BLAST = 900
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
  const flameRef = useRef(null)
  const skidRef = useRef(null)
  const fxRef = useRef(null)
  const [muted, setMuted] = useState(false)
  const mutedRef = useRef(false)
  mutedRef.current = muted

  useEffect(() => {
    const keys = new Set()
    const state = { x: window.innerWidth / 2, y: window.innerHeight - 140, angle: 0, speed: 0, vx: 0, vy: 0 }
    const boxes = collectBoxes()
    const rockets = []
    const puffs = [] // smoke, sparks and blasts
    let reload = 0
    let pod = 1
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
    const fx = fxRef.current
    const sizeAll = () => {
      sizeSkid()
      fx.width = window.innerWidth * dpr
      fx.height = window.innerHeight * dpr
      fx.style.width = `${window.innerWidth}px`
      fx.style.height = `${window.innerHeight}px`
    }
    sizeAll()
    const sctx = skid.getContext('2d')
    const fctx = fx.getContext('2d')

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
      if (!(e.key.startsWith('Arrow') || e.key === ' ') || typing()) return
      e.preventDefault()
      keys.add(e.key)
      audio?.ctx.resume?.()
    }
    const onUp = e => { keys.delete(e.key); if (e.key === ' ' && !typing()) e.preventDefault() }
    window.addEventListener('keydown', onDown, true)
    window.addEventListener('keyup', onUp, true)
    window.addEventListener('resize', sizeAll)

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

      // Rockets: Space fires from the wing pods, one side then the other
      reload -= dt
      if (keys.has(' ') && reload <= 0) {
        reload = ROCKET_EVERY
        pod = -pod
        const rx = -hy
        const ry = hx
        rockets.push({
          x: s.x + rx * pod * 25 - hx * 6, y: s.y + ry * pod * 25 - hy * 6,
          vx: s.vx * 0.5 + hx * ROCKET_SPEED, vy: s.vy * 0.5 + hy * ROCKET_SPEED, life: 1.4,
        })
        whoosh(audio)
      }
      for (let i = rockets.length - 1; i >= 0; i--) {
        const m = rockets[i]
        m.x += m.vx * dt
        m.y += m.vy * dt
        m.life -= dt
        puffs.push({ x: m.x, y: m.y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, r: 3, grow: 14, life: 0.45, max: 0.45, c: 'smoke' })
        let hit = m.life <= 0 || m.x < -40 || m.y < -40 || m.x > window.innerWidth + 40 || m.y > window.innerHeight + 40
        if (!hit) {
          for (const b of boxes) {
            const r = b.el.getBoundingClientRect()
            if (!r.width || m.x < r.left - 4 || m.x > r.right + 4 || m.y < r.top - 4 || m.y > r.bottom + 4) continue
            const v = Math.hypot(m.vx, m.vy) || 1
            const area = Math.max(1, (r.width * r.height) / 4000)
            b.vx += (m.vx / v) * BLAST / Math.sqrt(area)
            b.vy += (m.vy / v) * BLAST / Math.sqrt(area) - 120
            b.vr += (Math.random() - 0.5) * 160 / Math.sqrt(area)
            hit = true
            boom(audio)
            puffs.push({ x: m.x, y: m.y, vx: 0, vy: 0, r: 6, grow: 120, life: 0.22, max: 0.22, c: 'flash' })
            for (let k = 0; k < 18; k++) {
              const a = Math.random() * Math.PI * 2
              const sp = 80 + Math.random() * 260
              puffs.push({ x: m.x, y: m.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 2 + Math.random() * 3, grow: -2, life: 0.5 + Math.random() * 0.3, max: 0.8, c: ['#F5C542', '#E8806A', '#FFFFFF', '#F2A090'][k % 4] })
            }
            break
          }
        }
        if (hit) rockets.splice(i, 1)
      }

      // Thruster: flame grows with the throttle, exhaust puffs while it's on
      const throttle = up ? 1 : Math.min(0.6, Math.abs(s.speed) / MAX_SPEED)
      if (flameRef.current) flameRef.current.style.transform = `scaleY(${0.35 + throttle * (0.75 + Math.random() * 0.35)})`
      if (up && Math.random() < 0.7) {
        puffs.push({ x: s.x - hx * 40 + (Math.random() - 0.5) * 8, y: s.y - hy * 40 + (Math.random() - 0.5) * 8, vx: -hx * 120 + (Math.random() - 0.5) * 40, vy: -hy * 120 + (Math.random() - 0.5) * 40, r: 2.5, grow: 10, life: 0.4, max: 0.4, c: 'smoke' })
      }

      fctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      fctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i]
        p.life -= dt
        if (p.life <= 0) { puffs.splice(i, 1); continue }
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.vx *= 0.96; p.vy *= 0.96
        p.r = Math.max(0.5, p.r + p.grow * dt)
        const t = p.life / p.max
        fctx.globalAlpha = p.c === 'smoke' ? t * 0.35 : p.c === 'flash' ? t * 0.8 : t
        fctx.fillStyle = p.c === 'smoke' ? '#9CA3AF' : p.c === 'flash' ? '#FFE9A8' : p.c
        fctx.beginPath(); fctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); fctx.fill()
      }
      fctx.globalAlpha = 1
      for (const m of rockets) drawRocket(fctx, m)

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
          const wx = s.x - hx * 20 + -hy * side * 18
          const wy = s.y - hy * 20 + hx * side * 18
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
      if (kart) kart.style.transform = `translate(${s.x - 35}px, ${s.y - 45}px) rotate(${s.angle}rad)`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', onDown, true)
      window.removeEventListener('keyup', onUp, true)
      window.removeEventListener('resize', sizeAll)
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
      <canvas ref={fxRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[46]" />
      <div ref={kartRef} aria-hidden="true" className="pointer-events-none fixed left-0 top-0 z-[47]" style={{ width: 70, height: 90, transformOrigin: '35px 45px' }}>
        <Ship flameRef={flameRef} />
      </div>
      <div className="fixed right-4 top-4 z-[70] flex items-center gap-1.5 rounded-full border border-sage-line bg-white/95 py-1 pl-3 pr-1 text-xs text-gray-600 shadow-lg backdrop-blur">
        <span className="hidden sm:inline">Bumper karts: arrows to fly, Space for rockets, Esc to stop</span>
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

function whoosh(audio) {
  if (!audio || audio.muted) return
  try {
    const { ctx } = audio
    const len = Math.floor(ctx.sampleRate * 0.25)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const ch = buf.getChannelData(0)
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len)
    const src = ctx.createBufferSource()
    src.buffer = buf
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.Q.value = 3
    f.frequency.setValueAtTime(3200, ctx.currentTime)
    f.frequency.exponentialRampToValueAtTime(600, ctx.currentTime + 0.25)
    const g = ctx.createGain()
    g.gain.value = 0.05
    src.connect(f).connect(g).connect(ctx.destination)
    src.start()
  } catch { /* fine */ }
}

function boom(audio) {
  if (!audio || audio.muted) return
  try {
    const { ctx } = audio
    const now = ctx.currentTime
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'triangle'
    o.frequency.setValueAtTime(140, now)
    o.frequency.exponentialRampToValueAtTime(40, now + 0.3)
    g.gain.setValueAtTime(0.14, now)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.35)
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(now + 0.4)
    const len = Math.floor(ctx.sampleRate * 0.3)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const ch = buf.getChannelData(0)
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2)
    const src = ctx.createBufferSource()
    src.buffer = buf
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 900
    const ng = ctx.createGain()
    ng.gain.value = 0.12
    src.connect(lp).connect(ng).connect(ctx.destination)
    src.start()
  } catch { /* fine */ }
}

// A rocket: white body, coral nose and fins, a flickering flame behind
function drawRocket(ctx, m) {
  ctx.save()
  ctx.translate(m.x, m.y)
  ctx.rotate(Math.atan2(m.vy, m.vx))
  const flame = 8 + Math.random() * 6
  const grad = ctx.createLinearGradient(-7 - flame, 0, -7, 0)
  grad.addColorStop(0, 'rgba(245,197,66,0)')
  grad.addColorStop(0.6, 'rgba(245,197,66,0.9)')
  grad.addColorStop(1, '#FFFFFF')
  ctx.fillStyle = grad
  ctx.beginPath(); ctx.moveTo(-7 - flame, 0); ctx.lineTo(-7, -2.4); ctx.lineTo(-7, 2.4); ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#E8806A'
  ctx.beginPath(); ctx.moveTo(-7, -4); ctx.lineTo(-3, -2); ctx.lineTo(-3, 2); ctx.lineTo(-7, 4); ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#FFFFFF'
  ctx.strokeStyle = '#C9CDD3'
  ctx.lineWidth = 0.6
  ctx.beginPath()
  if (ctx.roundRect) ctx.roundRect(-7, -2, 12, 4, 1.5)
  else ctx.rect(-7, -2, 12, 4)
  ctx.fill(); ctx.stroke()
  ctx.fillStyle = '#E8806A'
  ctx.beginPath(); ctx.moveTo(5, -2); ctx.quadraticCurveTo(10, 0, 5, 2); ctx.closePath(); ctx.fill()
  ctx.restore()
}

// The ship from above, nose up: coral wings with rocket pods, a glass
// cockpit with Pip at the controls in his driving helmet, and a thruster
// flame that grows with the throttle (scaled through flameRef).
function Ship({ flameRef }) {
  return (
    <svg width="70" height="90" viewBox="0 0 70 90" style={{ overflow: 'visible', filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.28))' }}>
      <defs>
        <linearGradient id="ship-hull" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#D5D9E0" />
          <stop offset="0.45" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#C4C9D2" />
        </linearGradient>
        <linearGradient id="ship-coral" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F29A86" />
          <stop offset="1" stopColor="#C9573F" />
        </linearGradient>
        <radialGradient id="ship-glass" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#E6F6FF" />
          <stop offset="0.7" stopColor="#8CCBEA" />
          <stop offset="1" stopColor="#4D97C0" />
        </radialGradient>
        <linearGradient id="ship-flame" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.3" stopColor="#FFE08A" />
          <stop offset="0.7" stopColor="#F29A86" stopOpacity="0.8" />
          <stop offset="1" stopColor="#E8806A" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Thruster flames, under the hull */}
      <g ref={flameRef} style={{ transformOrigin: '35px 80px', transformBox: 'view-box' }}>
        <path d="M27 80c0 10 2 18 3.5 22 1.5-4 3.5-12 3.5-22z" fill="url(#ship-flame)" />
        <path d="M36 80c0 10 2 18 3.5 22 1.5-4 3.5-12 3.5-22z" fill="url(#ship-flame)" />
      </g>

      {/* Wings */}
      <path d="M22 44L5 64c-2.5 3-1.5 9 3 9l15-4z" fill="url(#ship-coral)" stroke="#B5513C" strokeWidth="0.8" />
      <path d="M48 44l17 20c2.5 3 1.5 9-3 9l-15-4z" fill="url(#ship-coral)" stroke="#B5513C" strokeWidth="0.8" />
      <path d="M9 66l12-14M61 66L49 52" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" opacity="0.5" />
      {/* Rocket pods on the wingtips */}
      <rect x="6.5" y="50" width="5" height="16" rx="2.5" fill="#E3E6EB" stroke="#A9AFB9" strokeWidth="0.6" />
      <rect x="58.5" y="50" width="5" height="16" rx="2.5" fill="#E3E6EB" stroke="#A9AFB9" strokeWidth="0.6" />
      <path d="M6.5 52.5a2.5 2.5 0 0 1 5 0z" fill="#E8806A" />
      <path d="M58.5 52.5a2.5 2.5 0 0 1 5 0z" fill="#E8806A" />

      {/* Hull */}
      <path d="M35 3c9 7 14.5 21 14.5 40v29c0 5-3.5 8-8 8h-13c-4.5 0-8-3-8-8V43C20.5 24 26 10 35 3z" fill="url(#ship-hull)" stroke="#A9AFB9" strokeWidth="0.8" />
      {/* Nose cone and racing stripe */}
      <path d="M35 3c4.6 3.6 8 9 10.3 15H24.7C27 12 30.4 6.6 35 3z" fill="url(#ship-coral)" />
      <path d="M35 58v20" stroke="#E8806A" strokeWidth="3" strokeLinecap="round" />
      <circle cx="28" cy="64" r="1.4" fill="#8CCBEA" />
      <circle cx="42" cy="64" r="1.4" fill="#8CCBEA" />
      {/* Engine nozzles */}
      <rect x="26.5" y="78" width="8" height="5" rx="1.5" fill="#4B5563" />
      <rect x="35.5" y="78" width="8" height="5" rx="1.5" fill="#4B5563" />

      {/* Cockpit with Pip at the controls, from above */}
      <ellipse cx="35" cy="38" rx="11" ry="14" fill="url(#ship-glass)" stroke="#7FB4D3" strokeWidth="1" />
      <ellipse cx="25.5" cy="41" rx="2.2" ry="4" fill="#1E2129" transform="rotate(-20 25.5 41)" />
      <ellipse cx="44.5" cy="41" rx="2.2" ry="4" fill="#1E2129" transform="rotate(20 44.5 41)" />
      <circle cx="35" cy="40" r="8.5" fill="url(#ship-coral)" />
      <path d="M35 31.5v17" stroke="#FFFFFF" strokeWidth="2.6" />
      <path d="M28 36.5a8.5 8.5 0 0 1 14 0l-1.5 1.6a7 7 0 0 0-11 0z" fill="#1E2129" />
      <path d="M33.4 30.6l1.6-2.6 1.6 2.6z" fill="#F4A261" />
      <path d="M28 31c2-3 4.5-4.5 7.5-5" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.7" />
    </svg>
  )
}
