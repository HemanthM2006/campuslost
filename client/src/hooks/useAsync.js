import { useCallback, useEffect, useRef, useState } from 'react';

export function useAsync(asyncFn, deps = [], options = {}) {
  const { immediate = true } = options;
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(immediate);
  const requestIdRef = useRef(0);

  const execute = useCallback(async () => {
    const reqId = requestIdRef.current + 1;
    requestIdRef.current = reqId;
    setLoading(true);
    setError(null);
    try {
      const result = await asyncFn();
      if (requestIdRef.current === reqId) {
        setData(result);
      }
      return result;
    } catch (err) {
      if (requestIdRef.current === reqId) {
        setError(err);
      }
      return null;
    } finally {
      if (requestIdRef.current === reqId) {
        setLoading(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    if (immediate) {
      execute();
    }
    return () => {
      requestIdRef.current += 1;
    };
  }, [execute, immediate]);

  return { data, setData, error, loading, reload: execute };
}
