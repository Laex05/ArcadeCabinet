import { Async } from "./Yuu API/Async";
import { Color } from "./Yuu API/Basic Types/Color";
import { Quaternion } from "./Yuu API/Basic Types/Quaternion";
import { Vector2 } from "./Yuu API/Basic Types/Vector2";
import { Vector3 } from "./Yuu API/Basic Types/Vector3";
import { inWorldConsole } from "./Yuu API/Console";
import { RayHit } from "./Yuu API/Raycast";
import { registerStart } from "./Yuu API/RegisterStart";
import { DefaultMenuStyles } from "./Yuu API/UI/DefaultMenuStyles";
import { Menu } from "./Yuu API/UI/Menu";
import { MenuLayer } from "./Yuu API/UI/MenuLayer";


// Arcade API test panel. It appears to the left of the player, facing them.
// Read the panel (or the in-world console) and report back:
//   1. Which glyph rows A - J render correctly (and which show boxes, blanks or question marks)
//   2. The PERFORMANCE block
//   3. What the SWIPE readout says after you drag across the pad (try all four directions)
//   4. Whether the MOVE button can still be clicked after it hops to a new spot
registerStart(start);
function start() {
  inWorldConsole.visible(true, new Vector3(0, 1.5, -1.5));

  console.log('Hello World!');

  buildTestPanel();
}


// Each row is one test. Escapes are used instead of literal characters so the source file encoding can not affect the result.
const glyphRows: { id: string, name: string, text: string }[] = [
  { id: 'A', name: 'ASCII', text: 'ABC abc 123 !?@#' },
  { id: 'B', name: 'Card suits', text: '\u2660 \u2665 \u2666 \u2663' },
  { id: 'C', name: 'Triangles', text: '\u25B2 \u25BC \u25C0 \u25B6' },
  { id: 'D', name: 'Arrows', text: '\u2190 \u2191 \u2192 \u2193' },
  { id: 'E', name: 'Marks', text: '\u2713 \u2715 \u2605 \u25CF \u25CB' },
  { id: 'F', name: 'Symbols', text: '\u2620 \u26A0 \u2699 \u265B' },
  { id: 'G', name: 'Emoji faces', text: '\u{1F600} \u{1F60E} \u{1F916} \u{1F47B}' },
  { id: 'H', name: 'Emoji games', text: '\u{1F3AE} \u{1F579} \u{1F3B2} \u{1F0CF}' },
  { id: 'I', name: 'Emoji objects', text: '\u{1F4A3} \u{1F6A9} \u{1F40D} \u{1F528}' },
  { id: 'J', name: 'Emoji squares', text: '\u{1F7E5} \u{1F7E9} \u{1F7E6} \u{1F7E8}' },
];


let menu: Menu;
let perfTextLayer: MenuLayer;
let swipeReadoutLayer: MenuLayer;


function buildTestPanel() {
  const rotation = Quaternion.fromEuler(new Vector3(0, 40 * (Math.PI / 180), 0));

  menu = new Menu(new Vector3(-1.4, 1.4, -1.6), rotation, 1024, 1024, DefaultMenuStyles.sheet.getDark());

  addText('Title', 'ARCADE API TEST', 0.5, 0.04, 0.9, 0.06, 40, 'Center');

  glyphRows.forEach((row, i) => {
    addText('Glyph', row.id + '  ' + row.name + ':   ' + row.text, 0.5, 0.098 + (i * 0.045), 0.94, 0.045, 30, 'Left');
  });

  // Performance results box
  const perfBox = menu.createLayer('PerfBox', false);
  perfBox.containers[0].position = new Vector2(0.5, 0.66);
  perfBox.containers[0].scale = new Vector2(0.96, 0.29);
  perfBox.containers[0].isContainerDrawn = true;

  perfTextLayer = addText('Perf', 'PERFORMANCE\nRunning...', 0.5, 0.66, 0.92, 0.27, 20, 'Left');

  // Swipe pad, release position comes from the onRelease(lastUV) edit
  const pad = menu.createLayer('SwipePad', false);
  const padContainer = pad.containers[0];
  padContainer.position = new Vector2(0.22, 0.9);
  padContainer.scale = new Vector2(0.38, 0.14);
  padContainer.isContainerDrawn = true;
  padContainer.text = 'SWIPE HERE';
  padContainer.styleOverrides = { text: { fontSize: 30 } };

  swipeReadoutLayer = addText('SwipeReadout', 'SWIPE\nwaiting...', 0.6, 0.9, 0.3, 0.14, 20, 'Left');

  let clickUV: Vector2 | undefined;

  pad.click.isClickable = true;
  pad.click.onClick = (rayHit: RayHit) => {
    clickUV = rayHit.uv;
  };
  pad.click.onRelease = (releaseUV: Vector2) => {
    if (clickUV) {
      const delta = releaseUV.subtract(clickUV);
      let direction = 'TAP';

      if (Math.abs(delta.x) > 0.03 || Math.abs(delta.y) > 0.03) {
        direction = (Math.abs(delta.x) > Math.abs(delta.y)) ? (delta.x > 0 ? 'RIGHT' : 'LEFT') : (delta.y > 0 ? 'DOWN' : 'UP');
      }

      swipeReadoutLayer.containers[0].text = 'SWIPE: ' + direction + '\nstart ' + fmt(clickUV) + '\nend   ' + fmt(releaseUV);
      swipeReadoutLayer.redraw();
    }
  };

  // Move button: hops between three spots using container.position, then you check that clicks still land on it
  const mover = menu.createLayer('Mover', false);
  const moverContainer = mover.containers[0];
  const moverSpots = [0.84, 0.9, 0.96];
  let moverIndex = 0;

  moverContainer.position = new Vector2(0.9, moverSpots[0]);
  moverContainer.scale = new Vector2(0.15, 0.05);
  moverContainer.isContainerDrawn = true;
  moverContainer.text = 'MOVE';
  moverContainer.styleOverrides = { shape: { roundness: 16 }, text: { fontSize: 24 } };

  mover.click.isClickable = true;
  mover.click.onClick = () => {
    moverIndex = (moverIndex + 1) % moverSpots.length;
    moverContainer.position = new Vector2(0.9, moverSpots[moverIndex]);
  };

  menu.drawLayers();

  runBenchmarks();
}


