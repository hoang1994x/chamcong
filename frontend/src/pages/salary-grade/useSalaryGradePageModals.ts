import { useCallback, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import type { ToastType } from '../../hooks/useToast';
import { exportToExcel } from '../../utils/export';
import {
  COMPETENCY_LEVEL_TITLES,
  COMPETENCY_SAMPLE_CONCEPTS,
  type AssessmentRecord,
  type Competency,
  type CompetencyFormState,
  type CompetencyGroupCode,
  type EmployeeSalary,
  type GradeFormState,
  type ImportFormState,
  type PositionFramework,
  type PositionModalFormState,
  type PositionStandardApiItem,
  type PositionStandardSelection,
  type SalaryGrade,
  createEmptyCompetencyForm,
} from './types';

type ShowToastFn = (message: string, type?: ToastType) => void;

interface UseSalaryGradePageModalsParams {
  grades: SalaryGrade[];
  salaries: EmployeeSalary[];
  positions: PositionFramework[];
  dictionary: Competency[];
  assessments: AssessmentRecord[];
  assessedCodeSet: Set<string>;
  showToast: ShowToastFn;
  handleSaveCompetency: (form: CompetencyFormState) => Promise<boolean>;
  handleSaveGrade: (form: GradeFormState) => Promise<boolean>;
  fetchPositionStandards: (positionCode: string) => Promise<PositionStandardApiItem[] | null>;
  savePositionStandards: (
    form: PositionModalFormState,
    map: Record<string, PositionStandardSelection>,
  ) => Promise<boolean>;
  handleImportCsv: (form: ImportFormState) => Promise<boolean>;
  batchGenerateAssessments: (
    period: string,
    dept: string,
    defaultGrade: string,
  ) => Promise<boolean>;
}

export function useSalaryGradePageModals({
  grades,
  salaries,
  positions,
  dictionary,
  assessments,
  assessedCodeSet,
  showToast,
  handleSaveCompetency,
  handleSaveGrade,
  fetchPositionStandards,
  savePositionStandards,
  handleImportCsv,
  batchGenerateAssessments,
}: UseSalaryGradePageModalsParams) {
  // Bộ lọc chung
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dictGroupFilter, setDictGroupFilter] = useState<'ALL' | CompetencyGroupCode>('ALL');

  // Khởi tạo hàng loạt (Batch Generate)
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchPeriod, setBatchPeriod] = useState(() => String(new Date().getFullYear()));
  const [batchDept, setBatchDept] = useState('');
  const [batchDefaultGrade, setBatchDefaultGrade] = useState('CHUYEN_VIEN_SX');
  const [batchLoading, setBatchLoading] = useState(false);

  // Khung Tiêu Chuẩn Năng Lực theo Vị Trí
  const [positionModalOpen, setPositionModalOpen] = useState(false);
  const [positionModalForm, setPositionModalForm] = useState<PositionModalFormState>({
    positionCode: '',
    positionName: '',
  });
  const [posStandardsMap, setPosStandardsMap] = useState<Record<string, PositionStandardSelection>>(
    {},
  );
  const [posModalGroupFilter, setPosModalGroupFilter] = useState('ALL');
  const [posModalSearch, setPosModalSearch] = useState('');
  const [posModalLoading, setPosModalLoading] = useState(false);

  // Chi tiết / Import / Từ điển / Ngạch lương modals
  const [viewingDetailItem, setViewingDetailItem] = useState<Competency | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importForm, setImportForm] = useState<ImportFormState>({
    positionCode: '',
    positionName: '',
    csvContent: '',
  });

  const [editingCompetency, setEditingCompetency] = useState<Partial<Competency> | null>(null);
  const [competencyActiveLevelTab, setCompetencyActiveLevelTab] = useState(1);
  const [competencyForm, setCompetencyForm] = useState<CompetencyFormState>(
    createEmptyCompetencyForm,
  );

  const [editingGrade, setEditingGrade] = useState<Partial<SalaryGrade> | null>(null);
  const [gradeForm, setGradeForm] = useState<GradeFormState>({
    code: '',
    name: '',
    salaryP1: 10000000,
    description: '',
    competencyStandards: '',
  });

  // Handlers Từ điển năng lực
  const handleOpenAddCompetency = useCallback(() => {
    setCompetencyActiveLevelTab(1);
    setEditingCompetency({});
    setCompetencyForm(createEmptyCompetencyForm());
  }, []);

  const handleOpenEditCompetency = useCallback((c: Competency) => {
    setCompetencyActiveLevelTab(1);
    setEditingCompetency(c);
    const levels = [1, 2, 3, 4, 5].map((lvl, idx) => {
      const existingLvl = (c.levels || []).find((l) => l.level === lvl);
      const rawBehaviors = existingLvl?.behaviors || [];
      const behaviors = [0, 1, 2, 3, 4].map((bIdx) => rawBehaviors[bIdx] || '');
      return {
        level: lvl,
        title: existingLvl?.title || COMPETENCY_LEVEL_TITLES[idx],
        concept: existingLvl?.concept || '',
        behaviors,
      };
    });

    setCompetencyForm({
      code: c.code,
      groupCode: c.groupCode,
      name: c.name,
      definition: c.definition || '',
      levels,
    });
  }, []);

  const handleBehaviorChange = useCallback(
    (levelNum: number, behaviorIdx: number, text: string) => {
      setCompetencyForm((prev) => {
        const nextLevels = prev.levels.map((lvl) => {
          if (lvl.level !== levelNum) return lvl;
          const nextB = [...(lvl.behaviors || ['', '', '', '', ''])];
          nextB[behaviorIdx] = text;
          return { ...lvl, behaviors: nextB };
        });
        return { ...prev, levels: nextLevels };
      });
    },
    [],
  );

  const handlePreFillLevelTemplate = useCallback(
    (levelNum: number) => {
      setCompetencyForm((prev) => {
        const nextLevels = prev.levels.map((lvl) => {
          if (lvl.level !== levelNum) return lvl;
          const nextB = [
            `${levelNum}.1. Có kiến thức/kỹ năng cơ bản về tiêu chuẩn tại vị trí làm việc`,
            `${levelNum}.2. Nhận biết và tuân thủ đúng các quy định, hướng dẫn liên quan`,
            `${levelNum}.3. Thực hiện công việc theo đúng quy trình chuẩn được ban hành`,
            `${levelNum}.4. Tham gia đầy đủ các khóa đào tạo, bồi dưỡng về năng lực này`,
            `${levelNum}.5. Báo cáo kịp thời các tình huống bất thường và hoàn thành nhiệm vụ`,
          ];
          return {
            ...lvl,
            title: lvl.title || COMPETENCY_LEVEL_TITLES[levelNum - 1],
            concept: lvl.concept || COMPETENCY_SAMPLE_CONCEPTS[levelNum - 1],
            behaviors: nextB,
          };
        });
        return { ...prev, levels: nextLevels };
      });
      showToast(`Đã nạp 5 chỉ báo mẫu cho Cấp ${levelNum}!`, 'info');
    },
    [showToast],
  );

  const onSaveCompetency = useCallback(async () => {
    const ok = await handleSaveCompetency(competencyForm);
    if (ok) setEditingCompetency(null);
  }, [competencyForm, handleSaveCompetency]);

  // Handlers Ngạch lương
  const openCreateGradeModal = useCallback(() => {
    setEditingGrade({});
    setGradeForm({
      code: '',
      name: '',
      salaryP1: 10000000,
      description: '',
      competencyStandards: '',
    });
  }, []);

  const openEditGradeModal = useCallback((g: SalaryGrade) => {
    setEditingGrade(g);
    setGradeForm({
      code: g.code,
      name: g.name,
      salaryP1: Number(g.salaryP1) || 0,
      description: g.description || '',
      competencyStandards: g.competencyStandards || '',
    });
  }, []);

  const onSaveGrade = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      const ok = await handleSaveGrade(gradeForm);
      if (ok) setEditingGrade(null);
    },
    [gradeForm, handleSaveGrade],
  );

  // Handlers Khung vị trí
  const handleOpenNewPositionFramework = useCallback(() => {
    const initialMap: Record<string, PositionStandardSelection> = {};
    dictionary.forEach((c) => {
      initialMap[c.code] = { selected: false, weight: 1, targetLevel: 3 };
    });
    setPosStandardsMap(initialMap);
    setPositionModalForm({ positionCode: '', positionName: '' });
    setPosModalGroupFilter('ALL');
    setPosModalSearch('');
    setPositionModalOpen(true);
  }, [dictionary]);

  const handleOpenEditPositionFramework = useCallback(
    async (p: PositionFramework) => {
      const existingStandards = await fetchPositionStandards(p.positionCode);
      if (!existingStandards) return;

      const map: Record<string, PositionStandardSelection> = {};
      dictionary.forEach((c) => {
        const found = existingStandards.find((st) => st.competencyCode === c.code);
        map[c.code] = found
          ? {
              selected: true,
              weight: Number(found.weight) || 1,
              targetLevel: Number(found.targetLevel) || 3,
            }
          : { selected: false, weight: 1, targetLevel: 3 };
      });

      existingStandards.forEach((st) => {
        if (!map[st.competencyCode]) {
          map[st.competencyCode] = {
            selected: true,
            weight: Number(st.weight) || 1,
            targetLevel: Number(st.targetLevel) || 3,
          };
        }
      });

      setPosStandardsMap(map);
      setPositionModalForm({ positionCode: p.positionCode, positionName: p.positionName });
      setPosModalGroupFilter('ALL');
      setPosModalSearch('');
      setPositionModalOpen(true);
    },
    [dictionary, fetchPositionStandards],
  );

  const handleSavePositionStandards = useCallback(async () => {
    try {
      setPosModalLoading(true);
      const ok = await savePositionStandards(positionModalForm, posStandardsMap);
      if (ok) setPositionModalOpen(false);
    } finally {
      setPosModalLoading(false);
    }
  }, [posStandardsMap, positionModalForm, savePositionStandards]);

  const handleTogglePosCompetency = useCallback((code: string) => {
    setPosStandardsMap((prev) => {
      const current = prev[code] || { selected: false, weight: 1, targetLevel: 3 };
      return { ...prev, [code]: { ...current, selected: !current.selected } };
    });
  }, []);

  const handleUpdatePosItem = useCallback(
    (code: string, field: 'weight' | 'targetLevel', val: number) => {
      setPosStandardsMap((prev) => {
        const current = prev[code] || { selected: true, weight: 1, targetLevel: 3 };
        return { ...prev, [code]: { ...current, [field]: val } };
      });
    },
    [],
  );

  const handleSelectAllPosCompetencies = useCallback((selectAll: boolean) => {
    setPosStandardsMap((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((c) => {
        next[c] = { ...next[c], selected: selectAll };
      });
      return next;
    });
  }, []);

  const handleImportCsvSubmit = useCallback(async () => {
    const ok = await handleImportCsv(importForm);
    if (ok) {
      setImportModalOpen(false);
      setImportForm({ positionCode: '', positionName: '', csvContent: '' });
    }
  }, [handleImportCsv, importForm]);

  const handleFileUpload = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = typeof event.target?.result === 'string' ? event.target.result : '';
        setImportForm((prev) => ({
          ...prev,
          csvContent: content,
          positionName:
            prev.positionName || file.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' '),
        }));
        showToast(`Đã đọc nội dung file: ${file.name}`, 'info');
      };
      reader.readAsText(file, 'UTF-8');
    },
    [showToast],
  );

  const handleBatchGenerate = useCallback(async () => {
    try {
      setBatchLoading(true);
      const ok = await batchGenerateAssessments(batchPeriod, batchDept, batchDefaultGrade);
      if (ok) setBatchModalOpen(false);
    } finally {
      setBatchLoading(false);
    }
  }, [batchDefaultGrade, batchDept, batchGenerateAssessments, batchPeriod]);

  // Filtered Memos
  const filteredSalaries = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return salaries.filter((s) => {
      const matchQ =
        !q ||
        Boolean(s.employeeName?.toLowerCase().includes(q)) ||
        Boolean(s.employeeCode?.toLowerCase().includes(q)) ||
        Boolean(s.positionName?.toLowerCase().includes(q));
      const matchDept = !deptFilter || s.departmentName === deptFilter;
      return matchQ && matchDept;
    });
  }, [salaries, searchQuery, deptFilter]);

  const unassessedSalaries = useMemo(
    () => filteredSalaries.filter((s) => !assessedCodeSet.has(s.employeeCode)),
    [filteredSalaries, assessedCodeSet],
  );

  const filteredAssessments = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return assessments.filter((a) => {
      const matchQ =
        !q ||
        Boolean(a.employeeName?.toLowerCase().includes(q)) ||
        Boolean(a.employeeCode?.toLowerCase().includes(q)) ||
        Boolean(a.positionName?.toLowerCase().includes(q));
      const matchDept = !deptFilter || a.departmentName === deptFilter;
      const matchStatus =
        !statusFilter ||
        (statusFilter === 'PENDING_REVIEW'
          ? a.status === 'PENDING_REVIEW' || a.status === 'DEPT_HEAD_SUBMITTED'
          : a.status === statusFilter);
      return matchQ && matchDept && matchStatus;
    });
  }, [assessments, searchQuery, deptFilter, statusFilter]);

  const filteredDictionary = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return dictionary.filter((c) => {
      const matchGroup = dictGroupFilter === 'ALL' || c.groupCode === dictGroupFilter;
      const matchQ =
        !q ||
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        Boolean(c.definition?.toLowerCase().includes(q));
      return matchGroup && matchQ;
    });
  }, [dictionary, dictGroupFilter, searchQuery]);

  const filteredGrades = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return grades;
    return grades.filter(
      (g) =>
        g.code.toLowerCase().includes(q) ||
        g.name.toLowerCase().includes(q) ||
        Boolean(g.description?.toLowerCase().includes(q)) ||
        Boolean(g.competencyStandards?.toLowerCase().includes(q)),
    );
  }, [grades, searchQuery]);

  const filteredPositions = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return positions;
    return positions.filter(
      (p) => p.positionCode.toLowerCase().includes(q) || p.positionName.toLowerCase().includes(q),
    );
  }, [positions, searchQuery]);

  const posModalStats = useMemo(() => {
    let selectedCount = 0;
    let totalTargetScore = 0;
    Object.keys(posStandardsMap).forEach((code) => {
      const it = posStandardsMap[code];
      if (it?.selected) {
        selectedCount++;
        totalTargetScore += (Number(it.weight) || 1) * (Number(it.targetLevel) || 3);
      }
    });
    return { selectedCount, totalTargetScore };
  }, [posStandardsMap]);

  const handleExportAssessmentCsv = useCallback(() => {
    if (!filteredAssessments || filteredAssessments.length === 0) {
      showToast('Không có dữ liệu để xuất!', 'warning');
      return;
    }
    const rowsData = filteredAssessments.map((a, idx) => ({
      STT: idx + 1,
      'Mã NV': a.employeeCode,
      'Họ và tên': a.employeeName,
      'Phòng ban': a.departmentName || '',
      'Vị trí chức danh': a.positionName || '',
      'Ngạch lương': a.gradeName || a.gradeCode || '',
      'Điểm Chuẩn': a.totalTargetScore,
      'Điểm Thực Tế': a.totalActualScore,
      'Tỷ lệ P2 (%)': `${(Number(a.p2Rate) * 100).toFixed(2)}%`,
      'Lương P1 (Gốc)': Number(a.salaryP1) || 0,
      'Lương P2 đề xuất': Number(a.luongP2Calc || a.luongP2 || a.luongBH) || 0,
      'Lương BHXH áp dụng': Number(a.luongBH) || 0,
      'Trạng thái':
        a.status === 'HR_APPROVED'
          ? 'Đã duyệt P2'
          : a.status === 'MANAGER_CONFIRMED'
            ? 'Đã kiểm tra'
            : a.status === 'PENDING_REVIEW'
              ? 'Chưa kiểm tra'
              : a.status === 'DEPT_HEAD_SUBMITTED'
                ? 'Trưởng BP nộp'
                : 'Bản nháp',
    }));
    const headers = Object.keys(rowsData[0]);
    const rows = rowsData.map((obj) => headers.map((k) => obj[k as keyof typeof obj]));
    exportToExcel(
      `Bao_Cao_Kiem_Tra_BM01_P2_${new Date().toISOString().slice(0, 10)}`,
      headers,
      rows,
      'Bao_Cao_BM01_P2',
    );
    showToast('Đã xuất báo cáo Excel kiểm tra BM01_P2 thành công!', 'success');
  }, [filteredAssessments, showToast]);

  return {
    searchQuery,
    setSearchQuery,
    deptFilter,
    setDeptFilter,
    statusFilter,
    setStatusFilter,
    dictGroupFilter,
    setDictGroupFilter,
    batchModalOpen,
    setBatchModalOpen,
    batchPeriod,
    setBatchPeriod,
    batchDept,
    setBatchDept,
    batchDefaultGrade,
    setBatchDefaultGrade,
    batchLoading,
    positionModalOpen,
    setPositionModalOpen,
    positionModalForm,
    setPositionModalForm,
    posStandardsMap,
    posModalGroupFilter,
    setPosModalGroupFilter,
    posModalSearch,
    setPosModalSearch,
    posModalLoading,
    viewingDetailItem,
    setViewingDetailItem,
    importModalOpen,
    setImportModalOpen,
    importForm,
    setImportForm,
    editingCompetency,
    setEditingCompetency,
    competencyActiveLevelTab,
    setCompetencyActiveLevelTab,
    competencyForm,
    setCompetencyForm,
    editingGrade,
    setEditingGrade,
    gradeForm,
    setGradeForm,
    handleOpenAddCompetency,
    handleOpenEditCompetency,
    handleBehaviorChange,
    handlePreFillLevelTemplate,
    onSaveCompetency,
    openCreateGradeModal,
    openEditGradeModal,
    onSaveGrade,
    handleOpenNewPositionFramework,
    handleOpenEditPositionFramework,
    handleSavePositionStandards,
    handleTogglePosCompetency,
    handleUpdatePosItem,
    handleSelectAllPosCompetencies,
    handleImportCsvSubmit,
    handleFileUpload,
    handleBatchGenerate,
    unassessedSalaries,
    filteredAssessments,
    filteredDictionary,
    filteredGrades,
    filteredPositions,
    posModalStats,
    handleExportAssessmentCsv,
  };
}
