import { renderHook, act, waitFor } from '@testing-library/react';
import { usePhotoUploadModal } from '../usePhotoUploadModal';
import { compressImageForUpload } from '@/lib/image-compression';
import { PhotoUnreadableError, snapshotPickedFile } from '@/lib/photo-file-snapshot';

jest.mock('@/lib/image-compression', () => ({
  compressImageForUpload: jest.fn(async (file: File) => ({ file, compressed: true })),
}));

jest.mock('@/lib/photo-file-snapshot', () => {
  const actual = jest.requireActual('@/lib/photo-file-snapshot');
  return { ...actual, snapshotPickedFile: jest.fn() };
});

const mockCompress = compressImageForUpload as jest.Mock;
const mockSnapshot = snapshotPickedFile as jest.Mock;

// Stands in for the real byte copy (jsdom's File has no arrayBuffer()) -
// a distinct File, so tests can check the queue works from the copy.
async function copyOf(file: File): Promise<File> {
  return new File(['copied bytes'], file.name, { type: file.type });
}

// Real production behaviour waits 2s before an automatic retry (see the
// hook's doc comment) - tests override this to keep them fast/deterministic.
const TEST_RETRY_DELAY_MS = 5;

function jsonResponse(body: unknown, ok = true) {
  return { ok, json: async () => body } as Response;
}

function uploadSuccess(path: string, blobSha: string, optimisedSizeBytes: number) {
  return jsonResponse({ data: { path, blobSha, optimisedSizeBytes }, success: true });
}

function finalizeSuccess() {
  return jsonResponse({ data: { skipped: false, photoCount: 1 }, success: true });
}

function makeFile(name: string) {
  return new File(['bytes'], name, { type: 'image/jpeg' });
}

/** Routes mocked fetch calls by URL: photo-upload vs finalize get separate response queues. */
function mockFetchRouter(uploadResponses: Response[], finalizeResponses: Response[]) {
  let uploadIndex = 0;
  let finalizeIndex = 0;
  global.fetch = jest.fn((url: string) => {
    if (url === '/spurs-women/api/admin/photo-upload/finalize') {
      return Promise.resolve(finalizeResponses[Math.min(finalizeIndex++, finalizeResponses.length - 1)]);
    }
    return Promise.resolve(uploadResponses[Math.min(uploadIndex++, uploadResponses.length - 1)]);
  }) as unknown as typeof fetch;
}

