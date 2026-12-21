import { Color } from "../Yuu API/Basic Types/Color";
import { Quaternion } from "../Yuu API/Basic Types/Quaternion";
import { Vector2 } from "../Yuu API/Basic Types/Vector2";
import { Vector3 } from "../Yuu API/Basic Types/Vector3";
import { Entity } from "../Yuu API/Entity/Entity";
import { spawnPrimitive } from "../Yuu API/SpawnPrimitive";
import { UI } from "../Yuu API/UI/UI";


/**
 * A retro arcade cabinet built from primitives.
 *
 * Cabinet space: origin is the center of the floor footprint, +Y is up, +Z is the FRONT (the side the player stands on),
 * +X is the player's right. The whole cabinet is placed with a position and a yaw (rotation around Y).
 * Parts are placed in world space (not parented) because the Menu screen entity cannot be parented,
 * `setPose` re-places every part so the cabinet can still be moved as one piece.
 */

// Set to false to make the cabinet non-collidable (a ghost you can walk through)
const solidBody = true;

// Menu.ts scales its plane by pixels / 1500, so a 1024px menu is this many meters wide
const menuPixels = 1024;
const screenSize = menuPixels / 1500;

const width = 0.92;

const color = {
  body: new Color(0.1, 0.07, 0.18, 1),
  trim: new Color(0.03, 0.03, 0.05, 1),
  deck: new Color(0.22, 0.1, 0.4, 1),
  metal: new Color(0.14, 0.14, 0.17, 1),
  stick: new Color(0.75, 0.75, 0.8, 1),
  cyan: new Color(0.1, 0.9, 1, 1),
  magenta: new Color(1, 0.15, 0.7, 1),
  yellow: new Color(1, 0.85, 0.1, 1),
  red: new Color(1, 0.15, 0.15, 1),
  green: new Color(0.2, 1, 0.3, 1),
  blue: new Color(0.2, 0.4, 1, 1),
  white: new Color(1, 1, 1, 1),
  screenBack: new Color(0.01, 0.01, 0.03, 1),
};


export type Pose = { pos: Vector3, rot: Quaternion };


export class ArcadeCabinet {
  private root: Pose;
  private readonly parts: { entity: Entity, local: Pose }[] = [];
  private marqueeUI: UI | undefined;

  /**
   * @param pos on the floor, where the center of the cabinet footprint will be
   * @param yawRadians rotation around Y. 0 faces the front toward +Z.
   */
  constructor(pos: Vector3, yawRadians: number) {
    this.root = { pos: pos.clone(), rot: rotY(yawRadians) };

    this.build();
  }

  /**
   * World pose for the Menu plane. The screen is tilted back so it faces up toward the player a little.
   */
  getScreenPose(): Pose {
    return compose(this.root, screenFrame);
  }

  /**
   * Moves the cabinet. If an ArcadeMenu is attached, also call `arcadeMenu.setScreenPose(cabinet.getScreenPose()...)`.
   */
  setPose(pos: Vector3, yawRadians: number) {
    this.root = { pos: pos.clone(), rot: rotY(yawRadians) };

    this.parts.forEach((part) => {
      const world = compose(this.root, part.local);

      part.entity.pos = world.pos;
      part.entity.rot = world.rot;
    });
  }

  destroy() {
    this.parts.forEach((part) => {
      part.entity.destroy();
    });

    this.parts.length = 0;

    this.marqueeUI?.delete();
    this.marqueeUI = undefined;
  }


  // ---------------------------------------------------------------------------------------------
  // Spawning. Every primitive goes through box / ball / plane below, if the SpawnPrimitive
  // signatures differ from what I inferred, these three functions are the only place to fix.
  // ---------------------------------------------------------------------------------------------

  private box(local: Pose, size: Vector3, boxColor: Color, options: { solid?: boolean, glow?: number } = {}): Entity {
    const world = compose(this.root, local);
    const isSolid = (options.solid ?? false) && solidBody;

    const entity = spawnPrimitive.cube(world.pos, size, world.rot, boxColor, 1, isSolid, isSolid ? 'Static' : 'Empty', undefined);

    this.finishPart(entity, local, boxColor, options.glow);

    return entity;
  }

  private ball(local: Pose, diameter: number, ballColor: Color, glow: number = 0): Entity {
    const world = compose(this.root, local);

    const entity = spawnPrimitive.sphere(12, 12, world.pos, diameter, world.rot, ballColor, 1, 'None', 'Empty', undefined);

    this.finishPart(entity, local, ballColor, glow);

    return entity;
  }

  private plane(local: Pose, widthMeters: number, heightMeters: number): Entity {
    const world = compose(this.root, local);

    const entity = spawnPrimitive.plane('Front', world.pos, new Vector3(widthMeters, heightMeters, 1), world.rot, Color.white, 1, 'None', 'Empty', undefined);

    this.parts.push({ entity: entity, local: local });

    return entity;
  }

