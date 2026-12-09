import { useCallback, useMemo, useState } from 'react';
import { apiGet, apiPost } from '../../api';
import type { ToastType } from '../../hooks/useToast';
import { exportToExcel } from '../../utils/export';
import { formatMoney } from '../../utils/format';
import {
  type AssessmentDetail,
  type AssessmentFormState,
  type AssessmentItem,
  type AssessmentRecord,
  type AssessmentStatus,
  type CompetencyGroupCode,
  type EmployeeSalary,
  type PositionStandardApiItem,
  type SalaryGrade,
  buildAchievedBehaviorsForLevel,
  buildAchievedBehaviorsFromScore,
  computeLiveCalculation,
  getErrorMessage,
  groupAssessmentItems,
} from './types';

type ShowToastFn = (message: string, type?: ToastType) => void;

interface UseAssessmentEditorParams {
  grades: SalaryGrade[];
  salaries: EmployeeSalary[];
  assessments: AssessmentRecord[];
  showToast: ShowToastFn;
  setLoading: (loading: boolean) => void;
  loadAssessments: () => Promise<void>;
  loadSalaries: () => Promise<void>;
}

const DEFAULT_ASSESSMENT_FORM: AssessmentFormState = {
  period: '2025',
  employeeCode: '',
  employeeName: '',
  departmentName: '',
  positionName: '',
  blockName: 'SX',
  gradeCode: '',
  deptHeadNote: '',
  managerNote: '',
  hrNote: '',
  status: 'DRAFT',
  applyToInsurance: true,
};

function inferBlockName(departmentName?: string): string {
  const dUpper = (departmentName || '').toUpperCase();
  if (dUpper.includes('R&D') || dUpper.includes('NGHIÊN CỨU')) return 'R&D';
  if (dUpper.includes('ĐBCL') || dUpper.includes('DBCL')) return 'ĐBCL';
  if (dUpper.includes('KTCL') || dUpper.includes('KIỂM NGHIỆM')) return 'KTCL';
  if (dUpper.includes('CƠ ĐIỆN') || dUpper.includes('KỸ THUẬT') || dUpper.includes('BẢO TRÌ')) {
    return 'KT';
  }
  if (
    dUpper.includes('KẾ TOÁN') ||
    dUpper.includes('HÀNH CHÍNH') ||
    dUpper.includes('VĂN PHÒNG') ||
    dUpper.includes('NHÂN SỰ')
  ) {
    return 'VP';
  }
  if (dUpper.includes('KINH DOANH') || dUpper.includes('TIẾP THỊ') || dUpper.includes('BÁN HÀNG')) {
    return 'KD';
  }
  return 'SX';
}

