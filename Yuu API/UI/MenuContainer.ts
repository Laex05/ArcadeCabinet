import { AtomicObject } from "../Basic Types/AtomicObject";
import { Vector2 } from "../Basic Types/Vector2";
import { DeepPartial } from "../JsonUtils";
import { MenuLayer } from "./MenuLayer";
import { MenuStyle } from "./MenuStyle";
import { UIDrawFunction } from "./UI";


export class MenuContainer extends AtomicObject {
  /**
   * How much of the top most layer is occupied, where x is width, and y is height.
   * 
   * Note: Values from 0-2 are treated as percentages from 0% to 200%, greater than 2 are used as pixels.
   */
  scale: Vector2;

  /**
   * Position of the container on the UI
   */
  private _position: Vector2 = Vector2.zero;

  /**
   * Layer needs to be redrawn for any changes to take effect
   */
  text: string | undefined;

  /**
   * Any provided styles override the parent style
   */
  styleOverrides: DeepPartial<MenuStyle>;

  /**
   * Whether or not to draw this container and custom draw functions
   */
  isDrawn: boolean;

  /**
   * Whether or not to draw the container background and border
   */
  isContainerDrawn: boolean;

  customDrawFunctions: UIDrawFunction[] = [];

  private layer: MenuLayer;

  constructor(layer: MenuLayer) {
    super();

    this.scale = Vector2.one;
    this.isDrawn = true;
    this.isContainerDrawn = false;
    this.styleOverrides = {};

    this.layer = layer;
    layer.containers.push(this);
  }

  set position(pos: Vector2) {
    this._position = pos;

    this.positionSubscribers.forEach((callable) => {
      callable(pos);
    });
  }

  get position(): Vector2 {
    return this._position;
  }

  private positionSubscribers: Map<number, ((position: Vector2) => void)> = new Map<number, ((position: Vector2) => void)>();
  private positionSubscribersID: number = 0;;

  /**
   * Subscribe a function to know when position is updated
   * @param callable function to subscribe
   * @returns id to cancel subscription
   */
  subscribeToPositionChange(callable: (position: Vector2) => void): number {
    this.positionSubscribersID++;
    this.positionSubscribers.set(this.positionSubscribersID, callable);

    return this.positionSubscribersID;
  }

  /**
   * Stop receiving updates from a subscription
   * @param id to unsubscribe
   * @returns — true if the id existed and has been deleted, or false if the ID did not exist.
   */
  unsubscribeToPositionChange(id: number) {
    return this.positionSubscribers.delete(id);
  }

  redrawParentLayer() {
    this.layer.redraw();
  }
}