/* ==========================================================================
   PARALLAX // systems/sprites.js
   Procedural drawing for characters, enemies, bosses, projectiles and
   puzzle props. Nothing here changes game state.
   ========================================================================== */

import { heroFrame, HERO_FRAME_W, HERO_FRAME_H } from './heroSprites.js'

const TAU = Math.PI * 2

export const HERO = {
  kai: {
    name: 'KAI',
    coat: '#7545aa', coatHi: '#a77be0', coatDark: '#29233f',
    trim: '#40e0d0', hair: '#211c35', skin: '#e5b69c',
    pants: '#25283d', boots: '#111321', accent: '#ffe66d'
  },
  mira: {
    name: 'MIRA',
    coat: '#c2456f', coatHi: '#ff8fb0', coatDark: '#3a1626',
    trim: '#ffd36b', hair: '#3a2430', skin: '#f0c3a8',
    pants: '#2b2236', boots: '#150f1c', accent: '#7fe7ff'
  }
}

function poly(ctx, pts, fill, stroke, lw = 1.5) {
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
  ctx.closePath()
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = lw
    ctx.stroke()
  }
}

/* ---------- Heroes ------------------------------------------------------ */

const HERO_SCALE = 2
const HERO_SCR = HERO_FRAME_W * HERO_SCALE
const HERO_SH = HERO_FRAME_H * HERO_SCALE

export function drawHero(ctx, p, t, glow) {
  ctx.save()

  // Dash afterimages trail behind the hero.
  if (p.ghosts && p.ghosts.length) {
    for (const g of p.ghosts) drawHeroGhost(ctx, g)
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)'
  ctx.beginPath()
  ctx.ellipse(p.x, p.y + 14, 15, 5, 0, 0, TAU)
  ctx.fill()

  if (p.downed) {
    ctx.save()
    ctx.globalAlpha = 0.72
    ctx.translate(p.x, p.y + 24)
    ctx.rotate(-(Math.PI / 2) * p.facing)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(heroFrame(p.sprite, 'hurt', 0), -HERO_SCR / 2, -HERO_SH, HERO_SCR, HERO_SH)
    ctx.restore()

    ctx.save()
    const k = 0.5 + 0.5 * Math.sin(t * 0.2)
    ctx.strokeStyle = `rgba(255,82,104,${0.35 + k * 0.4})`
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(p.x, p.y + 8, 20 + k * 4, 0, TAU)
    ctx.stroke()
    ctx.restore()
    return
  }

  let state = 'idle'
  if (p.dashT > 0) state = 'shift'
  else if (p.hurtT > 0) state = 'hurt'
  else if (p.atkT > 0 || p.shotT > 0) state = 'interact'
  else if (p.moving) state = 'run'

  if (p.inv > 0 && (p.inv >> 2) % 2 === 0 && !p.dashT) ctx.globalAlpha = 0.45
  if (p.dashT > 0) ctx.globalAlpha = 0.75

  const spr = heroFrame(p.sprite, state, t)

  // Sword pose for KAI: windup holds the blade back, the cut sweeps it
  // through the full arc, and the finisher wraps it in flame.
  let sword = null
  if (p.sprite === 'kai') {
    const fx = p.swingFx
    const sw = p.swing
    if (fx) {
      const q = Math.min(1, fx.t / Math.max(1, (fx.life - 4) * 0.72))
      const e = 1 - Math.pow(1 - q, 2.4)
      const a0 = fx.ang - fx.dir * fx.span * 0.5
      const a1 = fx.ang + fx.dir * fx.span * 0.5
      sword = {
        ang: a0 + (a1 - a0) * e,
        len: fx.kind === 'fire' ? 34 : 27,
        fire: fx.kind === 'fire',
        q
      }
    } else if (sw && sw.delay > 0) {
      sword = {
        ang: sw.ang - sw.dir * sw.span * 0.62,
        len: sw.kind === 'fire' ? 34 : 27,
        fire: sw.kind === 'fire',
        q: 0
      }
    }
  }

  ctx.save()
  ctx.translate(p.x, p.y + 14)
  ctx.scale(p.facing, 1)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(spr, -HERO_SCR / 2, -HERO_SH, HERO_SCR, HERO_SH)

  if (p.sprite === 'mira' && p.shotT > 0) {
    ctx.fillStyle = '#ffffff'
    ctx.shadowColor = '#ff8fb0'
    ctx.shadowBlur = 12
    ctx.fillRect(19, -32, 6, 6)
    ctx.shadowBlur = 0
  }
  ctx.restore()

  if (sword) drawKaiSword(ctx, p, t, sword, glow)

  ctx.restore()
}

/** Soft glowing echo of the hero left behind during a dash. */
function drawHeroGhost(ctx, g) {
  const k = Math.max(0, g.life / g.max)
  const spr = heroFrame(g.sprite, 'shift', g.frame || 0)

  ctx.save()
  ctx.translate(g.x, g.y + 14)
  ctx.scale(g.facing, 1)
  ctx.imageSmoothingEnabled = false

  // Bright additive pass for the spectral glow.
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = k * 0.5
  ctx.drawImage(spr, -HERO_SCR / 2, -HERO_SH, HERO_SCR, HERO_SH)

  // Colored silhouette with a soft outer halo.
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = k * 0.34
  ctx.shadowColor = g.color
  ctx.shadowBlur = 14 * k
  ctx.drawImage(spr, -HERO_SCR / 2, -HERO_SH, HERO_SCR, HERO_SH)
  ctx.shadowBlur = 0

  // Thin speed line through the middle of the echo.
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = k * 0.38
  ctx.fillStyle = g.color
  ctx.fillRect(-HERO_SCR / 2 - 6, -26, HERO_SCR + 12, 2.5)
  ctx.fillStyle = '#ffffff'
  ctx.globalAlpha = k * 0.22
  ctx.fillRect(-HERO_SCR / 2 - 2, -26.5, HERO_SCR + 4, 1)
  ctx.restore()
}

