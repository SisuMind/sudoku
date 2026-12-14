import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import puzzles from './puzzles.json'
import { hasConflict, nextHint, type Grid } from './sudoku'
import './style.css'

type Difficulty = 'beginner' | 'easy' | 'medium' | 'hard'
type Theme = 'light' | 'dark'
type Puzzle = { id: number; difficulty: Difficulty; puzzle: Grid; solution: Grid }
type SaveData = { solved: number[]; boards: Record<number, Grid>; times: Record<number, number>; hintsUsed: Record<number, number>; activeDifficulty: Difficulty; activeId: number; theme: Theme; cartoonBackground: boolean }
const allPuzzles = puzzles as Puzzle[]
const groups: { id: Difficulty; name: string; subtitle: string }[] = [
  { id: 'beginner', name: '入门', subtitle: '先熟悉规则' }, { id: 'easy', name: '简单', subtitle: '找到确定的数字' },
  { id: 'medium', name: '中等', subtitle: '练习候选推理' }, { id: 'hard', name: '困难', subtitle: '耐心拆解局面' },
]
const hintLimits: Record<Difficulty, number> = { beginner: 1, easy: 2, medium: 3, hard: 4 }
const defaultSave: SaveData = { solved: [], boards: {}, times: {}, hintsUsed: {}, activeDifficulty: 'beginner', activeId: 1, theme: 'light', cartoonBackground: false }
function readSave(): SaveData {
  try {
    const data = JSON.parse(localStorage.getItem('sudoku.progress.v1') || '{}')
    return { ...defaultSave, ...data, times: { ...defaultSave.times, ...data.times }, hintsUsed: { ...defaultSave.hintsUsed, ...data.hintsUsed } }
  }
  catch { return defaultSave }
}
function cloneGrid(grid: Grid): Grid { return grid.map(row => [...row]) }
function groupIsUnlocked(save: SaveData, difficulty: Difficulty): boolean {
  const index = groups.findIndex(group => group.id === difficulty)
  if (index <= 0) return true
  const previousIds = allPuzzles.filter(puzzle => puzzle.difficulty === groups[index - 1].id).map(puzzle => puzzle.id)
  return previousIds.every(id => save.solved.includes(id))
}
function puzzleIsUnlocked(save: SaveData, puzzle: Puzzle): boolean {
  if (!groupIsUnlocked(save, puzzle.difficulty) || save.solved.includes(puzzle.id)) return groupIsUnlocked(save, puzzle.difficulty)
  const puzzlesInGroup = allPuzzles.filter(item => item.difficulty === puzzle.difficulty)
  const index = puzzlesInGroup.findIndex(item => item.id === puzzle.id)
  return index === 0 || save.solved.includes(puzzlesInGroup[index - 1].id)
}
function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remainder = seconds % 60
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}` : `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
}
function App() {
  const [save, setSave] = useState<SaveData>(readSave)
  const [difficulty, setDifficulty] = useState<Difficulty>(() => groupIsUnlocked(readSave(), readSave().activeDifficulty) ? readSave().activeDifficulty : 'beginner')
  const [activeId, setActiveId] = useState(() => {
    const data = readSave()
    const active = allPuzzles.find(puzzle => puzzle.id === data.activeId)
    return active && puzzleIsUnlocked(data, active) ? active.id : 1
  })
  const [selected, setSelected] = useState<[number, number] | null>(null)
  const [mobilePickerOpen, setMobilePickerOpen] = useState(false)
  const [showCelebration, setShowCelebration] = useState(false)
  const [notesMode, setNotesMode] = useState(false)
  const [notes, setNotes] = useState<Record<string, number[]>>({})
  const [hintStage, setHintStage] = useState(0)
  const [hint, setHint] = useState<{ row: number; col: number; value: number; reason: string } | null>(null)
  const [past, setPast] = useState<Grid[]>([])
  const [future, setFuture] = useState<Grid[]>([])
  const groupPuzzles = useMemo(() => allPuzzles.filter(p => p.difficulty === difficulty), [difficulty])
  const puzzle = allPuzzles.find(p => p.id === activeId) || groupPuzzles[0] || allPuzzles[0]
  const board = save.boards[puzzle.id] || cloneGrid(puzzle.puzzle)
  const isComplete = board.every((row, r) => row.every((v, c) => v === puzzle.solution[r][c]))
  const solvedInGroup = groupPuzzles.filter(p => save.solved.includes(p.id)).length
  const locked = (p: Puzzle) => !puzzleIsUnlocked(save, p)
  const elapsed = save.times[puzzle.id] || 0
  const hintsUsed = save.hintsUsed[puzzle.id] || 0
  const hintLimit = hintLimits[puzzle.difficulty]
  const hintsRemaining = Math.max(0, hintLimit - hintsUsed)
  const selectedCell = selected ? { row: selected[0], col: selected[1] } : null

  useEffect(() => { localStorage.setItem('sudoku.progress.v1', JSON.stringify({ ...save, activeDifficulty: difficulty, activeId })) }, [save, difficulty, activeId])
  useEffect(() => {
    if (isComplete) return
    const timer = window.setInterval(() => {
      setSave(current => ({ ...current, times: { ...current.times, [puzzle.id]: (current.times[puzzle.id] || 0) + 1 } }))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [puzzle.id, isComplete])
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo(); else undo()
        return
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'y') { event.preventDefault(); redo(); return }
      if (event.key === 'Escape') { setMobilePickerOpen(false); setShowCelebration(false); return }
      if (!selected) return
      if (/^[1-9]$/.test(event.key)) { event.preventDefault(); enterNumber(Number(event.key)); return }
      if (event.key === 'Backspace' || event.key === 'Delete' || event.key === '0') { event.preventDefault(); enterNumber(0); return }
      const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }
      const move = moves[event.key]
      if (move) { event.preventDefault(); const [r, c] = selected; setSelected([Math.max(0, Math.min(8, r + move[0])), Math.max(0, Math.min(8, c + move[1]))]) }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  })

  function updateBoard(next: Grid) { setSave(s => ({ ...s, boards: { ...s.boards, [puzzle.id]: next } })) }
  function commitBoard(next: Grid) { setPast(history => [...history.slice(-49), cloneGrid(board)]); setFuture([]); updateBoard(next) }
  function undo() {
    if (!past.length) return
    const previous = past[past.length - 1]
    setPast(history => history.slice(0, -1)); setFuture(history => [cloneGrid(board), ...history]); updateBoard(cloneGrid(previous))
  }
  function redo() {
    if (!future.length) return
    const next = future[0]
    setFuture(history => history.slice(1)); setPast(history => [...history, cloneGrid(board)]); updateBoard(cloneGrid(next))
  }
  function enterNumber(value: number) {
    if (!selected || puzzle.puzzle[selected[0]][selected[1]]) return
    const [row, col] = selected
    const key = `${row}-${col}`
    if (notesMode && value) {
      setNotes(n => ({ ...n, [key]: n[key]?.includes(value) ? n[key].filter(v => v !== value) : [...(n[key] || []), value] }))
      return
    }
    const next = cloneGrid(board); next[row][col] = value; commitBoard(next); setNotes(n => ({ ...n, [key]: [] })); setHint(null); setHintStage(0)
    if (next.every((line, r) => line.every((v, c) => v === puzzle.solution[r][c]))) {
      setSave(s => ({ ...s, solved: Array.from(new Set([...s.solved, puzzle.id])) }))
      if (!save.solved.includes(puzzle.id)) setShowCelebration(true)
    }
  }
  function choosePuzzle(p: Puzzle) {
    if (locked(p)) return
    setDifficulty(p.difficulty); setSave(s => ({ ...s, activeDifficulty: p.difficulty, activeId: p.id })); setActiveId(p.id)
    setSelected(null); setMobilePickerOpen(false); setHint(null); setHintStage(0); setNotes({}); setPast([]); setFuture([])
  }
  function chooseDifficulty(id: Difficulty) {
    if (!groupIsUnlocked(save, id)) return
    const first = allPuzzles.find(p => p.difficulty === id && !locked(p)) || allPuzzles.find(p => p.difficulty === id)!
    setDifficulty(id); setSave(s => ({ ...s, activeDifficulty: id, activeId: first.id })); setActiveId(first.id); setSelected(null); setMobilePickerOpen(false); setHint(null); setHintStage(0); setNotes({}); setPast([]); setFuture([])
  }
  function selectCell(row: number, col: number) {
    setSelected([row, col])
    setMobilePickerOpen(!puzzle.puzzle[row][col])
  }
  function advancePuzzle() {
    const next = allPuzzles.find(item => item.id === puzzle.id + 1)
    if (next && !locked(next)) choosePuzzle(next)
  }
  function askHint() {
    if (hintStage === 1) { setHintStage(2); return }
    if (hintStage === 2 && hint) {
      const updated = cloneGrid(board); updated[hint.row][hint.col] = hint.value; commitBoard(updated)
      if (updated.every((line, r) => line.every((v, c) => v === puzzle.solution[r][c]))) {
        setSave(s => ({ ...s, solved: Array.from(new Set([...s.solved, puzzle.id])) }))
        if (!save.solved.includes(puzzle.id)) setShowCelebration(true)
      }
      setHintStage(3); return
    }
    if (hintsRemaining === 0) return
    const next = nextHint(board, puzzle.solution)
    if (!next) return
    setSave(s => ({ ...s, hintsUsed: { ...s.hintsUsed, [puzzle.id]: (s.hintsUsed[puzzle.id] || 0) + 1 } }))
    setHint(next); setSelected([next.row, next.col]); setHintStage(1)
  }
  const activeGroup = groups.find(g => g.id === difficulty)!
  const related = selected ? board[selected[0]][selected[1]] : 0

  return <div className={`page-shell theme-${save.theme} ${save.cartoonBackground ? 'cartoon-bg' : ''}`}>
    <header className="topbar"><a className="brand" href="#"><span className="brand-mark">9</span><span>慢慢来<span className="brand-sub">数独练习</span></span></a><div className="top-note"><span className="sparkle">✳</span> 给自己一点安静的时间</div><div className="appearance-controls"><button className="setting-button" onClick={() => setSave(s => ({ ...s, theme: s.theme === 'light' ? 'dark' : 'light' }))}>{save.theme === 'light' ? '☾ 暗色' : '☀ 亮色'}</button><button className={`setting-button ${save.cartoonBackground ? 'setting-on' : ''}`} onClick={() => setSave(s => ({ ...s, cartoonBackground: !s.cartoonBackground }))}>🎨 卡通背景 {save.cartoonBackground ? '开' : '关'}</button></div></header>
    <main>
      <section className="intro"><p className="eyebrow">SUDOKU · DAILY PRACTICE</p><h1>一格一格，慢慢来。</h1><p className="intro-copy">不赶时间，找到属于你的下一步。</p></section>
      <section className="difficulty-row" aria-label="选择难度">{groups.map((g, i) => { const isLocked = !groupIsUnlocked(save, g.id); const previousCompleted = i > 0 ? allPuzzles.filter(p => p.difficulty === groups[i - 1].id && save.solved.includes(p.id)).length : 0; return <button key={g.id} disabled={isLocked} title={isLocked ? `完成${groups[i - 1].name}全部 25 关后解锁` : ''} className={`difficulty-card ${difficulty === g.id ? 'selected' : ''} ${isLocked ? 'difficulty-locked' : ''}`} onClick={() => chooseDifficulty(g.id)}><span className={`difficulty-number tone-${i}`}>{isLocked ? '🔒' : `0${i + 1}`}</span><span className="difficulty-info"><b>{g.name}</b><small>{isLocked ? `完成${groups[i - 1].name} ${previousCompleted}/25 后解锁` : g.subtitle}</small></span><span className="difficulty-count">{g.id === difficulty ? `${solvedInGroup}/25` : '25 关'}</span></button> })}</section>
      <section className="game-layout">
        <div className="play-area">
          <div className="game-heading"><div><div className="level-label">{activeGroup.name}练习 <span>·</span> 第 {groupPuzzles.findIndex(p => p.id === puzzle.id) + 1} 关</div><h2>把注意力放在这一格</h2></div><div className="game-actions"><span className="timer-chip" aria-label={`本局用时 ${formatTime(elapsed)}`}>◷ 本局 {formatTime(elapsed)}</span><button className="text-button" onClick={advancePuzzle}>下一关 <span>→</span></button></div></div>
          <div className="sudoku-board" role="grid" aria-label="数独棋盘">{board.map((row, r) => row.map((value, c) => {
            const given = puzzle.puzzle[r][c] !== 0
            const isSelected = selected?.[0] === r && selected?.[1] === c
            const sameUnit = !!selected && (selected[0] === r || selected[1] === c || (Math.floor(selected[0] / 3) === Math.floor(r / 3) && Math.floor(selected[1] / 3) === Math.floor(c / 3)))
            const conflict = hasConflict(board, r, c)
            const isHint = hint?.row === r && hint?.col === c
            const noteValues = notes[`${r}-${c}`] || []
            return <button key={`${r}-${c}`} role="gridcell" aria-label={`${r + 1}行${c + 1}列${value || '空'}${conflict ? '，数字重复' : ''}`} onClick={() => selectCell(r, c)} className={`cell ${given ? 'given' : ''} ${isSelected ? 'cell-selected' : ''} ${sameUnit && !isSelected ? 'peer' : ''} ${value && related === value ? 'same-number' : ''} ${conflict ? 'conflict' : ''} ${isHint ? 'hint-cell' : ''} ${c === 2 || c === 5 ? 'box-right' : ''} ${r === 2 || r === 5 ? 'box-bottom' : ''}`}>
              {value || (noteValues.length > 0 && <span className="notes-grid">{Array.from({length:9},(_,i)=><i key={i}>{noteValues.includes(i+1)?i+1:''}</i>)}</span>)}
            </button>
          }))}</div>
          <div className="board-footer"><span><i className="legend-dot"></i> 原始数字</span><span>方向键移动 · 1–9 填数 · ⌫ 擦除</span></div>
        </div>
        <aside className="side-panel">
          <div className="progress-card"><div className="progress-head"><span>本档进度</span><b>{solvedInGroup}<small> / 25</small></b></div><div className="progress-track"><span style={{width:`${solvedInGroup * 4}%`}} /></div><div className="progress-foot"><span>{activeGroup.name}</span><span>稳稳地来</span></div></div>
          <div className="number-card"><div className="section-title"><div><h3>填入数字</h3><p>先选一个格子，再选数字</p></div><button className={`note-toggle ${notesMode ? 'on' : ''}`} onClick={() => setNotesMode(v => !v)}>✎ 笔记</button></div><div className="number-pad">{Array.from({length:9},(_,i)=><button key={i} onClick={() => enterNumber(i+1)} className={selected && board.flat().filter(v => v === i+1).length === 9 ? 'number-done' : ''}>{i+1}</button>)}</div><div className="utility-row"><button disabled={!past.length} onClick={undo}>↶ <span>撤销</span></button><button disabled={!future.length} onClick={redo}>↷ <span>重做</span></button><button onClick={() => enterNumber(0)}>⌫ <span>擦除</span></button></div></div>
          <div className="hint-card"><div className="hint-heading"><span className="hint-icon">✳</span><div><h3>需要一点提示？</h3><p>本关剩余 {hintsRemaining}/{hintLimit} 次 · 分步展开不额外扣次</p></div></div>{hint && <div className="hint-message"><b>{hintStage === 1 ? `看看第 ${hint.row+1} 行、第 ${hint.col+1} 列` : hintStage === 2 ? '为什么是这里？' : '已帮你填好这一步'}</b><p>{hintStage >= 2 ? hint.reason : '先观察高亮格所在的行、列和宫。'}</p></div>}<button className="hint-button" disabled={(hintStage === 0 || hintStage === 3) && hintsRemaining === 0} onClick={askHint}>{hintStage === 1 ? '解释一下' : hintStage === 2 ? '填入这一步' : hintsRemaining ? `给我一个提示（${hintsRemaining} 次）` : '本关提示已用完'} <span>→</span></button></div>
          <div className="quiet-note"><span>☼</span> 行、列或宫内出现重复数字时会自动标红。</div>
        </aside>
      </section>
      {mobilePickerOpen && selectedCell && <div className="mobile-picker-backdrop" onClick={() => setMobilePickerOpen(false)}><section className="mobile-picker" role="dialog" aria-modal="true" aria-label="选择一个数字" onClick={event => event.stopPropagation()}><div className="picker-handle" /><div className="picker-heading"><div><b>第 {selectedCell.row + 1} 行 · 第 {selectedCell.col + 1} 列</b><small>{notesMode ? '选一个数字，手动记入候选笔记' : '选你认为正确的数字；这里不会自动筛选答案'}</small></div><button className="picker-close" onClick={() => setMobilePickerOpen(false)} aria-label="关闭数字键盘">×</button></div><div className="picker-numbers">{Array.from({ length: 9 }, (_, index) => index + 1).map(number => <button key={number} className={board[selectedCell.row][selectedCell.col] === number ? 'picker-number-current' : ''} onClick={() => { enterNumber(number); setMobilePickerOpen(false) }}>{number}</button>)}</div><div className="picker-footer">{board[selectedCell.row][selectedCell.col] > 0 && !puzzle.puzzle[selectedCell.row][selectedCell.col] && <button onClick={() => { enterNumber(0); setMobilePickerOpen(false) }}>⌫ 擦除此格</button>}<button onClick={() => { setNotesMode(mode => !mode) }}>{notesMode ? '✓ 笔记模式' : '✎ 切换笔记模式'}</button></div></section></div>}
      {showCelebration && <div className="celebration-backdrop" role="presentation" onClick={() => setShowCelebration(false)}><div className="confetti-rain" aria-hidden="true">{Array.from({ length: 42 }, (_, index) => <i key={index} className={`confetti-piece shape-${index % 3}`} style={{ left: `${(index * 43) % 100}%`, animationDelay: `${(index % 9) * 0.13}s`, backgroundColor: ['#f2bd65', '#78b79a', '#ed8e87', '#8b9fe2', '#e5d274'][index % 5], transform: `rotate(${index * 37 % 360}deg)` }} />)}</div><section className="celebration-card" role="dialog" aria-modal="true" aria-labelledby="celebration-title" onClick={event => event.stopPropagation()}><button className="celebration-close" onClick={() => setShowCelebration(false)} aria-label="关闭庆祝界面">×</button><div className="celebration-medal">✦</div><p className="eyebrow">PUZZLE COMPLETE</p><h2 id="celebration-title">太棒了，通关！</h2><p className="celebration-copy">每一步都是你自己推理出来的。继续保持这个节奏。</p><div className="celebration-stats"><div><small>本局用时</small><b>{formatTime(elapsed)}</b></div><div><small>提示使用</small><b>{hintsUsed}/{hintLimit} 次</b></div></div><button className="celebration-button" onClick={() => { setShowCelebration(false); advancePuzzle() }}>{allPuzzles.some(item => item.id === puzzle.id + 1 && !locked(item)) ? '下一关，继续挑战' : '回到棋盘'} <span>→</span></button></section></div>}
      <section className="level-section"><div className="section-title level-title"><div><p className="eyebrow">YOUR JOURNEY</p><h2>选择一关继续</h2></div><span>已完成 {save.solved.length} / 100</span></div><div className="level-list">{groupPuzzles.map((p, i) => <button key={p.id} disabled={locked(p)} onClick={() => choosePuzzle(p)} className={`level-chip ${p.id === puzzle.id ? 'current' : ''} ${save.solved.includes(p.id) ? 'done' : ''}`} aria-label={`${activeGroup.name}第${i+1}关${locked(p) ? '未解锁' : ''}`}>{locked(p) ? '🔒' : save.solved.includes(p.id) ? '✓' : String(i+1).padStart(2,'0')}</button>)}</div>{!allPuzzles.every(p => save.solved.includes(p.id)) && <p className="unlock-note">完成本档全部 25 关后解锁下一档。</p>}</section>
    </main><footer><span>慢慢来 · 数独练习</span><span>你的进度只保存在这台设备上</span></footer>
  </div>
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
