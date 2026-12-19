import { useEffect, useRef } from 'react'

// Sprinkles: while on, every click throws a little burst of sprinkles from
// the pointer. They fall, land at the bottom of the screen and pile up,
// rolling off the steep bits, for as long as the page stays loaded. Only a
// reload clears them (the browser can't tell a hard refresh from a soft one,
// so any reload does).
//
// One canvas over everything that never takes a click. The pile is kept at
// module level, so it survives moving between pages, and drawn once onto
// its own canvas; the frame loop only runs while sprinkles are falling.

const COLOURS = ['#E8806A', '#F2A090', '#7CC6E8', '#F5C542', '#8BD3A8', '#C49BE8', '#FFFFFF', '#6B4A3A']
const COL = 12 // pile resolution in CSS pixels
const PER_CLICK = 22
const GRAVITY = 1400 // px/s²
const MAX_PILE = 0.4 // of the window's height
const LEN = 24 // sprinkle length
const THICK = 7.2

const pile = { settled: [], heights: [] } // settled: { x, b (bottom offset), a, c }

export default function Sprinkles({ on, onBurst }) {
  const canvasRef = useRef(null)
  const pileCanvas = useRef(null)
  const falling = useRef([])
  const frame = useRef(0)
  const last = useRef(0)
  const burstRef = useRef(onBurst)
  burstRef.current = onBurst

  // Size both canvases to the window, and redraw the pile on resize
  useEffect(() => {
    const canvas = canvasRef.current
    if (!pileCanvas.current) pileCanvas.current = document.createElement('canvas')
    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      for (const c of [canvas, pileCanvas.current]) {
        c.width = window.innerWidth * dpr
        c.height = window.innerHeight * dpr
      }
      canvas.style.width = `${window.innerWidth}px`
      canvas.style.height = `${window.innerHeight}px`
      redrawPile()
      paint()
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])

  // A burst on every click while on
  useEffect(() => {
    if (!on) return
    const burst = e => {
      if (e.button !== 0 && e.pointerType === 'mouse') return
      for (let i = 0; i < PER_CLICK; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.9
        const speed = 240 + Math.random() * 300
        falling.current.push({
          x: e.clientX, y: e.clientY,
          vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
          a: Math.random() * Math.PI, va: (Math.random() - 0.5) * 18,
          c: COLOURS[(Math.random() * COLOURS.length) | 0],
        })
      }
      burstRef.current?.()
      if (!frame.current) { last.current = performance.now(); frame.current = requestAnimationFrame(tick) }
    }
    window.addEventListener('pointerdown', burst, true)
    return () => window.removeEventListener('pointerdown', burst, true)
  }, [on])

  function heightAt(col) {
    return pile.heights[col] || 0
  }

  function settle(p) {
    const W = window.innerWidth
    let col = Math.max(0, Math.min(Math.floor(W / COL) - 1, Math.floor(p.x / COL)))
    // Roll downhill while a neighbour is clearly lower
    for (let step = 0; step < 40; step++) {
      const here = heightAt(col)
      const left = col > 0 ? heightAt(col - 1) : Infinity
      const right = (col + 1) * COL < W ? heightAt(col + 1) : Infinity
      const low = Math.min(left, right)
      if (here - low <= 8) break
      col = left === low && (right !== low || Math.random() < 0.5) ? col - 1 : col + 1
    }
    const b = heightAt(col)
    // Each sprinkle raises its spot and a little of each side, so the pile
    // pools into soft mounds rather than spikes
    pile.heights[col] = b + 5.2
    for (const n of [col - 1, col + 1]) if (n >= 0) pile.heights[n] = Math.max(heightAt(n), b + 2.4)
    const s = { x: col * COL + COL / 2 + (Math.random() - 0.5) * 8, b: b + 3, a: (Math.random() - 0.5) * 1.2 + (Math.random() < 0.5 ? 0 : Math.PI), c: p.c }
    pile.settled.push(s)
    drawSprinkle(pileCtx(), s.x, window.innerHeight - s.b, s.a, s.c)
  }

  function pileCtx() {
    const ctx = pileCanvas.current.getContext('2d')
    const dpr = window.devicePixelRatio || 1
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    return ctx
  }

  function redrawPile() {
    const ctx = pileCtx()
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
    for (const s of pile.settled) drawSprinkle(ctx, s.x, window.innerHeight - s.b, s.a, s.c)
  }

  function paint() {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const dpr = window.devicePixelRatio || 1
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(pileCanvas.current, 0, 0)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    for (const p of falling.current) drawSprinkle(ctx, p.x, p.y, p.a, p.c)
  }

  function tick(t) {
    const dt = Math.min(0.033, (t - last.current) / 1000)
    last.current = t
    const W = window.innerWidth
    const H = window.innerHeight
    const still = []
    for (const p of falling.current) {
      p.vy += GRAVITY * dt
      p.vx *= 0.995
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.a += p.va * dt
      if (p.x < 2) { p.x = 2; p.vx = Math.abs(p.vx) * 0.4 }
      if (p.x > W - 2) { p.x = W - 2; p.vx = -Math.abs(p.vx) * 0.4 }
      const col = Math.floor(p.x / COL)
      const floor = H - heightAt(col) - THICK / 2
      if (p.vy > 0 && p.y >= floor) {
        if (heightAt(col) < H * MAX_PILE) settle(p)
        continue
      }
      still.push(p)
    }
    falling.current = still
    paint()
    frame.current = still.length ? requestAnimationFrame(tick) : 0
  }

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[45]"
    />
  )
}

function drawSprinkle(ctx, x, y, angle, colour) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.fillStyle = colour
  ctx.beginPath()
  if (ctx.roundRect) ctx.roundRect(-LEN / 2, -THICK / 2, LEN, THICK, THICK / 2)
  else ctx.rect(-LEN / 2, -THICK / 2, LEN, THICK)
  ctx.fill()
  ctx.strokeStyle = colour === '#FFFFFF' ? 'rgba(0,0,0,0.18)' : 'rgba(0,0,0,0.12)'
  ctx.lineWidth = 1
  ctx.stroke()
  // A little shine along the top
  ctx.fillStyle = 'rgba(255,255,255,0.45)'
  ctx.beginPath()
  if (ctx.roundRect) ctx.roundRect(-LEN / 2 + 4, -THICK / 2 + 1.2, LEN - 10, 2, 1)
  else ctx.rect(-LEN / 2 + 4, -THICK / 2 + 1.2, LEN - 10, 2)
  ctx.fill()
  ctx.restore()
}
