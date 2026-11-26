export type DictionaryLeaf = string | number | boolean;
export interface Dictionary {
  readonly [key: string]: DictionaryLeaf | Dictionary;
}
const blocked = new Set(['__proto__', 'prototype', 'constructor']);
const maxDepth = 32;
const maxEntries = 100000;
const maxTextUnits = 8000000;
function validKey(key: string): boolean {
  return key.split('.').every((part) => part.trim() !== '' && !blocked.has(part));
}
/** Validates JSON-compatible data and copies it into recursively frozen own-property records. */
export function normalizeDictionary(input: unknown): Dictionary {
  let entries = 0;
  let textUnits = 0;
  const visiting = new Set<object>();
  const copy = (value: unknown, depth: number): Dictionary => {
    if (typeof value !== 'object' || value === null || Array.isArray(value) || depth > maxDepth) {
      throw new Error('Invalid dictionary object.');
    }
    const prototype: unknown = Object.getPrototypeOf(value);
    if (prototype !== null && prototype !== Object.prototype)
      throw new Error('Dictionary requires plain objects.');
    if (visiting.has(value)) throw new Error('Cyclic dictionary.');
    visiting.add(value);
    const output: Record<string, DictionaryLeaf | Dictionary> = {};
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== 'string' || !validKey(key)) throw new Error('Invalid dictionary key.');
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (descriptor === undefined || !descriptor.enumerable || !Object.hasOwn(descriptor, 'value'))
        throw new Error('Invalid dictionary property.');
      const leaf: unknown = descriptor.value;
      entries += 1;
      textUnits += key.length + (typeof leaf === 'string' ? leaf.length : 0);
      if (entries > maxEntries || textUnits > maxTextUnits)
        throw new Error('Dictionary exceeds validation limits.');
      if (
        typeof leaf === 'string' ||
        typeof leaf === 'boolean' ||
        (typeof leaf === 'number' && Number.isFinite(leaf))
      ) {
        output[key] = leaf;
      } else {
        output[key] = copy(leaf, depth + 1);
      }
    }
    visiting.delete(value);
    return Object.freeze(output);
  };
  return copy(input, 0);
}
export function lookupDictionary(dictionary: Dictionary, key: string): DictionaryLeaf | undefined {
  if (!validKey(key)) return undefined;
  if (Object.hasOwn(dictionary, key)) {
    const direct = dictionary[key];
    return typeof direct === 'object' ? undefined : direct;
  }
  let node: DictionaryLeaf | Dictionary | undefined = dictionary;
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || !Object.hasOwn(node, part)) return undefined;
    node = node[part];
  }
  return typeof node === 'object' ? undefined : node;
}
