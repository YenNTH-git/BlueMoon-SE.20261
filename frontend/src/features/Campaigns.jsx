import { useEffect, useState } from 'react';
import Management from '../components/Management';
import ContributionForm from './ContributionForm';
import { api, sessionAction } from '../api/client';

const columns = [
  ['Đợt đóng góp', (row) => row.title], ['Loại đóng góp', (row) => row.feeName],
  ['Bắt đầu', (row) => row.startOn], ['Kết thúc dự kiến', (row) => row.endOn],
  ['Trạng thái', (row) => row.status === 'OPEN' ? 'Đang mở' : 'Đã đóng'],
];

export default function Campaigns({ isAdmin }) {
  const [types, setTypes] = useState(null);
  const [campaign, setCampaign] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    const controller = new AbortController();
    async function loadTypes() {
      const options = [];
      for (let page = 0; ; page++) {
        const result = await api('/fee-types?nature=VOLUNTARY&active=true&size=100&page=' + page, { signal: controller.signal });
        options.push(...result.items.map((row) => [row.id, row.name]));
        if ((page + 1) * result.size >= result.total) break;
      }
      setTypes(options);
    }
    loadTypes().catch((problem) => { if (problem.name !== 'AbortError') setError(problem.message); });
    return () => controller.abort();
  }, [isAdmin]);

  async function close(row) {
    if (!window.confirm('Xác nhận đóng đợt đóng góp này?')) return;
    setBusy(true);
    setError('');
    setClosed(false);
    try {
      await sessionAction('/campaigns/' + row.id + '/close');
      setClosed(true);
      setVersion((value) => value + 1);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  const fields = () => [
    { name: 'feeTypeId', label: 'Loại đóng góp', options: types ?? [], required: true },
    { name: 'title', label: 'Tên đợt', required: true, maxLength: 150 },
    { name: 'startOn', label: 'Ngày mở', type: 'date', required: true },
    { name: 'endOn', label: 'Ngày kết thúc dự kiến', type: 'date', parse: (value) => value || null },
  ];

  return <>
    {error && <p className="notice" role="alert">{error}</p>}
    {closed && <p className="notice neutral" role="status">Đã đóng đợt đóng góp.</p>}
    {isAdmin && (types === null && !error ? <p role="status">Đang tải loại đóng góp…</p>
      : types?.length === 0 && <p className="notice neutral">Cần có một loại đóng góp tự nguyện đang áp dụng để mở đợt.</p>)}
    <Management key={version} title="Đợt đóng góp" description="Thiết lập đợt tự nguyện và ghi nhận tiền góp theo hộ."
      endpoint="/campaigns" columns={columns} fields={fields} createOnly readOnly={!isAdmin || !types?.length}
      actions={(row) => row.status === 'OPEN' && (isAdmin ? <button className="outline" disabled={busy}
        onClick={() => close(row)}>Đóng đợt</button> : <button className="outline" disabled={!!campaign}
        onClick={() => setCampaign(row)}>Ghi tiền góp</button>)} />
    {campaign && <ContributionForm key={campaign.id} campaign={campaign} onClose={() => setCampaign(null)} />}
  </>;
}