/** Pixel katana held by KAI, drawn in world space at the swing angle. */
function drawKaiSword(ctx, p, t, sword, glow) {
  const hx = p.x + 7 * p.facing
  const hy = p.y - 13
  const { ang, len, fire, q } = sword

  ctx.save()
  ctx.translate(hx, hy)
  ctx.rotate(ang)

  // Motion blur fan behind the blade during the sweep.
  if (q > 0.05 && q < 0.95) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.26
    ctx.fillStyle = fire ? '#ff8a2f' : glow
    ctx.beginPath()
    ctx.moveTo(4, 0)
    ctx.lineTo(len - 4, -7)
    ctx.lineTo(len + 2, 0)
    ctx.lineTo(len - 4, 7)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  ctx.shadowColor = fire ? '#ff7a1f' : glow
  ctx.shadowBlur = fire ? 22 : 10

  // Grip, pommel and guard.
  ctx.fillStyle = '#1b1d33'
  ctx.fillRect(-8, -2, 8, 4)
  ctx.fillStyle = fire ? '#ffb347' : '#ffe66d'
  ctx.fillRect(-9, -2, 2, 4)
  ctx.fillRect(-3, -1, 4, 2)
  ctx.fillRect(0, -5, 3, 10)

  // Blade: bright steel body with a clipped tip.
  ctx.fillStyle = fire ? '#ffd9a0' : '#d6f8ff'
  ctx.beginPath()
  ctx.moveTo(3, -3)
  ctx.lineTo(len - 5, -2.5)
  ctx.lineTo(len, 0)
  ctx.lineTo(len - 5, 2.5)
  ctx.lineTo(3, 3)
  ctx.closePath()
  ctx.fill()

  // White hot edge.
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(4, -1, len - 5, 2)

  // Rune notches that pulse along the blade.
  ctx.shadowBlur = 0
  ctx.fillStyle = fire ? '#ff7a1f' : glow
  ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 0.5)
  ctx.fillRect(Math.round(len * 0.4), -1, 4, 2)
  ctx.fillRect(Math.round(len * 0.62), -1, 3, 2)
  ctx.globalAlpha = 1

  if (fire) {
    // Flame tongues licking off the blade.
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 5; i++) {
      const bx = 6 + ((len - 8) * (i + 0.6)) / 5.4
      const h = 5 + Math.sin(t * 0.55 + i * 1.7) * 3
      ctx.globalAlpha = 0.8
      ctx.fillStyle = '#ff7a1f'
      ctx.beginPath()
      ctx.moveTo(bx - 3, -2)
      ctx.lineTo(bx, -2 - h)
      ctx.lineTo(bx + 3, -2)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#ffd166'
      ctx.beginPath()
      ctx.moveTo(bx - 1.5, -2)
      ctx.lineTo(bx, -2 - h * 0.55)
      ctx.lineTo(bx + 1.5, -2)
      ctx.closePath()
      ctx.fill()
    }
  }

  ctx.restore()
}

// Revive ring drawn above a downed hero
export function drawReviveRing(ctx, p, progress, t) {
  ctx.save()
  ctx.translate(p.x, p.y - 30)
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(0, 0, 10, 0, TAU)
  ctx.stroke()
  if (progress > 0) {
    ctx.strokeStyle = '#54e38e'
    ctx.shadowColor = '#54e38e'
    ctx.shadowBlur = 8
    ctx.beginPath()
    ctx.arc(0, 0, 10, -Math.PI / 2, -Math.PI / 2 + TAU * progress)
    ctx.stroke()
  }
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 10px monospace'
  ctx.textAlign = 'center'
  ctx.fillText('+', 0, 4)
  ctx.restore()
}

/* ---------- Enemies ----------------------------------------------------- */

export function drawGhost(ctx, e, t) {
  const a = 0.1 + 0.05 * Math.sin(t * 0.1 + e.x)
  ctx.save()
  ctx.globalAlpha = a
  ctx.strokeStyle = e.boss ? '#ffffff' : '#ffb3c0'
  ctx.lineWidth = 1.5
  ctx.setLineDash([4, 4])
  ctx.beginPath()
  ctx.arc(e.x, e.y, e.r + 3, 0, TAU)
  ctx.stroke()
  ctx.restore()
}

function hpBar(ctx, e) {
  if (e.boss || e.hp >= e.maxHp || e.downed) return
  const w = 28
  const y = e.y - e.r - 26
  ctx.fillStyle = 'rgba(5,8,15,0.85)'
  ctx.fillRect(e.x - w / 2, y, w, 4)
  ctx.fillStyle = '#ff5268'
  ctx.fillRect(e.x - w / 2 + 1, y + 1, (w - 2) * Math.max(0, e.hp / e.maxHp), 2)
}

/* ---- Mechanical drawing helpers ---- */
function steelGrad(ctx, x0, y0, x1, y1, hi, mid, lo) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1)
  g.addColorStop(0, hi)
  g.addColorStop(0.48, mid)
  g.addColorStop(1, lo)
  return g
}

function rivet(ctx, x, y, r, c) {
  ctx.fillStyle = c || '#0b1220'
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.45)'
  ctx.beginPath()
  ctx.arc(x - r * 0.32, y - r * 0.32, r * 0.34, 0, TAU)
  ctx.fill()
}

function panelLine(ctx, x1, y1, x2, y2, alpha) {
  ctx.strokeStyle = `rgba(3,7,14,${alpha == null ? 0.7 : alpha})`
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.09)'
  ctx.beginPath()
  ctx.moveTo(x1, y1 + 1)
  ctx.lineTo(x2, y2 + 1)
  ctx.stroke()
}

function windGlow(ctx, e, color) {
  if (!(e.wind > 0)) return
  const k = 0.5 + 0.5 * Math.sin(e.wind * 0.9)
  ctx.strokeStyle = color
  ctx.globalAlpha = 0.5 + k * 0.5
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(0, 0, e.r + 5 + k * 3, 0, TAU)
  ctx.stroke()
  ctx.globalAlpha = 1
}

