import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Volume2, VolumeX, X } from 'lucide-react'
import Penguin from './Penguin'

// Bumper karts: you drive a rocket kart with the arrow keys and Pip jumps out
// of the corner into his own kart to hunt you down. Space fires rockets back.
// Your kart ploughs the page's boxes (cards, headings, buttons) out of the
// way and your rockets blast them across the screen; Pip's kart glides
// over everything without touching it.
// Pip's aim gets sharper every few seconds. Esc or the X stops it and
// everything slides back home.
//
// Purely visual: boxes only get a CSS transform, which is taken off again
// at the end. Nothing is clicked, typed or saved, and the page still takes
// clicks as normal while you drive. Keys typed into a field stay with it.

const R = 24 // a kart's bumper radius
const MAX_SPEED = 640
const MAX_REVERSE = 240
const ACCEL = 880
const BRAKE = 1400
const DRAG = 1.2
const TURN = 3.4
const GRIP = 5.5
const ROCKET_SPEED = 950
const ROCKET_EVERY = 0.22 // seconds between your rockets while Space is held
const BLAST = 900
const LEVEL_EVERY = 5 // seconds between Pip's aim levels
const MAX_LEVEL = 10
const PIP_START = 1.6 // seconds: the jump into his kart, then he's off
const PIP_LINES = {
  start: "Right, you're going down!",
  hit: ['Gotcha!', 'Pew pew!', 'Too easy', 'Boop!'],
  ouch: ['Oi!', 'Hey!', 'Rude!', 'Lucky shot'],
  level: { 3: 'Warming up…', 6: 'Locked on', 9: "Can't miss now" },
}
const pick = a => a[(Math.random() * a.length) | 0]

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

const newCar = (x, y, angle) => ({ x, y, angle, speed: 0, vx: 0, vy: 0, spin: 0, reload: 0 })

