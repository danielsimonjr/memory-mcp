/**
 * System-managed fields of entities and relations.
 *
 * The server sets these fields. A client must not send them to `create_entities` or
 * `create_relations`. `rejectSystemFields` refuses a request that holds one, and names each field.
 * This module holds the only copy of both lists.
 *
 * @module server/systemFields
 */

/** Entity fields that the server manages. `create_entities` refuses them. */
export const ENTITY_SYSTEM_FIELDS: readonly string[] = [
  'id',
  'version',
  'isLatest',
  'supersededBy',
  'lifecycleStatus',
  'createdAt',
  'lastModified',
  'contentHash',
  'parentEntityName',
  'rootEntityName',
];

/** Relation fields that the server manages. `create_relations` refuses them. */
export const RELATION_SYSTEM_FIELDS: readonly string[] = ['createdAt', 'lastModified'];

/**
 * Throw when an item of a create request holds a system field.
 *
 * @param items - The raw `entities` or `relations` argument of the tool call
 * @param fields - The system fields of the item kind
 * @param tool - The tool name, for the error text
 */
export function rejectSystemFields(items: unknown, fields: readonly string[], tool: string): void {
  if (!Array.isArray(items)) return;
  const refused = new Set<string>();
  for (const item of items) {
    if (item === null || typeof item !== 'object') continue;
    for (const field of fields) {
      if (Object.hasOwn(item, field)) refused.add(field);
    }
  }
  if (refused.size === 0) return;
  throw new Error(
    `${tool} refuses the system fields: ${[...refused].join(', ')}. The server sets these fields. Remove them from the request.`
  );
}
