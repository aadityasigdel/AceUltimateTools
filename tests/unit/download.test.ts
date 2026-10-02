import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  downloadBlob,
  sanitizeDownloadFileName,
  uniqueFileName,
} from '../../src/core/files/download';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('safe download helpers', () => {
  it('sanitizes file names and creates unique case-insensitive names', () => {
    expect(sanitizeDownloadFileName('../report?.pdf')).toBe('.._report_.pdf');
    expect(uniqueFileName('report.pdf', new Set(['report.pdf']))).toBe('report (2).pdf');
    expect(uniqueFileName('report.pdf', new Set(['report.pdf', 'report (2).pdf']))).toBe(
      'report (3).pdf',
    );
  });

  it('does not revoke the object URL until after the browser click', () => {
    vi.useFakeTimers();
    const click = vi.fn();
    const remove = vi.fn();
    const anchor = {
      href: '',
      download: '',
      style: { display: '' },
      click: () => {
        expect(revokeObjectURL).not.toHaveBeenCalled();
        click();
      },
      remove,
    } as HTMLAnchorElement;
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:test-download'),
      revokeObjectURL,
    });
    vi.stubGlobal('document', {
      createElement: vi.fn(() => anchor),
      body: { append: vi.fn() },
    });
    vi.stubGlobal('window', { setTimeout });

    downloadBlob(new Blob(['test']), 'report.pdf');

    expect(click).toHaveBeenCalledOnce();
    expect(remove).toHaveBeenCalledOnce();
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:test-download');
  });

  it('revokes the object URL immediately if preparing the download fails', () => {
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:test-download'),
      revokeObjectURL,
    });
    vi.stubGlobal('document', {
      createElement: vi.fn(() => {
        throw new Error('anchor creation failed');
      }),
    });

    expect(() => downloadBlob(new Blob(['test']), 'report.pdf')).toThrow('anchor creation failed');
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:test-download');
  });

  it('revokes the object URL if triggering the browser download throws', () => {
    const revokeObjectURL = vi.fn();
    const remove = vi.fn();
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:test-download'),
      revokeObjectURL,
    });
    vi.stubGlobal('document', {
      createElement: vi.fn(() => ({
        href: '',
        download: '',
        style: { display: '' },
        click: () => {
          throw new Error('download click failed');
        },
        remove,
      })),
      body: { append: vi.fn() },
    });

    expect(() => downloadBlob(new Blob(['test']), 'report.pdf')).toThrow('download click failed');
    expect(remove).toHaveBeenCalledOnce();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:test-download');
  });
});
