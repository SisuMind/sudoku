import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import puzzles from './puzzles.json'
import { candidates, hasConflict, nextHint, type Grid } from './sudoku'
import './style.css'

type Difficulty = 'beginner' | 'easy' | 'medium' | 'hard'
type Puzzle = { id: number; difficulty: Difficulty; puzzle: Grid; solution: Grid }
type SaveData = { solved: number[]; boards: Record<number, Grid>; activeDifficulty: Difficulty; activeId: number }
const allPuzzles = puzzles as Puzzle[]
const groups: { id: Difficulty; name: string; subtitle: string }[] = [
  { id: 'beginner', name: '入门', subtitle: '先熟悉规则' }, { id: 'easy', name: '简单', subtitle: '找到确定的数字' },
  { id: 'medium', name: '中等', subtitle: '练习候选推理' }, { id: 'hard', name: '困难', subtitle: '耐心拆解局面' },
]
const defaultSave: SaveData = { solved: [], boards: {}, activeDifficulty: 'beginner', activeId: 1 }
function readSave(): SaveData {
  try { return { ...defaultSave, ...JSON.parse(localStorage.getItem('sudoku.progress.v1') || '{}') } }
  catch { return defaultSave }
}
function cloneGrid(grid: Grid): Grid { return grid.map(row => [...row]) }
function App() {
  const [save, setSave] = useState<SaveData>(readSave)
  const [difficulty, setDifficulty] = useState<Difficulty>(save.activeDifficulty)
  const [activeId, setActiveId] = useState(save.activeId)
  const [selected, setSelected] = useState<[number, number] | null>(null)
  const [notesMode, setNotesMode] = useState(false)
  const [showErrors, setShowErrors] = useState(false)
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
  const locked = (p: Puzzle) => p.difficulty !== 'beginner' && !save.solved.includes(p.id) && !save.solved.includes(p.id - 1) && p.id !== 26 && p.id !== 51 && p.id !== 76

  useEffect(() => { localStorage.setItem('sudoku.progress.v1', JSON.stringify({ ...save, activeDifficulty: difficulty, activeId })) }, [save, difficulty, activeId])
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo(); else undo()
        return
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'y') { event.preventDefault(); redo(); return }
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
    if (notesMode && value) {
      const key = `${row}-${col}`
      setNotes(n => ({ ...n, [key]: n[key]?.includes(value) ? n[key].filter(v => v !== value) : [...(n[key] || []), value] }))
      return
    }
    const next = cloneGrid(board); next[row][col] = value; commitBoard(next); setHint(null); setHintStage(0)
    if (next.every((line, r) => line.every((v, c) => v === puzzle.solution[r][c]))) setSave(s => ({ ...s, solved: Array.from(new Set([...s.solved, puzzle.id])) }))
  }
  function choosePuzzle(p: Puzzle) {
    if (locked(p)) return
    setDifficulty(p.difficulty); setSave(s => ({ ...s, activeDifficulty: p.difficulty, activeId: p.id })); setActiveId(p.id)
    setSelected(null); setHint(null); setHintStage(0); setNotes({}); setPast([]); setFuture([])
  }
  function chooseDifficulty(id: Difficulty) {
    const first = allPuzzles.find(p => p.difficulty === id && !locked(p)) || allPuzzles.find(p => p.difficulty === id)!
    setDifficulty(id); setSave(s => ({ ...s, activeDifficulty: id, activeId: first.id })); setActiveId(first.id); setSelected(null); setHint(null); setHintStage(0); setNotes({}); setPast([]); setFuture([])
  }
  function askHint() {
    if (hintStage === 1) { setHintStage(2); return }
    if (hintStage === 2 && hint) {
      const updated = cloneGrid(board); updated[hint.row][hint.col] = hint.value; commitBoard(updated)
      if (updated.every((line, r) => line.every((v, c) => v === puzzle.solution[r][c]))) setSave(s => ({ ...s, solved: Array.from(new Set([...s.solved, puzzle.id])) }))
      setHintStage(3); return
    }
    const next = nextHint(board, puzzle.solution)
    if (!next) return
    setHint(next); setSelected([next.row, next.col]); setHintStage(1)
  }
  const activeGroup = groups.find(g => g.id === difficulty)!
  const related = selected ? board[selected[0]][selected[1]] : 0

  return <div className="page-shell">
    <header className="topbar"><a className="brand" href="#"><span className="brand-mark">9</span><span>慢慢来<span className="brand-sub">数独练习</span></span></a><div className="top-note"><span className="sparkle">✳</span> 给自己一点安静的时间</div><button className="icon-button" title="开启或关闭错误标记" onClick={() => setShowErrors(v => !v)} aria-label="切换错误标记">{showErrors ? '◉' : '◎'}</button></header>
    <main>
      <section className="intro"><p className="eyebrow">SUDOKU · DAILY PRACTICE</p><h1>一格一格，慢慢来。</h1><p className="intro-copy">不赶时间，找到属于你的下一步。</p></section>
      <section className="difficulty-row" aria-label="选择难度">{groups.map((g, i) => <button key={g.id} className={`difficulty-card ${difficulty === g.id ? 'selected' : ''}`} onClick={() => chooseDifficulty(g.id)}><span className={`difficulty-number tone-${i}`}>0{i + 1}</span><span className="difficulty-info"><b>{g.name}</b><small>{g.subtitle}</small></span><span className="difficulty-count">{g.id === difficulty ? `${solvedInGroup}/25` : '25 关'}</span></button>)}</section>
      <section className="game-layout">
        <div className="play-area">
          <div className="game-heading"><div><div className="level-label">{activeGroup.name}练习 <span>·</span> 第 {groupPuzzles.findIndex(p => p.id === puzzle.id) + 1} 关</div><h2>把注意力放在这一格</h2></div><button className="text-button" onClick={() => { const next = groupPuzzles.find(p => p.id === puzzle.id + 1 && !locked(p)); if (next) choosePuzzle(next) }}>下一关 <span>→</span></button></div>
          <div className="sudoku-board" role="grid" aria-label="数独棋盘">{board.map((row, r) => row.map((value, c) => {
            const given = puzzle.puzzle[r][c] !== 0
            const isSelected = selected?.[0] === r && selected?.[1] === c
            const sameUnit = !!selected && (selected[0] === r || selected[1] === c || (Math.floor(selected[0] / 3) === Math.floor(r / 3) && Math.floor(selected[1] / 3) === Math.floor(c / 3)))
            const conflict = showErrors && !given && hasConflict(board, r, c)
            const isHint = hint?.row === r && hint?.col === c
            const noteValues = notes[`${r}-${c}`] || (notesMode && !value ? candidates(board, r, c) : [])
            return <button key={`${r}-${c}`} role="gridcell" aria-label={`${r + 1}行${c + 1}列${value || '空'}`} onClick={() => setSelected([r, c])} className={`cell ${given ? 'given' : ''} ${isSelected ? 'cell-selected' : ''} ${sameUnit && !isSelected ? 'peer' : ''} ${value && related === value ? 'same-number' : ''} ${conflict ? 'conflict' : ''} ${isHint ? 'hint-cell' : ''} ${c === 2 || c === 5 ? 'box-right' : ''} ${r === 2 || r === 5 ? 'box-bottom' : ''}`}>
              {value || (noteValues.length > 0 && <span className="notes-grid">{Array.from({length:9},(_,i)=><i key={i}>{noteValues.includes(i+1)?i+1:''}</i>)}</span>)}
            </button>
          }))}</div>
          <div className="board-footer"><span><i className="legend-dot"></i> 原始数字</span><span>方向键移动 · 1–9 填数 · ⌫ 擦除</span></div>
        </div>
        <aside className="side-panel">
          <div className="progress-card"><div className="progress-head"><span>本档进度</span><b>{solvedInGroup}<small> / 25</small></b></div><div className="progress-track"><span style={{width:`${solvedInGroup * 4}%`}} /></div><div className="progress-foot"><span>{activeGroup.name}</span><span>稳稳地来</span></div></div>
          <div className="number-card"><div className="section-title"><div><h3>填入数字</h3><p>先选一个格子，再选数字</p></div><button className={`note-toggle ${notesMode ? 'on' : ''}`} onClick={() => setNotesMode(v => !v)}>✎ 笔记</button></div><div className="number-pad">{Array.from({length:9},(_,i)=><button key={i} onClick={() => enterNumber(i+1)} className={selected && board.flat().filter(v => v === i+1).length === 9 ? 'number-done' : ''}>{i+1}</button>)}</div><div className="utility-row"><button disabled={!past.length} onClick={undo}>↶ <span>撤销</span></button><button disabled={!future.length} onClick={redo}>↷ <span>重做</span></button><button onClick={() => enterNumber(0)}>⌫ <span>擦除</span></button></div></div>
          <div className="hint-card"><div className="hint-heading"><span className="hint-icon">✳</span><div><h3>需要一点提示？</h3><p>提示会一步步带你找到思路</p></div></div>{hint && <div className="hint-message"><b>{hintStage === 1 ? `看看第 ${hint.row+1} 行、第 ${hint.col+1} 列` : hintStage === 2 ? '为什么是这里？' : '已帮你填好这一步'}</b><p>{hintStage >= 2 ? hint.reason : '先观察高亮格所在的行、列和宫。'}</p></div>}<button className="hint-button" onClick={askHint}>{hintStage === 0 || hintStage === 3 ? '给我一个提示' : hintStage === 1 ? '解释一下' : '填入这一步'} <span>→</span></button></div>
          <div className="quiet-note"><span>☼</span> 错误提醒已{showErrors ? '开启' : '关闭'}，按右上角可以切换。</div>
        </aside>
      </section>
      {isComplete && <div className="toast" role="status"><span>✳</span><div><b>这一关完成了！</b><small>做得很好，继续保持自己的节奏。</small></div><button onClick={() => { const next=groupPuzzles.find(p=>p.id===puzzle.id+1); if(next) choosePuzzle(next) }}>继续 →</button></div>}
      <section className="level-section"><div className="section-title level-title"><div><p className="eyebrow">YOUR JOURNEY</p><h2>选择一关继续</h2></div><span>已完成 {save.solved.length} / 100</span></div><div className="level-list">{groupPuzzles.map((p, i) => <button key={p.id} disabled={locked(p)} onClick={() => choosePuzzle(p)} className={`level-chip ${p.id === puzzle.id ? 'current' : ''} ${save.solved.includes(p.id) ? 'done' : ''}`} aria-label={`${activeGroup.name}第${i+1}关${locked(p) ? '未解锁' : ''}`}>{locked(p) ? '·' : save.solved.includes(p.id) ? '✓' : String(i+1).padStart(2,'0')}</button>)}</div></section>
    </main><footer><span>慢慢来 · 数独练习</span><span>你的进度只保存在这台设备上</span></footer>
  </div>
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