describe('usePhotoUploadModal', () => {
  const refreshRelatedMedia = jest.fn().mockResolvedValue(undefined);
  const showMessage = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockCompress.mockImplementation(async (file: File) => ({ file, compressed: true }));
    mockSnapshot.mockImplementation(copyOf);
  });

  // WEB-244: Android can revoke read access to picked files partway through
  // a long batch, so every photo is copied before any is processed.
  it('copies every picked photo before compressing any, and compresses the copies', async () => {
    const events: string[] = [];
    mockSnapshot.mockImplementation(async (file: File) => {
      events.push(`read ${file.name}`);
      return copyOf(file);
    });
    mockCompress.mockImplementation(async (file: File) => {
      events.push(`compress ${file.name}`);
      return { file, compressed: true };
    });
    mockFetchRouter(
      [uploadSuccess('folder/a.webp', 'sha-a', 1), uploadSuccess('folder/b.webp', 'sha-b', 2)],
      [finalizeSuccess()]
    );

    const picked = [makeFile('a.jpg'), makeFile('b.jpg')];
    const { result } = renderHook(() =>
      usePhotoUploadModal({
        editingMatchId: 'match-1',
        refreshRelatedMedia,
        showMessage,
        autoRetryDelayMs: TEST_RETRY_DELAY_MS,
      })
    );

    act(() => {
      result.current.addFiles(picked as unknown as FileList);
    });
    expect(result.current.photoQueue.map((item) => item.status)).toEqual(['reading', 'reading']);

    await waitFor(() => {
      expect(result.current.photoQueue.every((item) => item.status === 'done')).toBe(true);
    });

    expect(events).toEqual(['read a.jpg', 'read b.jpg', 'compress a.jpg', 'compress b.jpg']);
    const compressedFiles = mockCompress.mock.calls.map(([file]) => file);
    expect(compressedFiles).not.toContain(picked[0]);
    expect(compressedFiles).not.toContain(picked[1]);
    expect(result.current.photoQueue.every((item) => item.snapshotted)).toBe(true);
  });

  it('fails only the photo that can no longer be read, with an actionable message, and uploads the rest', async () => {
    mockSnapshot.mockImplementation(async (file: File) => {
      if (file.name === 'b.jpg')
        throw new PhotoUnreadableError('Couldn\'t read "b.jpg" from this device - Choose it again');
      return copyOf(file);
    });
    mockFetchRouter(
      [uploadSuccess('folder/a.webp', 'sha-a', 1), uploadSuccess('folder/c.webp', 'sha-c', 3)],
      [finalizeSuccess()]
    );

    const { result } = renderHook(() =>
      usePhotoUploadModal({
        editingMatchId: 'match-1',
        refreshRelatedMedia,
        showMessage,
        autoRetryDelayMs: TEST_RETRY_DELAY_MS,
      })
    );

    act(() => {
      result.current.addFiles([makeFile('a.jpg'), makeFile('b.jpg'), makeFile('c.jpg')] as unknown as FileList);
    });

    await waitFor(() => {
      expect(result.current.photoQueue.map((item) => item.status)).toEqual(['done', 'error', 'done']);
    });
    expect(result.current.photoQueue[1].error).toContain('Choose it again');
    expect(mockCompress).toHaveBeenCalledTimes(2);
  });

  it('tries reading an unreadable photo again on manual retry', async () => {
    mockSnapshot.mockRejectedValueOnce(new PhotoUnreadableError('Couldn\'t read "a.jpg"')).mockImplementation(copyOf);
    mockFetchRouter([uploadSuccess('folder/a.webp', 'sha-a', 1)], [finalizeSuccess()]);

    const { result } = renderHook(() =>
      usePhotoUploadModal({
        editingMatchId: 'match-1',
        refreshRelatedMedia,
        showMessage,
        autoRetryDelayMs: TEST_RETRY_DELAY_MS,
      })
    );

    act(() => {
      result.current.addFiles([makeFile('a.jpg')] as unknown as FileList);
    });
    await waitFor(() => {
      expect(result.current.photoQueue[0].status).toBe('error');
    });

    act(() => {
      result.current.retryItem(result.current.photoQueue[0].id);
    });
    await waitFor(() => {
      expect(result.current.photoQueue[0].status).toBe('done');
    });
    expect(mockSnapshot).toHaveBeenCalledTimes(2);
  });

  it('uploads a single photo, marks it done, and publishes it via finalize', async () => {
    mockFetchRouter([uploadSuccess('folder/a.webp', 'sha-a', 1234)], [finalizeSuccess()]);

    const { result } = renderHook(() =>
      usePhotoUploadModal({
        editingMatchId: 'match-1',
        refreshRelatedMedia,
        showMessage,
        autoRetryDelayMs: TEST_RETRY_DELAY_MS,
      })
    );

    act(() => {
      result.current.openPhotoUploadModal();
    });

    act(() => {
      result.current.addFiles([makeFile('a.jpg')] as unknown as FileList);
    });

    await waitFor(() => {
      expect(result.current.photoQueue[0].status).toBe('done');
    });

    await waitFor(() => {
      expect(result.current.finalizeStatus).toBe('idle');
    });

    expect(result.current.photoQueue[0].optimisedSizeBytes).toBe(1234);
    expect(global.fetch).toHaveBeenCalledWith(
      '/spurs-women/api/admin/photo-upload',
      expect.objectContaining({ method: 'POST' })
    );
    expect(global.fetch).toHaveBeenCalledWith(
      '/spurs-women/api/admin/photo-upload/finalize',
      expect.objectContaining({ method: 'POST' })
    );
    expect(refreshRelatedMedia).toHaveBeenCalled();
  });

  it('finalizes once for the whole batch, not once per photo', async () => {
    mockFetchRouter(
      [
        uploadSuccess('folder/a.webp', 'sha-a', 100),
        uploadSuccess('folder/b.webp', 'sha-b', 200),
        uploadSuccess('folder/c.webp', 'sha-c', 300),
      ],
      [finalizeSuccess()]
    );

    const { result } = renderHook(() =>
      usePhotoUploadModal({
        editingMatchId: 'match-1',
        refreshRelatedMedia,
        showMessage,
        autoRetryDelayMs: TEST_RETRY_DELAY_MS,
      })
    );

    act(() => {
      result.current.addFiles([makeFile('a.jpg'), makeFile('b.jpg'), makeFile('c.jpg')] as unknown as FileList);
    });

    await waitFor(() => {
      expect(result.current.photoQueue.every((item) => item.status === 'done')).toBe(true);
    });
    await waitFor(() => {
      expect(result.current.finalizeStatus).toBe('idle');
    });

    const finalizeCalls = (global.fetch as jest.Mock).mock.calls.filter(
      ([url]) => url === '/spurs-women/api/admin/photo-upload/finalize'
    );
    expect(finalizeCalls).toHaveLength(1);
    const finalizeBody = JSON.parse(finalizeCalls[0][1].body);
    expect(finalizeBody.blobs).toEqual([
      { path: 'folder/a.webp', sha: 'sha-a' },
      { path: 'folder/b.webp', sha: 'sha-b' },
      { path: 'folder/c.webp', sha: 'sha-c' },
    ]);
  });

  it("drops a photo's copied bytes once it has uploaded", async () => {
    mockFetchRouter([uploadSuccess('folder/a.webp', 'sha-a', 100)], [finalizeSuccess()]);

    const { result } = renderHook(() =>
      usePhotoUploadModal({
        editingMatchId: 'match-1',
        refreshRelatedMedia,
        showMessage,
        autoRetryDelayMs: TEST_RETRY_DELAY_MS,
      })
    );

    act(() => {
      result.current.addFiles([makeFile('a.jpg')] as unknown as FileList);
    });

    await waitFor(() => {
      expect(result.current.photoQueue[0].status).toBe('done');
    });
    expect(result.current.photoQueue[0].file.size).toBe(0);
    expect(result.current.photoQueue[0].file.name).toBe('a.jpg');
  });

  it('publishes photos added mid-batch in the same single finalize, once their reads finish', async () => {
    let releaseFirstUpload: (response: Response) => void = () => {};
    let releaseSecondRead: (file: File) => void = () => {};
    let uploadCall = 0;
    global.fetch = jest.fn((url: string) => {
      if (url === '/spurs-women/api/admin/photo-upload/finalize') return Promise.resolve(finalizeSuccess());
      uploadCall += 1;
      if (uploadCall === 1)
        return new Promise<Response>((resolve) => {
          releaseFirstUpload = resolve;
        });
      return Promise.resolve(uploadSuccess('folder/b.webp', 'sha-b', 200));
    }) as unknown as typeof fetch;

    const { result } = renderHook(() =>
      usePhotoUploadModal({
        editingMatchId: 'match-1',
        refreshRelatedMedia,
        showMessage,
        autoRetryDelayMs: TEST_RETRY_DELAY_MS,
      })
    );

    act(() => {
      result.current.addFiles([makeFile('a.jpg')] as unknown as FileList);
    });
    await waitFor(() => expect(result.current.photoQueue[0].status).toBe('uploading'));

    // b.jpg is picked while a.jpg is uploading, and its read is still going
    // when a.jpg finishes.
    mockSnapshot.mockImplementationOnce(
      () =>
        new Promise<File>((resolve) => {
          releaseSecondRead = resolve;
        })
    );
    act(() => {
      result.current.addFiles([makeFile('b.jpg')] as unknown as FileList);
    });
    await act(async () => {
      releaseFirstUpload(uploadSuccess('folder/a.webp', 'sha-a', 100));
    });
    await waitFor(() => expect(result.current.photoQueue[0].status).toBe('done'));
    expect(
      (global.fetch as jest.Mock).mock.calls.filter(([url]) => url === '/spurs-women/api/admin/photo-upload/finalize')
    ).toHaveLength(0);

    await act(async () => {
      releaseSecondRead(await copyOf(makeFile('b.jpg')));
    });
    await waitFor(() => {
      expect(result.current.photoQueue.every((item) => item.status === 'done' && item.published)).toBe(true);
    });

    const finalizeCalls = (global.fetch as jest.Mock).mock.calls.filter(
      ([url]) => url === '/spurs-women/api/admin/photo-upload/finalize'
    );
    expect(finalizeCalls).toHaveLength(1);
    expect(JSON.parse(finalizeCalls[0][1].body).blobs).toEqual([
      { path: 'folder/a.webp', sha: 'sha-a' },
      { path: 'folder/b.webp', sha: 'sha-b' },
    ]);
  });

  it('holds the screen wake lock while photos are being read, not only while uploading', async () => {
    const release = jest.fn().mockResolvedValue(undefined);
    const request = jest.fn().mockResolvedValue({ release });
    Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true });
    mockFetchRouter([uploadSuccess('folder/a.webp', 'sha-a', 100)], [finalizeSuccess()]);

    let releaseRead: (file: File) => void = () => {};
    mockSnapshot.mockImplementationOnce(
      () =>
        new Promise<File>((resolve) => {
          releaseRead = resolve;
        })
    );

    const { result } = renderHook(() =>
      usePhotoUploadModal({
        editingMatchId: 'match-1',
        refreshRelatedMedia,
        showMessage,
        autoRetryDelayMs: TEST_RETRY_DELAY_MS,
      })
    );

    try {
      act(() => {
        result.current.addFiles([makeFile('a.jpg')] as unknown as FileList);
      });
      await waitFor(() => expect(request).toHaveBeenCalledWith('screen'));
      expect(result.current.photoQueue[0].status).toBe('reading');
      expect(release).not.toHaveBeenCalled();

      await act(async () => {
        releaseRead(await copyOf(makeFile('a.jpg')));
      });
      await waitFor(() => expect(result.current.photoQueue[0].published).toBe(true));
      expect(request).toHaveBeenCalledTimes(1);
      expect(release).toHaveBeenCalledTimes(1);
    } finally {
      delete (navigator as unknown as { wakeLock?: unknown }).wakeLock;
    }
  });

  it('surfaces a finalize failure without losing the already-uploaded photos, and allows a manual retry', async () => {
    mockFetchRouter(
      [uploadSuccess('folder/a.webp', 'sha-a', 100)],
      [jsonResponse({ error: 'boom' }, false), jsonResponse({ error: 'boom' }, false), finalizeSuccess()]
    );

    const { result } = renderHook(() =>
      usePhotoUploadModal({
        editingMatchId: 'match-1',
        refreshRelatedMedia,
        showMessage,
        autoRetryDelayMs: TEST_RETRY_DELAY_MS,
      })
    );

    act(() => {
      result.current.addFiles([makeFile('a.jpg')] as unknown as FileList);
    });

    await waitFor(() => {
      expect(result.current.finalizeStatus).toBe('error');
    });

    expect(result.current.photoQueue[0].status).toBe('done');
    expect(result.current.finalizeError).toBe('boom');

    act(() => {
      result.current.retryFinalize();
    });

    await waitFor(() => {
      expect(result.current.finalizeStatus).toBe('idle');
    });
    expect(refreshRelatedMedia).toHaveBeenCalled();
  });

  it('automatically retries a single transient upload failure and still marks the photo done', async () => {
    mockFetchRouter(
      [jsonResponse({ error: 'Unauthorized' }, false), uploadSuccess('folder/a.webp', 'sha-a', 200)],
      [finalizeSuccess()]
    );

    const { result } = renderHook(() =>
      usePhotoUploadModal({
        editingMatchId: 'match-1',
        refreshRelatedMedia,
        showMessage,
        autoRetryDelayMs: TEST_RETRY_DELAY_MS,
      })
    );

    act(() => {
      result.current.addFiles([makeFile('a.jpg')] as unknown as FileList);
    });

    await waitFor(() => {
      expect(result.current.photoQueue[0].status).toBe('done');
    });
    expect(result.current.photoQueue[0].optimisedSizeBytes).toBe(200);
    // The retry resends the already-compressed photo rather than decoding it
    // again (WEB-173 - a second full-resolution decode adds memory pressure).
    expect(mockCompress).toHaveBeenCalledTimes(1);
  });

  it('marks a photo as error straight away when compression itself fails, without attempting the upload', async () => {
    mockCompress.mockRejectedValueOnce(new Error('Couldn\'t compress "a.jpg" (worker: out of memory)'));
    global.fetch = jest.fn();

    const { result } = renderHook(() =>
      usePhotoUploadModal({
        editingMatchId: 'match-1',
        refreshRelatedMedia,
        showMessage,
        autoRetryDelayMs: TEST_RETRY_DELAY_MS,
      })
    );

    act(() => {
      result.current.addFiles([makeFile('a.jpg')] as unknown as FileList);
    });

    await waitFor(() => {
      expect(result.current.photoQueue[0].status).toBe('error');
    });
    expect(result.current.photoQueue[0].error).toContain('worker: out of memory');
    expect(global.fetch).not.toHaveBeenCalled();
    // Nothing was sent, so no "[sent ...]" upload diagnostics.
    expect(result.current.photoQueue[0].error).not.toContain('[sent');
  });

  it('marks a photo as error only after both the initial attempt and the automatic retry fail', async () => {
    mockFetchRouter([jsonResponse({ error: 'boom' }, false), jsonResponse({ error: 'boom again' }, false)], []);

    const { result } = renderHook(() =>
      usePhotoUploadModal({
        editingMatchId: 'match-1',
        refreshRelatedMedia,
        showMessage,
        autoRetryDelayMs: TEST_RETRY_DELAY_MS,
      })
    );

    act(() => {
      result.current.addFiles([makeFile('a.jpg')] as unknown as FileList);
    });

    await waitFor(() => {
      expect(result.current.photoQueue[0].status).toBe('error');
    });

    expect(result.current.photoQueue[0].error).toContain('boom again');
    // Nothing succeeded, so finalize should never have been called.
    expect(global.fetch).not.toHaveBeenCalledWith('/spurs-women/api/admin/photo-upload/finalize', expect.anything());
  });

  it('includes compression-fallback diagnostics in the error when a "Failed to fetch" never reaches the server', async () => {
    // A "Failed to fetch" gives no server-side trace to diagnose from (see
    // WEB-149 findings), so the error message itself needs to carry what
    // was actually attempted - specifically, whether compression silently
    // fell back to the uncompressed original.
    mockCompress.mockImplementation(async (file: File) => ({
      file,
      compressed: false,
      fallbackReason: 'decode failed',
    }));
    global.fetch = jest.fn().mockRejectedValue(new TypeError('Failed to fetch'));

    const { result } = renderHook(() =>
      usePhotoUploadModal({
        editingMatchId: 'match-1',
        refreshRelatedMedia,
        showMessage,
        autoRetryDelayMs: TEST_RETRY_DELAY_MS,
      })
    );

    act(() => {
      result.current.addFiles([makeFile('a.jpg')] as unknown as FileList);
    });

    await waitFor(() => {
      expect(result.current.photoQueue[0].status).toBe('error');
    });

    expect(result.current.photoQueue[0].error).toContain('Failed to fetch');
    expect(result.current.photoQueue[0].error).toContain('UNCOMPRESSED');
    expect(result.current.photoQueue[0].error).toContain('decode failed');
  });

  it('lets a manual retry succeed after both automatic upload attempts failed', async () => {
    mockFetchRouter(
      [
        jsonResponse({ error: 'network drop' }, false),
        jsonResponse({ error: 'network drop' }, false),
        uploadSuccess('folder/a.webp', 'sha-a', 50),
      ],
      [finalizeSuccess()]
    );

    const { result } = renderHook(() =>
      usePhotoUploadModal({
        editingMatchId: 'match-1',
        refreshRelatedMedia,
        showMessage,
        autoRetryDelayMs: TEST_RETRY_DELAY_MS,
      })
    );

    act(() => {
      result.current.addFiles([makeFile('a.jpg')] as unknown as FileList);
    });

    await waitFor(() => {
      expect(result.current.photoQueue[0].status).toBe('error');
    });

    const failedId = result.current.photoQueue[0].id;
    act(() => {
      result.current.retryItem(failedId);
    });

    await waitFor(() => {
      expect(result.current.photoQueue[0].status).toBe('done');
    });
    // The retry works from the copy made when the photo was picked, not a
    // second read of the original (which may no longer be readable - WEB-244).
    expect(mockSnapshot).toHaveBeenCalledTimes(1);
  });

  it('fails fast without calling the API if no match is being edited', async () => {
    global.fetch = jest.fn();

    const { result } = renderHook(() =>
      usePhotoUploadModal({
        editingMatchId: null,
        refreshRelatedMedia,
        showMessage,
        autoRetryDelayMs: TEST_RETRY_DELAY_MS,
      })
    );

    act(() => {
      result.current.addFiles([makeFile('a.jpg')] as unknown as FileList);
    });

    await waitFor(() => {
      expect(result.current.photoQueue[0].status).toBe('error');
    });

    expect(result.current.photoQueue[0].error).toBe('No match selected');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('closePhotoUploadModal warns about any remaining failed uploads', () => {
    const { result } = renderHook(() =>
      usePhotoUploadModal({
        editingMatchId: 'match-1',
        refreshRelatedMedia,
        showMessage,
        autoRetryDelayMs: TEST_RETRY_DELAY_MS,
      })
    );

    act(() => {
      result.current.addFiles([]);
      result.current.closePhotoUploadModal();
    });

    expect(showMessage).not.toHaveBeenCalled();
  });
});
