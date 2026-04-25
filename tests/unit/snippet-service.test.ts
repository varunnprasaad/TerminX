import { describe, expect, it } from 'vitest';
import { SnippetService } from '../../src/main/services/snippet-service';

describe('SnippetService.expand', () => {
  const svc = new SnippetService();

  it('substitutes known variables', () => {
    expect(svc.expand('hello ${name}!', { name: 'world' })).toBe('hello world!');
  });

  it('preserves unknown variables', () => {
    expect(svc.expand('hello ${name} ${other}', { name: 'world' })).toBe(
      'hello world ${other}'
    );
  });

  it('handles strings without variables', () => {
    expect(svc.expand('plain text', {})).toBe('plain text');
  });
});
