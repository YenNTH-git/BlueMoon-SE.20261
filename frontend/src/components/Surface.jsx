import { useEffect, useRef, useState } from 'react';
import { CircleAlert, Inbox } from 'lucide-react';

export function TableRegion({ label, children }) {
  const region = useRef(null);
  const [scrollable, setScrollable] = useState(false);
  useEffect(() => {
    const element = region.current;
    const measure = () => setScrollable(element.scrollWidth > element.clientWidth);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(element.firstElementChild);
    measure();
    return () => observer.disconnect();
  }, []);

  return <div className="table-frame">
    {scrollable && <p className="table-hint">Cuộn ngang để xem thêm cột</p>}
    <div ref={region} className="table-scroll" role="region" aria-label={label}
      tabIndex={scrollable ? 0 : undefined}>{children}</div>
  </div>;
}

export function LoadingState({ children }) {
  return <div className="view-state" role="status" aria-busy="true">
    <span>{children}</span><div className="skeleton" aria-hidden="true"><i /><i /><i /></div>
  </div>;
}

export function EmptyState({ children }) {
  return <div className="view-state empty-state"><Inbox size={24} aria-hidden="true" /><p>{children}</p></div>;
}

export function ErrorState({ children, onRetry }) {
  return <div className="notice error-state" role="alert">
    <CircleAlert size={19} aria-hidden="true" /><span>{children}</span>
    {onRetry && <button type="button" className="outline" onClick={onRetry}>Thử lại</button>}
  </div>;
}

export function StatusBadge({ tone = 'neutral', children }) {
  return <span className={'status-badge tone-' + tone}>{children}</span>;
}
