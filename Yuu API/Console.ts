import { Async } from "./Async";
import { Quaternion } from "./Basic Types/Quaternion";
import { Vector2 } from "./Basic Types/Vector2";
import { Vector3 } from "./Basic Types/Vector3";
import { Crypto } from "./Crypto";
import { Files } from "./Files";
import { registerStart } from "./RegisterStart";
import { DefaultMenuStyles } from "./UI/DefaultMenuStyles";
import { Menu } from "./UI/Menu";
import { MenuContainer } from "./UI/MenuContainer";
import { MenuStyle } from "./UI/MenuStyle";


// needs to be changed to set get long term
// need warn/error/info/etc


const orgLog = console.log;
const history: LogEntry[] = [];

let isInitialized = false;
let startedTime = Date.now();
let isMainVM = false;
let consoleLogFileName = Crypto.generateRandomV4UUID();
let logName = 'MainVM';

registerStart(start, 1);
function start() {
  if (!isInitialized) {
    isInitialized = true;

    const vmPath = Godot.files.folder.getVMPath();

    if ('user://worlds/defaultFiles' === vmPath) {
      Files.folder.deleteContents('user://cache', 'console');

      isMainVM = true;

      Async.setInterval(() => { updateText(); /* Could use a hash if this causes lag on large files */ }, 3_000);
    }
    else {
      logName = vmPath.substring(28);
    }

    console.log = customConsoleLog;
  }
}

registerStart(start2, 3);
function start2() {
  // Use user style
  menu = new Menu(new Vector3(0, -10, 0), Quaternion.one, 3_000, 1_500, DefaultMenuStyles.sleek.getLight());

  const consoleLayer = menu.createLayer('Console', false);
  const consoleContainer = consoleLayer.containers[0];
  consoleContainerText = new MenuContainer(consoleLayer);
  consoleLayer.containers.push(consoleContainerText);

  consoleContainer.scale = new Vector2(0.9, 0.95);
  consoleContainerText.scale = new Vector2(0.9, 0.95);
  consoleContainer.position = new Vector2(0.5, 0.5);
  consoleContainerText.position = new Vector2(0.5, 0.5);

  consoleContainer.text = 'Console:';

  consoleContainer.styleOverrides = { text: { fontSize: 62, alignment: 'Left', topMargin: 48 } };
  consoleContainerText.styleOverrides = { text: { fontSize: 40, alignment: 'Left', topMargin: 114 } };

  menu.addCloseClickCallback(() => {
    isVisibleStored = false;
  });

  menu.drawLayers();

  menu.entity.visible.set(false);
  menu.entity.collidable.set(false);
}



function customConsoleLog(...args: any[]) {
  orgLog(...args);

  let stringArgs = '';

  args.forEach((arg) => {
    stringArgs += arg + ' ';
  });

  stringArgs = stringArgs.substring(0, stringArgs.length - 1);

  history.push({ timestamp: Date.now(), args: stringArgs });

  if (history.length > 10_000) {
    history.shift();
  }

  const logJSON: LogJSON = {
    name: logName,
    logs: [...history],
  }

  Files.text.update('user://cache', 'console', consoleLogFileName, 'json', JSON.stringify(logJSON));

  updateText();
}


export const inWorldConsole = {
  visible,
  toggle,
  getHistory,
  updateStyle,
}


type LogEntry = {
  timestamp: number,
  args: string,
}

type LogJSON = {
  name: string,
  logs: LogEntry[],
}


let menu: Menu | undefined;
let consoleContainerText: MenuContainer | undefined;
let isVisibleStored = false;

/**
 * Toggle the console visibility on or off
 * @param isVisible or not
 * @param position to place
 * @param rotation to use
 */
function visible(isVisible: boolean, position: Vector3 = Vector3.up, rotation: Quaternion = Quaternion.one) {
  isVisibleStored = isVisible;

  if (menu) {
    menu.entity.pos = position;
    menu.entity.rot = rotation;

    menu.entity.visible.set(isVisible);
    menu.entity.collidable.set(isVisible);

    if (isVisible) {
      updateText();
    }
  }
}

/**
 * Toggle the console on or off
 * @param position to place
 * @param rotation to use
 * @returns boolean true if turned on
 */
function toggle(position: Vector3 = Vector3.up, rotation: Quaternion = Quaternion.one) {
  visible(!isVisibleStored, position, rotation);

  return isVisibleStored;
}

function updateText() {
  if (consoleContainerText && isVisibleStored) {
    let display = '';

    const displayHistory: LogEntry[] = [];

    if (isMainVM) {
      const cacheConsoleFolderContents = Files.folder.getContents('user://cache', 'console', false);

      cacheConsoleFolderContents.forEach(([directoryPath, fileName, extension]) => {
        if (extension === 'json') {
          const contents = Files.text.get('user://cache', 'console', fileName, extension);

          if (contents) {
            const logJSON: LogJSON = JSON.parse(contents);

            for (let i = Math.max(0, logJSON.logs.length - 20); i < logJSON.logs.length; i++) {
              displayHistory.push({ timestamp: logJSON.logs[i].timestamp, args: logJSON.name + ': ' + logJSON.logs[i].args });
            }
          }
        }
      });

      displayHistory.sort((a, b) => (a.timestamp - b.timestamp));
    }
    else {
      displayHistory.push(...history);
    }

    const historyLength = displayHistory.length;

    for (let i = Math.max(0, historyLength - 20); i < historyLength; i++) {
      const logEntry = displayHistory[i];

      display += "\n" + ((logEntry.timestamp - startedTime) / 1_000) + ":";

      display += ' ' + logEntry.args;
    }

    consoleContainerText.text = display;
    menu?.drawLayers();
  }
}


/**
 * Get the console log history
 * @returns array of JSON objects, with timestamp being since the epoch, and args being a concatenated string with " " between each
 */
function getHistory(): LogEntry[] {
  return [...history];
}


function updateStyle(style: MenuStyle) {
  menu?.updateStyle(style);
}