import { AtomicObject } from "./Basic Types/AtomicObject";

export const jsonUtils = {
  isStringJson,
  isPlainObject,
  deepMerge,
}


/**
 * Checks if a given string is a plain JSON object
 * @param str to check
 * @returns true if the string can be parsed by JSON.parse
 */
function isStringJson(str: string): boolean {
  try {
    const parsed = JSON.parse(str);

    return isPlainObject(parsed);
  }
  catch {
    return false;
  }
}

/**
 * Determines if a given JSON object is a plain object, eg. not a class, Date, Array, function, or null
 * @param value to check
 * @returns true if it is a plain object
 */
function isPlainObject(value: unknown): boolean {
  if (value === null || value === undefined || typeof value !== "object") {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  return (prototype === Object.prototype || prototype === null);
}

/**
 * WARNING: do not use this if the type includes a class that has not extended AtomicObject
 * Note: when calling it is recommended to specify the type, eg: `deepMerge<Type>`
 * 
 * Creates a new object, spreads defaultObject as the defaults, iterates contents of deepPartialObject and applies defined values.
 * Note: arrays are replaced not merged
 * @param defaultObject to start from
 * @param deepPartialObject to merge into the defaults 
 * @returns merged object.
 */
function deepMerge<T extends object>(defaultObject: T, deepPartialObject: DeepPartial<T>): T {
  const newObject = { ...defaultObject };

  for (const key of Object.keys(deepPartialObject) as (keyof T)[]) {
    const newObjectKeyValue = newObject[key];
    const deepPartialObjectKeyValue = (deepPartialObject as { [K in keyof T]?: DeepPartial<T[K]> })[key];

    if (deepPartialObjectKeyValue !== undefined) {
      if (isPlainObject(newObjectKeyValue) && isPlainObject(deepPartialObjectKeyValue)) {
        newObject[key] = deepMerge(newObjectKeyValue as object, deepPartialObjectKeyValue as DeepPartial<object>) as T[typeof key];
      }
      else {
        newObject[key] = deepPartialObjectKeyValue as T[typeof key];
      }
    }
  }

  return newObject;
}


export type DeepPartial<T> =
  T extends AtomicObject | Function | readonly unknown[] | Date ? T : T extends object ? { [propertyName in keyof T]?: DeepPartial<T[propertyName]> } : T;
;