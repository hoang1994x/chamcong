import React, { useEffect, useMemo, useState } from 'react';
import { Briefcase, Factory, RefreshCw, Search } from 'lucide-react';
import { apiGet, apiPost } from '../api';
import Toast from './Toast';
import useToast from '../hooks/useToast';

export default function SalaryModeTab() {
  const { toasts, showToast } = useToast();
  const [workers, setWorkers] = useState([]);
  const [deptRates, setDeptRates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [savingCode, setSavingCode] = useState(null);

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [modeFilter, setModeFilter] = useState('all'); // 'all' | 'sp' | 'hc'

  const loadData = async () => {
    try {
      setLoading(true);
      const [wRes, rRes] = await Promise.all([
        apiGet('/api/v1/payroll/workers'),
        apiGet('/api/v1/payroll/piecework-rates'),
      ]);
      setWorkers(Array.isArray(wRes) ? wRes : []);
      setDeptRates(Array.isArray(rRes) ? rRes : []);
    } catch (err) {
      showToast(`Lỗi tải danh sách nhân sự: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const departments = useMemo(() => {
    const set = new Set();
    workers.forEach((w) => {
      if (w.departmentName) set.add(w.departmentName);
    });
    return Array.from(set).sort();
  }, [workers]);

  const roles = useMemo(() => {
    const set = new Set();
    workers.forEach((w) => {
      if (w.positionName) set.add(w.positionName);
    });
    return Array.from(set).sort();
  }, [workers]);

  const rateMap = useMemo(() => {
    const map = {};
    deptRates.forEach((r) => {
      map[r.departmentName] = Number(r.baseHourlyRate || 0);
    });
    return map;
  }, [deptRates]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workers.filter((w) => {
      if (deptFilter && w.departmentName !== deptFilter) return false;
      if (roleFilter && (w.positionName || '') !== roleFilter) return false;
      if (modeFilter === 'sp' && !w.isWorker) return false;
      if (modeFilter === 'hc' && w.isWorker) return false;
      if (q) {
        const matchName = (w.employeeName || '').toLowerCase().includes(q);
        const matchCode = (w.employeeCode || '').toLowerCase().includes(q);
        if (!matchName && !matchCode) return false;
      }
      return true;
    });
  }, [workers, deptFilter, roleFilter, modeFilter, search]);

  const spCount = useMemo(() => workers.filter((w) => w.isWorker).length, [workers]);
  const hcCount = workers.length - spCount;

  const handleToggleMode = async (worker, isWorkerTarget) => {
    if (Boolean(worker.isWorker) === isWorkerTarget) return;
    try {
      setSavingCode(worker.employeeCode);
      await apiPost('/api/v1/payroll/workers', {
        employeeCode: worker.employeeCode,
        isWorker: isWorkerTarget,
        skillGradeCode: worker.skillGradeCode || undefined,
        customPieceworkHourlyRate: worker.customPieceworkHourlyRate || undefined,
      });
      setWorkers((prev) =>
        prev.map((w) =>
          w.employeeCode === worker.employeeCode ? { ...w, isWorker: isWorkerTarget } : w,
        ),
      );
      showToast(
        `Đã chuyển ${worker.employeeName} (${worker.employeeCode}) sang ${
          isWorkerTarget ? 'Lương Khoán SP' : 'Lương Hành Chính (HC)'
        }`,
        'success',
      );
    } catch (err) {
      showToast(`Lỗi cập nhật: ${err.message}`, 'error');
    } finally {
      setSavingCode(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Toast toasts={toasts} />

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          padding: '14px 16px',
          background: '#f8fafc',
          borderRadius: 10,
          border: '1px solid var(--border-color)',
        }}
      >
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <span className="badge" style={{ background: '#e0e7ff', color: '#4338ca', padding: '5px 10px' }}>
            Tổng: {workers.length}
          </span>
          <span className="badge" style={{ background: '#dcfce7', color: '#15803d', padding: '5px 10px' }}>
            <Factory size={13} aria-hidden="true" /> Khoán SP: {spCount}
          </span>
          <span className="badge" style={{ background: '#f1f5f9', color: '#475569', padding: '5px 10px' }}>
            <Briefcase size={13} aria-hidden="true" /> Hành chính (HC): {hcCount}
          </span>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={loadData}
          disabled={loading}
        >
          <RefreshCw size={14} className={loading ? 'spin' : ''} aria-hidden="true" />
          Làm mới
        </button>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="search-box" style={{ flex: '1 1 220px' }}>
          <Search size={15} className="search-icon" aria-hidden="true" />
          <input
            type="text"
            className="form-control"
            placeholder="Tìm theo tên hoặc mã NV..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="form-control"
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          style={{ width: 'auto', minWidth: 160 }}
        >
          <option value="">Tất cả bộ phận</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <select
          className="form-control"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          style={{ width: 'auto', minWidth: 150 }}
        >
          <option value="">Tất cả vai trò</option>
          {roles.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>

        <select
          className="form-control"
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value)}
          style={{ width: 'auto', minWidth: 170 }}
        >
          <option value="all">Tất cả chế độ</option>
          <option value="sp">Đang tính: Khoán SP</option>
          <option value="hc">Đang tính: Hành chính</option>
        </select>
      </div>

      <div className="table-card">
        <div className="table-responsive" style={{ maxHeight: 560, overflowY: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 50, textAlign: 'center' }}>STT</th>
                <th>Mã NV</th>
                <th>Họ và tên</th>
                <th>Bộ phận</th>
                <th style={{ textAlign: 'center' }}>Vai trò (HRM)</th>
                <th style={{ textAlign: 'center' }}>Đơn giá xưởng</th>
                <th style={{ textAlign: 'center', width: 250 }}>Chế độ tính lương</th>
              </tr>
            </thead>
            <tbody>
              {loading && workers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-muted">
                    Đang tải danh sách nhân sự...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-muted">
                    Không có nhân sự phù hợp bộ lọc
                  </td>
                </tr>
              ) : (
                filtered.map((w, idx) => {
                  const isBusy = savingCode === w.employeeCode;
                  const deptRate = rateMap[w.departmentName] || 0;
                  return (
                    <tr key={w.employeeCode}>
                      <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                      <td>
                        <strong>{w.employeeCode}</strong>
                      </td>
                      <td>{w.employeeName}</td>
                      <td>{w.departmentName || '—'}</td>
                      <td style={{ textAlign: 'center' }}>
                        <span className="badge">{w.positionName || '—'}</span>
                      </td>
                      <td style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                        {deptRate > 0 ? `${deptRate.toLocaleString('vi-VN')} đ/h` : '0 đ/h'}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <div
                          style={{
                            display: 'inline-flex',
                            background: '#f1f5f9',
                            padding: 3,
                            borderRadius: 8,
                            border: '1px solid #e2e8f0',
                            gap: 4,
                          }}
                        >
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleMode(w, true)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              padding: '5px 10px',
                              borderRadius: 6,
                              border: 'none',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              cursor: isBusy ? 'wait' : 'pointer',
                              background: w.isWorker ? '#16a34a' : 'transparent',
                              color: w.isWorker ? '#ffffff' : '#64748b',
                              transition: 'all 0.15s ease',
                            }}
                          >
                            <Factory size={13} aria-hidden="true" />
                            Khoán SP
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleMode(w, false)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              padding: '5px 10px',
                              borderRadius: 6,
                              border: 'none',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              cursor: isBusy ? 'wait' : 'pointer',
                              background: !w.isWorker ? '#2563eb' : 'transparent',
                              color: !w.isWorker ? '#ffffff' : '#64748b',
                              transition: 'all 0.15s ease',
                            }}
                          >
                            <Briefcase size={13} aria-hidden="true" />
                            Hành chính
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