export function useAssessmentEditor({
  grades,
  salaries,
  assessments,
  showToast,
  setLoading,
  loadAssessments,
  loadSalaries,
}: UseAssessmentEditorParams) {
  const [activeAssessmentModal, setActiveAssessmentModal] = useState(false);
  const [currentAssessment, setCurrentAssessment] = useState<AssessmentDetail | null>(null);
  const [assessmentItems, setAssessmentItems] = useState<AssessmentItem[]>([]);
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
  const [collapsedGroups, setCollapsedGroups] = useState<Record<CompetencyGroupCode, boolean>>({
    KT: false,
    KN: false,
    TD: false,
    QL: false,
  });
  const [assessmentForm, setAssessmentForm] = useState<AssessmentFormState>(DEFAULT_ASSESSMENT_FORM);

  const liveCalculation = useMemo(
    () => computeLiveCalculation(assessmentItems, assessmentForm, salaries, grades),
    [assessmentItems, assessmentForm, salaries, grades],
  );

  const groupedItems = useMemo(() => groupAssessmentItems(assessmentItems), [assessmentItems]);

  const handleOpenNewAssessment = useCallback(
    async (emp: EmployeeSalary) => {
      try {
        let matchedGrade = grades.find((g) => g.code === emp.gradeCode);
        if (!matchedGrade && emp.positionName) {
          matchedGrade = grades.find(
            (g) =>
              g.name.toLowerCase() === emp.positionName?.toLowerCase() ||
              g.code === emp.positionName,
          );
        }
        if (!matchedGrade && grades.length > 0) {
          matchedGrade = grades[0];
        }

        const gradeCode = matchedGrade?.code || 'CHUYEN_VIEN_IT';
        const posName = matchedGrade?.name || emp.positionName || 'Chuyên viên IT';

        let standards: PositionStandardApiItem[] = [];
        try {
          standards =
            (await apiGet<PositionStandardApiItem[]>(
              `/api/v1/payroll/positions/${gradeCode}/standards`,
            )) || [];
        } catch {
          standards =
            (await apiGet<PositionStandardApiItem[]>(
              '/api/v1/payroll/positions/CHUYEN_VIEN_IT/standards',
            )) || [];
        }

        const block = inferBlockName(emp.departmentName);

        setAssessmentForm({
          period: '2025',
          employeeCode: emp.employeeCode,
          employeeName: emp.employeeName,
          departmentName: emp.departmentName || '',
          positionName: posName,
          blockName: block,
          gradeCode,
          deptHeadNote: '',
          managerNote: '',
          hrNote: '',
          status: 'DRAFT',
          applyToInsurance: true,
        });

        const items: AssessmentItem[] = standards.map((st) => {
          const targetLvl = Number(st.targetLevel) || 3;
          return {
            competencyCode: st.competencyCode,
            competencyName: st.competencyName,
            groupCode: st.groupCode,
            competencyDefinition: st.competencyDefinition,
            weight: Number(st.weight) || 1,
            targetLevel: targetLvl,
            previousLevel: targetLvl,
            actualLevel: targetLvl,
            achievedBehaviors: buildAchievedBehaviorsForLevel(targetLvl),
            notes: '',
            levels: st.levels || [],
          };
        });

        setAssessmentItems(items);
        setCurrentAssessment(null);
        setExpandedItems({});
        setActiveAssessmentModal(true);
      } catch (err) {
        showToast(`Không thể tải khung chuẩn: ${getErrorMessage(err)}`, 'error');
      }
    },
    [grades, showToast],
  );

  const handleViewAssessment = useCallback(
    async (assessmentId: number | string) => {
      try {
        setLoading(true);
        const res = await apiGet<AssessmentDetail>(`/api/v1/payroll/assessments/${assessmentId}`);
        setCurrentAssessment(res);
        setAssessmentForm({
          period: res.period,
          employeeCode: res.employeeCode,
          employeeName: res.employeeName,
          departmentName: res.departmentName || '',
          positionName: res.positionName || '',
          blockName: res.blockName || 'SX',
          gradeCode: res.gradeCode || '',
          deptHeadNote: res.deptHeadNote || '',
          managerNote: res.managerNote || '',
          hrNote: res.hrNote || '',
          status: res.status || 'DRAFT',
          applyToInsurance: true,
        });

        const loadedItems: AssessmentItem[] = (res.items || []).map((it) => {
          let achieved = it.achievedBehaviors;
          if (!achieved || achieved.length === 0) {
            achieved = buildAchievedBehaviorsFromScore(Number(it.actualLevel) || 1.0);
          }
          return {
            ...it,
            actualLevel: Number(it.actualLevel || 1.0),
            achievedBehaviors: achieved,
          };
        });

        setAssessmentItems(loadedItems);
        setExpandedItems({});
        setActiveAssessmentModal(true);
      } catch (err) {
        showToast(`Lỗi tải biểu mẫu: ${getErrorMessage(err)}`, 'error');
      } finally {
        setLoading(false);
      }
    },
    [setLoading, showToast],
  );

  const handleSwitchEmployeeInModal = useCallback(
    (empCode: string) => {
      const emp = salaries.find((s) => s.employeeCode === empCode);
      if (!emp) return;

      const existing = assessments.find((a) => a.employeeCode === empCode);
      if (existing) {
        void handleViewAssessment(existing.id);
        showToast(`Đã nạp hồ sơ BM01_P2 có sẵn của ${emp.employeeName}`, 'info');
        return;
      }

      let matchedGrade = grades.find((g) => g.code === emp.gradeCode);
      if (!matchedGrade && emp.positionName) {
        matchedGrade = grades.find(
          (g) =>
            g.name.toLowerCase() === emp.positionName?.toLowerCase() ||
            g.code === emp.positionName,
        );
      }
      if (!matchedGrade && assessmentForm.gradeCode) {
        matchedGrade = grades.find((g) => g.code === assessmentForm.gradeCode);
      }
      if (!matchedGrade && grades.length > 0) {
        matchedGrade = grades[0];
      }

      const gradeCode = matchedGrade?.code || assessmentForm.gradeCode || '';
      const posName = matchedGrade?.name || emp.positionName || assessmentForm.positionName;

      setAssessmentForm((prev) => ({
        ...prev,
        employeeCode: emp.employeeCode,
        employeeName: emp.employeeName,
        departmentName: emp.departmentName || '',
        positionName: posName,
        gradeCode,
      }));

      showToast(`Đã chuyển sang nhân viên: ${emp.employeeName} (${emp.employeeCode})`, 'info');
    },
    [assessmentForm.gradeCode, assessmentForm.positionName, assessments, grades, handleViewAssessment, salaries, showToast],
  );

  const handleSwitchGradeInModal = useCallback(
    async (gradeCode: string) => {
      const g = grades.find((x) => x.code === gradeCode);
      if (!g) return;

      setAssessmentForm((prev) => ({
        ...prev,
        gradeCode: g.code,
        positionName: g.name,
      }));

      try {
        const standards = await apiGet<PositionStandardApiItem[]>(
          `/api/v1/payroll/positions/${g.code}/standards`,
        );
        if (standards && standards.length > 0) {
          setAssessmentItems((prevItems) => {
            const prevMap = new Map(prevItems.map((it) => [it.competencyCode, it]));
            return standards.map((st) => {
              const prevItem = prevMap.get(st.competencyCode);
              const targetLevel = Number(st.targetLevel) || 3;
              const actualLevel = prevItem ? prevItem.actualLevel : targetLevel;
              let achieved = prevItem?.achievedBehaviors;
              if (!achieved || achieved.length === 0) {
                achieved = buildAchievedBehaviorsFromScore(Number(actualLevel) || 1.0);
              }
              return {
                competencyCode: st.competencyCode,
                competencyName: st.competencyName,
                groupCode: st.groupCode,
                competencyDefinition: st.competencyDefinition,
                weight: Number(st.weight) || 1,
                targetLevel,
                previousLevel: targetLevel,
                actualLevel,
                achievedBehaviors: achieved,
                notes: '',
                levels: st.levels || [],
              };
            });
          });
          showToast(
            `Đã áp dụng ngạch "${g.name}" & nạp khung tiêu chuẩn chuẩn hóa (P1: ${formatMoney(g.salaryP1)} đ)`,
            'success',
          );
        } else {
          showToast(
            `Đã chọn ngạch "${g.name}" (Lương P1: ${formatMoney(g.salaryP1)} đ). Giữ 33 tiêu chuẩn ASK.`,
            'info',
          );
        }
      } catch {
        showToast(`Đã chọn ngạch "${g.name}" (Lương P1: ${formatMoney(g.salaryP1)} đ)`, 'info');
      }
    },
    [grades, showToast],
  );

  const handleQuickLevelChange = useCallback((originalIndex: number, targetLvl: number) => {
    setAssessmentItems((prev) => {
      const next = [...prev];
      const it = next[originalIndex];
      next[originalIndex] = {
        ...it,
        actualLevel: targetLvl,
        achievedBehaviors: buildAchievedBehaviorsForLevel(targetLvl),
      };
      return next;
    });
  }, []);

  const handleToggleIndicator = useCallback((originalIndex: number, indicatorKey: string) => {
    setAssessmentItems((prev) => {
      const next = [...prev];
      const it = next[originalIndex];
      const currentAchieved = new Set(it.achievedBehaviors || []);

      if (currentAchieved.has(indicatorKey)) {
        currentAchieved.delete(indicatorKey);
      } else {
        currentAchieved.add(indicatorKey);
      }

      const newAchievedList = Array.from(currentAchieved);
      const newActualLevel = Math.round(newAchievedList.length * 0.2 * 10) / 10;

      next[originalIndex] = {
        ...it,
        actualLevel: newActualLevel,
        achievedBehaviors: newAchievedList,
      };
      return next;
    });
  }, []);

  const handleDirectLevelInput = useCallback((originalIndex: number, val: string) => {
    const num = Math.min(5, Math.max(0, Math.round(Number(val || 0) * 10) / 10));
    setAssessmentItems((prev) => {
      const next = [...prev];
      const it = next[originalIndex];
      next[originalIndex] = {
        ...it,
        actualLevel: num,
        achievedBehaviors: buildAchievedBehaviorsFromScore(num),
      };
      return next;
    });
  }, []);

  const handleItemNoteChange = useCallback((originalIndex: number, newNote: string) => {
    setAssessmentItems((prev) => {
      const next = [...prev];
      next[originalIndex] = { ...next[originalIndex], notes: newNote };
      return next;
    });
  }, []);

  const handleSetAllToTarget = useCallback(() => {
    setAssessmentItems((prev) =>
      prev.map((it) => ({
        ...it,
        actualLevel: it.targetLevel,
        achievedBehaviors: buildAchievedBehaviorsForLevel(it.targetLevel),
      })),
    );
    showToast('Đã đặt tất cả 33 tiêu chí đạt cấp độ chuẩn!', 'info');
  }, [showToast]);

  const toggleRowExpand = useCallback((code: string) => {
    setExpandedItems((prev) => ({
      ...prev,
      [code]: !prev[code],
    }));
  }, []);

  const toggleGroupCollapse = useCallback((code: CompetencyGroupCode) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [code]: !prev[code],
    }));
  }, []);

  const handleSaveAssessment = useCallback(
    async (newStatus?: AssessmentStatus) => {
      try {
        setLoading(true);
        const payload = {
          ...assessmentForm,
          status: newStatus || assessmentForm.status,
          items: assessmentItems.map((it) => ({
            competencyCode: it.competencyCode,
            weight: it.weight,
            targetLevel: it.targetLevel,
            previousLevel: it.previousLevel || 0,
            actualLevel: it.actualLevel,
            achievedBehaviors: it.achievedBehaviors || [],
            notes: it.notes || '',
          })),
        };

        const res = await apiPost<{ message?: string }>('/api/v1/payroll/assessments', payload);
        showToast(res?.message || 'Đã lưu biểu mẫu BM01_P2 thành công!', 'success');
        setActiveAssessmentModal(false);
        void loadAssessments();
        void loadSalaries();
      } catch (err) {
        showToast(`Lỗi lưu biểu mẫu: ${getErrorMessage(err)}`, 'error');
      } finally {
        setLoading(false);
      }
    },
    [assessmentForm, assessmentItems, loadAssessments, loadSalaries, setLoading, showToast],
  );

  const handleExportBM01 = useCallback(() => {
    if (!assessmentItems.length) return;
    const filename = `BM01_P2_${assessmentForm.employeeCode}_${assessmentForm.employeeName.replace(/\s+/g, '_')}`;
    const headers = [
      'Stt',
      'Mã năng lực',
      'Tên năng lực',
      'Trọng số',
      'Cấp độ chuẩn',
      'Cấp độ cũ',
      'Cấp độ thực tế',
      'Điểm chuẩn',
      'Điểm thực tế',
      'Ghi chú / Ý kiến bộ phận',
    ];
    const rows: unknown[][] = assessmentItems.map((it, idx) => [
      idx + 1,
      it.competencyCode,
      it.competencyName || '',
      it.weight,
      it.targetLevel,
      it.previousLevel || it.targetLevel,
      it.actualLevel,
      it.weight * it.targetLevel,
      it.weight * it.actualLevel,
      it.notes || '',
    ]);

    rows.push([]);
    rows.push([
      'TỔNG ĐIỂM NĂNG LỰC',
      '',
      '',
      '',
      '',
      '',
      '',
      liveCalculation.targetTotal,
      liveCalculation.actualTotal,
      '',
    ]);
    rows.push([
      'TỶ LỆ % NĂNG LỰC P2',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      `${liveCalculation.ratePercent}%`,
      '',
    ]);
    rows.push([
      'LƯƠNG ĐÓNG BHXH (P2)',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      formatMoney(liveCalculation.luongP2),
      '',
    ]);

    exportToExcel(filename, headers, rows, 'BM01_P2');
    showToast(`Đã xuất file Excel biểu mẫu ${filename}.xlsx`, 'success');
  }, [assessmentForm.employeeCode, assessmentForm.employeeName, assessmentItems, liveCalculation, showToast]);

  return {
    activeAssessmentModal,
    setActiveAssessmentModal,
    currentAssessment,
    assessmentItems,
    expandedItems,
    collapsedGroups,
    assessmentForm,
    setAssessmentForm,
    liveCalculation,
    groupedItems,
    handleOpenNewAssessment,
    handleSwitchEmployeeInModal,
    handleSwitchGradeInModal,
    handleViewAssessment,
    handleQuickLevelChange,
    handleToggleIndicator,
    handleDirectLevelInput,
    handleItemNoteChange,
    handleSetAllToTarget,
    toggleRowExpand,
    toggleGroupCollapse,
    handleSaveAssessment,
    handleExportBM01,
  };
}
