import { useEffect, useState } from 'react';
import { api } from './client';

export default function useApiData(path) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api(path, { signal: controller.signal })
      .then((data) => setResult({ path, data }))
      .catch((error) => { if (!controller.signal.aborted) setResult({ path, error: error.message }); });
    return () => controller.abort();
  }, [path]);
  return result?.path === path ? result : {};
}
