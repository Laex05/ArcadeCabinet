
/**
 * This class is used by Yuu API classes to prevent them from being divisible by DeepPartial and DeepMerge
 * Note: when used, `class ClassName extends AtomicObject` the constructor has to call `super()` to access `this.`
 */
export abstract class AtomicObject {
  private readonly atomicObject = true;
}