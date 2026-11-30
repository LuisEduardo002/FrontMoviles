import { useCallback, useMemo, useState } from 'react';
import { getEvent } from '@/api/events';
import { listPlayerTags } from '@/api/tags';
import { useFocusLoad } from '@/hooks/useFocusLoad';
import type { AdminEvent, PlayerTag, SolveRiddleResult } from '@/types';
import { eventPhase } from '@/utils/events';

/** Un evento visto por el jugador: el evento, sus tags y cuántos encontró. */
export function usePlayerEvent(id: string) {
  const [revealed, setRevealed] = useState<Record<string, SolveRiddleResult>>({});
  const load = useCallback(async () => {
    const [event, tags] = await Promise.all([getEvent(id), listPlayerTags(id)]);
    // Primero lo que falta por encontrar
    tags.sort((a, b) => Number(a.foundByMe) - Number(b.foundByMe));
    return { event, tags };
  }, [id]);
  const { data, ...state } = useFocusLoad<{ event: AdminEvent | null; tags: PlayerTag[] }>(load, {
    event: null,
    tags: [],
  });

  // Aplicamos ubicaciones recién desbloqueadas al instante sin esperar un refetch.
  const tags = useMemo(
    () =>
      data.tags.map((tag) => {
        const unlocked = revealed[tag.id];
        if (!unlocked || tag.riddleSolved || !tag.hasRiddle) return tag;
        return {
          ...tag,
          riddleSolved: true,
          latitude: unlocked.latitude,
          longitude: unlocked.longitude,
        };
      }),
    [data.tags, revealed],
  );

  const revealTag = useCallback((tagId: string, result: SolveRiddleResult) => {
    setRevealed((prev) => ({ ...prev, [tagId]: result }));
  }, []);

  return {
    event: data.event,
    tags,
    phase: data.event ? eventPhase(data.event) : null,
    found: tags.filter((tag) => tag.foundByMe).length,
    revealTag,
    ...state,
  };
}
