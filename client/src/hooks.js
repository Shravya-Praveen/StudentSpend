import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from './api.js';

/** GET helper with loading / error state and a reload function. */
export function useFetch(url, params, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const key = JSON.stringify(params || {});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await api.get(url, { params: JSON.parse(key) });
      setData(r.data);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, key, ...deps]);

  useEffect(() => { load(); }, [load]);
  return { data, loading, error, reload: load };
}
