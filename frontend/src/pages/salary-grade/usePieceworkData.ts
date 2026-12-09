import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { apiDelete, apiGet, apiPost } from '../../api';
import type { ToastType } from '../../hooks/useToast';
import {
  type DepartmentPieceworkRate,
  type DeptRateFormState,
  type PieceworkWorker,
  type SkillGrade,
  type SkillGradeFormState,
  type WorkerFilterType,
  getErrorMessage,
} from './types';

type ShowToastFn = (message: string, type?: ToastType) => void;

export function usePieceworkData(isHrRole: boolean, showToast: ShowToastFn) {
  const [departmentRates, setDepartmentRates] = useState<DepartmentPieceworkRate[]>([]);
  const [skillGrades, setSkillGrades] = useState<SkillGrade[]>([]);
  const [workers, setWorkers] = useState<PieceworkWorker[]>([]);
  const [workerFilter, setWorkerFilter] = useState<WorkerFilterType>('ALL');
  const [workerDeptFilter, setWorkerDeptFilter] = useState('');
  const [workerSearch, setWorkerSearch] = useState('');

  const [deptRateModalOpen, setDeptRateModalOpen] = useState(false);
  const [deptRateForm, setDeptRateForm] = useState<DeptRateFormState>({
    departmentName: '',
    baseHourlyRate: 38000,
    supportSkillMultiplier: 1.0,
    description: '',
  });

  const [skillGradeModalOpen, setSkillGradeModalOpen] = useState(false);
  const [skillGradeForm, setSkillGradeForm] = useState<SkillGradeFormState>({
    code: '',
    name: '',
    multiplier: 1.0,
    description: '',
  });

  const loadPieceworkData = useCallback(async () => {
    if (isHrRole) return;
    try {
      const [ratesRes, skillRes, workersRes] = await Promise.all([
        apiGet<DepartmentPieceworkRate[] | null>('/api/v1/payroll/piecework-rates'),
        apiGet<SkillGrade[] | null>('/api/v1/payroll/skill-grades'),
        apiGet<PieceworkWorker[] | null>('/api/v1/payroll/workers'),
      ]);
      setDepartmentRates(ratesRes || []);
      setSkillGrades(skillRes || []);
      setWorkers(workersRes || []);
    } catch (err) {
      showToast(`Lỗi tải dữ liệu lương khoán: ${getErrorMessage(err)}`, 'error');
    }
  }, [isHrRole, showToast]);

  useEffect(() => {
    if (!isHrRole) {
      void loadPieceworkData();
    }
  }, [isHrRole, loadPieceworkData]);

  const handleSaveDeptRate = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      if (!deptRateForm.departmentName.trim()) {
        showToast('Vui lòng nhập tên phòng ban / phân xưởng', 'warning');
        return;
      }
      try {
        await apiPost('/api/v1/payroll/piecework-rates', {
          departmentName: deptRateForm.departmentName.trim(),
          baseHourlyRate: Number(deptRateForm.baseHourlyRate),
          supportSkillMultiplier: Number(deptRateForm.supportSkillMultiplier || 1.0),
          description: deptRateForm.description,
        });
        showToast(`Đã lưu định mức khoán bộ phận ${deptRateForm.departmentName}`, 'success');
        setDeptRateModalOpen(false);
        void loadPieceworkData();
      } catch (err) {
        showToast(`Lỗi lưu định mức khoán: ${getErrorMessage(err)}`, 'error');
      }
    },
    [deptRateForm, loadPieceworkData, showToast],
  );

  const handleDeleteDeptRate = useCallback(
    async (deptName: string) => {
      if (!window.confirm(`Bạn có chắc muốn xóa định mức khoán của bộ phận ${deptName}?`)) return;
      try {
        await apiDelete(`/api/v1/payroll/piecework-rates/${encodeURIComponent(deptName)}`);
        showToast(`Đã xóa định mức khoán của ${deptName}`, 'success');
        void loadPieceworkData();
      } catch (err) {
        showToast(`Lỗi xóa: ${getErrorMessage(err)}`, 'error');
      }
    },
    [loadPieceworkData, showToast],
  );

  const handleSaveSkillGrade = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      if (!skillGradeForm.code.trim() || !skillGradeForm.name.trim()) {
        showToast('Vui lòng nhập đầy đủ mã và tên bậc tay nghề', 'warning');
        return;
      }
      try {
        await apiPost('/api/v1/payroll/skill-grades', {
          code: skillGradeForm.code.trim().toUpperCase(),
          name: skillGradeForm.name.trim(),
          multiplier: Number(skillGradeForm.multiplier),
          description: skillGradeForm.description,
        });
        showToast(`Đã lưu bậc tay nghề ${skillGradeForm.name}`, 'success');
        setSkillGradeModalOpen(false);
        void loadPieceworkData();
      } catch (err) {
        showToast(`Lỗi lưu bậc tay nghề: ${getErrorMessage(err)}`, 'error');
      }
    },
    [loadPieceworkData, showToast, skillGradeForm],
  );

  const handleDeleteSkillGrade = useCallback(
    async (code: string, name: string) => {
      if (!window.confirm(`Bạn có chắc muốn xóa bậc tay nghề "${name}" (${code})?`)) return;
      try {
        await apiDelete(`/api/v1/payroll/skill-grades/${encodeURIComponent(code)}`);
        showToast(`Đã xóa bậc tay nghề ${name}`, 'success');
        void loadPieceworkData();
      } catch (err) {
        showToast(`Lỗi xóa: ${getErrorMessage(err)}`, 'error');
      }
    },
    [loadPieceworkData, showToast],
  );

  const handleSaveWorkerAssignment = useCallback(
    async (worker: PieceworkWorker) => {
      try {
        await apiPost('/api/v1/payroll/workers', {
          employeeCode: worker.employeeCode,
          isWorker: Boolean(worker.isWorker),
          skillGradeCode: worker.skillGradeCode || 'BAC_1',
          skillMultiplier: Number(worker.skillMultiplier || 1.0),
          customPieceworkHourlyRate: worker.customPieceworkHourlyRate
            ? Number(worker.customPieceworkHourlyRate)
            : null,
        });
        showToast(`Đã cập nhật bậc thợ cho ${worker.employeeName}`, 'success');
        void loadPieceworkData();
      } catch (err) {
        showToast(`Lỗi lưu phân loại: ${getErrorMessage(err)}`, 'error');
      }
    },
    [loadPieceworkData, showToast],
  );

  const handleWorkerFieldChange = useCallback(
    <K extends keyof PieceworkWorker>(
      employeeCode: string,
      field: K,
      value: PieceworkWorker[K],
    ) => {
      setWorkers((prev) =>
        prev.map((w) => {
          if (w.employeeCode !== employeeCode) return w;
          const updated: PieceworkWorker = { ...w, [field]: value };
          if (field === 'skillGradeCode') {
            const sg = skillGrades.find((s) => s.code === value);
            if (sg) {
              updated.skillMultiplier = sg.multiplier;
              updated.skillGradeName = sg.name;
            }
          }
          return updated;
        }),
      );
    },
    [skillGrades],
  );

  const filteredWorkers = useMemo(() => {
    return workers.filter((w) => {
      if (workerFilter === 'WORKER' && !w.isWorker) return false;
      if (workerFilter === 'OFFICE' && w.isWorker) return false;
      if (workerDeptFilter && w.departmentName !== workerDeptFilter) return false;
      if (workerSearch) {
        const q = workerSearch.toLowerCase().trim();
        return (
          w.employeeName?.toLowerCase().includes(q) ||
          w.employeeCode?.toLowerCase().includes(q) ||
          w.departmentName?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [workers, workerFilter, workerDeptFilter, workerSearch]);

  return {
    departmentRates,
    skillGrades,
    workers,
    filteredWorkers,
    workerFilter,
    setWorkerFilter,
    workerDeptFilter,
    setWorkerDeptFilter,
    workerSearch,
    setWorkerSearch,
    deptRateModalOpen,
    setDeptRateModalOpen,
    deptRateForm,
    setDeptRateForm,
    skillGradeModalOpen,
    setSkillGradeModalOpen,
    skillGradeForm,
    setSkillGradeForm,
    handleSaveDeptRate,
    handleDeleteDeptRate,
    handleSaveSkillGrade,
    handleDeleteSkillGrade,
    handleSaveWorkerAssignment,
    handleWorkerFieldChange,
  };
}