function drawShard(ctx, e, t) {
  const f = e.hitT > 0
  const wind = e.wind > 0
  const lunge = e.state === 'lunge'
  const jit = e.downed ? 0 : Math.sin(t * 0.6 + e.x) * 1.1
  const bob = Math.sin(t * 0.18 + e.y) * 1.5
  const acc = f ? '#ffffff' : wind ? '#ffd36b' : lunge ? '#ffb347' : '#ff5268'
  const hi = f ? '#ffffff' : '#eef3fb'
  const mid = f ? '#ffffff' : '#93a1b8'
  const lo = f ? '#ffffff' : '#39455a'
  const dark = f ? '#ffffff' : '#111927'

  ctx.save()
  ctx.translate(e.x, e.y + bob)
  ctx.scale(e.face, 1)

  ctx.fillStyle = 'rgba(0,0,0,0.42)'
  ctx.beginPath()
  ctx.ellipse(0, 17 - bob, 14, 4.5, 0, 0, TAU)
  ctx.fill()

  if (e.downed) {
    ctx.globalAlpha = 0.5 + 0.35 * Math.sin(t * 0.25)
    ctx.translate(0, 7)
    ctx.scale(1, 0.7)
  }

  // Glitch echoes
  if (!f) {
    ctx.globalAlpha *= 0.3
    const off = 2.5 + jit
    poly(ctx, [[-8 + off, -29], [7 + off, -29], [11 + off, -8], [4 + off, 6], [-9 + off, 6]], '#40e0d0')
    poly(ctx, [[-8 - off, -29], [7 - off, -29], [11 - off, -8], [4 - off, 6], [-9 - off, 6]], '#d78aff')
    ctx.globalAlpha = e.downed ? 0.5 + 0.35 * Math.sin(t * 0.25) : 1
  }

  // Hydraulic legs with knee servos and foot pads
  const stride = lunge ? 2 : 0
  for (const s of [-1, 1]) {
    const hx = 6 * s
    const fx = 8 * s + stride * s
    ctx.strokeStyle = dark
    ctx.lineWidth = 4.2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(hx, 3)
    ctx.lineTo(hx + s * 2.5, 9)
    ctx.lineTo(fx, 14)
    ctx.stroke()
    ctx.strokeStyle = mid
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(hx, 3)
    ctx.lineTo(hx + s * 2.5, 9)
    ctx.stroke()
    ctx.fillStyle = '#0a1120'
    ctx.beginPath()
    ctx.arc(hx + s * 2.5, 9, 2.6, 0, TAU)
    ctx.fill()
    ctx.fillStyle = acc
    ctx.beginPath()
    ctx.arc(hx + s * 2.5, 9, 1.1, 0, TAU)
    ctx.fill()
    poly(ctx, [[fx - 3.5, 13], [fx + 3.5, 13], [fx + 5, 16], [fx - 4.5, 16]], dark, mid, 0.8)
  }

  // Back blade fin
  poly(ctx, [[-12, -9], [-19, -15], [-14, -3], [-9, -1]], f ? '#ffffff' : '#2a3448', mid, 1)
  poly(ctx, [[-17, -13], [-19, -15], [-16, -8]], acc)

  // Waist
  poly(ctx, [[-8, 1], [8, 1], [10, 6], [-10, 6]], dark, mid, 0.8)
  panelLine(ctx, -6, 3.5, 6, 3.5, 0.8)

  // Torso armor plate
  poly(ctx, [[-11, -9], [9, -10], [12, -1], [8, 3], [-8, 3], [-12, -1]], steelGrad(ctx, 0, -10, 0, 3, hi, mid, lo), '#070c15', 1.2)
  poly(ctx, [[-7, -7], [6, -8], [8, -1], [5, 1], [-5, 1], [-8, -1]], f ? '#ffffff' : '#1b2739')
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = acc
    ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t * 0.35 + i)
    ctx.fillRect(-5 + i * 3.4, -5.5, 1.6, 4.6)
  }
  ctx.globalAlpha = 1
  rivet(ctx, -9, -6, 1.1, '#0b1220')
  rivet(ctx, 9, -6.5, 1.1, '#0b1220')

  // Shoulder plates
  for (const s of [-1, 1]) {
    poly(ctx, [[s * 10, -12], [s * 15, -9], [s * 14, -4], [s * 9, -6]], steelGrad(ctx, 0, -12, 0, -4, hi, mid, lo), '#070c15', 1)
  }

  // Off-hand strut
  const armUp = wind ? -9 : 0
  ctx.fillStyle = f ? '#ffffff' : dark
  ctx.fillRect(-17, -6 + armUp, 4, 9)
  ctx.fillStyle = f ? '#ffffff' : mid
  ctx.fillRect(-16, -5 + armUp, 1.4, 5)

  // Plasma cutter blade arm
  ctx.save()
  ctx.translate(13, -8 + armUp)
  ctx.rotate(lunge ? -1.15 : wind ? -0.65 : 0.3)
  ctx.fillStyle = dark
  ctx.fillRect(-2, 0, 4, 7)
  poly(
    ctx,
    [[-3, 6], [3, 6], [2, 21], [0, 25], [-2, 21]],
    f ? '#ffffff' : steelGrad(ctx, 0, 6, 0, 25, '#f4fbff', '#a9c2d8', '#4a637c'),
    acc,
    1.1
  )
  ctx.restore()

  // Neck
  ctx.fillStyle = dark
  ctx.fillRect(-3, -14, 6, 5)

  // Sensor helmet
  poly(ctx, [[-7, -28], [6, -29], [9, -22], [5, -15], [-5, -15], [-9, -21]], steelGrad(ctx, 0, -29, 0, -15, hi, mid, lo), '#070c15', 1.2)
  poly(ctx, [[-6, -26], [7, -27], [8, -21], [4, -19], [-6, -19]], f ? '#ffffff' : '#060b14')
  const scan = Math.sin(t * 0.12 + e.x) * 2.2
  ctx.save()
  ctx.fillStyle = acc
  ctx.shadowColor = acc
  ctx.shadowBlur = 10
  ctx.fillRect(-1 + scan, -25.5, 5, 2.2)
  ctx.fillRect(-1 + scan, -21.5, 5, 1.6)
  ctx.restore()
  panelLine(ctx, -7, -27.5, 7, -28.5, 0.8)
  rivet(ctx, -7, -17.5, 1, '#0b1220')
  rivet(ctx, 7, -18.5, 1, '#0b1220')

  // Antenna
  ctx.strokeStyle = dark
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(-7, -28)
  ctx.lineTo(-11, -37)
  ctx.stroke()
  ctx.save()
  ctx.fillStyle = acc
  ctx.shadowColor = acc
  ctx.shadowBlur = 6 + Math.sin(t * 0.4) * 3
  ctx.beginPath()
  ctx.arc(-11, -37, 1.6, 0, TAU)
  ctx.fill()
  ctx.restore()

  windGlow(ctx, e, '#ffd36b')
  ctx.restore()
  hpBar(ctx, e)
}

function drawPhantom(ctx, e, t) {
  const f = e.hitT > 0
  const shifting = e.state === 'pshift' && e.wind > 0
  const flick = shifting ? (Math.floor(t / 2) % 2 === 0 ? 0.22 : 0.92) : 0.66 + 0.16 * Math.sin(t * 0.2)
  const acc = f ? '#ffffff' : e.wind > 0 ? '#ff8fe9' : '#d78aff'
  const hi = f ? '#ffffff' : '#f1ecff'
  const mid = f ? '#ffffff' : '#9a90c4'
  const lo = f ? '#ffffff' : '#3c3363'
  const dark = f ? '#ffffff' : '#110c22'

  ctx.save()
  ctx.translate(e.x, e.y + Math.sin(t * 0.14 + e.x) * 3)
  ctx.scale(e.face, 1)
  ctx.globalAlpha = e.downed ? 0.35 + 0.2 * Math.sin(t * 0.3) : flick

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)'
  ctx.beginPath()
  ctx.ellipse(0, 18, 12, 3.5, 0, 0, TAU)
  ctx.fill()

  if (e.downed) {
    ctx.translate(0, 6)
    ctx.scale(1, 0.7)
  }

  // Hover thruster pod
  poly(ctx, [[-5, 8], [5, 8], [3.5, 13], [-3.5, 13]], dark, mid, 0.8)
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = acc
  ctx.globalAlpha *= 0.65
  ctx.beginPath()
  ctx.moveTo(-3, 13)
  ctx.lineTo(0, 21 + Math.sin(t * 0.5) * 1.5)
  ctx.lineTo(3, 13)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  // Wing blades
  for (const s of [-1, 1]) {
    poly(ctx, [[s * 9, -11], [s * 22, -5], [s * 20, 1], [s * 8, 4]], steelGrad(ctx, s * 9, -11, s * 20, 4, hi, mid, lo), '#080a18', 1)
    panelLine(ctx, s * 12, -8, s * 19, -4, 0.7)
    poly(ctx, [[s * 13, -2], [s * 19, -3], [s * 19, -1.6], [s * 13, -0.8]], acc)
    rivet(ctx, s * 17, 0.4, 0.9, '#080a18')
  }

  // Main hull
  poly(ctx, [[0, -26], [11, -13], [12, -2], [6, 8], [-6, 8], [-12, -2], [-11, -13]], steelGrad(ctx, 0, -26, 0, 8, hi, mid, lo), '#080a18', 1.2)
  poly(ctx, [[0, -21], [7, -12], [7, -3], [3, 4], [-3, 4], [-7, -3], [-7, -12]], f ? '#ffffff' : '#1d1838')
  panelLine(ctx, 0, -25, 0, -20, 0.8)
  panelLine(ctx, -10, -9, 10, -9, 0.5)
  rivet(ctx, 0, -22.5, 1.1, '#080a18')
  rivet(ctx, -9, -11, 1, '#080a18')
  rivet(ctx, 9, -11, 1, '#080a18')

  // Phase ring around core
  ctx.save()
  ctx.strokeStyle = acc
  ctx.lineWidth = 1.6
  ctx.globalAlpha *= 0.85
  ctx.beginPath()
  ctx.arc(0, -7, 9.5, 0.35, Math.PI * 1.2)
  ctx.stroke()
  ctx.restore()

  // Cyclops lens with scanning iris
  ctx.save()
  ctx.shadowColor = acc
  ctx.shadowBlur = 14
  ctx.fillStyle = f ? '#ffffff' : '#05070f'
  ctx.beginPath()
  ctx.ellipse(0, -7, 8, 6, 0, 0, TAU)
  ctx.fill()
  ctx.fillStyle = acc
  ctx.beginPath()
  ctx.arc(Math.sin(t * 0.16) * 2, -7, 3.6, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(Math.sin(t * 0.16) * 2 - 1, -8, 1.2, 0, TAU)
  ctx.fill()
  ctx.restore()

  // Orbiting phase emitters
  for (let i = 0; i < 2; i++) {
    const ph = t * 0.08 + i * Math.PI
    ctx.save()
    ctx.translate(Math.cos(ph) * 18, -20 + Math.sin(ph * 2) * 2)
    ctx.rotate(ph * 0.6)
    poly(ctx, [[-3.5, 0], [0, -3], [3.5, 0], [0, 3]], f ? '#ffffff' : dark, acc, 1)
    ctx.restore()
  }

  windGlow(ctx, e, '#ff8fe9')
  ctx.restore()
  hpBar(ctx, e)
}