export default function KartMode({ onExit }) {
  const meRef = useRef(null)
  const pipRef = useRef(null)
  const meFlame = useRef(null)
  const pipFlame = useRef(null)
  const bubbleRef = useRef(null)
  const skidRef = useRef(null)
  const fxRef = useRef(null)
  const [muted, setMuted] = useState(false)
  const mutedRef = useRef(false)
  mutedRef.current = muted
  const [score, setScore] = useState({ you: 0, pip: 0 })
  const [level, setLevel] = useState(1)
  const [intro, setIntro] = useState(true)
  const [seated, setSeated] = useState(false)
  const [line, setLine] = useState(null)
  // Where Pip parks his kart, and where he jumps from (the dock)
  const [spawn] = useState(() => ({ x: window.innerWidth - 150, y: window.innerHeight - 170, fromX: window.innerWidth - 60, fromY: window.innerHeight - 60 }))

  useEffect(() => {
    const t = setTimeout(() => setSeated(true), PIP_START * 600)
    const i = setTimeout(() => setIntro(false), 6000)
    return () => { clearTimeout(t); clearTimeout(i) }
  }, [])

  useEffect(() => {
    if (!line) return
    const t = setTimeout(() => setLine(null), 1800)
    return () => clearTimeout(t)
  }, [line])

  useEffect(() => {
    const keys = new Set()
    const me = newCar(window.innerWidth / 2, window.innerHeight - 140, 0)
    const pip = newCar(spawn.x, spawn.y, -Math.PI / 2)
    const boxes = collectBoxes()
    const rockets = [] // { x, y, vx, vy, life, from: 'me' | 'pip' }
    const puffs = [] // smoke, sparks and blasts
    const scores = { you: 0, pip: 0 }
    let shownLevel = 1
    let elapsed = 0
    let raf = 0
    let last = performance.now()
    const say = text => setLine(text)
    setTimeout(() => say(PIP_LINES.start), PIP_START * 600 + 100)

    // Canvases: skid marks fade slowly, effects are redrawn every frame
    const skid = skidRef.current
    const fx = fxRef.current
    const dpr = window.devicePixelRatio || 1
    const sizeAll = () => {
      for (const c of [skid, fx]) {
        c.width = window.innerWidth * dpr
        c.height = window.innerHeight * dpr
        c.style.width = `${window.innerWidth}px`
        c.style.height = `${window.innerHeight}px`
      }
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
      setIntro(false)
      audio?.ctx.resume?.()
    }
    const onUp = e => { keys.delete(e.key); if (e.key === ' ' && !typing()) e.preventDefault() }
    window.addEventListener('keydown', onDown, true)
    window.addEventListener('keyup', onUp, true)
    window.addEventListener('resize', sizeAll)

    const blastAt = (x, y, n = 18) => {
      puffs.push({ x, y, vx: 0, vy: 0, r: 6, grow: 120, life: 0.22, max: 0.22, c: 'flash' })
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2
        const sp = 80 + Math.random() * 260
        puffs.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 2 + Math.random() * 3, grow: -2, life: 0.5 + Math.random() * 0.3, max: 0.8, c: ['#F5C542', '#E8806A', '#FFFFFF', '#F2A090'][k % 4] })
      }
    }

    // One kart's physics for a frame: throttle, drift, walls, boxes
    const drive = (s, up, down, steer, dt, ghost = false) => {
      if (s.spin > 0) { s.spin -= dt; s.angle += 13 * dt; up = false; down = false; steer = 0 }
      if (up) s.speed += ACCEL * dt
      if (down) s.speed -= (s.speed > 0 ? BRAKE : ACCEL * 0.6) * dt
      s.speed -= s.speed * DRAG * dt
      s.speed = Math.max(-MAX_REVERSE, Math.min(MAX_SPEED, s.speed))
      const grip = Math.min(1, Math.abs(s.speed) / 140)
      s.angle += steer * TURN * grip * Math.sign(s.speed || 1) * dt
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

      // Pip glides over everything; you plough through it
      for (const b of ghost ? [] : boxes) {
        const r = b.el.getBoundingClientRect()
        if (!r.width) continue
        const cx = Math.max(r.left, Math.min(s.x, r.right))
        const cy = Math.max(r.top, Math.min(s.y, r.bottom))
        let nx = s.x - cx
        let ny = s.y - cy
        let d = Math.hypot(nx, ny)
        if (d >= R) continue
        if (d < 0.01) {
          const v = Math.hypot(s.vx, s.vy) || 1
          nx = -s.vx / v; ny = -s.vy / v; d = 0
        } else { nx /= d; ny /= d }
        const into = -(s.vx * nx + s.vy * ny)
        const area = Math.max(1, (r.width * r.height) / 4000)
        const shove = (Math.max(0, into) * 1.9 + 90) / Math.pow(area, 0.35)
        b.vx -= nx * shove
        b.vy -= ny * shove
        b.vr += (Math.random() - 0.5) * shove * 0.08
        s.x += nx * (R - d)
        s.y += ny * (R - d)
        if (into > 0) {
          s.vx += nx * into * 0.35
          s.vy += ny * into * 0.35
          s.speed *= 0.96
          if (into > 200) bonk(audio, into)
        }
      }

      // Skids when sliding sideways or braking hard
      const slip = Math.abs(-s.vx * hy + s.vy * hx)
      const skidding = slip > 140 || (down && s.speed > 250) || s.spin > 0
      if (skidding) {
        sctx.fillStyle = 'rgba(40,40,40,0.28)'
        for (const side of [-1, 1]) {
          const wx = s.x - hx * 18 - hy * side * 16
          const wy = s.y - hy * 18 + hx * side * 16
          sctx.beginPath(); sctx.arc(wx, wy, 3, 0, Math.PI * 2); sctx.fill()
        }
      }
      return { hx, hy, slip, skidding }
    }

    const fire = (s, dirX, dirY, from) => {
      rockets.push({ x: s.x + dirX * 30, y: s.y + dirY * 30, vx: s.vx * 0.4 + dirX * (from === 'me' ? ROCKET_SPEED : 640 + level() * 30), vy: s.vy * 0.4 + dirY * (from === 'me' ? ROCKET_SPEED : 640 + level() * 30), life: 1.6, from })
      whoosh(audio)
    }
    const level = () => Math.min(MAX_LEVEL, 1 + Math.floor(Math.max(0, elapsed - PIP_START) / LEVEL_EVERY))

    const tick = t => {
      const dt = Math.min(0.033, (t - last) / 1000)
      last = t
      elapsed += dt
      const W = window.innerWidth
      const H = window.innerHeight
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      sctx.globalCompositeOperation = 'destination-out'
      sctx.fillStyle = 'rgba(0,0,0,0.012)'
      sctx.fillRect(0, 0, W, H)
      sctx.globalCompositeOperation = 'source-over'

      // You
      const up = keys.has('ArrowUp')
      const down = keys.has('ArrowDown')
      const steer = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)
      const mine = drive(me, up, down, steer, dt)
      me.reload -= dt
      if (keys.has(' ') && me.reload <= 0 && me.spin <= 0) { me.reload = ROCKET_EVERY; fire(me, mine.hx, mine.hy, 'me') }

      // Pip: waits for his jump, then circles you and fires, sharper each level
      const lvl = level()
      if (lvl !== shownLevel) {
        shownLevel = lvl
        setLevel(lvl)
        if (PIP_LINES.level[lvl]) say(PIP_LINES.level[lvl])
      }
      let pipUp = false
      let pipSteer = 0
      if (elapsed > PIP_START) {
        const dx = me.x - pip.x
        const dy = me.y - pip.y
        const dist = Math.hypot(dx, dy)
        // Close in, but sweep round you rather than ram
        const toYou = Math.atan2(dx, -dy)
        const want = dist > 260 ? toYou : toYou + (dist < 150 ? Math.PI * 0.75 : Math.PI * 0.45)
        let diff = want - pip.angle
        diff = Math.atan2(Math.sin(diff), Math.cos(diff))
        pipSteer = Math.max(-1, Math.min(1, diff * 2))
        pipUp = Math.abs(diff) < 2.2
        pip.reload -= dt
        if (pip.reload <= 0 && pip.spin <= 0 && dist < 900) {
          // Aim: leads you more and wobbles less as he levels up
          const speed = 640 + lvl * 30
          const lead = Math.min(1, (lvl - 1) / 6) * (dist / speed)
          const ax = me.x + me.vx * lead - pip.x
          const ay = me.y + me.vy * lead - pip.y
          const spread = Math.max(0.03, 0.55 - lvl * 0.055)
          const a = Math.atan2(ay, ax) + (Math.random() - 0.5) * 2 * spread
          fire(pip, Math.cos(a), Math.sin(a), 'pip')
          pip.reload = Math.max(0.45, 1.7 - lvl * 0.13) * (0.8 + Math.random() * 0.4)
        }
      }
      const pips = drive(pip, pipUp, false, pipSteer, dt, true)

      // Karts bump each other
      {
        const dx = pip.x - me.x
        const dy = pip.y - me.y
        const d = Math.hypot(dx, dy)
        if (d > 0 && d < R * 2) {
          const nx = dx / d
          const ny = dy / d
          const push = (R * 2 - d) / 2
          me.x -= nx * push; me.y -= ny * push
          pip.x += nx * push; pip.y += ny * push
          const rel = (me.vx - pip.vx) * nx + (me.vy - pip.vy) * ny
          if (rel > 0) {
            me.vx -= nx * rel; me.vy -= ny * rel
            pip.vx += nx * rel; pip.vy += ny * rel
            me.speed *= 0.7; pip.speed *= 0.7
            if (rel > 150) bonk(audio, rel)
          }
        }
      }

      // Rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const m = rockets[i]
        m.x += m.vx * dt
        m.y += m.vy * dt
        m.life -= dt
        puffs.push({ x: m.x, y: m.y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, r: 3, grow: 14, life: 0.45, max: 0.45, c: 'smoke' })
        let hit = m.life <= 0 || m.x < -40 || m.y < -40 || m.x > W + 40 || m.y > H + 40
        const target = m.from === 'me' ? pip : me
        if (!hit && elapsed > PIP_START && Math.hypot(m.x - target.x, m.y - target.y) < R + 4) {
          hit = true
          const v = Math.hypot(m.vx, m.vy) || 1
          target.vx += (m.vx / v) * 380
          target.vy += (m.vy / v) * 380
          target.speed *= 0.2
          target.spin = 0.9
          boom(audio)
          blastAt(m.x, m.y, 26)
          if (m.from === 'me') { scores.you += 1; say(pick(PIP_LINES.ouch)) } else { scores.pip += 1; say(pick(PIP_LINES.hit)) }
          setScore({ ...scores })
        }
        // Your rockets blast boxes too; Pip's fly over them
        if (!hit && m.from === 'me') {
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
            blastAt(m.x, m.y)
            break
          }
        }
        if (hit) rockets.splice(i, 1)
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

      // Thruster flames and exhaust
      for (const [s, ref, on, h] of [[me, meFlame, up, mine], [pip, pipFlame, pipUp, pips]]) {
        const throttle = on ? 1 : Math.min(0.5, Math.abs(s.speed) / MAX_SPEED)
        if (ref.current) ref.current.style.transform = `scaleY(${0.3 + throttle * (0.75 + Math.random() * 0.35)})`
        if (on && Math.random() < 0.6) {
          puffs.push({ x: s.x - h.hx * 44 + (Math.random() - 0.5) * 8, y: s.y - h.hy * 44 + (Math.random() - 0.5) * 8, vx: -h.hx * 120, vy: -h.hy * 120, r: 2.5, grow: 10, life: 0.4, max: 0.4, c: 'smoke' })
        }
      }

      fctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      fctx.clearRect(0, 0, W, H)
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i]
        p.life -= dt
        if (p.life <= 0) { puffs.splice(i, 1); continue }
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.vx *= 0.96; p.vy *= 0.96
        p.r = Math.max(0.5, p.r + p.grow * dt)
        const k = p.life / p.max
        fctx.globalAlpha = p.c === 'smoke' ? k * 0.35 : p.c === 'flash' ? k * 0.8 : k
        fctx.fillStyle = p.c === 'smoke' ? '#9CA3AF' : p.c === 'flash' ? '#FFE9A8' : p.c
        fctx.beginPath(); fctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); fctx.fill()
      }
      fctx.globalAlpha = 1
      for (const m of rockets) drawRocket(fctx, m)

      if (audio) {
        audio.muted = mutedRef.current
        const on = !mutedRef.current
        const now = audio.ctx.currentTime
        audio.engine.frequency.setTargetAtTime(55 + Math.abs(me.speed) * 0.22, now, 0.05)
        audio.engineGain.gain.setTargetAtTime(on ? 0.02 + Math.min(0.03, Math.abs(me.speed) / 20000) : 0, now, 0.05)
        audio.screechGain.gain.setTargetAtTime(on && mine.skidding ? Math.min(0.06, mine.slip / 6000) : 0, now, 0.03)
      }

      if (meRef.current) meRef.current.style.transform = `translate(${me.x - 30}px, ${me.y - 42}px) rotate(${me.angle}rad)`
      if (pipRef.current) pipRef.current.style.transform = `translate(${pip.x - 30}px, ${pip.y - 42}px) rotate(${pip.angle}rad)`
      if (bubbleRef.current) bubbleRef.current.style.transform = `translate(${Math.max(90, Math.min(W - 90, pip.x))}px, ${Math.max(110, pip.y - 58)}px) translate(-50%, -100%)`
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
  }, [onExit, spawn])

  const Key = ({ children, wide }) => (
    <kbd className={`inline-flex h-7 items-center justify-center rounded-md border border-b-[3px] border-gray-300 bg-white px-1.5 font-sans text-xs font-semibold text-charcoal ${wide ? 'min-w-[64px]' : 'min-w-[28px]'}`}>{children}</kbd>
  )

  return (
    <div data-kart-ignore>
      <canvas ref={skidRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[44]" />
      <canvas ref={fxRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[46]" />
      <div ref={meRef} aria-hidden="true" className="pointer-events-none fixed left-0 top-0 z-[47]" style={{ width: 60, height: 84, transformOrigin: '30px 42px', transform: `translate(${window.innerWidth / 2 - 30}px, ${window.innerHeight - 182}px)` }}>
        <Kart flameRef={meFlame} body="#E8806A" trim="#C9573F" driver="you" />
      </div>
      <div ref={pipRef} aria-hidden="true" className="pointer-events-none fixed left-0 top-0 z-[47]" style={{ width: 60, height: 84, transformOrigin: '30px 42px', transform: `translate(${spawn.x - 30}px, ${spawn.y - 42}px) rotate(${-Math.PI / 2}rad)` }}>
        <Kart flameRef={pipFlame} body="#7CC6E8" trim="#3F8DB5" driver={seated ? 'pip' : 'empty'} />
      </div>

      {/* Pip jumps out of the corner and into his kart */}
      {!seated && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none fixed left-0 top-0 z-[48]"
          initial={{ x: spawn.fromX - 30, y: spawn.fromY - 60, scale: 1, rotate: 0 }}
          animate={{ x: [spawn.fromX - 30, (spawn.fromX + spawn.x) / 2 - 30, spawn.x - 30], y: [spawn.fromY - 60, spawn.y - 190, spawn.y - 40], scale: [1, 1.1, 0.5], rotate: [0, -20, -360] }}
          transition={{ duration: PIP_START * 0.6, ease: 'easeInOut' }}
        >
          <Penguin size={60} helmet="racing" />
        </motion.div>
      )}

      {/* What Pip says, over his kart */}
      <div ref={bubbleRef} className="pointer-events-none fixed left-0 top-0 z-[49]" style={{ transform: `translate(${spawn.x}px, ${spawn.y - 58}px) translate(-50%, -100%)` }}>
        {line && (
          <motion.div key={line} initial={{ opacity: 0, y: 6, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="whitespace-nowrap rounded-2xl border border-sage-line bg-white px-3 py-1.5 text-sm font-medium text-charcoal shadow-lg">
            {line}
          </motion.div>
        )}
      </div>

      {/* Scoreboard and controls, always showing */}
      <div className="fixed left-1/2 top-3 z-[70] flex -translate-x-1/2 items-center gap-4 rounded-2xl border border-sage-line bg-white/95 py-2 pl-4 pr-2 text-sm text-gray-600 shadow-xl backdrop-blur">
        <div className="flex items-center gap-3 whitespace-nowrap font-semibold text-charcoal">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-coral" />You {score.you}</span>
          <span className="text-gray-300">|</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#7CC6E8]" />Pip {score.pip}</span>
        </div>
        <div className="hidden items-center gap-1.5 md:flex" title="Pip's aim gets sharper every few seconds">
          <span className="whitespace-nowrap text-xs">Pip's aim</span>
          <span className="flex gap-0.5">
            {Array.from({ length: MAX_LEVEL }, (_, i) => <span key={i} className={`h-3 w-1.5 rounded-sm ${i < level ? 'bg-[#3F8DB5]' : 'bg-gray-200'}`} />)}
          </span>
        </div>
        <div className="hidden items-center gap-1.5 lg:flex">
          <Key>←</Key><Key>↑</Key><Key>↓</Key><Key>→</Key><span className="text-xs">drive</span>
          <Key wide>Space</Key><span className="text-xs">shoot</span>
          <Key>Esc</Key><span className="text-xs">stop</span>
        </div>
        <button type="button" onClick={() => setMuted(m => !m)} className="rounded-full p-1.5 hover:bg-cream hover:text-charcoal" title={muted ? 'Sound on' : 'Sound off'} aria-label={muted ? 'Sound on' : 'Sound off'}>
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
        <button type="button" onClick={onExit} className="rounded-full bg-charcoal p-1.5 text-white hover:bg-coral" title="Stop bumper karts" aria-label="Stop bumper karts">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* How to play, until the first key or a few seconds */}
      {intro && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
          className="pointer-events-none fixed left-1/2 top-1/3 z-[70] w-[340px] -translate-x-1/2 rounded-3xl border border-sage-line bg-white/95 p-5 text-center shadow-2xl backdrop-blur"
        >
          <p className="text-lg font-semibold text-charcoal">Pip's in his kart and coming for you!</p>
          <div className="mt-4 space-y-2.5 text-sm text-gray-600">
            <div className="flex items-center justify-center gap-1.5"><Key>←</Key><Key>↑</Key><Key>↓</Key><Key>→</Key><span className="ml-1">drive</span></div>
            <div className="flex items-center justify-center gap-1.5"><Key wide>Space</Key><span className="ml-1">shoot rockets back</span></div>
            <div className="flex items-center justify-center gap-1.5"><Key>Esc</Key><span className="ml-1">stop and tidy up</span></div>
          </div>
          <p className="mt-3 text-xs text-gray-400">His aim gets better every few seconds</p>
        </motion.div>
      )}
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
  ctx.fillStyle = m.from === 'pip' ? '#3F8DB5' : '#E8806A'
  ctx.beginPath(); ctx.moveTo(-7, -4); ctx.lineTo(-3, -2); ctx.lineTo(-3, 2); ctx.lineTo(-7, 4); ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#FFFFFF'
  ctx.strokeStyle = '#C9CDD3'
  ctx.lineWidth = 0.6
  ctx.beginPath()
  if (ctx.roundRect) ctx.roundRect(-7, -2, 12, 4, 1.5)
  else ctx.rect(-7, -2, 12, 4)
  ctx.fill(); ctx.stroke()
  ctx.fillStyle = m.from === 'pip' ? '#3F8DB5' : '#E8806A'
  ctx.beginPath(); ctx.moveTo(5, -2); ctx.quadraticCurveTo(10, 0, 5, 2); ctx.closePath(); ctx.fill()
  ctx.restore()
}

// A rocket kart from above, nose up: four fat wheels, bumpers front and
// back, a rocket launcher on the nose, a thruster flame behind (scaled
// through flameRef) and the driver: you in a charcoal helmet, or Pip.
function Kart({ flameRef, body, trim, driver }) {
  const g = `kart-${body.slice(1)}`
  return (
    <svg width="60" height="84" viewBox="0 0 60 84" style={{ overflow: 'visible', filter: 'drop-shadow(0 6px 7px rgba(0,0,0,0.28))' }}>
      <defs>
        <linearGradient id={`${g}-body`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={trim} />
          <stop offset="0.45" stopColor={body} />
          <stop offset="1" stopColor={trim} />
        </linearGradient>
        <linearGradient id={`${g}-tyre`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#111317" />
          <stop offset="0.5" stopColor="#3A3F4A" />
          <stop offset="1" stopColor="#111317" />
        </linearGradient>
        <linearGradient id={`${g}-flame`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.3" stopColor="#FFE08A" />
          <stop offset="0.7" stopColor="#F29A86" stopOpacity="0.8" />
          <stop offset="1" stopColor="#E8806A" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Thruster flame */}
      <g ref={flameRef} style={{ transformOrigin: '30px 80px', transformBox: 'view-box' }}>
        <path d="M24 80c0 9 3 16 6 20 3-4 6-11 6-20z" fill={`url(#${g}-flame)`} />
      </g>

      {/* Wheels and axles */}
      <path d="M8 20h44M6 60h48" stroke="#4B5563" strokeWidth="3" />
      {[[1, 12], [47, 12], [0, 51], [46, 51]].map(([x, y], i) => (
        <g key={i}>
          <rect x={x} y={y} width="13" height="18" rx="4" fill={`url(#${g}-tyre)`} />
          <path d={`M${x + 2} ${y + 4}h9M${x + 2} ${y + 9}h9M${x + 2} ${y + 14}h9`} stroke="#5B6270" strokeWidth="1" />
        </g>
      ))}

      {/* Bumpers */}
      <rect x="9" y="2" width="42" height="7" rx="3.5" fill="#1E2129" />
      <rect x="9" y="74" width="42" height="7" rx="3.5" fill="#1E2129" />

      {/* Body */}
      <path d="M16 8h28c4 0 6 3 6 7l-2 50c0 6-4 10-9 10H21c-5 0-9-4-9-10L10 15c0-4 2-7 6-7z" fill={`url(#${g}-body)`} stroke={trim} strokeWidth="1" />
      <path d="M17 11h26l-3 12H20z" fill="#FFFFFF" opacity="0.25" />
      {/* Rocket launcher on the nose */}
      <rect x="25" y="0" width="10" height="16" rx="3" fill="#E3E6EB" stroke="#A9AFB9" strokeWidth="0.8" />
      <path d="M25 3a5 3 0 0 1 10 0z" fill={trim} />
      <circle cx="30" cy="10" r="2" fill="#4B5563" />
      {/* Side pods */}
      <rect x="12" y="38" width="4" height="16" rx="2" fill="#FFFFFF" opacity="0.6" />
      <rect x="44" y="38" width="4" height="16" rx="2" fill="#FFFFFF" opacity="0.6" />
      {/* Engine at the back */}
      <rect x="22" y="66" width="16" height="10" rx="3" fill="#4B5563" />
      <rect x="25" y="68" width="10" height="2" rx="1" fill="#9CA3AF" />

      {/* Seat and steering wheel */}
      <rect x="19" y="36" width="22" height="24" rx="8" fill="#1E2129" opacity="0.9" />
      <path d="M22 32a8 4 0 0 1 16 0" stroke="#1E2129" strokeWidth="2.6" fill="none" strokeLinecap="round" />

      {driver === 'you' && (
        <g>
          <circle cx="30" cy="45" r="8" fill="#1E2129" stroke="#4B5563" strokeWidth="1" />
          <path d="M30 37v16" stroke={body} strokeWidth="2.6" />
          <path d="M23.5 41.5a8 8 0 0 1 13 0l-1.4 1.4a6.2 6.2 0 0 0-10.2 0z" fill="#9CCBE3" />
          <path d="M24 39.5c1.5-2 3.6-3.2 6-3.4" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.6" />
        </g>
      )}
      {driver === 'pip' && (
        <g>
          <ellipse cx="20" cy="44" rx="2.4" ry="4.5" fill="#1E2129" transform="rotate(-25 20 44)" />
          <ellipse cx="40" cy="44" rx="2.4" ry="4.5" fill="#1E2129" transform="rotate(25 40 44)" />
          <circle cx="30" cy="45" r="8.5" fill="#E8806A" stroke="#C25A45" strokeWidth="1" />
          <path d="M30 36.5v17" stroke="#FFFFFF" strokeWidth="2.8" />
          <path d="M23 41.5a8.5 8.5 0 0 1 14 0l-1.5 1.6a7 7 0 0 0-11 0z" fill="#1E2129" />
          <path d="M28.3 36.8l1.7-2.8 1.7 2.8z" fill="#F4A261" />
          <path d="M23.5 39c1.6-2.4 3.8-3.8 6.4-4.2" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" fill="none" opacity="0.7" />
        </g>
      )}
    </svg>
  )
}