  private finishPart(entity: Entity, local: Pose, partColor: Color, glow: number | undefined) {
    if (glow !== undefined && glow > 0) {
      entity.mesh.material.emissionColor.set(partColor);
      entity.mesh.material.emissionStrength.set(glow);
    }

    this.parts.push({ entity: entity, local: local });
  }


  // ---------------------------------------------------------------------------------------------
  // The model
  // ---------------------------------------------------------------------------------------------

  private build() {
    this.buildBody();
    this.buildControlDeck();
    this.buildScreenAssembly();
    this.buildMarquee();
    this.buildNeon();
  }

  private buildBody() {
    // Plinth and lower cabinet
    this.box(at(0, 0.09, -0.02), new Vector3(width - 0.04, 0.18, 0.86), color.trim, { solid: true });
    this.box(at(0, 0.55, -0.05), new Vector3(width, 0.74, 0.8), color.body, { solid: true });

    // Coin door on the front of the lower cabinet
    this.box(at(0, 0.46, 0.36), new Vector3(0.34, 0.26, 0.02), color.metal);
    this.box(at(-0.07, 0.52, 0.373), new Vector3(0.05, 0.015, 0.01), color.yellow, { glow: 1.5 });
    this.box(at(0.07, 0.52, 0.373), new Vector3(0.05, 0.015, 0.01), color.yellow, { glow: 1.5 });
    this.box(at(0, 0.4, 0.373), new Vector3(0.09, 0.05, 0.01), color.trim);

    // Upper cabinet (the hood the screen is mounted on). Sits exactly on the lower cabinet (y 0.92) and is a few mm
    // narrower, every part uses a slightly different width so no two side faces are ever coplanar (that causes z-fighting).
    this.box(at(0, 1.415, -0.26), new Vector3(width - 0.004, 0.99, 0.38), color.body, { solid: true });
  }

  private buildControlDeck() {
    // Tilted so the surface faces up and toward the player (higher at the back, lower at the front)
    const deck: Pose = { pos: new Vector3(0, 0.955, 0.2), rot: rotX(degToRad(12)) };

    // 2cm wider than the cabinet on each side so it overhangs instead of sharing a side plane with the body
    this.box(deck, new Vector3(width + 0.04, 0.07, 0.74), color.deck, { solid: true });

    // Front lip hanging down from the deck, with a neon edge along the top of the deck front
    this.box(compose(deck, at(0, -0.075, 0.36)), new Vector3(width + 0.04, 0.08, 0.02), color.trim);
    this.box(compose(deck, at(0, 0.037, 0.36)), new Vector3(width, 0.012, 0.012), color.cyan, { glow: 2 });

    // Controls live in deck space between z = 0.05 (just in front of the screen) and z = 0.33 (just behind the front lip)
    // Joystick
    this.box(compose(deck, at(-0.25, 0.038, 0.17)), new Vector3(0.11, 0.008, 0.11), color.trim);
    this.box(compose(deck, at(-0.25, 0.092, 0.17)), new Vector3(0.014, 0.1, 0.014), color.stick);
    this.ball(compose(deck, at(-0.25, 0.16, 0.17)), 0.055, color.red, 0.6);

    // Six action buttons in two rows, half sunk into the deck so they look like domes
    const topRow = [color.red, color.yellow, color.green];
    const bottomRow = [color.blue, color.white, color.magenta];

    topRow.forEach((buttonColor, i) => {
      this.ball(compose(deck, at(0 + (i * 0.1), 0.035, 0.11)), 0.05, buttonColor, 0.8);
    });

    bottomRow.forEach((buttonColor, i) => {
      this.ball(compose(deck, at(0.05 + (i * 0.1), 0.035, 0.23)), 0.05, buttonColor, 0.8);
    });

    // Start buttons
    this.box(compose(deck, at(-0.05, 0.04, 0.31)), new Vector3(0.04, 0.012, 0.025), color.white, { glow: 0.5 });
    this.box(compose(deck, at(0.05, 0.04, 0.31)), new Vector3(0.04, 0.012, 0.025), color.white, { glow: 0.5 });
  }