function drawTurret(ctx, e, t) {
  const f = e.hitT > 0
  const charging = e.wind > 0
  const glow = f ? '#ffffff' : charging ? '#ff5268' : '#ffb347'
  const hi = f ? '#ffffff' : '#eaf1fb'
  const mid = f ? '#ffffff' : '#8898b0'
  const lo = f ? '#ffffff' : '#334155'
  const dark = f ? '#ffffff' : '#0e1624'

  ctx.save()
  ctx.translate(e.x, e.y)

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)'
  ctx.beginPath()
  ctx.ellipse(0, 16, 18, 5.5, 0, 0, TAU)
  ctx.fill()

  // Stabilizer pads
  for (const s of [-1, 1]) {
    poly(ctx, [[s * 11, 9], [s * 19, 9], [s * 21, 14], [s * 10, 14]], dark, mid, 0.9)
    rivet(ctx, s * 15.5, 11.5, 1.2, f ? '#ffffff' : mid)
  }

  // Octagonal armored base
  const base = []
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8
    base.push([Math.cos(a) * 17, Math.sin(a) * 17])
  }
  poly(ctx, base, steelGrad(ctx, -17, -17, 17, 17, hi, mid, lo), '#060b14', 1.5)
  const plate = base.map(([x, y]) => [x * 0.76, y * 0.76])
  poly(ctx, plate, f ? '#ffffff' : '#1a2638', mid, 1)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8
    panelLine(ctx, Math.cos(a) * 17, Math.sin(a) * 17, Math.cos(a) * 13, Math.sin(a) * 13, 0.75)
    if (i % 2 === 1) rivet(ctx, Math.cos(a) * 14.6, Math.sin(a) * 14.6, 0.9, '#0b1220')
  }

  // Power cells around the base
  for (let i = 0; i < 4; i++) {
    ctx.save()
    ctx.rotate((i / 4) * TAU + Math.PI / 4)
    ctx.fillStyle = glow
    ctx.globalAlpha = charging ? 0.55 + 0.45 * Math.sin(t * 0.9) : 0.4
    ctx.fillRect(-1.2, 11.5, 2.4, 4)
    ctx.restore()
  }

  // Turret collar
  ctx.fillStyle = dark
  ctx.beginPath()
  ctx.arc(0, 0, 12, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = mid
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(0, 0, 12, 0, TAU)
  ctx.stroke()

  // Rotating gun assembly
  ctx.save()
  ctx.rotate(e.aimA || 0)
  poly(ctx, [[-9, -9], [8, -7], [10, 0], [8, 7], [-9, 9], [-12, 0]], steelGrad(ctx, 0, -9, 0, 9, hi, mid, lo), '#060b14', 1.2)
  poly(ctx, [[-5, -6], [5, -5], [6, 0], [5, 5], [-5, 6], [-7, 0]], f ? '#ffffff' : '#1a2638')
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = f ? '#ffffff' : dark
    ctx.fillRect(-8 + i * 2.6, -4, 1.3, 8)
  }
  rivet(ctx, 0, -6.5, 1, '#0b1220')

  // Barrel with cooling coils and muzzle brake
  ctx.fillStyle = dark
  ctx.fillRect(8, -3.6, 21, 7.2)
  ctx.fillStyle = mid
  ctx.fillRect(8, -3.2, 21, 1.2)
  poly(ctx, [[27, -5.5], [34, -5.5], [34, 5.5], [27, 5.5]], steelGrad(ctx, 0, -5.5, 0, 5.5, hi, mid, lo), '#060b14', 1)
  ctx.save()
  ctx.fillStyle = glow
  ctx.shadowColor = glow
  ctx.shadowBlur = charging ? 12 : 4
  for (let i = 0; i < 3; i++) ctx.fillRect(12 + i * 5, -4.4, 2.2, 8.8)
  ctx.shadowBlur = charging ? 16 : 6
  ctx.fillRect(32, -3, 4, 6)
  ctx.restore()
  ctx.restore()

  // Core lens
  ctx.save()
  ctx.shadowColor = glow
  ctx.shadowBlur = charging ? 16 : 8
  const cg = ctx.createRadialGradient(-1.5, -1.5, 0.5, 0, 0, 6)
  cg.addColorStop(0, '#ffffff')
  cg.addColorStop(0.45, glow)
  cg.addColorStop(1, f ? '#ffffff' : 'rgba(10,14,24,0.9)')
  ctx.fillStyle = cg
  ctx.beginPath()
  ctx.arc(0, 0, 5.5 + (charging ? 0.8 + 0.6 * Math.sin(t * 0.8) : 0), 0, TAU)
  ctx.fill()
  ctx.restore()

  ctx.restore()
  hpBar(ctx, e)
}

