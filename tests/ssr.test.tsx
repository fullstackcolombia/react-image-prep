import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ImagePrep } from '../src';

describe('server rendering', () => {
  it('renders without a DOM', () => {
    expect(typeof window).toBe('undefined');
    expect(renderToString(<ImagePrep />)).toContain('rip-root');
  });
});
