import { useId, useState } from 'react';
import { getScope, setScope, towers } from './store';

export default function TowerScope({ session, changed }) {
  const available = session.role === 'ADMIN' ? towers : towers.filter(({ id }) => session.towerIds.includes(id));
  const scopeId = useId();
  const [selected, setSelected] = useState(() => getScope(session));
  return <div className="smart-tower-scope">
    <p><strong>{session.displayName}</strong> · {session.role === 'ADMIN' ? 'Ban quản trị' : 'Thủ quỹ'}</p>
    {available.length > 1 ? <div className="smart-tower-picker"><label htmlFor={scopeId}>Phạm vi tòa nhà</label>
      <select id={scopeId} value={selected} onChange={(event) => {
        setSelected(event.target.value);
        setScope(event.target.value);
        changed();
      }}>
        <option value="">Tất cả tòa được phép</option>
        {available.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select>
    </div> : <p>Phạm vi: {available[0]?.name ?? 'Chưa được phân công'}</p>}
  </div>;
}