function drawSentinel(ctx, e, t) {
  const f = e.hitT > 0
  const stun = e.state === 'stun'
  const rage = e.phase >= 2
  const acc = f ? '#ffffff' : stun ? '#7d8798' : rage ? '#ff8a5c' : '#ffb347'
  const accHot = f ? '#ffffff' : stun ? '#aab3c2' : rage ? '#ff5c3c' : '#ffe66d'
  const hi = f ? '#ffffff' : '#eef3fb'
  const mid = f ? '#ffffff' : '#8a99b0'
  const lo = f ? '#ffffff' : '#2a3648'
  const dark = f ? '#ffffff' : '#0d1522'

  ctx.save()
  ctx.translate(e.x, e.y)

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.5)'
  ctx.beginPath()
  ctx.ellipse(0, 32, 36, 9.5, 0, 0, TAU)
  ctx.fill()

  // Spinning rotor blades with motion-blur arcs
  ctx.save()
  ctx.rotate(stun ? t * 0.01 : t * (rage ? 0.11 : 0.05))
  ctx.save()
  ctx.globalAlpha = stun ? 0.15 : 0.32
  ctx.strokeStyle = acc
  ctx.lineWidth = 1.5
  for (let i = 0; i < 4; i++) {
    ctx.beginPath()
    ctx.arc(0, 0, 47, (i / 4) * TAU + 0.15, (i / 4) * TAU + 1.05)
    ctx.stroke()
  }
  ctx.restore()
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2)
    ctx.strokeStyle = dark
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(30, 0)
    ctx.lineTo(36, 0)
    ctx.stroke()
    poly(ctx, [[35, -6], [48, -2.5], [48, 2.5], [35, 6], [38, 0]], steelGrad(ctx, 35, -6, 48, 6, hi, mid, lo), '#060b14', 1)
    ctx.save()
    ctx.shadowColor = acc
    ctx.shadowBlur = stun ? 2 : 8
    ctx.fillStyle = acc
    ctx.fillRect(38, -4.6, 8, 1.6)
    ctx.restore()
    ctx.save()
    ctx.shadowColor = accHot
    ctx.shadowBlur = stun ? 2 : 10
    ctx.fillStyle = accHot
    ctx.beginPath()
    ctx.arc(47, 0, 1.8, 0, TAU)
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()

  // Outer hex armor shell
  const outer = []
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU
    outer.push([Math.cos(a) * 33, Math.sin(a) * 33])
  }
  poly(ctx, outer, steelGrad(ctx, -33, -33, 33, 33, hi, mid, lo), '#060b14', 2)
  for (let i = 0; i < 6; i++) {
    const [x1, y1] = outer[i]
    const [x2, y2] = outer[(i + 1) % 6]
    panelLine(ctx, x1 * 0.94, y1 * 0.94, x2 * 0.94, y2 * 0.94, 0.35)
    rivet(ctx, x1 * 0.86, y1 * 0.86, 2, '#0b1220')
  }

  // Bevel ring with glowing energy channel
  const bevel = outer.map(([x, y]) => [x * 0.84, y * 0.84])
  poly(ctx, bevel, f ? '#ffffff' : '#182234', '#070d18', 1.5)
  ctx.save()
  ctx.strokeStyle = acc
  ctx.shadowColor = acc
  ctx.shadowBlur = stun ? 2 : 9
  ctx.globalAlpha = stun ? 0.35 : 0.75 + 0.25 * Math.sin(t * 0.18)
  ctx.lineWidth = 1.6
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    const [x, y] = bevel[i]
    if (i === 0) ctx.moveTo(x * 0.9, y * 0.9)
    else ctx.lineTo(x * 0.9, y * 0.9)
  }
  ctx.closePath()
  ctx.stroke()
  ctx.restore()

  // Inner armored core housing
  const coreHex = outer.map(([x, y]) => [x * 0.58, y * 0.58])
  poly(ctx, coreHex, steelGrad(ctx, -20, -20, 20, 20, hi, mid, lo), '#060b14', 1.5)
  const coreIn = outer.map(([x, y]) => [x * 0.45, y * 0.45])
  poly(ctx, coreIn, f ? '#ffffff' : '#0b1322', mid, 1)

  // Armor fins on top corners
  for (const s of [-1, 1]) {
    poly(ctx, [[s * 15, -29.5], [s * 23, -40], [s * 9, -31]], f ? '#ffffff' : steelGrad(ctx, s * 9, -31, s * 23, -40, hi, mid, lo), '#060b14', 1)
    ctx.save()
    ctx.shadowColor = accHot
    ctx.shadowBlur = stun ? 0 : 8
    ctx.fillStyle = stun ? '#55607a' : accHot
    ctx.beginPath()
    ctx.arc(s * 23, -40, 2, 0, TAU)
    ctx.fill()
    ctx.restore()
  }

  // Heat vents (glow in rage phase)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      ctx.save()
      ctx.translate(s * (15 + i * 3.2), 12 - i * 1.2)
      ctx.rotate(s * 0.45)
      ctx.fillStyle = rage && !stun ? acc : dark
      if (rage && !stun) {
        ctx.shadowColor = acc
        ctx.shadowBlur = 8
        ctx.globalAlpha = 0.75 + 0.2 * Math.sin(t * 0.4 + i)
      } else {
        ctx.globalAlpha = 0.85
      }
      ctx.fillRect(-1.2, -3.5, 2.4, 7)
      ctx.restore()
    }
  }

  // Rotating iris ticks
  const eye = stun ? '#5d6880' : e.wind > 0 ? '#ff5268' : accHot
  ctx.save()
  ctx.rotate(stun ? 0 : t * 0.03)
  for (let i = 0; i < 8; i++) {
    ctx.rotate(TAU / 8)
    ctx.fillStyle = stun ? '#3a455c' : acc
    ctx.globalAlpha = 0.75
    ctx.fillRect(-1.3, -16.5, 2.6, 4.2)
  }
  ctx.restore()

  // Lens housing
  ctx.fillStyle = dark
  ctx.beginPath()
  ctx.arc(0, 0, 13, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = mid
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(0, 0, 13, 0, TAU)
  ctx.stroke()

  // Reactor lens
  ctx.save()
  ctx.shadowColor = eye
  ctx.shadowBlur = stun ? 4 : 20
  const lg = ctx.createRadialGradient(-2, -2.5, 1, 0, 0, 10.5)
  lg.addColorStop(0, '#ffffff')
  lg.addColorStop(0.4, eye)
  lg.addColorStop(1, stun ? '#141a26' : rage ? '#3a1008' : '#2a1a04')
  ctx.fillStyle = f ? '#ffffff' : lg
  ctx.beginPath()
  ctx.arc(0, 0, 10.5 + (stun ? 0 : Math.sin(t * 0.2) * 0.8), 0, TAU)
  ctx.fill()
  ctx.restore()

  // Scanning pupil slit
  ctx.save()
  ctx.translate(Math.sin(t * 0.06) * 2.2, 0)
  ctx.fillStyle = f ? '#ffffff' : '#05080f'
  ctx.fillRect(-2.2, -8, 4.4, 16)
  ctx.fillStyle = f ? '#ffffff' : eye
  ctx.globalAlpha = stun ? 0.3 : 0.85
  ctx.fillRect(-0.9, -6.5, 1.8, 13)
  ctx.restore()

  // Glass highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.arc(0, 0, 11.5, Math.PI * 1.08, Math.PI * 1.45)
  ctx.stroke()

  if (stun) {
    ctx.strokeStyle = '#ffe66d'
    ctx.lineWidth = 2
    for (let i = 0; i < 3; i++) {
      const a = t * 0.15 + (i * TAU) / 3
      ctx.beginPath()
      ctx.arc(Math.cos(a) * 26, -40 + Math.sin(a) * 5, 3, 0, TAU)
      ctx.stroke()
    }
  }

  ctx.restore()
}