function addText(name: string, text: string, x: number, y: number, w: number, h: number, fontSize: number, alignment: UITextAlignment): MenuLayer {
  const layer = menu.createLayer(name, false);
  const container = layer.containers[0];

  container.position = new Vector2(x, y);
  container.scale = new Vector2(w, h);
  container.text = text;
  container.styleOverrides = { text: { fontSize: fontSize, alignment: alignment } };

  return layer;
}

function fmt(uv: Vector2): string {
  return uv.x.toFixed(3) + ', ' + uv.y.toFixed(3);
}


// ---------------------------------------------------------------------------------------------
// Benchmarks. Date.now() is the only clock used, so very cheap operations are reported as a total for N operations.
// ---------------------------------------------------------------------------------------------

async function runBenchmarks() {
  const lines: string[] = ['PERFORMANCE'];

  const add = (line: string) => {
    lines.push(line);
    perfTextLayer.containers[0].text = lines.join('\n');
    perfTextLayer.redraw();
  };

  try {
    // Give the panel a moment to appear so the numbers are not skewed by startup work
    await Async.wait(1500);

    add(timeOps('redraw: button + text', 40, makeButtonLayer, (layer) => { layer.redraw(); }));
    add(timeOps('redraw: 81 texts (sudoku)', 10, makeTextGridLayer, (layer) => { layer.redraw(); }));
    add(timeOps('container.position x2000', 1, makeButtonLayer, moveBench));
    add(timeOps('tint.set x2000', 1, makeButtonLayer, tintBench));
    add(timeOps('visibility.set x2000', 1, makeButtonLayer, visibilityBench));
    add(layerCountBench());
    add(sudokuBench());

    add(await intervalBench(16, 40));
    add(await intervalBench(100, 10));

    lines.push('(done)');
    perfTextLayer.containers[0].text = lines.join('\n');
    perfTextLayer.redraw();
  }
  catch (error) {
    add('ERROR: ' + String(error));
  }

  console.log(lines.join('\n'));
}

function makeButtonLayer(): MenuLayer {
  const layer = menu.createLayer('BenchButton', false);
  layer.visibility.set(false);

  const container = layer.containers[0];
  container.position = new Vector2(0.5, 0.5);
  container.scale = new Vector2(0.2, 0.1);
  container.isContainerDrawn = true;
  container.text = 'Bench';

  return layer;
}

function makeTextGridLayer(): MenuLayer {
  const layer = menu.createLayer('BenchTexts', false);
  layer.visibility.set(false);

  const container = layer.containers[0];
  container.position = new Vector2(0.5, 0.5);
  container.scale = new Vector2(0.9, 0.9);

  container.customDrawFunctions.push((pos, element, style) => {
    for (let i = 0; i < 81; i++) {
      const x = pos.x - 300 + ((i % 9) * 66);
      const y = pos.y - 300 + (Math.floor(i / 9) * 66);

      element.draw.text(new Vector2(x, y), String((i % 9) + 1), 'Center', 60, 40, 1, 0, style.text.color, undefined, 0);
    }
  });

  return layer;
}

function moveBench(layer: MenuLayer) {
  for (let i = 0; i < 2000; i++) {
    layer.containers[0].position = new Vector2(0.3 + ((i % 100) / 1000), 0.5);
  }
}

