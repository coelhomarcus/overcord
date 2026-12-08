import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { normalizeSearchText, useSettingsSearch } from '@/features/settings/useSettingsSearch';

function titles(results: ReturnType<typeof useSettingsSearch>['results']): string[] {
  return results.map((r) => r.title);
}

describe('normalizeSearchText', () => {
  it('strips accents, ignores case, and trims edge whitespace', () => {
    expect(normalizeSearchText('  Câmera  ')).toBe('camera');
    expect(normalizeSearchText('ÁUDIO')).toBe('audio');
  });
});

describe('useSettingsSearch', () => {
  it('an empty query returns nothing (it is not a full listing)', () => {
    const { result } = renderHook(() => useSettingsSearch());
    expect(result.current.results).toEqual([]);
  });

  it('"camera" (no accent) finds the video section through its Portuguese synonym "câmera"', () => {
    const { result } = renderHook(() => useSettingsSearch());
    act(() => result.current.setQuery('camera'));
    expect(titles(result.current.results)).toContain('Vídeo');
  });

  it('"12 horas" finds the time format, under Appearance', () => {
    const { result } = renderHook(() => useSettingsSearch());
    act(() => result.current.setQuery('12 horas'));
    const found = result.current.results.find((r) => r.title === 'Formato de tempo');
    expect(found?.categoryLabel).toBe('Aparência');
    expect(found?.entry).toMatchObject({ categoryId: 'appearance', sectionId: 'time-format' });
  });

  it('"som" finds Sounds and/or Speaker', () => {
    const { result } = renderHook(() => useSettingsSearch());
    act(() => result.current.setQuery('som'));
    const found = titles(result.current.results);
    expect(found.some((t) => t === 'Sons' || t === 'Alto-falante')).toBe(true);
  });

  it('empty result for something that does not exist', () => {
    const { result } = renderHook(() => useSettingsSearch());
    act(() => result.current.setQuery('xyzxyzxyz'));
    expect(result.current.results).toEqual([]);
  });

  it('does not include administration in settings search', () => {
    const { result } = renderHook(useSettingsSearch);
    act(() => result.current.setQuery('admin'));
    expect(titles(result.current.results)).not.toContain('Administração');
  });

  it('omits app installation from search', () => {
    const { result } = renderHook(() => useSettingsSearch());
    act(() => result.current.setQuery('instalar'));
    expect(result.current.results).toEqual([]);
  });
});
