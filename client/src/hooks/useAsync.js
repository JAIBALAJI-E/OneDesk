import { useCallback, useEffect, useRef, useState } from 'react';
import { parseApiError } from '../api/client';

/**
 * Runs an async loader and tracks { data, loading, error }.
 * - `reload()` re-runs it (e.g. after a create/delete)
 * - responses from older calls are ignored, so fast filter changes can't show stale data
 * - `setData` lets callers apply optimistic/local updates
 */
export default function useAsync(loader, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: '' });
  const latest = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(loader, deps);

  const reload = useCallback(async () => {
    const callId = ++latest.current;
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const data = await run();
      if (callId === latest.current) setState({ data, loading: false, error: '' });
    } catch (err) {
      if (callId === latest.current) setState((s) => ({ ...s, loading: false, error: parseApiError(err).message }));
    }
  }, [run]);

  useEffect(() => {
    reload();
  }, [reload]);

  const setData = useCallback((updater) => {
    setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater }));
  }, []);

  return { ...state, reload, setData };
}
