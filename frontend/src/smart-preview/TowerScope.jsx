export default function TowerScope({ session }) {
  const assigned = session.role === 'ADMIN' || session.towerIds.includes('A');
  return <div className="smart-tower-scope">
    <p><strong>{session.displayName}</strong> · {session.role === 'ADMIN' ? 'Ban quản trị' : 'Thủ quỹ'}</p>
    <p>Phạm vi: {assigned ? 'Tòa A' : 'Chưa được phân công'}</p>
  </div>;
}
