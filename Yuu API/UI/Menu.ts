import { AtomicObject } from "../Basic Types/AtomicObject";
import { Color } from "../Basic Types/Color";
import { Quaternion } from "../Basic Types/Quaternion";
import { Vector2 } from "../Basic Types/Vector2";
import { Vector3 } from "../Basic Types/Vector3";
import { Entity } from "../Entity/Entity";
import { spawnPrimitive } from "../SpawnPrimitive";
import { MenuStyle } from "./MenuStyle";
import { MenuLayer } from "./MenuLayer";
import { UI } from "./UI";
import { RayHit } from "../Raycast";
import { PriorityQueue } from "../Basic Types/PriorityQueue";
import { DrawUtils } from "./DrawUtils";
import { arrayUtils } from "../ArrayUtils";


export class Menu extends AtomicObject {
  readonly ui: UI;
  readonly entity: Entity;
  private style: MenuStyle;

  private readonly allLayers = new Map<string, MenuLayer>();
  private readonly nonPageLayers: MenuLayer[] = [];

  activePage: MenuPage | undefined;

  /**
   * Create a menu
   * @param pos to spawn
   * @param rot to use
   * @param width in pixels
   * @param height in pixels
   */
  constructor(pos: Vector3, rot: Quaternion, width: number, height: number, style: MenuStyle) {
    super();

    this.style = style;

    const scale = new Vector3(width / 1_500, height / 1_500, 1);

    this.entity = spawnPrimitive.plane('Front', pos, scale, rot, Color.white, 1, 'Concave', 'Static', undefined);
    this.entity.rayClick.initialize(true);
    // this.entity.rayClick.setHoverFunction((rayHit) => { this.onRayHover(rayHit); });
    this.entity.rayClick.setClickFunction((rayHit) => { this.onRayClick(rayHit); });
    this.entity.rayClick.setHeldFunction((rayHit) => { this.onRayHeld(rayHit); });
    this.entity.rayClick.setReleaseFunction(() => { this.onRayRelease(); });

    this.ui = new UI(width, height);
    this.entity.mesh.ui.set(this.ui);

    const bgLayer = this.createLayer('Background', false);
    const bgContainer = bgLayer.containers[0];
    bgContainer.isContainerDrawn = true;
    bgContainer.position = new Vector2(0.5, 0.5);
    bgContainer.scale = new Vector2(0.995, 0.99);

    const closeLayer = this.createLayer('Close', false);
    const closeContainer = closeLayer.containers[0];

    closeContainer.position = new Vector2(0.9625, 0.075);
    closeContainer.scale = new Vector2(0.025, 0.05);

    closeLayer.click.isClickable = true;

    closeContainer.customDrawFunctions.push((pos, element, style) => {
      element.draw.multiLine(DrawUtils.multiLineShapes.pointsOfX(24), [style.text.color], 3);
    });

    this.addCloseClickCallback(() => { });

    this.drawLayers();
  }

  private onRayHover(rayHit: RayHit) {

  }

  private clickedLayer: MenuLayer | undefined;
  private lastUV: Vector2 | undefined;
  private isLastUVWithinClickableArea = false;

  private onRayClick(rayHit: RayHit) {
    if (rayHit.uv) {
      this.lastUV = rayHit.uv;
      this.updateClickedLayer(rayHit.uv);

      if (this.clickedLayer) {
        if (this.clickedLayer.click.isClickable) {
          this.clickedLayer.click.onClick(rayHit);
        }
      }
    }
  }

  private onRayHeld(rayHit: RayHit) {
    if (rayHit.uv && this.clickedLayer?.click.isClickable) {
      const overThisLayer = this.getClickedLayer(rayHit.uv);
      this.isLastUVWithinClickableArea = (overThisLayer === this.clickedLayer);

      this.clickedLayer.click.onHeld(rayHit, this.isLastUVWithinClickableArea);
    }
  }

  private onRayRelease() {
    if (this.lastUV && this.clickedLayer?.click.isClickable) {
      this.clickedLayer.click.onRelease(this.lastUV, this.isLastUVWithinClickableArea);
    }
  }

  private updateClickedLayer(uv: Vector2) {
    this.clickedLayer = this.getClickedLayer(uv);
  }

  private getClickedLayer(uv: Vector2): MenuLayer | undefined {
    this.lastUV = uv;

    let layerClicked: MenuLayer | undefined;

    const layersPriorityQueue: PriorityQueue<MenuLayer> = new PriorityQueue<MenuLayer>(false);

    const layers: MenuLayer[] = [...this.nonPageLayers];

    if (this.activePage) {
      layers.push(...this.activePage.layers);
    }

    layers.forEach((layer) => {
      if (layer.click.isClickable && layer.visibility.get()) {
        layersPriorityQueue.insert(layer.zIndex.get(), layer);
      }
    });

    while (layerClicked === undefined && layersPriorityQueue.getLength() > 0) {
      const layer = layersPriorityQueue.removeNext();

      if (layer) {
        const container = layer[1].containers[0];
        if (container) {
          const distanceVec = uv.subtract(container.position);

          if (Math.abs(distanceVec.x) < (container.scale.x / 2) && Math.abs(distanceVec.y) < (container.scale.y / 2)) {
            layerClicked = layer[1];
          }
        }
      }
    }

    return layerClicked;
  }