  private buildScreenAssembly() {
    // The fascia, bezel and screen all live in screenFrame space, where the Menu plane is at z = 0 facing +Z
    const half = screenSize / 2;

    // Mounting slab behind the screen. It is deep (35cm) so its back sits inside the hood and the sides of the
    // tilted fascia are solid, instead of an open wedge. A near black backing makes the see-through menu look like a monitor.
    this.box(compose(screenFrame, at(0, 0, -0.205)), new Vector3(width - 0.008, 0.9, 0.35), color.body);
    this.box(compose(screenFrame, at(0, 0, -0.0175)), new Vector3(screenSize + 0.02, screenSize + 0.02, 0.025), color.screenBack);

    // Black bezel around the screen, standing slightly proud of it
    const bezel = 0.07;

    this.box(compose(screenFrame, at(-(half + (bezel / 2)), 0, 0.01)), new Vector3(bezel, screenSize + (bezel * 2), 0.04), color.trim);
    this.box(compose(screenFrame, at(half + (bezel / 2), 0, 0.01)), new Vector3(bezel, screenSize + (bezel * 2), 0.04), color.trim);
    this.box(compose(screenFrame, at(0, half + (bezel / 2), 0.01)), new Vector3(screenSize, bezel, 0.04), color.trim);
    this.box(compose(screenFrame, at(0, -(half + (bezel / 2)), 0.01)), new Vector3(screenSize, bezel, 0.04), color.trim);

    // Thin neon line around the screen edge. The side pieces run the full height (corners included) and the top / bottom
    // pieces fit exactly between them, so no two neon pieces overlap. They are sunk 0.5mm into the bezel so the
    // inner face is hidden, and stand proud of it.
    const neon = 0.008;
    const neonEdge = half + 0.0045;

    this.box(compose(screenFrame, at(-neonEdge, 0, 0.03)), new Vector3(neon, screenSize + 0.017, 0.012), color.magenta, { glow: 2 });
    this.box(compose(screenFrame, at(neonEdge, 0, 0.03)), new Vector3(neon, screenSize + 0.017, 0.012), color.magenta, { glow: 2 });
    this.box(compose(screenFrame, at(0, neonEdge, 0.03)), new Vector3(screenSize + 0.001, neon, 0.012), color.magenta, { glow: 2 });
    this.box(compose(screenFrame, at(0, -neonEdge, 0.03)), new Vector3(screenSize + 0.001, neon, 0.012), color.magenta, { glow: 2 });
  }

  private buildMarquee() {
    // Light box on top of the hood
    this.box(at(0, 2.01, -0.2), new Vector3(width, 0.2, 0.5), color.trim, { solid: true });
    this.box(at(0, 2.12, -0.2), new Vector3(width + 0.02, 0.02, 0.52), color.magenta, { glow: 2 });

    // The sign face is a small UI so the text can be drawn with the same tools as the menu
    const ui = new UI(1024, 256);
    const element = ui.createElement();

    const topColor = new Color(0.12, 0, 0.2, 1);
    const bottomColor = new Color(0.32, 0, 0.38, 1);

    element.draw.polygon([new Vector2(0, 0), new Vector2(1024, 0), new Vector2(1024, 256), new Vector2(0, 256)], [topColor, topColor, bottomColor, bottomColor]);
    element.draw.polyLine([new Vector2(14, 14), new Vector2(1010, 14), new Vector2(1010, 242), new Vector2(14, 242), new Vector2(14, 14)], [color.cyan], 6);

    // Centered at y = 128, using the same vertical offset the menu uses for centered text
    element.draw.text(new Vector2(0, 128 - (4 + (150 / 2))), 'ARCADE', 'Center', 1024, 150, 1, 6, new Color(1, 0.95, 0.6, 1), color.magenta, 0);

    this.marqueeUI = ui;

    const sign = this.plane(at(0, 2.01, 0.055), width - 0.08, (width - 0.08) / 4);
    sign.mesh.ui.set(ui);
  }

  private buildNeon() {
    // Vertical neon strips on the front edges of the lower cabinet
    this.box(at(-(width / 2) + 0.01, 0.55, 0.352), new Vector3(0.015, 0.72, 0.015), color.cyan, { glow: 2 });
    this.box(at((width / 2) - 0.01, 0.55, 0.352), new Vector3(0.015, 0.72, 0.015), color.cyan, { glow: 2 });

    // Long strips down both sides
    this.box(at(-(width / 2) - 0.001, 1.05, -0.3), new Vector3(0.006, 1.7, 0.03), color.magenta, { glow: 1.5 });
    this.box(at((width / 2) + 0.001, 1.05, -0.3), new Vector3(0.006, 1.7, 0.03), color.magenta, { glow: 1.5 });
  }
}


// The screen center in cabinet space, tilted back 10 degrees (a negative rotation around X leans the top away from the player)
const screenFrame: Pose = { pos: new Vector3(0, 1.42, 0.05), rot: rotX(degToRad(-10)) };


function at(x: number, y: number, z: number): Pose {
  return { pos: new Vector3(x, y, z), rot: Quaternion.one };
}

export function degToRad(degrees: number): number {
  return degrees * (Math.PI / 180);
}

function rotX(radians: number): Quaternion {
  return Quaternion.fromEuler(new Vector3(radians, 0, 0));
}

function rotY(radians: number): Quaternion {
  return Quaternion.fromEuler(new Vector3(0, radians, 0));
}

/**
 * Rotate a vector by a quaternion
 */
export function rotateVector(q: Quaternion, v: Vector3): Vector3 {
  const qv = new Vector3(q.x, q.y, q.z);
  const t = Vector3.cross(qv, v).multiply(2);

  return v.add(t.multiply(q.w)).add(Vector3.cross(qv, t));
}

/**
 * Applies `child` (which is expressed in the parent's space) and returns it in the parent's parent space
 */
export function compose(parent: Pose, child: Pose): Pose {
  return {
    pos: parent.pos.add(rotateVector(parent.rot, child.pos)),
    rot: parent.rot.multiply(child.rot),
  };
}
