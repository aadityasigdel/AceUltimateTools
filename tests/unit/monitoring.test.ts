import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  configureErrorReporter,
  installGlobalErrorReporting,
  reportClientError,
} from '../../src/utils/monitoring';

describe('monitoring hooks', () => {
  afterEach(() => {
    configureErrorReporter(undefined);
  });

  it('forwards structured client errors to the configured reporter', () => {
    const reporter = vi.fn();
    configureErrorReporter(reporter);
    reportClientError({ message: 'broken', source: 'window-error' });
    expect(reporter).toHaveBeenCalledWith({ message: 'broken', source: 'window-error' });
  });

  it('returns a cleanup function for browser listeners', () => {
    const cleanup = installGlobalErrorReporting();
    expect(cleanup).toBeTypeOf('function');
    cleanup();
  });
});
