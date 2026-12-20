import { Vector3 } from "../Yuu API/Basic Types/Vector3";
import { registerStart } from "../Yuu API/RegisterStart";
import { ArcadeCabinet, degToRad } from "./ArcadeCabinet";
import { ArcadeMenu } from "./ArcadeMenu";


// Where the arcade cabinet stands. y = 0 is the floor.
// A yaw of 0 faces the front of the cabinet toward +Z. Negative yaw turns it toward -X.
const arcadePos = new Vector3(1.4, 0, -2);
const arcadeYawDegrees = -35;


let cabinet: ArcadeCabinet | undefined;
let arcadeMenu: ArcadeMenu | undefined;


registerStart(start, 25);
function start() {
  cabinet = new ArcadeCabinet(arcadePos, degToRad(arcadeYawDegrees));

  const screen = cabinet.getScreenPose();

  arcadeMenu = new ArcadeMenu(screen.pos, screen.rot);
}


/**
 * Moves the whole arcade (cabinet and screen) to a new spot
 * @param pos on the floor
 * @param yawDegrees rotation around Y
 */
export function placeArcade(pos: Vector3, yawDegrees: number) {
  if (cabinet && arcadeMenu) {
    cabinet.setPose(pos, degToRad(yawDegrees));

    const screen = cabinet.getScreenPose();

    arcadeMenu.setScreenPose(screen.pos, screen.rot);
  }
}
