import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Users,
  Save,
  CheckSquare,
  ArrowRightLeft,
  Briefcase,
  X,
  Trash2,
} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import Toast from '../components/Toast';
import useToast from '../hooks/useToast';
import { apiGet, apiPost, apiDelete, thisMonthStr } from '../api';
import { useAuth } from '../context/AuthContext';

function getDaysInMonthArray(monthStr) {
  const [y, m] = monthStr.split('-').map(Number);
  const daysCount = new Date(y, m, 0).getDate();
  const dowLabels = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const arr = [];
  for (let d = 1; d <= daysCount; d++) {
    const date = `${monthStr}-${String(d).padStart(2, '0')}`;
    const dt = new Date(y, m - 1, d);
    arr.push({
      day: d,
      date,
      dow: dowLabels[dt.getDay()],
      isSunday: dt.getDay() === 0,
    });
  }
  return arr;
}

export default function DailyShiftPlanPage({ embedded = false }) {
  const { user } = useAuth();
  const role = user?.role || 'employee';
  const isManager = role === 'manager';
  const managerDept = user?.departmentName || '';
  const { toasts, showToast } = useToast();

  const [month, setMonth] = useState(thisMonthStr());
  const [employees, setEmployees] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [plans, setPlans] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [selectedDept, setSelectedDept] = useState(isManager ? managerDept : '');
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(false);

  // Modal state cho 1 ô (1 nhân sự - 1 ngày) hoặc gán hàng loạt
  const [modalOpen, setModalOpen] = useState(false);
  const [batchMode, setBatchMode] = useState(false);
  const [selectedEmpCodes, setSelectedEmpCodes] = useState([]);
  const [form, setForm] = useState({
    workDate: '',
    endDate: '',
    employeeCode: '',
    employeeName: '',
    shiftType: 'FIXED',
    shiftId: '',
    customStartTime: '12:00',
    customEndTime: '19:00',
    customBreakMinutes: 0,
    supportDepartment: '',
    adminHours: 0,
    note: '',
    existingPlanId: null,
  });

  const daysList = useMemo(() => getDaysInMonthArray(month), [month]);

  useEffect(() => {
    if (isManager && managerDept) {
      setSelectedDept(managerDept);
    }
  }, [isManager, managerDept]);

  const loadData = async () => {
    try {
      setLoading(true);
      const startDate = `${month}-01`;
      const endDate = `${month}-${String(daysList.length).padStart(2, '0')}`;

      const [empRes, shiftRes, planRes] = await Promise.all([
        apiGet('/api/v1/employees?status=active'),
        apiGet('/api/v1/settings/shifts'),
        apiGet(
          `/api/v1/settings/daily-plans?startDate=${startDate}&endDate=${endDate}${
            selectedDept ? `&department=${encodeURIComponent(selectedDept)}` : ''
          }`,
        ),
      ]);

      const empList = Array.isArray(empRes) ? empRes : empRes?.records || [];
      setEmployees(empList);
      setShifts(Array.isArray(shiftRes) ? shiftRes : []);
      setPlans(Array.isArray(planRes) ? planRes : []);

      const deptSet = new Set();
      empList.forEach((e) => {
        const d = (e.departmentName || e.TenPhongBan || '').trim();
        if (d) deptSet.add(d);
      });
      const sortedDepts = Array.from(deptSet).sort();
      setDepartments(sortedDepts);

      if (!selectedDept && sortedDepts.length > 0 && !isManager) {
        setSelectedDept(sortedDepts[0]);
      }
    } catch (err) {
      showToast(`Lỗi tải dữ liệu phân ca: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [month, selectedDept]);

  const planMap = useMemo(() => {
    const map = new Map();
    plans.forEach((p) => {
      map.set(`${p.employeeCode}_${p.workDate}`, p);
    });
    return map;
  }, [plans]);

  const filteredEmployees = useMemo(() => {
    const activeDept = isManager ? managerDept : selectedDept;
    return employees.filter((e) => {
      const code = (e.employeeCode || e.MaNhanVien || '').trim();
      const name = (e.employeeName || e.TenNhanVien || '').trim();
      const dept = (e.departmentName || e.TenPhongBan || '').trim();
      const matchDept = !activeDept || dept === activeDept;
      const q = searchText.toLowerCase().trim();
      const matchQ = !q || code.toLowerCase().includes(q) || name.toLowerCase().includes(q);
      return matchDept && matchQ;
    });
  }, [employees, isManager, managerDept, selectedDept, searchText]);

  const shiftMap = useMemo(() => {
    const m = new Map();
    shifts.forEach((s) => m.set(Number(s.id), s));
    return m;
  }, [shifts]);

  const openCellModal = (emp, dayMeta) => {
    const empCode = (emp.employeeCode || emp.MaNhanVien || '').trim();
    const empName = (emp.employeeName || emp.TenNhanVien || '').trim();
    const existing = planMap.get(`${empCode}_${dayMeta.date}`);
    setBatchMode(false);
    setForm({
      workDate: dayMeta.date,
      endDate: dayMeta.date,
      employeeCode: empCode,
      employeeName: empName,
      shiftType: existing?.shiftType || 'FIXED',
      shiftId: existing?.shiftId || (shifts[0]?.id ? String(shifts[0].id) : ''),
      customStartTime: existing?.customStartTime || '12:00',
      customEndTime: existing?.customEndTime || '19:00',
      customBreakMinutes: existing?.customBreakMinutes ?? 0,
      supportDepartment: existing?.supportDepartment || '',
      adminHours: existing?.adminHours ?? 0,
      note: existing?.note || '',
      existingPlanId: existing?.id || null,
    });
    setModalOpen(true);
  };

  const openBatchModal = () => {
    if (selectedEmpCodes.length === 0) {
      showToast('Vui lòng tick chọn ít nhất 1 nhân sự để phân ca hàng loạt!', 'warning');
      return;
    }
    setBatchMode(true);
    setForm({
      workDate: `${month}-01`,
      endDate: `${month}-${String(daysList.length).padStart(2, '0')}`,
      employeeCode: '',
      employeeName: `${selectedEmpCodes.length} nhân sự đã chọn`,
      shiftType: 'FIXED',
      shiftId: shifts[0]?.id ? String(shifts[0].id) : '',
      customStartTime: '12:00',
      customEndTime: '19:00',
      customBreakMinutes: 0,
      supportDepartment: '',
      adminHours: 0,
      note: '',
      existingPlanId: null,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const basePayload = {
        shiftType: form.shiftType,
        shiftId: form.shiftType === 'FIXED' && form.shiftId ? Number(form.shiftId) : null,
        customStartTime: form.shiftType === 'FLEXIBLE' ? form.customStartTime : null,
        customEndTime: form.shiftType === 'FLEXIBLE' ? form.customEndTime : null,
        customBreakMinutes: form.shiftType === 'FLEXIBLE' ? Number(form.customBreakMinutes || 0) : 0,
        supportDepartment: form.supportDepartment || null,
        adminHours: Number(form.adminHours || 0),
        note: form.note || null,
      };

      if (!batchMode) {
        await apiPost('/api/v1/settings/daily-plans', {
          ...basePayload,
          workDate: form.workDate,
          employeeCode: form.employeeCode,
        });
        showToast(`Đã lưu phân ca ngày ${form.workDate} cho ${form.employeeName}!`, 'success');
      } else {
        const start = new Date(`${form.workDate}T00:00:00`);
        const end = new Date(`${form.endDate}T00:00:00`);
        if (end < start) {
          showToast('Ngày kết thúc phải >= ngày bắt đầu!', 'error');
          setLoading(false);
          return;
        }
        const items = [];
        for (let dt = new Date(start); dt <= end; dt.setDate(dt.getDate() + 1)) {
          const dStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
            dt.getDate(),
          ).padStart(2, '0')}`;
          for (const empCode of selectedEmpCodes) {
            items.push({
              ...basePayload,
              workDate: dStr,
              employeeCode: empCode,
            });
          }
        }
        await apiPost('/api/v1/settings/daily-plans/batch', { items });
        showToast(
          `Đã phân ca hàng loạt ${items.length} lượt (${selectedEmpCodes.length} nhân sự)!`,
          'success',
        );
      }

      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(`Lỗi lưu phân ca: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePlan = async () => {
    if (!form.existingPlanId) return;
    try {
      setLoading(true);
      await apiDelete(`/api/v1/settings/daily-plans/${form.existingPlanId}`);
      showToast('Đã xóa phân ca ngày, quay về nhận diện ca mặc định.', 'info');
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(`Lỗi xóa: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const toggleSelectAll = () => {
    if (selectedEmpCodes.length === filteredEmployees.length) {
      setSelectedEmpCodes([]);
    } else {
      setSelectedEmpCodes(
        filteredEmployees.map((e) => (e.employeeCode || e.MaNhanVien || '').trim()),
      );
    }
  };

  const toggleEmp = (code) => {
    setSelectedEmpCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  const changeMonth = (delta) => {
    const [y, m] = month.split('-').map(Number);
    const dt = new Date(y, m - 1 + delta, 1);
    setMonth(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`);
  };

  return (
    <div className={embedded ? '' : 'page'}>
      <Toast toasts={toasts} />
      {!embedded && (
        <PageHeader
          title="Phân ca linh hoạt & Điều động bộ phận"
          subtitle={
            isManager
              ? `Quản đốc / Trưởng bộ phận: Cài đặt ca cố định hoặc ca linh hoạt theo giờ, điều động hỗ trợ và set giờ Hành chính cho nhân sự ${managerDept}`
              : 'Lập lịch phân ca từng người từng ngày, ca linh hoạt tùy chỉnh giờ, điều động hỗ trợ giữa các bộ phận & thiết lập giờ Hành chính'
          }
        />
      )}

      {/* Thanh công cụ lọc & thao tác */}
      <div
        className="panel"
        style={{
          padding: '14px 16px',
          marginBottom: '16px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '12px',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <button type="button" className="btn btn-sm btn-secondary" onClick={() => changeMonth(-1)}>
              <ChevronLeft size={16} />
            </button>
            <input
              type="month"
              className="form-control"
              style={{ width: '150px' }}
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
            <button type="button" className="btn btn-sm btn-secondary" onClick={() => changeMonth(1)}>
              <ChevronRight size={16} />
            </button>
          </div>

          <select
            className="form-control"
            style={{ width: '190px' }}
            value={isManager ? managerDept : selectedDept}
            disabled={isManager}
            onChange={(e) => setSelectedDept(e.target.value)}
          >
            {!isManager && <option value="">-- Tất cả bộ phận --</option>}
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <input
            type="text"
            className="form-control"
            style={{ width: '210px' }}
            placeholder="Tìm mã NV / họ tên..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={openBatchModal}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <CheckSquare size={15} />
            Phân ca hàng loạt ({selectedEmpCodes.length})
          </button>
        </div>
      </div>

      {/* Chú thích */}
      <div
        style={{
          display: 'flex',
          gap: '16px',
          flexWrap: 'wrap',
          fontSize: '0.78rem',
          color: '#475569',
          marginBottom: '12px',
          padding: '8px 12px',
          background: '#f8fafc',
          borderRadius: '8px',
          border: '1px solid #e2e8f0',
        }}
      >
        <span>💡 <b>Bấm trực tiếp vào từng ô ngày</b> để set:</span>
        <span>• <b style={{ color: '#1d4ed8' }}>Ca mẫu / Ca linh hoạt (VD 12:00-19:00)</b></span>
        <span>• <b style={{ color: '#c2410c' }}>Hỗ trợ bộ phận khác</b> (tính giá & hệ số bộ phận hỗ trợ)</span>
        <span>• <b style={{ color: '#0f766e' }}>Giờ HC</b> (trừ khỏi giờ Lương Sản phẩm)</span>
      </div>

      {/* Bảng lưới ma trận Nhân sự x Ngày */}
      <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-responsive" style={{ maxHeight: '68vh' }}>
          <table className="data-table" style={{ fontSize: '0.76rem', borderCollapse: 'separate', borderSpacing: 0 }}>
            <thead style={{ position: 'sticky', top: 0, zIndex: 10, background: '#f1f5f9' }}>
              <tr>
                <th style={{ position: 'sticky', left: 0, zIndex: 11, background: '#f1f5f9', width: '36px', textAlign: 'center' }}>
                  <input
                    type="checkbox"
                    checked={filteredEmployees.length > 0 && selectedEmpCodes.length === filteredEmployees.length}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th style={{ position: 'sticky', left: '36px', zIndex: 11, background: '#f1f5f9', minWidth: '170px' }}>
                  Nhân sự ({filteredEmployees.length})
                </th>
                {daysList.map((d) => (
                  <th
                    key={d.date}
                    style={{
                      minWidth: '72px',
                      textAlign: 'center',
                      background: d.isSunday ? '#fef2f2' : '#f1f5f9',
                      color: d.isSunday ? '#dc2626' : '#334155',
                    }}
                  >
                    <div>{d.day}</div>
                    <div style={{ fontSize: '0.68rem', fontWeight: 500 }}>{d.dow}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredEmployees.map((emp) => {
                const empCode = (emp.employeeCode || emp.MaNhanVien || '').trim();
                const empName = (emp.employeeName || emp.TenNhanVien || '').trim();
                const empDept = (emp.departmentName || emp.TenPhongBan || '').trim();
                const checked = selectedEmpCodes.includes(empCode);

                return (
                  <tr key={empCode}>
                    <td style={{ position: 'sticky', left: 0, zIndex: 5, background: '#ffffff', textAlign: 'center' }}>
                      <input type="checkbox" checked={checked} onChange={() => toggleEmp(empCode)} />
                    </td>
                    <td style={{ position: 'sticky', left: '36px', zIndex: 5, background: '#ffffff' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{empName}</div>
                      <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                        {empCode} • {empDept}
                      </div>
                    </td>
                    {daysList.map((d) => {
                      const plan = planMap.get(`${empCode}_${d.date}`);
                      let label = '';
                      let bg = d.isSunday ? '#fff5f5' : '#ffffff';
                      let color = '#94a3b8';

                      if (plan) {
                        if (plan.shiftType === 'OFF') {
                          label = 'Nghỉ';
                          bg = '#f1f5f9';
                          color = '#64748b';
                        } else if (plan.shiftType === 'FLEXIBLE') {
                          label = `${plan.customStartTime}-${plan.customEndTime}`;
                          bg = '#eff6ff';
                          color = '#1d4ed8';
                        } else {
                          const sObj = shiftMap.get(Number(plan.shiftId));
                          label = sObj ? sObj.code : 'Ca';
                          bg = '#ecfdf5';
                          color = '#047857';
                        }
                      }

                      return (
                        <td
                          key={d.date}
                          onClick={() => openCellModal(emp, d)}
                          style={{
                            cursor: 'pointer',
                            textAlign: 'center',
                            background: bg,
                            padding: '4px',
                            borderLeft: '1px solid #f1f5f9',
                            verticalAlign: 'middle',
                          }}
                          title="Bấm để cài đặt ca / hỗ trợ / giờ HC"
                        >
                          {plan ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', alignItems: 'center' }}>
                              <span style={{ fontWeight: 700, color, fontSize: '0.72rem' }}>{label}</span>
                              {plan.supportDepartment && (
                                <span
                                  style={{
                                    fontSize: '0.64rem',
                                    background: '#ffedd5',
                                    color: '#c2410c',
                                    padding: '1px 4px',
                                    borderRadius: '4px',
                                    fontWeight: 700,
                                  }}
                                >
                                  HT:{plan.supportDepartment}
                                </span>
                              )}
                              {Number(plan.adminHours) > 0 && (
                                <span
                                  style={{
                                    fontSize: '0.64rem',
                                    background: '#ccfbf1',
                                    color: '#0f766e',
                                    padding: '1px 4px',
                                    borderRadius: '4px',
                                    fontWeight: 700,
                                  }}
                                >
                                  HC:{plan.adminHours}h
                                </span>
                              )}
                            </div>
                          ) : (
                            <span style={{ color: '#cbd5e1', fontSize: '0.7rem' }}>+</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal thiết lập phân ca / linh hoạt / hỗ trợ / giờ HC */}
      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '520px' }}>
            <div className="modal-header">
              <h4 style={{ margin: 0, fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Clock size={18} style={{ color: '#2563eb' }} />
                {batchMode ? 'Phân ca & Điều động hàng loạt' : `Phân ca ngày ${form.workDate}`}
              </h4>
              <button type="button" className="btn btn-sm btn-secondary" onClick={() => setModalOpen(false)}>
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSave} style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ background: '#f8fafc', padding: '10px 12px', borderRadius: '8px', fontSize: '0.86rem' }}>
                <strong>Đối tượng:</strong> {form.employeeName}{' '}
                {!batchMode && <span style={{ color: '#64748b' }}>({form.employeeCode})</span>}
              </div>

              {batchMode && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label className="form-label" style={{ fontWeight: 600 }}>Từ ngày</label>
                    <input
                      type="date"
                      className="form-control"
                      value={form.workDate}
                      onChange={(e) => setForm({ ...form, workDate: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontWeight: 600 }}>Đến ngày</label>
                    <input
                      type="date"
                      className="form-control"
                      value={form.endDate}
                      onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                      required
                    />
                  </div>
                </div>
              )}

              {/* Chế độ ca */}
              <div>
                <label className="form-label" style={{ fontWeight: 600 }}>Chế độ ca làm việc</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {[
                    { id: 'FIXED', label: 'Ca chuẩn' },
                    { id: 'FLEXIBLE', label: 'Ca linh hoạt (Tự nhập giờ)' },
                    { id: 'OFF', label: 'Nghỉ phân ca' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`btn btn-sm ${form.shiftType === opt.id ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setForm({ ...form, shiftType: opt.id })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {form.shiftType === 'FIXED' && (
                <div>
                  <label className="form-label" style={{ fontWeight: 600 }}>Chọn ca làm việc</label>
                  <select
                    className="form-control"
                    value={form.shiftId}
                    onChange={(e) => setForm({ ...form, shiftId: e.target.value })}
                  >
                    {shifts.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.startTime} - {s.endTime})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {form.shiftType === 'FLEXIBLE' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', background: '#eff6ff', padding: '12px', borderRadius: '8px' }}>
                  <div>
                    <label className="form-label" style={{ fontWeight: 600, fontSize: '0.8rem' }}>Giờ vào</label>
                    <input
                      type="time"
                      className="form-control"
                      value={form.customStartTime}
                      onChange={(e) => setForm({ ...form, customStartTime: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontWeight: 600, fontSize: '0.8rem' }}>Giờ về</label>
                    <input
                      type="time"
                      className="form-control"
                      value={form.customEndTime}
                      onChange={(e) => setForm({ ...form, customEndTime: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontWeight: 600, fontSize: '0.8rem' }}>Nghỉ giữa ca (phút)</label>
                    <input
                      type="number"
                      min="0"
                      max="240"
                      className="form-control"
                      value={form.customBreakMinutes}
                      onChange={(e) => setForm({ ...form, customBreakMinutes: Number(e.target.value) })}
                    />
                  </div>
                </div>
              )}

              {/* Hỗ trợ bộ phận khác & Giờ Hành chính */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label className="form-label" style={{ fontWeight: 600 }}>
                    Đi hỗ trợ bộ phận khác
                  </label>
                  <select
                    className="form-control"
                    value={form.supportDepartment}
                    onChange={(e) => setForm({ ...form, supportDepartment: e.target.value })}
                  >
                    <option value="">-- Làm tại bộ phận gốc --</option>
                    {departments.map((d) => (
                      <option key={d} value={d}>
                        Hỗ trợ: {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="form-label" style={{ fontWeight: 600 }}>
                    Giờ Hành chính (HC) set ngày này
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    min="0"
                    max="24"
                    className="form-control"
                    value={form.adminHours}
                    onChange={(e) => setForm({ ...form, adminHours: Number(e.target.value) })}
                  />
                  <small style={{ color: '#64748b', fontSize: '0.73rem' }}>
                    Giờ SP = Tổng giờ máy chấm công - Giờ HC
                  </small>
                </div>
              </div>

              <div>
                <label className="form-label" style={{ fontWeight: 600 }}>Ghi chú</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                  placeholder="VD: Hỗ trợ đóng gói PX2, họp an toàn 2h..."
                />
              </div>

              <div className="modal-footer" style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px' }}>
                {!batchMode && form.existingPlanId ? (
                  <button type="button" className="btn btn-secondary" style={{ color: '#dc2626' }} onClick={handleDeletePlan}>
                    <Trash2 size={15} /> Xóa phân ca ngày này
                  </button>
                ) : (
                  <div />
                )}
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                    Đóng
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={loading}>
                    <Save size={15} /> Lưu phân ca
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