function drawWarden(ctx, e, t) {
  const f = e.hitT > 0
  const hover = Math.sin(t * 0.07) * 5
  const rage = e.phase >= 3
  const main = rage ? '#ff5268' : '#f2f7ff'

  ctx.save()
  ctx.translate(e.x, e.y + hover)

  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.beginPath()
  ctx.ellipse(0, 40 - hover, 30, 8, 0, 0, TAU)
  ctx.fill()

  // Halo rings
  ctx.save()
  ctx.strokeStyle = main
  ctx.globalAlpha = 0.55
  ctx.lineWidth = 2
  ctx.translate(0, -36)
  ctx.scale(1, 0.35)
  ctx.rotate(t * 0.03)
  ctx.beginPath()
  ctx.arc(0, 0, 26, 0, TAU)
  ctx.stroke()
  ctx.rotate(-t * 0.06)
  ctx.beginPath()
  ctx.arc(0, 0, 36, 0, TAU * 0.8)
  ctx.stroke()
  ctx.restore()

  // Robe
  ctx.shadowColor = main
  ctx.shadowBlur = 14
  poly(ctx, [[-14, -26], [14, -26], [30, 38], [14, 30], [0, 42], [-14, 30], [-30, 38]], f ? '#ffffff' : '#0b0e18', main, 2)
  ctx.shadowBlur = 0

  poly(ctx, [[-8, -24], [8, -24], [11, -6], [0, 2], [-11, -6]], f ? '#ffffff' : '#171c2e')

  // Face plate
  ctx.fillStyle = f ? '#ffffff' : '#e8eef9'
  ctx.fillRect(-8, -34, 16, 13)
  ctx.fillStyle = '#05070c'
  ctx.fillRect(-5, -30, 3, 4)
  ctx.fillRect(2, -30, 3, 4)
  if (e.wind > 0) {
    ctx.fillStyle = '#ff5268'
    ctx.shadowColor = '#ff5268'
    ctx.shadowBlur = 10
    ctx.fillRect(-5, -30, 3, 4)
    ctx.fillRect(2, -30, 3, 4)
    ctx.shadowBlur = 0
  }

  // Floating blades
  for (let i = 0; i < 3; i++) {
    const a = t * 0.05 + (i * TAU) / 3
    const bx = Math.cos(a) * 44
    const by = Math.sin(a) * 12 + 4
    ctx.save()
    ctx.translate(bx, by)
    ctx.rotate(a + Math.PI / 2)
    poly(ctx, [[0, -9], [3, 0], [0, 9], [-3, 0]], main)
    ctx.restore()
  }

  ctx.restore()
}

export function drawEnemy(ctx, e, t) {
  if (e.type === 'shard') drawShard(ctx, e, t)
  else if (e.type === 'phantom') drawPhantom(ctx, e, t)
  else if (e.type === 'turret') drawTurret(ctx, e, t)
  else if (e.type === 'sentinel') drawSentinel(ctx, e, t)
  else if (e.type === 'warden') drawWarden(ctx, e, t)
}

/* Telegraphs drawn under entities so the player can read attacks */
export function drawTelegraphs(ctx, enemies, t) {
  ctx.save()
  for (const e of enemies) {
    if (e.dead || !e.tel) continue
    const k = 0.35 + 0.25 * Math.sin(t * 0.5)

    if (e.tel.kind === 'line') {
      ctx.save()
      ctx.translate(e.x, e.y)
      ctx.rotate(e.tel.ang)
      ctx.fillStyle = `rgba(255,82,104,${k})`
      ctx.fillRect(0, -e.tel.w / 2, e.tel.len, e.tel.w)
      ctx.restore()
    } else if (e.tel.kind === 'circle') {
      const prog = 1 - e.tel.t / e.tel.max
      ctx.fillStyle = `rgba(255,82,104,${0.1 + prog * 0.2})`
      ctx.beginPath()
      ctx.arc(e.tel.x, e.tel.y, e.tel.r, 0, TAU)
      ctx.fill()
      ctx.strokeStyle = `rgba(255,120,135,${0.5 + k})`
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(e.tel.x, e.tel.y, e.tel.r * prog, 0, TAU)
      ctx.stroke()
    }
  }
  ctx.restore()
}

/* ---------- Projectiles, pickups, slashes ------------------------------- */

