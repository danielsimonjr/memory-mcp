/**
 * Argument validation for tool handlers.
 *
 * memoryjs 5 validates with its own in-repo schema library and no longer exports a
 * validator for third-party schemas. Handlers here build schemas with `zod`, and also
 * pass schemas exported by memoryjs. Both expose the same `safeParse` contract, so this
 * module validates against that contract and raises memoryjs's `ValidationError`.
 *
 * @module server/validation
 */

import { ValidationError } from '@danielsimonjr/memoryjs';

interface Issue {
  path: ReadonlyArray<PropertyKey>;
  message: string;
}

/** The part of a schema that validation needs. Zod and memoryjs schemas both satisfy it. */
export interface SchemaLike<T> {
  safeParse(
    data: unknown
  ): { success: true; data: T } | { success: false; error: { issues: ReadonlyArray<Issue> } };
}

function formatIssues(issues: ReadonlyArray<Issue>): string[] {
  return issues.map((issue) => {
    const path = issue.path.length > 0 ? `${issue.path.map(String).join('.')}: ` : '';
    return `${path}${issue.message}`;
  });
}

/** Validate `data` against `schema`; throw `ValidationError` with formatted messages on failure. */
export function validateWithSchema<T>(
  data: unknown,
  schema: SchemaLike<T>,
  errorMessage: string = 'Validation failed'
): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new ValidationError(errorMessage, formatIssues(result.error.issues));
  }
  return result.data;
}
