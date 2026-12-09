import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiDelete, apiGet, apiPost } from '../../api';
import type { ToastType } from '../../hooks/useToast';
import { exportToExcel } from '../../utils/export';
import {
  type AssessmentRecord,
  type Competency,
  type CompetencyFormState,
  type EmployeeSalary,
  type GradeFormState,
  type ImportFormState,
  type PositionFramework,
  type PositionModalFormState,
  type PositionStandardApiItem,
  type PositionStandardSelection,
  type SalaryGrade,
  type SalaryGradeStats,
  type StatusCounts,
  getErrorMessage,
} from './types';

type ShowToastFn = (message: string, type?: ToastType) => void;

export function useSalaryGradeData(showToast: ShowToastFn) {
  const [loading, setLoading] = useState(false);
  const [grades, setGrades] = useState<SalaryGrade[]>([]);
  const [salaries, setSalaries] = useState<EmployeeSalary[]>([]);
  const [positions, setPositions] = useState<PositionFramework[]>([]);
  const [dictionary, setDictionary] = useState<Competency[]>([]);
  const [assessments, setAssessments] = useState<AssessmentRecord[]>([]);

  const loadGrades = useCallback(async () => {
    try {
      const res = await apiGet<SalaryGrade[] | null>('/api/v1/payroll/grades');
      setGrades(res || []);
    } catch (err) {
      showToast(`Lỗi tải ngạch lương: ${getErrorMessage(err)}`, 'error');
    }
  }, [showToast]);

  const loadSalaries = useCallback(async () => {
    try {
      const res = await apiGet<EmployeeSalary[] | null>('/api/v1/payroll/salaries');
      setSalaries(res || []);
    } catch (err) {
      showToast(`Lỗi tải danh sách nhân sự: ${getErrorMessage(err)}`, 'error');
    }
  }, [showToast]);

  const loadPositions = useCallback(async () => {
    try {
      const res = await apiGet<PositionFramework[] | null>('/api/v1/payroll/positions');
      setPositions(res || []);
    } catch (err) {
      showToast(`Lỗi tải danh mục vị trí: ${getErrorMessage(err)}`, 'error');
    }
  }, [showToast]);

  const loadDictionary = useCallback(async () => {
    try {
      const res = await apiGet<Competency[] | null>('/api/v1/payroll/competencies');
      setDictionary(res || []);
    } catch (err) {
      showToast(`Lỗi tải từ điển năng lực: ${getErrorMessage(err)}`, 'error');
    }
  }, [showToast]);

  const loadAssessments = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiGet<AssessmentRecord[] | null>('/api/v1/payroll/assessments');
      setAssessments(res || []);
    } catch (err) {
      showToast(`Lỗi tải danh sách đánh giá BM01_P2: ${getErrorMessage(err)}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadGrades();
    void loadSalaries();
    void loadPositions();
    void loadDictionary();
    void loadAssessments();
  }, [loadGrades, loadSalaries, loadPositions, loadDictionary, loadAssessments]);

  const departments = useMemo(() => {
    const set = new Set<string>();
    salaries.forEach((s) => {
      if (s.departmentName) set.add(s.departmentName);
    });
    return Array.from(set).sort();
  }, [salaries]);

  const statusCounts = useMemo<StatusCounts>(() => {
    const counts: StatusCounts = {
      ALL: assessments.length,
      PENDING_REVIEW: 0,
      MANAGER_CONFIRMED: 0,
      HR_APPROVED: 0,
      DRAFT: 0,
    };
    assessments.forEach((a) => {
      if (a.status === 'PENDING_REVIEW' || a.status === 'DEPT_HEAD_SUBMITTED') {
        counts.PENDING_REVIEW++;
      } else if (a.status === 'MANAGER_CONFIRMED') {
        counts.MANAGER_CONFIRMED++;
      } else if (a.status === 'HR_APPROVED') {
        counts.HR_APPROVED++;
      } else if (a.status === 'DRAFT') {
        counts.DRAFT++;
      }
    });
    return counts;
  }, [assessments]);

  const assessedCodeSet = useMemo(
    () => new Set(assessments.map((a) => a.employeeCode)),
    [assessments],
  );

  const stats = useMemo<SalaryGradeStats>(() => {
    const totalEmp = salaries.length;
    const evaluatedEmp = assessments.length;
    const qualifiedEmp = assessments.filter((a) => Number(a.p2Rate) >= 1.0).length;
    const subQualifiedEmp = assessments.filter((a) => Number(a.p2Rate) < 1.0).length;
    const pendingReviewEmp = statusCounts.PENDING_REVIEW;
    const approvedEmp = statusCounts.HR_APPROVED;
    return {
      totalEmp,
      evaluatedEmp,
      qualifiedEmp,
      subQualifiedEmp,
      pendingReviewEmp,
      approvedEmp,
    };
  }, [salaries, assessments, statusCounts]);

  const handleDownloadTemplate = useCallback(() => {
    const headers = [
      'Stt',
      'Mã năng lực',
      'Mã năng lực nhánh',
      'Tên năng lực',
      'Khái niệm',
      'Trọng số',
      'Cấp độ chuẩn',
      'Hạng mục',
      'Cấp độ 1',
      'Cấp độ 2',
      'Cấp độ 3',
      'Cấp độ 4',
      'Cấp độ 5',
    ];

    const rows = dictionary.map((c, idx) => {
      const l1 = c.levels?.[0]?.concept || 'Nhận biết cơ bản';
      const l2 = c.levels?.[1]?.concept || 'Hiểu có hệ thống';
      const l3 = c.levels?.[2]?.concept || 'Ứng dụng thực tiễn';
      const l4 = c.levels?.[3]?.concept || 'Phân tích tổng hợp';
      const l5 = c.levels?.[4]?.concept || 'Đánh giá sáng tạo';
      return [
        idx + 1,
        c.code,
        `${c.code}-1`,
        c.name,
        c.definition || '',
        1,
        3,
        'Khái niệm cấp độ',
        l1,
        l2,
        l3,
        l4,
        l5,
      ];
    });

    exportToExcel('Template_Khung_Nang_Luc_Vi_Tri', headers, rows, 'Template_Khung_NL');
    showToast('Đã tải file Excel template mẫu khung năng lực vị trí!', 'success');
  }, [dictionary, showToast]);

  const handleImportCsv = useCallback(
    async (importForm: ImportFormState): Promise<boolean> => {
      if (!importForm.positionCode || !importForm.positionName || !importForm.csvContent) {
        showToast('Vui lòng nhập đầy đủ Mã vị trí, Tên vị trí và nội dung file CSV!', 'warning');
        return false;
      }
      try {
        setLoading(true);
        const res = await apiPost<{ message?: string }>('/api/v1/payroll/positions/import-csv', importForm);
        showToast(res?.message || 'Import khung năng lực thành công!', 'success');
        void loadPositions();
        void loadDictionary();
        return true;
      } catch (err) {
        showToast(`Lỗi import: ${getErrorMessage(err)}`, 'error');
        return false;
      } finally {
        setLoading(false);
      }
    },
    [loadDictionary, loadPositions, showToast],
  );

  const handleSaveCompetency = useCallback(
    async (competencyForm: CompetencyFormState): Promise<boolean> => {
      if (!competencyForm.code || !competencyForm.name) {
        showToast('Mã và Tên năng lực không được để trống!', 'warning');
        return false;
      }
      try {
        setLoading(true);
        const res = await apiPost<{ message?: string }>('/api/v1/payroll/competencies', competencyForm);
        showToast(res?.message || 'Đã lưu năng lực thành công!', 'success');
        void loadDictionary();
        return true;
      } catch (err) {
        showToast(`Lỗi lưu năng lực: ${getErrorMessage(err)}`, 'error');
        return false;
      } finally {
        setLoading(false);
      }
    },
    [loadDictionary, showToast],
  );

  const handleDeleteCompetency = useCallback(
    async (code: string) => {
      if (!window.confirm(`Bạn có chắc chắn muốn xóa năng lực "${code}" khỏi từ điển?`)) return;
      try {
        const res = await apiDelete<{ message?: string }>(`/api/v1/payroll/competencies/${code}`);
        showToast(res?.message || 'Đã xóa năng lực!', 'success');
        void loadDictionary();
      } catch (err) {
        showToast(`Lỗi xóa: ${getErrorMessage(err)}`, 'error');
      }
    },
    [loadDictionary, showToast],
  );

  const handleSaveGrade = useCallback(
    async (gradeForm: GradeFormState): Promise<boolean> => {
      if (!gradeForm.code || !gradeForm.name) {
        showToast('Vui lòng điền mã và tên ngạch lương!', 'warning');
        return false;
      }
      try {
        setLoading(true);
        const res = await apiPost<{ message?: string }>('/api/v1/payroll/grades', gradeForm);
        showToast(res?.message || 'Đã lưu ngạch bậc lương thành công!', 'success');
        void loadGrades();
        return true;
      } catch (err) {
        showToast(`Lỗi: ${getErrorMessage(err)}`, 'error');
        return false;
      } finally {
        setLoading(false);
      }
    },
    [loadGrades, showToast],
  );

  const handleDeleteGrade = useCallback(
    async (gradeCode: string, gradeName: string) => {
      if (
        !window.confirm(
          `Bạn có chắc chắn muốn xóa ngạch lương "${gradeName}" (${gradeCode}) không?\n\nLưu ý: Chỉ có thể xóa các ngạch chưa có nhân sự hoặc hồ sơ BM01_P2 nào áp dụng.`,
        )
      ) {
        return;
      }
      try {
        setLoading(true);
        const res = await apiDelete<{ message?: string }>(
          `/api/v1/payroll/grades/${encodeURIComponent(gradeCode)}`,
        );
        showToast(res?.message || `Đã xóa ngạch lương ${gradeCode} thành công!`, 'success');
        await loadGrades();
      } catch (err) {
        showToast(`Lỗi xóa ngạch lương: ${getErrorMessage(err)}`, 'error');
      } finally {
        setLoading(false);
      }
    },
    [loadGrades, showToast],
  );

  const handleQuickStatusChange = useCallback(
    async (assessmentId: number | string, targetStatus: string, empName: string) => {
      try {
        setLoading(true);
        const note =
          targetStatus === 'MANAGER_CONFIRMED'
            ? 'Quản lý trực tiếp xác nhận đã kiểm tra thực tế'
            : targetStatus === 'HR_APPROVED'
              ? 'HR & BGĐ phê duyệt áp dụng tỷ lệ P2 vào bảng lương'
              : 'Cập nhật trạng thái';
        const res = await apiPost<{ message?: string }>(
          `/api/v1/payroll/assessments/${assessmentId}/status`,
          { status: targetStatus, note },
        );
        showToast(res?.message || `Đã cập nhật trạng thái hồ sơ của ${empName}!`, 'success');
        await loadAssessments();
        if (targetStatus === 'HR_APPROVED') {
          await loadSalaries();
        }
      } catch (err) {
        showToast(`Lỗi duyệt hồ sơ: ${getErrorMessage(err)}`, 'error');
      } finally {
        setLoading(false);
      }
    },
    [loadAssessments, loadSalaries, showToast],
  );

  const fetchPositionStandards = useCallback(
    async (positionCode: string): Promise<PositionStandardApiItem[] | null> => {
      try {
        setLoading(true);
        const res = await apiGet<PositionStandardApiItem[] | null>(
          `/api/v1/payroll/positions/${encodeURIComponent(positionCode)}/standards`,
        );
        return res || [];
      } catch (err) {
        showToast(`Lỗi tải khung tiêu chuẩn vị trí: ${getErrorMessage(err)}`, 'error');
        return null;
      } finally {
        setLoading(false);
      }
    },
    [showToast],
  );

  const handleDeletePositionFramework = useCallback(
    async (positionCode: string, positionName: string) => {
      if (
        !window.confirm(
          `Bạn có chắc chắn muốn xóa bộ khung tiêu chuẩn của vị trí "${positionName}" (${positionCode}) không?\n\nThao tác này sẽ xóa tất cả các tiêu chí đã cài đặt cho vị trí này.`,
        )
      ) {
        return;
      }
      try {
        setLoading(true);
        const res = await apiDelete<{ message?: string }>(
          `/api/v1/payroll/positions/${encodeURIComponent(positionCode)}`,
        );
        showToast(res?.message || `Đã xóa khung vị trí ${positionCode}!`, 'success');
        await loadPositions();
      } catch (err) {
        showToast(`Lỗi xóa khung vị trí: ${getErrorMessage(err)}`, 'error');
      } finally {
        setLoading(false);
      }
    },
    [loadPositions, showToast],
  );

  const savePositionStandards = useCallback(
    async (
      positionModalForm: PositionModalFormState,
      posStandardsMap: Record<string, PositionStandardSelection>,
    ): Promise<boolean> => {
      if (!positionModalForm.positionCode || !positionModalForm.positionName) {
        showToast('Vui lòng nhập đầy đủ mã vị trí và tên vị trí!', 'warning');
        return false;
      }

      const selectedItems: Array<{
        competencyCode: string;
        weight: number;
        targetLevel: number;
        sortOrder: number;
      }> = [];
      Object.keys(posStandardsMap).forEach((code, idx) => {
        const it = posStandardsMap[code];
        if (it && it.selected) {
          selectedItems.push({
            competencyCode: code,
            weight: Math.max(1, Number(it.weight) || 1),
            targetLevel: Math.max(1, Math.min(5, Number(it.targetLevel) || 3)),
            sortOrder: idx + 1,
          });
        }
      });

      if (selectedItems.length === 0) {
        showToast('Vui lòng chọn ít nhất 1 tiêu chí năng lực cho vị trí!', 'warning');
        return false;
      }

      try {
        const res = await apiPost<{ message?: string }>('/api/v1/payroll/positions/standards', {
          positionCode: positionModalForm.positionCode.trim().toUpperCase().replace(/\s+/g, '_'),
          positionName: positionModalForm.positionName.trim(),
          items: selectedItems,
        });
        showToast(res?.message || 'Đã lưu khung tiêu chuẩn vị trí thành công!', 'success');
        await loadPositions();
        return true;
      } catch (err) {
        showToast(`Lỗi lưu khung vị trí: ${getErrorMessage(err)}`, 'error');
        return false;
      }
    },
    [loadPositions, showToast],
  );

  const batchGenerateAssessments = useCallback(
    async (batchPeriod: string, batchDept: string, batchDefaultGrade: string): Promise<boolean> => {
      try {
        const res = await apiPost<{ message?: string }>(
          '/api/v1/payroll/assessments/batch-generate',
          {
            period: batchPeriod,
            departmentName: batchDept || undefined,
            defaultGradeCode: batchDefaultGrade,
          },
        );
        showToast(res?.message || 'Khởi tạo BM01_P2 hàng loạt thành công!', 'success');
        await loadAssessments();
        await loadSalaries();
        return true;
      } catch (err) {
        showToast(`Lỗi tạo hàng loạt: ${getErrorMessage(err)}`, 'error');
        return false;
      }
    },
    [loadAssessments, loadSalaries, showToast],
  );

  return {
    loading,
    setLoading,
    grades,
    salaries,
    positions,
    dictionary,
    assessments,
    departments,
    statusCounts,
    assessedCodeSet,
    stats,
    loadGrades,
    loadSalaries,
    loadPositions,
    loadDictionary,
    loadAssessments,
    handleDownloadTemplate,
    handleImportCsv,
    handleSaveCompetency,
    handleDeleteCompetency,
    handleSaveGrade,
    handleDeleteGrade,
    handleQuickStatusChange,
    fetchPositionStandards,
    handleDeletePositionFramework,
    savePositionStandards,
    batchGenerateAssessments,
  };
}
