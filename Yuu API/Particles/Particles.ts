import { Vector3 } from "../Basic Types/Vector3";


// Edit this type definition to have explanations like the d.ts
export type ParticlesProperties = {
  /**
  * The meshNodeID material to use.
  */
  meshNodeID: number,
  /**
   * Adjusts the 3D shape in which the particles emit and exist in. Set to `Point` by default.
   * - Point: Spawns all particles at the emitter's origin.
   * - Sphere: Spawns particles randomly within a spherical volume.
   * - Sphere Surface: Spawns particles randomly on the surface of a sphere.
   * - Box: Spawns particles randomly within a box-shaped volume.
   * - Ring: Spawns particles randomly within a ring-shaped area around the emitter.
   */
  emissionShape: ParticlesEmissionShape,
  emissionShapeProperties: Partial<{
    sphereRadius: number,
    /**
     * Defines the Vector3 extents in which the particles emit from the center point. Set to `(1, 1, 1)` by default.
     */
    boxExtents: Vector3,
    ring: Partial<{
      /**
       * The tilt axis of the emission ring. Set to `0, 0, 0` by default.
       * Note: a "lying flat" ring is `0, 90, 0`
       */
      axis: Vector3,
      /**
       * The height in meters of the emission ring. Set to `1` by default.
       */
      height: number,
      /**
       * The radius of the emission ring. Set to `1` by default.
       */
      radius: number,
      /**
       * The inner radius of the emission ring/cone. Set to `0` by default.
       */
      innerRadius: number,
      /**
       * The angle of the emission ring/cone, ranging from 0-90 degrees.
       * Set to `90 degrees` by default, which results in a ring shape, while `0 degrees` results in a cone.
       */
      coneAngle: number,
    }>,
  }>,

  /**
   * Whether or not a particle effect is actively emitting. Set to `true` by default.
   */
  isEmitting: boolean,
  /**
   * When true, uses the "one-shot" effect, where only the number of particles equal to
   * `amount` will be emitted and then stops, automatically setting `isEmitting` to `false` once completed.
   * Is false by default.
   */
  isOneShot: boolean,
  /**
   * Adjusts the explosive nature of the particles where the more explosive they are, the more they emit at the same time. Range from `0 - 1`. Set to 0 by default.
   */
  explosiveness: number,
  /**
   * Adjusts the particle emission timing randomness in a range from `0 - 1`. Set to 0 by default.
   */
  randomness: number,
  /**
   * Adjusts the total number of particles emitted in a lifetime. Set to 20 by default.
   */
  amount: number,
  /**
   * Adjusts the particle lifetime in seconds before it disappears. Set to 1 by default.
   */
  lifetimeInSeconds: number,
  /**
   * Adjusts the overall animation speed, slowing when below one, and speeding up when higher. Set to 1.0 by default.
   * Note: gravity doesn't override, so at 0.5x, the gravity appears less than the set value,
   * and at 2x particles appear to fall faster than gravity. 
   */
  speedScale: number,
  /**
   * Adjusts the min particle size, a random scale is selected between the min-max range.
   * Set to min: 0.1 and max: 1.0 by default.
   */
  scaleMin: number,
  /**
   * Adjusts the max particle size, a random scale is selected between the min-max range.
   * Set to min: 0.1 and max: 1.0 by default.
   */
  scaleMax: number,
  /**
   * Adjusts the particles initial rotation when emitted. NOTE: Billboarding may override this.
   * Default set to `false` and `(0, 0, 0)` for both min and max.
   */
  initialRotationMin: Vector3,
  /**
   * Adjusts the particles initial rotation when emitted. NOTE: Billboarding may override this.
   * Default set to `false` and `(0, 0, 0)` for both min and max.
   */
  initialRotationMax: Vector3,

  /**
   * Adjusts the min initial velocity range of the particles. Set to min: 0.25 and max: 1.0 by default.
   */
  initialVelocityMin: number,
  /**
   * Adjusts the max initial velocity range of the particles. Set to min: 0.25 and max: 1.0 by default.
   */
  initialVelocityMax: number,
  /**
   * Adjusts the min particle spin allowed when emitted.
   * Default set to `false` and `(0, 0, 0)` for both min and max.
   */
  rotationVelocityMin: Vector3,
  /**
   * Adjusts the max particle spin allowed when emitted.
   * Default set to `false` and `(0, 0, 0)` for both min and max.
   */
  rotationVelocityMax: Vector3,

  /**
   * Adjusts the gravity applied to each particle, is set to 0.0 by default.
   * Earth gravity is about `0, -9.81, 0` and can be easily accessed using `Vector3.earthGravity`.
   */
  gravity: Vector3,
  /**
   * Adjusts the direction toward which the particles emit. Default set to up, `0, 1, 0`.
   * Note: This is impacted by `particles.spread` which has a default angle of 180, so by default, direction is ignored and it fires in all directions.
   */
  direction: Vector3,
  /**
   * Adjusts the angle of spread for emitting particles ranging from `0 - 180`. Set to `180` by default.
   * Note: Spread is in all directions at 180. Below that, it goes in the direction specified by `particles.direction`
   */
  spread: number,
  /**
   * Adjusts the min vortex-like force, causing particles to move in a spiral. Defaults set to `0` for both min and max, but can range from -100 - 100.
   */
  tangentialAccelMin: number,
  /**
   * Adjusts the max vortex-like force, causing particles to move in a spiral. Defaults set to `0` for both min and max, but can range from -100 to 100.
   */
  tangentialAccelMax: number,
  /**
   * Adjusts whether or not to enable the turbulence system, which creates a sort of swirling wind effect. Set to `False` by default.
   * NOTE: Enabling this has a high performance cost for the GPU. Use sparingly on only a few particle systems at once.
   */
  turbulence: Partial<{
    /**
     * The turbulence noise strength. Higher values result in a stronger flow pattern. Set to `1` by default.
     */
    noiseStrength: number,
    /**
     * The overall frequency/scale of the turbulence noise pattern. Higher values result in smoother noise with larger features.
     * Set to `9` by default.
     */
    noiseScale: number,
    /**
     * The directional trend for the pattern to move in over time. Set to `(0, 0, 0)` by default.
     */
    noiseSpeed: Vector3,
    /**
     * The randomness of the noise pattern over time. A value of `0` will result in a fixed pattern.
     * Set to `0.2` by default.
     */
    noiseSpeedRandom: number,
  }>,

  /**
  * Adjusts the positional alignment of particles.
  */
  transformAlign: Partial<{
    /**
     * In particle emission: the positional alignment of particles. Useful for billboarding and aligning to velocity.
     * - Disabled: no alignment of particle transform relative to camera or velocity.
     * - Billboard: aligns particle's Z axis to face the camera
     * - AlignToVelocity: aligns each particle's Y axis to the velocity vector. 
     * - BillboardAlignToVelocity: align each particle's Z axis to the camera and Y axis to the velocity vector
     * - LocalBillboard: aligns each particle's Z axis to face the camera while preserving the y axis
     */
    type: ParticlesTransformAlignment,
    /**
     * Adjusts the min angle in degrees of the initial rotation for transform aligned particles.
     * Min and max are set to 0 by default.
     * Note: matching min and max values ensure all particles have the same rotation angle.
     */
    angleMin: number,
    /**
     * Adjusts the max angle in degrees of the initial rotation for transform aligned particles.
     * Min and max are set to 0 by default.
     * Note: matching min and max values ensure all particles have the same rotation angle.
     */
    angleMax: number,
  }>,
}
