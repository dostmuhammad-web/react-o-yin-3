import { useCallback, useEffect, useRef, useState } from 'react'
import './App.css'

const CELL = 22
const COLS = 20
const ROWS = 20
const W = COLS * CELL
const H = ROWS * CELL
const START_SPEED = 130
const MIN_SPEED = 70

const DIRS = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  w: { x: 0, y: -1 },
  s: { x: 0, y: 1 },
  a: { x: -1, y: 0 },
  d: { x: 1, y: 0 },
}

function randFood(snake) {
  const taken = new Set(snake.map((p) => `${p.x},${p.y}`))
  const free = []
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!taken.has(`${x},${y}`)) free.push({ x, y })
    }
  }
  if (free.length === 0) return { x: 0, y: 0 }
  return free[Math.floor(Math.random() * free.length)]
}

function makeInitial() {
  const midY = Math.floor(ROWS / 2)
  const snake = [
    { x: 8, y: midY },
    { x: 7, y: midY },
    { x: 6, y: midY },
  ]
  return {
    snake,
    dir: { x: 1, y: 0 },
    food: randFood(snake),
    score: 0,
    over: false,
    won: false,
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function draw(ctx, state) {
  ctx.clearRect(0, 0, W, H)

  ctx.strokeStyle = '#18243a'
  ctx.lineWidth = 1
  for (let x = 0; x <= COLS; x++) {
    ctx.beginPath()
    ctx.moveTo(x * CELL + 0.5, 0)
    ctx.lineTo(x * CELL + 0.5, H)
    ctx.stroke()
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.beginPath()
    ctx.moveTo(0, y * CELL + 0.5)
    ctx.lineTo(W, y * CELL + 0.5)
    ctx.stroke()
  }

  const fx = state.food.x * CELL + CELL / 2
  const fy = state.food.y * CELL + CELL / 2
  ctx.save()
  ctx.shadowColor = '#ff5d73'
  ctx.shadowBlur = 14
  ctx.fillStyle = '#ff5d73'
  ctx.beginPath()
  ctx.arc(fx, fy, CELL * 0.38, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = '#ff9aaa'
  ctx.beginPath()
  ctx.arc(fx - 3, fy - 3, CELL * 0.12, 0, Math.PI * 2)
  ctx.fill()

  state.snake.forEach((seg, i) => {
    const isHead = i === 0
    const pad = isHead ? 2 : 3
    const r = isHead ? 7 : 5
    const x = seg.x * CELL + pad
    const y = seg.y * CELL + pad
    const size = CELL - pad * 2
    if (isHead) {
      ctx.save()
      ctx.shadowColor = '#7CFF6B'
      ctx.shadowBlur = 10
      ctx.fillStyle = '#b6ffad'
      roundRect(ctx, x, y, size, size, r)
      ctx.fill()
      ctx.restore()
    } else {
      ctx.globalAlpha = 1 - (i / state.snake.length) * 0.35
      ctx.fillStyle = '#7CFF6B'
      roundRect(ctx, x, y, size, size, r)
      ctx.fill()
      ctx.globalAlpha = 1
    }
  })

  if (state.snake.length > 0) {
    const head = state.snake[0]
    const cx = head.x * CELL + CELL / 2
    const cy = head.y * CELL + CELL / 2
    const d = state.dir
    const ex = d.y === 0 ? 0 : 4
    const ey = d.x === 0 ? 0 : 4
    const forwardX = d.x * 4
    const forwardY = d.y * 4
    ctx.fillStyle = '#0b2a12'
    ;[
      { x: cx - ex + forwardX, y: cy - ey + forwardY },
      { x: cx + ex + forwardX, y: cy + ey + forwardY },
    ].forEach((e) => {
      ctx.beginPath()
      ctx.arc(e.x, e.y, 2.4, 0, Math.PI * 2)
      ctx.fill()
    })
  }
}

function Overlay({ title, subtitle, children, tone }) {
  return (
    <div className={`overlay ${tone || ''}`}>
      <div className="overlay-card">
        <div className="overlay-emoji">{tone === 'won' ? '🏆' : tone === 'over' ? '💥' : '🐍'}</div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
        {children}
      </div>
    </div>
  )
}

export default function App() {
  const canvasRef = useRef(null)
  const [state, setState] = useState(makeInitial)
  const [running, setRunning] = useState(false)
  const [paused, setPaused] = useState(false)
  const [highScore, setHighScore] = useState(() => {
    const v = Number(localStorage.getItem('snakeHighScore') || 0)
    return Number.isFinite(v) ? v : 0
  })

  const stateRef = useRef(state)
  const runningRef = useRef(running)
  const pausedRef = useRef(paused)
  const dirQueueRef = useRef([])

  useEffect(() => { stateRef.current = state }, [state])
  useEffect(() => { runningRef.current = running }, [running])
  useEffect(() => { pausedRef.current = paused }, [paused])

  useEffect(() => {
    localStorage.setItem('snakeHighScore', String(highScore))
  }, [highScore])

  const reset = useCallback((start = false) => {
    const fresh = makeInitial()
    setState(fresh)
    stateRef.current = fresh
    dirQueueRef.current = []
    setPaused(false)
    pausedRef.current = false
    setRunning(start)
    runningRef.current = start
  }, [])

  const startGame = useCallback(() => {
    if (stateRef.current.over || stateRef.current.won) {
      reset(true)
      return
    }
    setRunning(true)
    runningRef.current = true
    setPaused(false)
    pausedRef.current = false
  }, [reset])

  const togglePause = useCallback(() => {
    if (!runningRef.current || stateRef.current.over || stateRef.current.won) return
    setPaused((p) => {
      pausedRef.current = !p
      return !p
    })
  }, [])

  const turn = useCallback((next) => {
    if (!next) return
    const q = dirQueueRef.current
    const last = q.length > 0 ? q[q.length - 1] : stateRef.current.dir
    if (last.x + next.x === 0 && last.y + next.y === 0) return
    if (last.x === next.x && last.y === next.y) return
    if (q.length < 2) q.push(next)
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      const key = e.key
      if (key === ' ' || key === 'Enter') {
        e.preventDefault()
        if (!runningRef.current || stateRef.current.over || stateRef.current.won) {
          startGame()
        } else {
          togglePause()
        }
        return
      }
      if (key === 'p' || key === 'P') {
        e.preventDefault()
        togglePause()
        return
      }
      if (key === 'r' || key === 'R') {
        e.preventDefault()
        reset(true)
        return
      }
      const next = DIRS[key] || DIRS[key.toLowerCase()]
      if (next) {
        e.preventDefault()
        if (!runningRef.current && !stateRef.current.over && !stateRef.current.won) {
          startGame()
        }
        turn(next)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [startGame, togglePause, turn, reset])

  useEffect(() => {
    let timer = null
    let cancelled = false

    const tick = () => {
      if (cancelled) return
      const s = stateRef.current
      if (!runningRef.current || pausedRef.current || s.over || s.won) {
        timer = setTimeout(tick, 80)
        return
      }

      const q = dirQueueRef.current
      let dir = s.dir
      if (q.length > 0) dir = q.shift()

      const head = s.snake[0]
      const nextHead = { x: head.x + dir.x, y: head.y + dir.y }

      if (nextHead.x < 0 || nextHead.x >= COLS || nextHead.y < 0 || nextHead.y >= ROWS) {
        const overState = { ...s, dir, over: true }
        stateRef.current = overState
        setState(overState)
        setHighScore((hs) => Math.max(hs, s.score))
        timer = setTimeout(tick, 80)
        return
      }

      const ate = nextHead.x === s.food.x && nextHead.y === s.food.y
      const bodyToCheck = ate ? s.snake : s.snake.slice(0, -1)
      const hitSelf = bodyToCheck.some((p) => p.x === nextHead.x && p.y === nextHead.y)
      if (hitSelf) {
        const overState = { ...s, dir, over: true }
        stateRef.current = overState
        setState(overState)
        setHighScore((hs) => Math.max(hs, s.score))
        timer = setTimeout(tick, 80)
        return
      }

      const nextSnake = [nextHead, ...s.snake]
      if (!ate) nextSnake.pop()

      let nextFood = s.food
      let nextScore = s.score
      let won = false
      if (ate) {
        nextScore = s.score + 1
        if (nextSnake.length === COLS * ROWS) {
          won = true
        } else {
          nextFood = randFood(nextSnake)
        }
      }

      const nextState = { snake: nextSnake, dir, food: nextFood, score: nextScore, over: false, won }
      stateRef.current = nextState
      setState(nextState)
      if (won) setHighScore((hs) => Math.max(hs, nextScore))

      const speed = Math.max(MIN_SPEED, START_SPEED - nextScore * 2)
      timer = setTimeout(tick, speed)
    }

    timer = setTimeout(tick, START_SPEED)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    draw(ctx, state)
  }, [state])

  const speedLabel = Math.max(MIN_SPEED, START_SPEED - state.score * 2)
  const level = 1 + Math.floor(state.score / 5)

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <span className="brand-icon">🐍</span>
          <div>
            <h1>Snake O'yini</h1>
            <p className="tagline">Klassik ilon o'yini — React bilan</p>
          </div>
        </div>
        <div className="header-actions">
          <button className="btn ghost" onClick={togglePause} disabled={!running || state.over || state.won}>
            {paused ? 'Davom etish' : 'Pauza'}
          </button>
          <button className="btn" onClick={() => reset(true)}>Qayta boshlash</button>
        </div>
      </header>

      <main className="main">
        <div className="board-wrap">
          <div className="board-frame">
            <canvas
              ref={canvasRef}
              width={W}
              height={H}
              className="board"
              aria-label="Snake o'yin maydoni"
              role="img"
            />
            {!running && !state.over && !state.won && (
              <Overlay title="Boshlashga tayyormisiz?" subtitle="Strelkalar yoki WASD bilan boshqaring. Olmani yeb, ilonni o'stiring.">
                <button className="btn primary big" onClick={startGame}>Boshlash</button>
                <span className="hint">yoki Enter / Space bosing</span>
              </Overlay>
            )}
            {paused && running && !state.over && !state.won && (
              <Overlay title="Pauza" subtitle="Davom etish uchun pauza tugmasini yoki Space bosing.">
                <button className="btn primary big" onClick={togglePause}>Davom etish</button>
              </Overlay>
            )}
            {state.over && (
              <Overlay title="O'yin tugadi!" subtitle={`Sizning ballingiz: ${state.score}`} tone="over">
                <button className="btn primary big" onClick={() => reset(true)}>Yana o'ynash</button>
                <span className="hint">yoki R bosing</span>
              </Overlay>
            )}
            {state.won && (
              <Overlay title="Siz yutdingiz!" subtitle="Butun maydonni to'ldirdingiz. Bu ajoyib!" tone="won">
                <button className="btn primary big" onClick={() => reset(true)}>Yana o'ynash</button>
              </Overlay>
            )}
          </div>

          <div className="mobile-controls" aria-label="Mobil boshqaruv">
            <div className="mc-row">
              <button className="mc-btn" onPointerDown={(e) => { e.preventDefault(); turn(DIRS.ArrowUp); if (!runningRef.current) startGame() }} aria-label="Yuqoriga">▲</button>
            </div>
            <div className="mc-row">
              <button className="mc-btn" onPointerDown={(e) => { e.preventDefault(); turn(DIRS.ArrowLeft); if (!runningRef.current) startGame() }} aria-label="Chapga">◀</button>
              <button className="mc-btn center" onPointerDown={(e) => { e.preventDefault(); if (!runningRef.current || state.over || state.won) startGame(); else togglePause() }} aria-label="Pauza/Boshlash">
                {running && !paused && !state.over ? '⏸' : '▶'}
              </button>
              <button className="mc-btn" onPointerDown={(e) => { e.preventDefault(); turn(DIRS.ArrowRight); if (!runningRef.current) startGame() }} aria-label="O'ngga">▶</button>
            </div>
            <div className="mc-row">
              <button className="mc-btn" onPointerDown={(e) => { e.preventDefault(); turn(DIRS.ArrowDown); if (!runningRef.current) startGame() }} aria-label="Pastga">▼</button>
            </div>
          </div>
        </div>

        <aside className="sidebar">
          <div className="stat-grid">
            <div className="stat-card">
              <span className="stat-label">Ball</span>
              <span className="stat-value accent">{state.score}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Rekord</span>
              <span className="stat-value">{highScore}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Daraja</span>
              <span className="stat-value">{level}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Tezlik</span>
              <span className="stat-value small">{speedLabel}ms</span>
            </div>
          </div>

          <div className="panel">
            <h3>Boshqaruv</h3>
            <ul className="keys">
              <li><kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> <span>Harakat</span></li>
              <li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> <span>Harakat</span></li>
              <li><kbd>Space</kbd> <span>Boshlash / Pauza</span></li>
              <li><kbd>P</kbd> <span>Pauza</span></li>
              <li><kbd>R</kbd> <span>Qayta boshlash</span></li>
            </ul>
          </div>

          <div className="panel note">
            <p>🍎 Olmani yeb ball to'plang. Devorga yoki o'zingizga urilmang!</p>
          </div>
        </aside>
      </main>

      <footer className="footer">
        <span>Har 5 ball — yangi daraja va tezroq o'yin.</span>
      </footer>
    </div>
  )
}
