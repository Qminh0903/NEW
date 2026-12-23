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
  ctx.fillStyle = 'rgba(5,8,15,0.8)'
  ctx.fillRect(e.x - w / 2, e.y - e.r - 14, w, 4)
  ctx.fillStyle = '#ff5268'
  ctx.fillRect(e.x - w / 2 + 1, e.y - e.r - 13, (w - 2) * Math.max(0, e.hp / e.maxHp), 2)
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
  const body = f ? '#ffffff' : '#c93a58'
  const hi = f ? '#ffffff' : '#ff7a90'
  const jit = e.downed ? 0 : Math.sin(t * 0.6 + e.x) * 1.4
  const bob = Math.sin(t * 0.18 + e.y) * 1.5

  ctx.save()
  ctx.translate(e.x, e.y + bob)
  ctx.scale(e.face, 1)

  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.beginPath()
  ctx.ellipse(0, 16 - bob, 13, 4, 0, 0, TAU)
  ctx.fill()

  if (e.downed) {
    ctx.globalAlpha = 0.5 + 0.35 * Math.sin(t * 0.25)
    ctx.translate(0, 6)
    ctx.scale(1, 0.72)
  }

  // RGB-split echoes
  if (!f) {
    ctx.globalAlpha *= 0.4
    poly(ctx, [[-9 + jit, -14], [9 + jit, -14], [12 + jit, 10], [-12 + jit, 10]], '#40e0d0')
    poly(ctx, [[-9 - jit, -14], [9 - jit, -14], [12 - jit, 10], [-12 - jit, 10]], '#d78aff')
    ctx.globalAlpha = e.downed ? 0.5 + 0.35 * Math.sin(t * 0.25) : 1
  }

  poly(ctx, [[-9, -14], [9, -14], [13, 8], [6, 15], [-6, 15], [-13, 8]], body, '#ff9aa9', 1.2)
  poly(ctx, [[-9, -14], [-2, -14], [-5, 6], [-11, 6]], hi)
  poly(ctx, [[-6, -26], [6, -26], [9, -14], [-9, -14]], hi, '#ffd0d8', 1)

  ctx.fillStyle = '#17060a'
  ctx.fillRect(-5, -22, 3, 3)
  ctx.fillRect(2, -22, 3, 3)

  // Arms: raised when winding up
  const up = e.wind > 0 ? -12 : 0
  ctx.fillStyle = body
  ctx.fillRect(-16, -8 + up, 5, 14)
  ctx.fillRect(11, -8 + up, 5 + (e.state === 'lunge' ? 8 : 0), 14)

  windGlow(ctx, e, '#ffd36b')
  ctx.restore()
  hpBar(ctx, e)
}

function drawPhantom(ctx, e, t) {
  const f = e.hitT > 0
  const flick = e.wind > 0 ? (Math.floor(t / 2) % 2 === 0 ? 0.2 : 0.9) : 0.62 + 0.15 * Math.sin(t * 0.2)

  ctx.save()
  ctx.translate(e.x, e.y + Math.sin(t * 0.14 + e.x) * 3)
  ctx.scale(e.face, 1)
  ctx.globalAlpha = e.downed ? 0.35 + 0.2 * Math.sin(t * 0.3) : flick

  const body = f ? '#ffffff' : '#d9c4ff'
  ctx.shadowColor = '#d78aff'
  ctx.shadowBlur = 16
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.moveTo(-12, -4)
  ctx.quadraticCurveTo(-12, -22, 0, -22)
  ctx.quadraticCurveTo(12, -22, 12, -4)
  for (let i = 0; i < 4; i++) {
    const x = 12 - i * 8
    ctx.lineTo(x - 4, 16 + Math.sin(t * 0.25 + i) * 3)
    ctx.lineTo(x - 8, 6)
  }
  ctx.closePath()
  ctx.fill()
  ctx.shadowBlur = 0

  ctx.fillStyle = '#2a0f3d'
  ctx.fillRect(-6, -14, 4, 5)
  ctx.fillRect(2, -14, 4, 5)
  ctx.fillRect(-2, -6, 4, 2)

  windGlow(ctx, e, '#ff8fe9')
  ctx.restore()
  hpBar(ctx, e)
}

function drawTurret(ctx, e, t) {
  const f = e.hitT > 0
  const charging = e.wind > 0
  const glow = charging ? '#ff5268' : '#e0a43c'

  ctx.save()
  ctx.translate(e.x, e.y)

  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.beginPath()
  ctx.ellipse(0, 14, 16, 5, 0, 0, TAU)
  ctx.fill()

  const pts = []
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8
    pts.push([Math.cos(a) * 16, Math.sin(a) * 16])
  }
  poly(ctx, pts, f ? '#ffffff' : '#1d2d40', glow, 2)

  ctx.save()
  ctx.rotate(e.aimA || 0)
  ctx.fillStyle = f ? '#ffffff' : '#33506b'
  ctx.fillRect(0, -4, 22, 8)
  ctx.fillStyle = glow
  ctx.shadowColor = glow
  ctx.shadowBlur = charging ? 14 : 5
  ctx.fillRect(18, -3, 6, 6)
  ctx.restore()

  ctx.fillStyle = glow
  ctx.shadowColor = glow
  ctx.shadowBlur = 10
  ctx.beginPath()
  ctx.arc(0, 0, 5 + (charging ? 2 : 0) * Math.sin(t * 0.8), 0, TAU)
  ctx.fill()
  ctx.restore()
  hpBar(ctx, e)
}

function drawSentinel(ctx, e, t) {
  const f = e.hitT > 0
  const stun = e.state === 'stun'
  const rage = e.phase >= 2

  ctx.save()
  ctx.translate(e.x, e.y)

  ctx.fillStyle = 'rgba(0,0,0,0.45)'
  ctx.beginPath()
  ctx.ellipse(0, 30, 34, 9, 0, 0, TAU)
  ctx.fill()

  // Spinning blade ring
  ctx.save()
  ctx.rotate(t * (rage ? 0.09 : 0.04))
  ctx.strokeStyle = f ? '#ffffff' : (rage ? '#ff8a5c' : '#e0a43c')
  ctx.lineWidth = 3
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2)
    ctx.beginPath()
    ctx.moveTo(34, -5)
    ctx.lineTo(46, 0)
    ctx.lineTo(34, 5)
    ctx.stroke()
  }
  ctx.restore()

  const hex = []
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU
    hex.push([Math.cos(a) * 30, Math.sin(a) * 30])
  }
  poly(ctx, hex, f ? '#ffffff' : '#1d2d40', rage ? '#ff8a5c' : '#e0a43c', 3)

  const hex2 = hex.map(([x, y]) => [x * 0.62, y * 0.62])
  poly(ctx, hex2, f ? '#ffffff' : '#2c4560', null)

  const eye = stun ? '#6d7686' : e.wind > 0 ? '#ff5268' : '#ffe66d'
  ctx.fillStyle = eye
  ctx.shadowColor = eye
  ctx.shadowBlur = 18
  ctx.beginPath()
  ctx.arc(0, 0, 9 + Math.sin(t * 0.2) * 1.2, 0, TAU)
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.fillStyle = '#05080f'
  ctx.fillRect(-2, -8, 4, 16)

  if (stun) {
    ctx.strokeStyle = '#ffe66d'
    ctx.lineWidth = 2
    for (let i = 0; i < 3; i++) {
      const a = t * 0.15 + (i * TAU) / 3
      ctx.beginPath()
      ctx.arc(Math.cos(a) * 24, -38 + Math.sin(a) * 5, 3, 0, TAU)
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