export function drawBullet(ctx, b, t) {
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const color = b.color
  ctx.shadowColor = color
  ctx.shadowBlur = 12
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(b.x, b.y, b.r, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(b.x, b.y, Math.max(1.5, b.r * 0.45), 0, TAU)
  ctx.fill()
  ctx.restore()
}

export function drawOrb(ctx, o, t) {
  const k = 1 + Math.sin(t * 0.2 + o.x) * 0.15
  const fade = o.life < 120 && Math.floor(t / 5) % 2 === 0 ? 0.35 : 1
  ctx.save()
  ctx.globalAlpha = fade
  ctx.translate(o.x, o.y + Math.sin(t * 0.1 + o.y) * 2)
  ctx.scale(k, k)
  ctx.shadowColor = '#54e38e'
  ctx.shadowBlur = 14
  ctx.fillStyle = '#54e38e'
  ctx.fillRect(-2.5, -7, 5, 14)
  ctx.fillRect(-7, -2.5, 14, 5)
  ctx.restore()
}

function fract(v) {
  return v - Math.floor(v)
}

/** Filled tapered crescent between angles a0..a1 at radius R. */
function crescentPath(ctx, x, y, R, a0, a1, thick) {
  const N = 16
  ctx.beginPath()
  for (let i = 0; i <= N; i++) {
    const u = i / N
    const a = a0 + (a1 - a0) * u
    const px = x + Math.cos(a) * R
    const py = y + Math.sin(a) * R
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  for (let i = N; i >= 0; i--) {
    const u = i / N
    const a = a0 + (a1 - a0) * u
    const w = thick * Math.sin(Math.PI * Math.pow(u, 0.8))
    const r = R - Math.max(0.5, w)
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
  }
  ctx.closePath()
}

export function drawSlashes(ctx, slashes) {
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (const s of slashes) {
    if (s.kind === 'fire') {
      drawFireSlash(ctx, s)
      continue
    }
    drawLightSlash(ctx, s)
    ctx.globalAlpha = 1
    ctx.shadowBlur = 0
  }
  ctx.restore()
}

function drawLightSlash(ctx, s) {
  const k = s.t / s.life
  const a0 = s.dir < 0 ? s.ang + s.span / 2 : s.ang - s.span / 2
  const a1 = s.dir < 0 ? s.ang - s.span / 2 : s.ang + s.span / 2
  const headK = Math.min(1, k * 1.85)
  const tailK = Math.max(0, k * 1.85 - 0.66)
  const head = a0 + (a1 - a0) * headK
  const tail = a0 + (a1 - a0) * tailK
  if (head - tail < 0.001) return

  const fade = Math.pow(1 - k, 1.25)
  const thin = 1 - k * 0.45

  // Soft outer glow.
  ctx.globalAlpha = fade * 0.3
  ctx.fillStyle = s.color
  ctx.shadowColor = s.color
  ctx.shadowBlur = 22
  crescentPath(ctx, s.x, s.y, s.r + 2, tail, head, 17 * thin)
  ctx.fill()

  // Main blade arc.
  ctx.globalAlpha = fade * 0.85
  ctx.fillStyle = s.color
  ctx.shadowBlur = 12
  crescentPath(ctx, s.x, s.y, s.r, tail, head, 9.5 * thin)
  ctx.fill()

  // White hot inner edge.
  ctx.globalAlpha = fade * 0.95
  ctx.fillStyle = '#ffffff'
  ctx.shadowBlur = 0
  crescentPath(ctx, s.x, s.y, s.r - 3, tail + (head - tail) * 0.12, head, 4.2 * thin)
  ctx.fill()

  // Glint streaks at the leading tip.
  const hx = s.x + Math.cos(head) * s.r
  const hy = s.y + Math.sin(head) * s.r
  const nx = Math.cos(head)
  const ny = Math.sin(head)
  const tx = -Math.sin(head)
  const ty = Math.cos(head)
  ctx.globalAlpha = fade * 0.9
  ctx.fillStyle = '#ffffff'
  for (let i = -1; i <= 1; i++) {
    const l = 9 - Math.abs(i) * 3
    ctx.beginPath()
    ctx.moveTo(hx - tx * i * 3, hy - ty * i * 3)
    ctx.lineTo(hx + nx * l * 0.7 + tx * i * 2.4, hy + ny * l * 0.7 + ty * i * 2.4)
    ctx.lineTo(hx + nx * (-2), hy + ny * (-2))
    ctx.closePath()
    ctx.fill()
  }
}

function drawFireSlash(ctx, s) {
  const k = s.t / s.life
  const a0 = s.ang - s.span / 2
  const a1 = s.ang + s.span / 2
  const easeOut = v => 1 - Math.pow(1 - v, 2)
  const head = a0 + (a1 - a0) * easeOut(Math.min(1, k * 1.9))
  const tail = a0 + (a1 - a0) * easeOut(Math.max(0, Math.min(1, k * 1.9 - 0.55)))
  if (head - tail < 0.001 && k > 0.5) return
  const fade = Math.pow(1 - k, 1.05)
  const pop = Math.min(1, s.t / 3)
  const R = s.r + 10 * pop * fade
  const flick = 0.85 + 0.15 * Math.sin(s.t * 1.4 + s.seed)
  const span = head - tail
  const mid = (head + tail) / 2

  // Heat bloom behind the bulge of the crescent.
  const bx = s.x + Math.cos(mid) * R * 0.82
  const by = s.y + Math.sin(mid) * R * 0.82
  if (typeof ctx.createRadialGradient === 'function') {
    const bloom = ctx.createRadialGradient(bx, by, 2, bx, by, R * 0.9)
    bloom.addColorStop(0, 'rgba(255,238,180,0.9)')
    bloom.addColorStop(0.35, 'rgba(255,150,50,0.45)')
    bloom.addColorStop(1, 'rgba(255,70,20,0)')
    ctx.globalAlpha = fade * 0.8
    ctx.fillStyle = bloom
    ctx.shadowBlur = 0
    ctx.beginPath()
    ctx.arc(bx, by, R * 0.9, 0, Math.PI * 2)
    ctx.fill()
  }

  // Speed streaks fanning outward from the cut.
  if (k < 0.75) {
    ctx.globalAlpha = fade * 0.55
    ctx.strokeStyle = '#ffb347'
    ctx.lineWidth = 1.5
    ctx.shadowColor = '#ff8a2f'
    ctx.shadowBlur = 8
    for (let i = 0; i < 7; i++) {
      const a = tail + span * (0.12 + 0.76 * ((i + 0.5) / 7))
      const r0 = R - 6 + Math.sin(s.t * 0.9 + i * 2.1) * 3
      const r1 = R + 16 + (i % 3) * 8 + s.t * 0.9
      ctx.beginPath()
      ctx.moveTo(s.x + Math.cos(a) * r0, s.y + Math.sin(a) * r0)
      ctx.lineTo(s.x + Math.cos(a) * r1, s.y + Math.sin(a) * r1)
      ctx.stroke()
    }
  }

  // Deep red flame aura.
  ctx.globalAlpha = fade * 0.34
  ctx.fillStyle = '#ff3b12'
  ctx.shadowColor = '#ff5a1a'
  ctx.shadowBlur = 34
  crescentPath(ctx, s.x, s.y, R + 7, tail, head, 36 * flick)
  ctx.fill()

  // Main orange fire body.
  ctx.globalAlpha = fade * 0.84
  ctx.fillStyle = '#ff8a2f'
  ctx.shadowColor = '#ff8a2f'
  ctx.shadowBlur = 26
  crescentPath(ctx, s.x, s.y, R, tail, head, 23 * flick)
  ctx.fill()

  // Gold inner flame.
  ctx.globalAlpha = fade * 0.94
  ctx.fillStyle = '#ffd166'
  ctx.shadowBlur = 14
  crescentPath(ctx, s.x, s.y, R - 2, tail + span * 0.07, head, 11.5 * flick)
  ctx.fill()

  // Secondary echo arc: a thin inner cut that trails the main flame.
  ctx.globalAlpha = fade * 0.6
  ctx.fillStyle = '#ffb347'
  ctx.shadowColor = '#ffd166'
  ctx.shadowBlur = 10
  crescentPath(ctx, s.x, s.y, R - 13, tail + span * 0.24, head - span * 0.04, 4.5 * flick)
  ctx.fill()

  // White hot core.
  ctx.globalAlpha = fade
  ctx.fillStyle = '#fff6dd'
  ctx.shadowBlur = 0
  crescentPath(ctx, s.x, s.y, R - 4, tail + span * 0.18, head, 5 * flick)
  ctx.fill()

  // Flame tongues along the outer edge.
  ctx.shadowColor = '#ff7a1f'
  ctx.shadowBlur = 12
  const tongues = 16
  for (let i = 0; i < tongues; i++) {
    const u = (i + 0.5) / tongues
    const a = tail + span * u
    const taper = Math.sin(Math.PI * u)
    const h = 7 + 18 * taper * flick + Math.sin(s.t * 1.1 + i * 1.9 + s.seed) * 4.5
    const tx0 = s.x + Math.cos(a) * (R - 4)
    const ty0 = s.y + Math.sin(a) * (R - 4)
    const nx = Math.cos(a)
    const ny = Math.sin(a)
    const tx = -Math.sin(a)
    const tyy = Math.cos(a)
    ctx.globalAlpha = fade * 0.82
    ctx.fillStyle = i % 2 ? '#ff7a1f' : '#ff9b3c'
    ctx.beginPath()
    ctx.moveTo(tx0 - tx * 6, ty0 - tyy * 6)
    ctx.lineTo(tx0 + nx * h + tx * 2, ty0 + ny * h + tyy * 2)
    ctx.lineTo(tx0 + tx * 6, ty0 + tyy * 6)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#ffe9a8'
    ctx.beginPath()
    ctx.moveTo(tx0 - tx * 2.5, ty0 - tyy * 2.5)
    ctx.lineTo(tx0 + nx * h * 0.52, ty0 + ny * h * 0.52)
    ctx.lineTo(tx0 + tx * 2.5, ty0 + tyy * 2.5)
    ctx.closePath()
    ctx.fill()
  }

  // Bright flare at the leading edge.
  if (k < 0.4) {
    const fa = head
    const fx1 = s.x + Math.cos(fa) * R
    const fy1 = s.y + Math.sin(fa) * R
    const nx = Math.cos(fa)
    const ny = Math.sin(fa)
    const tx = -Math.sin(fa)
    const tyy = Math.cos(fa)
    const fl = 26 * (1 - k * 2.5)
    ctx.globalAlpha = fade
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.moveTo(fx1 + nx * fl, fy1 + ny * fl)
    ctx.lineTo(fx1 - nx * 6 - tx * 3, fy1 - ny * 6 - tyy * 3)
    ctx.lineTo(fx1 - nx * 14, fy1 - ny * 14)
    ctx.lineTo(fx1 - nx * 6 + tx * 3, fy1 - ny * 6 + tyy * 3)
    ctx.closePath()
    ctx.fill()
  }

  // Sparks thrown outward from the cut.
  ctx.shadowBlur = 0
  for (let i = 0; i < 18; i++) {
    const r1 = fract(Math.sin(i * 12.9898 + s.seed) * 43758.5453)
    const r2 = fract(Math.sin(i * 78.233 + s.seed * 3.1) * 12345.678)
    const a = a0 + (a1 - a0) * r1
    const d = R + 4 + s.t * (1.2 + r2 * 2.6)
    const px = s.x + Math.cos(a) * d
    const py = s.y + Math.sin(a) * d - s.t * 0.6
    const sz = 1.6 + r2 * 2.2
    ctx.globalAlpha = fade * (0.45 + 0.55 * r2)
    ctx.fillStyle = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ffd166' : '#ff8a2f'
    ctx.fillRect(px - sz / 2, py - sz / 2, sz, sz)
  }

  // Rising fire motes that linger after the blade has passed.
  for (let i = 0; i < 12; i++) {
    const r1 = fract(Math.sin(i * 39.346 + s.seed * 1.7) * 24634.6345)
    const r2 = fract(Math.sin(i * 19.19 + s.seed * 4.3) * 52131.45)
    if (s.t < i * 1.1) continue
    const life = fract((s.t - i * 1.1) / (s.life * 0.75))
    const a = a0 + (a1 - a0) * r1
    const d = s.r * (0.25 + r2 * 0.85) + life * 14
    const mx = s.x + Math.cos(a) * d
    const my = s.y + Math.sin(a) * d - life * 22
    const msz = 2 + r2 * 2
    ctx.globalAlpha = (1 - life) * 0.85 * fade
    ctx.fillStyle = i % 2 ? '#ffd166' : '#ff9b3c'
    ctx.fillRect(mx - msz / 2, my - msz / 2, msz, msz)
  }
}

/* ---------- Puzzle props ------------------------------------------------ */

export function drawCrate(ctx, c, glow) {
  const h = c.s / 2
  ctx.save()
  ctx.translate(c.x, c.y)
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.fillRect(-h + 2, h - 3, c.s, 6)
  ctx.fillStyle = '#26394f'
  ctx.fillRect(-h, -h, c.s, c.s)
  ctx.strokeStyle = glow
  ctx.lineWidth = 2
  ctx.strokeRect(-h + 1, -h + 1, c.s - 2, c.s - 2)
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(-h + 3, -h + 3)
  ctx.lineTo(h - 3, h - 3)
  ctx.moveTo(h - 3, -h + 3)
  ctx.lineTo(-h + 3, h - 3)
  ctx.stroke()
  ctx.fillStyle = glow
  ctx.fillRect(-3, -3, 6, 6)
  ctx.restore()
}

export function drawPlate(ctx, p, t, glow) {
  const done = p.solved
  const color = done ? '#54e38e' : p.pressed ? '#ffe66d' : glow
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.fillStyle = '#10202e'
  ctx.fillRect(-20, -20, 40, 40)
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.strokeRect(-20, -20, 40, 40)
  ctx.strokeStyle = color
  ctx.globalAlpha = 0.5
  ctx.strokeRect(-13, -13, 26, 26)
  ctx.globalAlpha = 1

  if (!done && p.charge > 0) {
    const k = p.charge / p.need
    ctx.shadowColor = color
    ctx.shadowBlur = 10
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(0, 0, 9, -Math.PI / 2, -Math.PI / 2 + TAU * k)
    ctx.stroke()
  } else {
    ctx.fillStyle = color
    ctx.shadowColor = color
    ctx.shadowBlur = done ? 12 : 4 + Math.sin(t * 0.1) * 3
    ctx.fillRect(-4, -4, 8, 8)
  }
  ctx.restore()
}

export function drawDoor(ctx, d, t, open) {
  if (open) return
  const horiz = d.w >= d.h
  ctx.save()
  const pulse = 0.5 + 0.5 * Math.sin(t * 0.12)
  ctx.fillStyle = '#3a1520'
  ctx.fillRect(d.x, d.y, d.w, d.h)
  ctx.strokeStyle = `rgba(255,82,104,${0.6 + pulse * 0.4})`
  ctx.lineWidth = 2
  ctx.shadowColor = '#ff5268'
  ctx.shadowBlur = 8
  ctx.strokeRect(d.x, d.y, d.w, d.h)
  ctx.shadowBlur = 0
  ctx.fillStyle = '#ff5268'
  if (horiz) {
    for (let x = d.x + 5; x < d.x + d.w - 3; x += 9) ctx.fillRect(x, d.y + d.h / 2 - 1, 4, 2)
  } else {
    for (let y = d.y + 5; y < d.y + d.h - 3; y += 9) ctx.fillRect(d.x + d.w / 2 - 1, y, 2, 4)
  }
  ctx.restore()
}

export function drawCrystal(ctx, c, t) {
  if (c.broken) return
  const cx = c.x + c.w / 2
  const cy = c.y + c.h / 2
  const dmg = 1 - c.hp / c.max
  const pulse = 0.55 + 0.35 * Math.sin(t * 0.1 + c.x)

  ctx.save()
  ctx.translate(cx, cy)
  if (c.shakeT > 0) ctx.translate((Math.random() - 0.5) * 3, 0)
  ctx.shadowColor = '#d78aff'
  ctx.shadowBlur = 12
  ctx.globalAlpha = 0.85
  const hw = c.w / 2
  const hh = c.h / 2
  poly(ctx, [[0, -hh], [hw, -hh * 0.3], [hw * 0.7, hh], [-hw * 0.7, hh], [-hw, -hh * 0.3]], '#7a3fae', '#e3b5ff', 1.5)
  ctx.globalAlpha = pulse
  poly(ctx, [[0, -hh * 0.7], [hw * 0.45, -hh * 0.2], [0, hh * 0.6], [-hw * 0.45, -hh * 0.2]], '#e3b5ff')
  ctx.globalAlpha = 1
  ctx.shadowBlur = 0

  if (dmg > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(-hw * 0.4, -hh * 0.6)
    ctx.lineTo(hw * 0.1, -hh * 0.1)
    ctx.lineTo(-hw * 0.2, hh * 0.4)
    if (dmg > 0.5) {
      ctx.moveTo(hw * 0.5, -hh * 0.4)
      ctx.lineTo(hw * 0.1, hh * 0.2)
    }
    ctx.stroke()
  }
  ctx.restore()
}

export function drawHealStation(ctx, h, t) {
  const used = h.used
  const color = used ? '#4b5565' : '#54e38e'
  ctx.save()
  ctx.translate(h.x, h.y)
  ctx.fillStyle = '#10202e'
  ctx.fillRect(-16, -10, 32, 24)
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.strokeRect(-16, -10, 32, 24)
  ctx.fillStyle = color
  ctx.shadowColor = color
  ctx.shadowBlur = used ? 0 : 10 + Math.sin(t * 0.12) * 4
  ctx.fillRect(-2.5, -6, 5, 14)
  ctx.fillRect(-7, -1.5, 14, 5)
  ctx.shadowBlur = 0

  if (!used) {
    ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 0.1)
    ctx.strokeStyle = color
    ctx.beginPath()
    ctx.arc(0, -24 - ((t * 0.3) % 10), 3, 0, TAU)
    ctx.stroke()
  }
  ctx.restore()
}
