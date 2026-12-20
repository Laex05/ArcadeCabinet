import { Color } from "../Basic Types/Color";
import { Vector2 } from "../Basic Types/Vector2";
import { UIDrawFunction } from "./UI";


export const DrawUtils = {
  singleLineShapes: {
    pointsAlongCircle,
    pointsAlongLine,
  },
  multiLineShapes: {
    pointsOfX,
  },
  drawInstructions: {
    palletIcon,
  },
}


/**
 * Get an array of Vector2 points along a circle
 * Note: 0π and 2π are the top of the circle, π is the bottom of the circle
 * Note: Drawing from lower to higher values draws clockwise
 * @param startPos in pixel coordinates, where the circle will be drawn from
 * @param radius in pixels
 * @param startAngle in pi, where 2π = 360 degrees
 * @param endAngle to be drawn to, also in pi
 * @param segments to split the circle into
 * @returns array of `Vector2` points
 */
function pointsAlongCircle(startPos: Vector2, radius: number, startAngle: number, endAngle: number, segments: number): Vector2[] {
  const points: Vector2[] = [];
  points.push(startPos);

  const piDistanceTraveled = endAngle - startAngle;

  const centerOfCircle = new Vector2(Math.round(startPos.x - (Math.sin(startAngle) * radius)), Math.round(startPos.y + (Math.cos(startAngle) * radius)));

  for (let i = 1; i <= segments; i++) {
    const percentage = i / segments;
    const currentPos = startAngle + (piDistanceTraveled * percentage);

    const x = Math.round(Math.sin(currentPos) * radius);
    const y = Math.round(Math.cos(currentPos) * -radius);

    points.push(centerOfCircle.add(new Vector2(x, y)));
  }

  return points;
}

/**
 * Get an array of Vector2 points along a line
 * Note: includes start and end position in the array
 * @param startPos in pixel coordinates
 * @param endPos in pixel coordinates
 * @param segments to split the line into
 * @returns array of `Vector2` points
 */
function pointsAlongLine(startPos: Vector2, endPos: Vector2, segments: number): Vector2[] {
  const points: Vector2[] = [];
  points.push(startPos);

  for (let i = 1; i < segments; i++) {
    const percentage = i / segments;
    const currentPos = startPos.lerp(endPos, percentage);

    points.push(currentPos);
  }

  points.push(endPos);

  return points;
}

function pointsOfX(radius: number): Vector2[] {
  return [new Vector2(-radius, radius), new Vector2(radius, -radius), new Vector2(-radius, -radius), new Vector2(radius, radius)];
}


const palletIconOutlineNormalizedPoints = [[-0.066, 0.997], [-0.246, 0.970], [-0.425, 0.907], [-0.602, 0.802], [-0.757, 0.659], [-0.871, 0.500], [-0.946, 0.338], [-0.994, 0.147], [-1.003, -0.057], [-0.976, -0.237], [-0.913, -0.416], [-0.808, -0.593], [-0.665, -0.749], [-0.527, -0.850], [-0.338, -0.940], [-0.156, -0.985], [0.030, -0.994], [0.102, -0.973], [0.159, -0.937], [0.216, -0.871], [0.243, -0.808], [0.246, -0.704], [0.225, -0.638], [0.171, -0.554], [0.186, -0.512], [0.210, -0.497], [0.452, -0.494], [0.560, -0.473], [0.680, -0.425], [0.781, -0.356], [0.892, -0.237], [0.958, -0.117], [0.997, 0.024], [1.000, 0.162], [0.967, 0.338], [0.901, 0.497], [0.793, 0.653], [0.662, 0.775], [0.521, 0.868], [0.422, 0.916], [0.302, 0.958], [0.114, 0.994]];
const palletIconRelativeCirclePos = [new Vector2(0.000, 0.553), new Vector2(-0.399, 0.351), new Vector2(0.399, 0.351), new Vector2(-0.501, -0.051)];

/**
 * Generate draw instructions for a pallet icon
 * @param radius in pixels
 * @param width in pixels
 * @param useRainbow adds rainbow to pallet border using alpha component of style.text.color
 * @returns draw function array
 */
function palletIcon(radius: number, width: number, useRainbow: boolean): UIDrawFunction[] {
  const drawFunctions: UIDrawFunction[] = [];

  drawFunctions.push((pos, element, style) => {
    const finalPoints: Vector2[] = [];

    palletIconOutlineNormalizedPoints.forEach(([xPos, yPos]) => {
      finalPoints.push(new Vector2(xPos * radius, yPos * radius).add(pos));
    });

    finalPoints.push(finalPoints[0].clone());

    const colors: Color[] = [];

    if (useRainbow) {
      const indexLength = finalPoints.length - 1;

      finalPoints.forEach((vec, index) => {
        colors.push(Color.fromHSV(index / indexLength, 1, 1, style.text.color.a));
      });
    }
    else {
      colors.push(style.text.color);
    }

    element.draw.polyLine(finalPoints, colors, width);
  });

  palletIconRelativeCirclePos.forEach((circlePos) => {
    drawFunctions.push((pos, element, style) => {
      const finalPos = circlePos.multiply(radius).add(pos);

      element.draw.circle(finalPos, width, useRainbow ? Color.randomHue(1, 1, style.text.color.a) : style.text.color);
    });
  });

  return drawFunctions;
}