import { renderHook, act } from '@testing-library/react';
import { useRelatedRecords, relatedRecordsError } from '../useRelatedRecords';

describe('useRelatedRecords', () => {
  it('starts empty with no error', () => {
    const { result } = renderHook(() => useRelatedRecords<string>());
    const [records, , error] = result.current;
    expect(records).toEqual([]);
    expect(error).toBeNull();
  });

  it('clears the error when records are set, so a successful reload replaces it', () => {
    const { result } = renderHook(() => useRelatedRecords<string>());

    act(() => result.current[3]('failed'));
    expect(result.current[2]).toBe('failed');

    act(() => result.current[1](['a']));
    expect(result.current[0]).toEqual(['a']);
    expect(result.current[2]).toBeNull();
  });
});

describe('relatedRecordsError', () => {
  it('names the record to reopen', () => {
    expect(relatedRecordsError('stadium')).toBe("Couldn't load these records. Open the stadium again to retry.");
  });
});
