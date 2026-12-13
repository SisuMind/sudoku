export type Grid = number[][]
export type Cell = { row: number; col: number; value: number; reason: string; kind: 'naked' | 'hidden' | 'solution' }

export function candidates(grid: Grid, row: number, col: number): number[] {
  if (grid[row][col]) return []
  const used = new Set<number>()
  for (let i = 0; i < 9; i++) {
    used.add(grid[row][i]); used.add(grid[i][col])
    used.add(grid[Math.floor(row / 3) * 3 + Math.floor(i / 3)][Math.floor(col / 3) * 3 + i % 3])
  }
  return Array.from({ length: 9 }, (_, i) => i + 1).filter(n => !used.has(n))
}

export function nextHint(grid: Grid, solution: Grid): Cell | null {
  for (let row = 0; row < 9; row++) for (let col = 0; col < 9; col++) {
    const options = candidates(grid, row, col)
    if (options.length === 1) return { row, col, value: options[0], kind: 'naked', reason: `第 ${row + 1} 行、第 ${col + 1} 列的宫格中，只有 ${options[0]} 可以填在这里。` }
  }
  for (const unit of [
    ...Array.from({ length: 9 }, (_, row) => Array.from({ length: 9 }, (_, col) => ({ row, col }))),
    ...Array.from({ length: 9 }, (_, col) => Array.from({ length: 9 }, (_, row) => ({ row, col }))),
    ...Array.from({ length: 9 }, (_, box) => Array.from({ length: 9 }, (_, i) => ({ row: Math.floor(box / 3) * 3 + Math.floor(i / 3), col: box % 3 * 3 + i % 3 }))),
  ]) {
    for (let n = 1; n <= 9; n++) {
      const spots = unit.filter(({ row, col }) => grid[row][col] === 0 && candidates(grid, row, col).includes(n))
      if (spots.length === 1) {
        const { row, col } = spots[0]
        return { row, col, value: n, kind: 'hidden', reason: `在这个行、列或宫里，数字 ${n} 只剩这一个位置。` }
      }
    }
  }
  for (let row = 0; row < 9; row++) for (let col = 0; col < 9; col++) {
    if (!grid[row][col]) return { row, col, value: solution[row][col], kind: 'solution', reason: '这里需要结合多个候选数继续推理。先看同一行、列和宫之间的候选数交叉。' }
  }
  return null
}

export function hasConflict(grid: Grid, row: number, col: number): boolean {
  const value = grid[row][col]
  if (!value) return false
  for (let i = 0; i < 9; i++) {
    if (i !== col && grid[row][i] === value) return true
    if (i !== row && grid[i][col] === value) return true
  }
  const br = Math.floor(row / 3) * 3, bc = Math.floor(col / 3) * 3
  for (let r = br; r < br + 3; r++) for (let c = bc; c < bc + 3; c++) if ((r !== row || c !== col) && grid[r][c] === value) return true
  return false
}
