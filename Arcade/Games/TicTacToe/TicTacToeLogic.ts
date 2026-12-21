// Pure game logic, no engine calls, so it can be tested outside the engine.

export type Mark = 'X' | 'O' | '';

export const winLines: readonly (readonly number[])[] = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];


export function emptyBoard(): Mark[] {
  return ['', '', '', '', '', '', '', '', ''];
}

export function otherMark(mark: Mark): Mark {
  return mark === 'X' ? 'O' : 'X';
}

export function emptyCells(board: readonly Mark[]): number[] {
  const cells: number[] = [];

  board.forEach((mark, i) => {
    if (mark === '') {
      cells.push(i);
    }
  });

  return cells;
}

export function getWinner(board: readonly Mark[]): { mark: Mark, line: readonly number[] } | undefined {
  for (const line of winLines) {
    const mark = board[line[0]];

    if (mark !== '' && mark === board[line[1]] && mark === board[line[2]]) {
      return { mark: mark, line: line };
    }
  }

  return undefined;
}

export function isDraw(board: readonly Mark[]): boolean {
  return getWinner(board) === undefined && emptyCells(board).length === 0;
}


// Value of a position for the player whose turn it is. A win is worth more the earlier it comes (more empty cells left),
// which only depends on the position, so results can be cached by position.
const cache = new Map<string, number>();

function negamax(board: Mark[], turn: Mark): number {
  // Empty cells need a character of their own, otherwise different positions with the same marks would share a key
  const key = board.map((mark) => (mark === '' ? '-' : mark)).join('') + '|' + turn;
  const cached = cache.get(key);

  if (cached !== undefined) {
    return cached;
  }

  const empties = emptyCells(board);
  let value: number;

  if (getWinner(board)) {
    // The previous player made the winning move
    value = -(10 + empties.length);
  }
  else if (empties.length === 0) {
    value = 0;
  }
  else {
    value = -Infinity;

    for (const cell of empties) {
      board[cell] = turn;
      value = Math.max(value, -negamax(board, otherMark(turn)));
      board[cell] = '';
    }
  }

  cache.set(key, value);

  return value;
}

/**
 * Perfect play: never loses, wins whenever the opponent slips. Picks randomly between equally good moves.
 */
export function chooseHardMove(board: readonly Mark[], aiMark: Mark, random: () => number = Math.random): number {
  const work = [...board];
  const scored = emptyCells(work).map((cell) => {
    work[cell] = aiMark;
    const score = -negamax(work, otherMark(aiMark));
    work[cell] = '';

    return { cell: cell, score: score };
  });

  const best = Math.max(...scored.map((s) => s.score));
  const choices = scored.filter((s) => s.score === best);

  return choices[Math.floor(random() * choices.length)].cell;
}

/**
 * Beatable: always takes a win, blocks only some of the time, otherwise plays randomly
 */
export function chooseEasyMove(board: readonly Mark[], aiMark: Mark, random: () => number = Math.random): number {
  const empties = emptyCells(board);
  const work = [...board];

  const completingMove = (mark: Mark): number | undefined => {
    for (const cell of empties) {
      work[cell] = mark;
      const wins = getWinner(work)?.mark === mark;
      work[cell] = '';

      if (wins) {
        return cell;
      }
    }

    return undefined;
  };

  const win = completingMove(aiMark);

  if (win !== undefined) {
    return win;
  }

  const block = completingMove(otherMark(aiMark));

  if (block !== undefined && random() < 0.35) {
    return block;
  }

  return empties[Math.floor(random() * empties.length)];
}
