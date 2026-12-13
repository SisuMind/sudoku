"""Generate 100 distinct, uniquely solvable Sudoku boards for the bundled game."""
import json
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RNG = random.Random(20261213)
LEVELS = [("beginner", 25, 48), ("easy", 25, 42), ("medium", 25, 36), ("hard", 25, 31)]


def solved_grid(seed):
    rng = random.Random(seed)
    bands = list(range(3)); rng.shuffle(bands)
    # Shuffle rows within each band and columns within each stack.
    rows = [b * 3 + r for b in bands for r in (lambda a: (rng.shuffle(a), a)[1])(list(range(3)))]
    stacks = list(range(3)); rng.shuffle(stacks)
    cols = [s * 3 + c for s in stacks for c in (lambda a: (rng.shuffle(a), a)[1])(list(range(3)))]
    digits = list(range(1, 10)); rng.shuffle(digits)
    return [[digits[(rows[r] * 3 + rows[r] // 3 + cols[c]) % 9] for c in range(9)] for r in range(9)]


def count_solutions(board, limit=2):
    grid = [row[:] for row in board]
    count = 0
    def visit():
        nonlocal count
        if count >= limit: return
        best = None; options = None
        for r in range(9):
            for c in range(9):
                if grid[r][c] == 0:
                    used = set(grid[r]) | {grid[i][c] for i in range(9)}
                    used |= {grid[i][j] for i in range(r//3*3, r//3*3+3) for j in range(c//3*3, c//3*3+3)}
                    opts = [n for n in range(1, 10) if n not in used]
                    if not opts: return
                    if options is None or len(opts) < len(options): best, options = (r,c), opts
                    if len(options) == 1: break
            if options is not None and len(options) == 1: break
        if best is None:
            count += 1; return
        r,c = best
        for n in options:
            grid[r][c] = n; visit(); grid[r][c] = 0
    visit()
    return count

puzzles=[]
for difficulty, amount, clues in LEVELS:
    for _ in range(amount):
        seed = len(puzzles) + 1
        solution = solved_grid(seed)
        puzzle = [row[:] for row in solution]
        cells = [(r,c) for r in range(9) for c in range(9)]
        RNG.shuffle(cells)
        removed=0
        for r,c in cells:
            if 81-removed <= clues: break
            old=puzzle[r][c]; puzzle[r][c]=0
            if count_solutions(puzzle) == 1: removed += 1
            else: puzzle[r][c]=old
        puzzles.append({"id": seed, "difficulty": difficulty, "puzzle": puzzle, "solution": solution})
(ROOT / "src" / "puzzles.json").write_text(json.dumps(puzzles, separators=(",", ":")), encoding="utf-8")
print(f"Wrote {len(puzzles)} puzzles; clues {min(sum(v != 0 for row in p['puzzle'] for v in row) for p in puzzles)}-{max(sum(v != 0 for row in p['puzzle'] for v in row) for p in puzzles)}")
