import { Color } from "../Basic Types/Color"
import { Vector2 } from "../Basic Types/Vector2"
import { MenuStyle, MenuTextStyle } from "./MenuStyle"


export const DefaultMenuStyles = {
  sleek: {
    getLight: getSleekLightStyle,
    getDark: getSleekDarkStyle,
  },
  sheet: {
    getLight: getSheetLightStyle,
    getDark: getSheetDarkStyle,
  },
  silly: {
    getFlexPinkStyle,
    getGalacticPurpleStyle,
    getLaexMidnightBlueStyle,
    getLexyGreenStyle,
    getLexyPowderElectricBlueStyle,
  },
}


const roundness = 96;
const borderWidth = 4;
const spotlightPos = new Vector2(-0.15, -0.5);
const spotlightIntensity = 0.5; // try adjusting alpha too...like the color has no effect at low alphas...
const bgAlpha = 0.15;


function getTextStyle(isLightMode: boolean): MenuTextStyle {
  return {
    color: isLightMode ? Color.white : Color.lightGray,
    alphaMultiplier: 1,
    fontSize: 54,
    // font: 'tbd',
    alignment: 'Center',
    outline: undefined,
    topMargin: undefined,
  }
}

function getSleekLightStyle(): MenuStyle {
  return {
    shape: {
      roundness: roundness,
    },
    border: {
      width: borderWidth,
      color: Color.white,
      alphaMultiplier: 1,
      lightingEffect: undefined,
    },
    background: {
      color: new Color(0.9, 0.9, 0.9, bgAlpha),
      alphaMultiplier: 1,
      lightingEffect: {
        spotlightPos: spotlightPos,
        spotlightIntensity: spotlightIntensity,
      },
    },
    text: getTextStyle(true),
  }
}

function getSleekDarkStyle(): MenuStyle {
  return {
    shape: {
      roundness: roundness,
    },
    border: {
      width: borderWidth,
      color: Color.darkGray,
      alphaMultiplier: 1,
      lightingEffect: undefined,
    },
    background: {
      color: new Color(0.15, 0.15, 0.15, bgAlpha),
      alphaMultiplier: 1,
      lightingEffect: {
        spotlightPos: spotlightPos,
        spotlightIntensity: spotlightIntensity,
      },
    },
    text: getTextStyle(false),
  }
}


const sheetRoundness = 0;

function getSheetLightStyle(): MenuStyle {
  return {
    shape: {
      roundness: sheetRoundness,
    },
    border: {
      width: borderWidth,
      color: Color.white,
      alphaMultiplier: 1,
      lightingEffect: undefined,
    },
    background: {
      color: new Color(0.9, 0.9, 0.9, bgAlpha),
      alphaMultiplier: 1,
      lightingEffect: {
        spotlightPos: spotlightPos,
        spotlightIntensity: spotlightIntensity,
      },
    },
    text: getTextStyle(true),
  }
}

function getSheetDarkStyle(): MenuStyle {
  return {
    shape: {
      roundness: sheetRoundness,
    },
    border: {
      width: borderWidth,
      color: Color.gray,
      alphaMultiplier: 1,
      lightingEffect: undefined,
    },
    background: {
      color: new Color(0.15, 0.15, 0.15, bgAlpha),
      alphaMultiplier: 1,
      lightingEffect: {
        spotlightPos: spotlightPos,
        spotlightIntensity: spotlightIntensity,
      },
    },
    text: getTextStyle(false),
  }
}


function getFlexPinkStyle(): MenuStyle {
  return {
    shape: {
      roundness: roundness,
    },
    border: {
      width: borderWidth,
      color: Color.pink,
      alphaMultiplier: 1,
      lightingEffect: undefined,
    },
    background: {
      color: new Color(0.5, 0.2, 0.35, bgAlpha),
      alphaMultiplier: 1,
      lightingEffect: {
        spotlightPos: spotlightPos,
        spotlightIntensity: spotlightIntensity,
      },
    },
    text: getTextStyle(true),
  }
}

function getGalacticPurpleStyle(): MenuStyle {
  return {
    shape: {
      roundness: roundness,
    },
    border: {
      width: borderWidth,
      color: new Color(0.5, 0.35, 0.85, 1),
      alphaMultiplier: 1,
      lightingEffect: undefined,
    },
    background: {
      color: new Color(0.5, 0.35, 0.85, bgAlpha),
      alphaMultiplier: 1,
      lightingEffect: {
        spotlightPos: spotlightPos,
        spotlightIntensity: spotlightIntensity,
      },
    },
    text: getTextStyle(true),
  }
}

function getLaexMidnightBlueStyle(): MenuStyle {
  return {
    shape: {
      roundness: roundness,
    },
    border: {
      width: borderWidth,
      color: new Color(0, 0.15, 0.35, 1),
      alphaMultiplier: 1,
      lightingEffect: undefined,
    },
    background: {
      color: new Color(0, 0.15, 0.35, bgAlpha),
      alphaMultiplier: 1,
      lightingEffect: {
        spotlightPos: spotlightPos,
        spotlightIntensity: spotlightIntensity,
      },
    },
    text: getTextStyle(true),
  }
}

function getLexyGreenStyle(): MenuStyle {
  return {
    shape: {
      roundness: roundness,
    },
    border: {
      width: borderWidth,
      color: new Color(0.51, 0.84, 0.176, 1),
      alphaMultiplier: 1,
      lightingEffect: undefined,
    },
    background: {
      color: new Color(0.25, 0.42, 0.075, bgAlpha),
      alphaMultiplier: 1,
      lightingEffect: {
        spotlightPos: spotlightPos,
        spotlightIntensity: spotlightIntensity,
      },
    },
    text: getTextStyle(true),
  }
}

function getLexyPowderElectricBlueStyle(): MenuStyle {
  return {
    shape: {
      roundness: roundness,
    },
    border: {
      width: borderWidth,
      color: new Color(0.0, 0.75, 1.0, 1),
      alphaMultiplier: 1,
      lightingEffect: undefined,
    },
    background: {
      color: new Color(0, 0.75, 1, bgAlpha),
      alphaMultiplier: 1,
      lightingEffect: {
        spotlightPos: spotlightPos,
        spotlightIntensity: spotlightIntensity,
      },
    },
    text: getTextStyle(true),
  }
}
