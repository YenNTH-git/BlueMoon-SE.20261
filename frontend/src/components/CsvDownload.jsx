import { useState } from 'react';
import { api } from '../api/client';
import { ErrorState } from './Surface';

export default function CsvDownload({ path, preview, children }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!preview) return <a className="outline" href={'/api/v1' + path}>{children}</a>;
  async function download() {
    setError('');
    setBusy(true);
    try {
      const { csv } = await api(path);
      const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'BlueMoon-preview.csv';
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }
  return <>
    <button className="outline" type="button" disabled={busy} onClick={download}>{busy ? 'Đang xuất…' : children}</button>
    {error && <ErrorState>{error}</ErrorState>}
  </>;
}
