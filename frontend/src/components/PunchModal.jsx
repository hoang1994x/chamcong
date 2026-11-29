import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export default function PunchModal({ data, onClose }) {
  useEffect(() => {
    if (!data) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [data, onClose]);

  if (!data) return null;

  const formatDateVn = (dStr) => {
    if (!dStr) return '';
    const [y, m, d] = dStr.split('-');
    return `${d}/${m}/${y}`;
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="punch-modal-title"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 id="punch-modal-title">{data.empName}</h3>
            <p className="modal-sub">
              Mã NV: {data.empCode} | Ngày: {formatDateVn(data.date)} (
              {data.punchTimes?.length || 0} lần quẹt)
            </p>
          </div>
          <button
            type="button"
            className="btn-close"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
          >
            <X size={20} />
          </button>
        </div>
        <div className="modal-body">
          {!data.punchTimes || data.punchTimes.length === 0 ? (
            <p className="text-muted">Không có dữ liệu lần quẹt.</p>
          ) : (
            <div className="punch-timeline">
              {data.punchTimes.map((time, idx) => (
                <div key={idx} className="timeline-item">
                  <span className="timeline-time">{time}</span>
                  <span className="timeline-tag">
                    {idx === 0
                      ? 'Vào ca'
                      : idx === data.punchTimes.length - 1
                      ? 'Ra ca'
                      : 'Giữa ca'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
