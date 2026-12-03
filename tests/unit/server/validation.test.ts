import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { ValidationError, EntityNamesSchema } from '@danielsimonjr/memoryjs';
import { validateWithSchema } from '../../../src/server/validation.js';

describe('validateWithSchema', () => {
  it('returns parsed data for a zod schema', () => {
    expect(validateWithSchema(['a'], z.array(z.string()), 'bad')).toEqual(['a']);
  });

  it('throws ValidationError with path-prefixed messages', () => {
    const schema = z.object({ name: z.string().min(1) });
    try {
      validateWithSchema({ name: '' }, schema, 'Invalid thing');
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ValidationError);
      expect((e as ValidationError).message).toBe('Invalid thing');
      expect((e as ValidationError).errors[0]).toMatch(/^name: /);
    }
  });

  it('accepts a schema exported by memoryjs', () => {
    expect(validateWithSchema(['x'], EntityNamesSchema, 'bad')).toEqual(['x']);
    expect(() => validateWithSchema(5, EntityNamesSchema, 'bad')).toThrow(ValidationError);
  });
});