function tintBench(layer: MenuLayer) {
  for (let i = 0; i < 2000; i++) {
    layer.tint.set(((i % 2) === 0) ? Color.red : Color.white);
  }
}

function visibilityBench(layer: MenuLayer) {
  for (let i = 0; i < 2000; i++) {
    layer.visibility.set((i % 2) === 0);
  }
}

/**
 * Creates a layer with `setup`, runs `work` on it the given number of times, deletes the layer, returns a result line
 */
function timeOps(label: string, iterations: number, setup: () => MenuLayer, work: (layer: MenuLayer) => void): string {
  const layer = setup();

  const start = Date.now();

  for (let i = 0; i < iterations; i++) {
    work(layer);
  }

  const total = Date.now() - start;

  menu.deleteLayer(layer);

  if (iterations === 1) {
    return label + ': ' + total + ' ms total';
  }

  return label + ': ' + total + ' ms total, ' + (total / iterations).toFixed(2) + ' ms each (x' + iterations + ')';
}

function layerCountBench(): string {
  const layers: MenuLayer[] = [];

  const createStart = Date.now();

  for (let i = 0; i < 100; i++) {
    const layer = menu.createLayer('BenchCell', false);
    layer.visibility.set(false);

    const container = layer.containers[0];
    container.position = new Vector2(0.5, 0.5);
    container.scale = new Vector2(0.05, 0.05);
    container.isContainerDrawn = true;
    container.text = '5';
    layer.redraw();

    layers.push(layer);
  }

  const createMs = Date.now() - createStart;
  const deleteStart = Date.now();

  layers.forEach((layer) => { menu.deleteLayer(layer); });

  return 'create+draw 100 layers: ' + createMs + ' ms, delete: ' + (Date.now() - deleteStart) + ' ms';
}

/**
 * Solves a famously hard sudoku with a bitmask solver. This shows how fast plain JavaScript runs in the VM,
 * which decides whether Sudoku puzzles can be generated at runtime.
 */
function sudokuBench(): string {
  const puzzle = '800000000003600000070090200050007000000045700000100030001000068008500010090000400';
  const grid = puzzle.split('').map((char) => Number(char));

  const rows = new Array<number>(9).fill(0);
  const cols = new Array<number>(9).fill(0);
  const boxes = new Array<number>(9).fill(0);

  const boxOf = (i: number) => (Math.floor(i / 27) * 3) + Math.floor((i % 9) / 3);

  grid.forEach((digit, i) => {
    if (digit !== 0) {
      const bit = 1 << (digit - 1);

      rows[Math.floor(i / 9)] |= bit;
      cols[i % 9] |= bit;
      boxes[boxOf(i)] |= bit;
    }
  });

  let nodes = 0;

  const solve = (): boolean => {
    let bestCell = -1;
    let bestMask = 0;
    let bestCount = 10;

    for (let i = 0; i < 81 && bestCount > 1; i++) {
      if (grid[i] === 0) {
        const mask = ~(rows[Math.floor(i / 9)] | cols[i % 9] | boxes[boxOf(i)]) & 0x1ff;

        let count = 0;
        for (let m = mask; m !== 0; m &= m - 1) {
          count++;
        }

        if (count < bestCount) {
          bestCount = count;
          bestCell = i;
          bestMask = mask;
        }
      }
    }

    if (bestCell === -1) {
      return true;
    }

    nodes++;

    for (let d = 0; d < 9; d++) {
      const bit = 1 << d;

      if ((bestMask & bit) !== 0) {
        grid[bestCell] = d + 1;
        rows[Math.floor(bestCell / 9)] |= bit;
        cols[bestCell % 9] |= bit;
        boxes[boxOf(bestCell)] |= bit;

        if (solve()) {
          return true;
        }

        grid[bestCell] = 0;
        rows[Math.floor(bestCell / 9)] &= ~bit;
        cols[bestCell % 9] &= ~bit;
        boxes[boxOf(bestCell)] &= ~bit;
      }
    }

    return false;
  };

  const start = Date.now();
  const solved = solve();
  const ms = Date.now() - start;

  return 'JS sudoku solve: ' + ms + ' ms, ' + nodes + ' nodes, solved=' + solved;
}

function intervalBench(intervalMs: number, ticks: number): Promise<string> {
  return new Promise((resolve) => {
    const stamps: number[] = [];

    const id: number = Async.setInterval(() => {
      stamps.push(Date.now());

      if (stamps.length > ticks) {
        Async.clearTimer(id);

        const gaps: number[] = [];
        for (let i = 1; i < stamps.length; i++) {
          gaps.push(stamps[i] - stamps[i - 1]);
        }

        const average = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;

        resolve('setInterval(' + intervalMs + '): avg ' + average.toFixed(1) + ', min ' + Math.min(...gaps) + ', max ' + Math.max(...gaps) + ' ms');
      }
    }, intervalMs);
  });
}