  /**
   * Add a callback function when the close button is pressed
   * @param callback to call when closing the menu
   */
  addCloseClickCallback(callback: () => void) {
    const closeLayer = this.getLayer('Close');

    if (closeLayer) {
      closeLayer.click.onClick = (rayHit) => {
        this.entity.visible.set(false);
        this.entity.collidable.set(false);

        callback();
      };
    }
  }

  setCloseButtonVisibility(isVisible: boolean) {
    const closeLayer = this.getLayer('Close');

    if (closeLayer) {
      closeLayer.visibility.set(isVisible);
    }
  }

  /**
   * Get a layer based on its name
   * Note: The layers "Background" and "Close" are created automatically when a Menu is created
   * @param name of the layer
   * @returns MenuLayer if layer of that name exists
   */
  getLayer(name: string): MenuLayer | undefined {
    const layer = this.allLayers.get(name);

    return layer;
  }

  /**
   * Create an empty layer.
   * NOTE: ONLY USE THIS FOR CREATING MENUS Without Pages, Or Layers That Are Visible On All Pages.
   * Note: zIndex is automatically set based on the current number of layers (eg. newest on top).
   * Note: base MenuContainer is created at layer.containers[0] and is used as the base container for transform position and scale 
   * @param name to use. If the layer name already exists, a number is iterated and appended to the end.
   * @returns the new MenuLayer
   */
  createLayer(name: string, isLayerOnAPage: boolean): MenuLayer {
    let layerName = name;
    let layer = this.allLayers.get(layerName);

    let i = 0;

    while (layer) {
      i++;

      layerName = name + i.toString();
      layer = this.allLayers.get(layerName);
    }

    const newLayer: MenuLayer = new MenuLayer(this.ui, this.ui.createElement(), layerName, this.style);

    newLayer.zIndex.set(this.allLayers.size);

    this.allLayers.set(layerName, newLayer);

    if (!isLayerOnAPage) {
      this.nonPageLayers.push(newLayer);
    }

    return newLayer;
  }

  deleteLayer(layer: MenuLayer) {
    layer.uiElement.get().delete();

    this.allLayers.delete(layer.name);

    arrayUtils.removeItemFromArray(this.nonPageLayers, layer);

    this.pages.forEach((page) => {
      arrayUtils.removeItemFromArray(page.layers, layer);
    });

    if (this.clickedLayer === layer) {
      this.clickedLayer = undefined;
    }
  }

  /**
   * Updates all layers to the style and then redraws all layers
   * @param style to be used
   */
  updateStyle(style: MenuStyle) {
    this.style = style;

    this.allLayers.forEach((layer) => {
      layer.style.set(style);
    });

    this.drawLayers();

    if (this.activePage) {
      this.activePage.layers.forEach((layer) => {
        layer.redraw();
      });
    }
  }

  /**
   * Clears each non page layer and draws them. To redraw a page, use `MenuPage.redrawThisPage`
   * Note: this is an intense task, for animations, you can redraw a single layer with `layer.redraw()`
  */
  drawLayers() {
    this.nonPageLayers.forEach((layer) => {
      layer.redraw();
    });
  }

  pages: MenuPage[] = [];

  /**
   * Pages allow you to create layers on them, and then switch the page on (which switches all other pages off).
   * Note if you want a layer visible on all pages use `Menu.createLayer`
   */
  createPage(): MenuPage {
    const page = new MenuPage(this);

    this.pages.push(page);

    return page;
  }

  /**
   * Deletes a page and all of its layers. If active, activePage is set to undefined.
   * @param page to delete
   */
  deletePage(page: MenuPage) {
    arrayUtils.removeItemFromArray(this.pages, page);

    if (this.activePage === page) {
      this.activePage = undefined;
    }

    page.layers.forEach((layer) => {
      this.deleteLayer(layer);
    });
  }
}


export class MenuPage extends AtomicObject {
  menu: Menu;
  layers: MenuLayer[] = [];

  constructor(menu: Menu) {
    super();

    this.menu = menu;
  }

  /**
   * Call this function to draw all layers on this page, making it visible and turning off visibility for all other pages
   */
  redrawThisPage() {
    this.layers.forEach((layer) => {
      layer.redraw();
    });

    this.setPageVisibility(true, true);
  }

  /**
   * Updates the visibility for all layers on this page
   * @param isVisible NOTE: if two pages are visible, the clicks only work on the latest page to be set visible
   * @param hideAllOtherPages if true, turns off all other pages visibility
   */
  setPageVisibility(isVisible: boolean, hideAllOtherPages: boolean) {
    this.layers.forEach((layer) => {
      layer.visibility.set(isVisible);
    });

    if (isVisible) {
      this.menu.activePage = this;
    }

    if (hideAllOtherPages) {
      this.turnOffAllOtherPages();
    }
  }

  private turnOffAllOtherPages() {
    this.menu.pages.forEach((page) => {
      if (page !== this) {
        page.setPageVisibility(false, false);
      }
    });
  }

  /**
   * Create an empty layer on this page.
   * Note: zIndex is automatically set based on the current number of layers (eg. newest on top).
   * Note: base MenuContainer is created at layer.containers[0] and is used as the base container for transform position and scale 
   * @param name to use. If the layer name already exists, a number is iterated and appended to the end.
   * @returns the new MenuLayer
   */
  createLayer(name: string): MenuLayer {
    const layer = this.menu.createLayer(name, true);

    this.layers.push(layer);

    return layer;
  }
}