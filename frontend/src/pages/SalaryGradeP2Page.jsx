import React, { useState, useEffect, useMemo } from 'react';
import PageHeader from '../components/PageHeader';
import { apiGet, apiPost, apiDelete } from '../api';
import useToast from '../hooks/useToast';
import Toast from '../components/Toast';
import {
  Award,
  Plus,
  Edit2,
  Trash2,
  Search,
  CheckCircle2,
  X,
  ShieldCheck,
  Building2,
  TrendingUp,
  Percent,
  FileText,
  UserCheck,
  Sliders,
  DollarSign,
  Briefcase,
  HelpCircle,
  Upload,
  Download,
  BookOpen,
  Layers,
  ChevronDown,
  ChevronUp,
  Info,
  Check,
  Printer,
  Copy,
  Clock,
  Zap,
  Users,
  Filter,
  CheckCheck,
} from 'lucide-react';
import { formatMoney, formatVND } from '../utils/format';
import { exportToExcel } from '../utils/export';
import { useAuth } from '../context/AuthContext';
import { isReadOnly } from '../config/roles';

export default function SalaryGradeP2Page({ embeddedTab }) {
  const { user } = useAuth();
  const isHrRole = user?.role === 'hr';
  const isManagerRole = user?.role === 'manager';
  const managerDept = user?.departmentName || '';
  const readOnly = isManagerRole ? false : isReadOnly(user?.role, '/thiet-lap');
  const { toasts, showToast } = useToast();

  // 5 Tab chính:
  // 1. 'assessments': Hồ sơ Biểu mẫu Đánh giá BM01_P2
  // 2. 'positions': Khung Tiêu chuẩn theo Vị trí & Import CSV
  // 3. 'dictionary': Từ điển Năng lực ASK (33+ tiêu chí gốc)
  // 4. 'grades': Ngạch Lương P1 & Mô tả công việc (JD)
  // 5. 'piecework': Lương Khoán & Bậc Tay Nghề
  const [activeTab, setActiveTab] = useState(embeddedTab || 'assessments');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (embeddedTab) {
      setActiveTab(embeddedTab);
    }
  }, [embeddedTab]);

  // Dữ liệu
  const [grades, setGrades] = useState([]);
  const [salaries, setSalaries] = useState([]);
  const [positions, setPositions] = useState([]);
  const [dictionary, setDictionary] = useState([]);
  const [assessments, setAssessments] = useState([]);

  // Bộ lọc
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dictGroupFilter, setDictGroupFilter] = useState('ALL');

  // State Khởi tạo hàng loạt (Batch Generate)
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchPeriod, setBatchPeriod] = useState(String(new Date().getFullYear()));
  const [batchDept, setBatchDept] = useState('');
  const [batchDefaultGrade, setBatchDefaultGrade] = useState('CHUYEN_VIEN_SX');
  const [batchLoading, setBatchLoading] = useState(false);

  // State Thiết lập Khung Tiêu Chuẩn Năng Lực theo Vị Trí
  const [positionModalOpen, setPositionModalOpen] = useState(false);
  const [positionModalForm, setPositionModalForm] = useState({
    positionCode: '',
    positionName: '',
  });
  const [posStandardsMap, setPosStandardsMap] = useState({});
  const [posModalGroupFilter, setPosModalGroupFilter] = useState('ALL');
  const [posModalSearch, setPosModalSearch] = useState('');
  const [posModalLoading, setPosModalLoading] = useState(false);

  // ================= MODAL STATE =================
  const [activeAssessmentModal, setActiveAssessmentModal] = useState(false);
  const [currentAssessment, setCurrentAssessment] = useState(null);
  const [assessmentItems, setAssessmentItems] = useState([]);
  const [expandedItems, setExpandedItems] = useState({});
  const [collapsedGroups, setCollapsedGroups] = useState({ KT: false, KN: false, TD: false, QL: false });

  const [assessmentForm, setAssessmentForm] = useState({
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
  });

  const [viewingDetailItem, setViewingDetailItem] = useState(null);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importForm, setImportForm] = useState({
    positionCode: '',
    positionName: '',
    csvContent: '',
  });

  const [editingCompetency, setEditingCompetency] = useState(null);
  const [competencyActiveLevelTab, setCompetencyActiveLevelTab] = useState(1);
  const [competencyForm, setCompetencyForm] = useState({
    code: '',
    groupCode: 'KT',
    name: '',
    definition: '',
    levels: [
      { level: 1, title: 'Nhận biết', concept: '', behaviors: ['', '', '', '', ''] },
      { level: 2, title: 'Hiểu có hệ thống', concept: '', behaviors: ['', '', '', '', ''] },
      { level: 3, title: 'Ứng dụng thực tiễn', concept: '', behaviors: ['', '', '', '', ''] },
      { level: 4, title: 'Phân tích tổng hợp', concept: '', behaviors: ['', '', '', '', ''] },
      { level: 5, title: 'Đánh giá sáng tạo', concept: '', behaviors: ['', '', '', '', ''] },
    ],
  });

  const [editingGrade, setEditingGrade] = useState(null);
  const [gradeForm, setGradeForm] = useState({
    code: '',
    name: '',
    salaryP1: 10000000,
    description: '',
    competencyStandards: '',
  });

  // ================= LOAD DATA =================
  const loadGrades = async () => {
    try {
      const res = await apiGet('/api/v1/payroll/grades');
      setGrades(res || []);
    } catch (err) {
      showToast(`Lỗi tải ngạch lương: ${err.message}`, 'error');
    }
  };

  const loadSalaries = async () => {
    try {
      const res = await apiGet('/api/v1/payroll/salaries');
      setSalaries(res || []);
    } catch (err) {
      showToast(`Lỗi tải danh sách nhân sự: ${err.message}`, 'error');
    }
  };

  const loadPositions = async () => {
    try {
      const res = await apiGet('/api/v1/payroll/positions');
      setPositions(res || []);
    } catch (err) {
      showToast(`Lỗi tải danh mục vị trí: ${err.message}`, 'error');
    }
  };

  const loadDictionary = async () => {
    try {
      const res = await apiGet('/api/v1/payroll/competencies');
      setDictionary(res || []);
    } catch (err) {
      showToast(`Lỗi tải từ điển năng lực: ${err.message}`, 'error');
    }
  };

  const loadAssessments = async () => {
    try {
      setLoading(true);
      const res = await apiGet('/api/v1/payroll/assessments');
      setAssessments(res || []);
    } catch (err) {
      showToast(`Lỗi tải danh sách đánh giá BM01_P2: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGrades();
    loadSalaries();
    loadPositions();
    loadDictionary();
    loadAssessments();
    if (!isHrRole) {
      loadPieceworkData();
    }
  }, [isHrRole]);

  // ================= STATE & HANDLERS TAB 5: LƯƠNG KHOÁN & BẬC TAY NGHỀ =================
  const [departmentRates, setDepartmentRates] = useState([]);
  const [skillGrades, setSkillGrades] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [workerFilter, setWorkerFilter] = useState('ALL'); // ALL, WORKER, OFFICE
  const [workerDeptFilter, setWorkerDeptFilter] = useState('');
  const [workerSearch, setWorkerSearch] = useState('');
  const [deptRateModalOpen, setDeptRateModalOpen] = useState(false);
  const [deptRateForm, setDeptRateForm] = useState({
    departmentName: '',
    baseHourlyRate: 38000,
    supportSkillMultiplier: 1.0,
    description: '',
  });
  const [skillGradeModalOpen, setSkillGradeModalOpen] = useState(false);
  const [skillGradeForm, setSkillGradeForm] = useState({ code: '', name: '', multiplier: 1.0, description: '' });

  const loadPieceworkData = async () => {
    if (isHrRole) return;
    try {
      const [ratesRes, skillRes, workersRes] = await Promise.all([
        apiGet('/api/v1/payroll/piecework-rates'),
        apiGet('/api/v1/payroll/skill-grades'),
        apiGet('/api/v1/payroll/workers'),
      ]);
      setDepartmentRates(ratesRes || []);
      setSkillGrades(skillRes || []);
      setWorkers(workersRes || []);
    } catch (err) {
      showToast(`Lỗi tải dữ liệu lương khoán: ${err.message}`, 'error');
    }
  };

  const handleSaveDeptRate = async (e) => {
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
      loadPieceworkData();
    } catch (err) {
      showToast(`Lỗi lưu định mức khoán: ${err.message}`, 'error');
    }
  };

  const handleDeleteDeptRate = async (deptName) => {
    if (!window.confirm(`Bạn có chắc muốn xóa định mức khoán của bộ phận ${deptName}?`)) return;
    try {
      await apiDelete(`/api/v1/payroll/piecework-rates/${encodeURIComponent(deptName)}`);
      showToast(`Đã xóa định mức khoán của ${deptName}`, 'success');
      loadPieceworkData();
    } catch (err) {
      showToast(`Lỗi xóa: ${err.message}`, 'error');
    }
  };

  const handleSaveSkillGrade = async (e) => {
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
      loadPieceworkData();
    } catch (err) {
      showToast(`Lỗi lưu bậc tay nghề: ${err.message}`, 'error');
    }
  };

  const handleDeleteSkillGrade = async (code, name) => {
    if (!window.confirm(`Bạn có chắc muốn xóa bậc tay nghề "${name}" (${code})?`)) return;
    try {
      await apiDelete(`/api/v1/payroll/skill-grades/${encodeURIComponent(code)}`);
      showToast(`Đã xóa bậc tay nghề ${name}`, 'success');
      loadPieceworkData();
    } catch (err) {
      showToast(`Lỗi xóa: ${err.message}`, 'error');
    }
  };

  const handleSaveWorkerAssignment = async (worker) => {
    try {
      await apiPost('/api/v1/payroll/workers', {
        employeeCode: worker.employeeCode,
        isWorker: Boolean(worker.isWorker),
        skillGradeCode: worker.skillGradeCode || 'BAC_1',
        skillMultiplier: Number(worker.skillMultiplier || 1.0),
        customPieceworkHourlyRate: worker.customPieceworkHourlyRate ? Number(worker.customPieceworkHourlyRate) : null,
      });
      showToast(`Đã cập nhật bậc thợ cho ${worker.employeeName}`, 'success');
      loadPieceworkData();
    } catch (err) {
      showToast(`Lỗi lưu phân loại: ${err.message}`, 'error');
    }
  };

  const handleWorkerFieldChange = (employeeCode, field, value) => {
    setWorkers((prev) =>
      prev.map((w) => {
        if (w.employeeCode !== employeeCode) return w;
        const updated = { ...w, [field]: value };
        if (field === 'skillGradeCode') {
          const sg = skillGrades.find((s) => s.code === value);
          if (sg) {
            updated.skillMultiplier = sg.multiplier;
            updated.skillGradeName = sg.name;
          }
        }
        return updated;
      })
    );
  };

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

  const departments = useMemo(() => {
    const set = new Set();
    salaries.forEach((s) => {
      if (s.departmentName) set.add(s.departmentName);
    });
    return Array.from(set).sort();
  }, [salaries]);

  // ================= TÍNH TOÁN REALTIME CHO BM01_P2 =================
  const liveCalculation = useMemo(() => {
    let targetTotal = 0;
    let actualTotal = 0;
    const groupScores = {
      KT: { target: 0, actual: 0 },
      KN: { target: 0, actual: 0 },
      TD: { target: 0, actual: 0 },
      QL: { target: 0, actual: 0 },
    };

    assessmentItems.forEach((it) => {
      const t = Math.round((Number(it.weight) || 1) * (Number(it.targetLevel) || 3) * 100) / 100;
      const a = Math.round((Number(it.weight) || 1) * (Number(it.actualLevel) || 1) * 100) / 100;
      targetTotal += t;
      actualTotal += a;

      let g = 'KT';
      if (it.competencyCode?.startsWith('KN')) g = 'KN';
      else if (it.competencyCode?.startsWith('TĐ') || it.competencyCode?.startsWith('TD')) g = 'TD';
      else if (it.competencyCode?.startsWith('QL')) g = 'QL';

      if (groupScores[g]) {
        groupScores[g].target += t;
        groupScores[g].actual += a;
      }
    });

    targetTotal = Math.round(targetTotal * 100) / 100;
    actualTotal = Math.round(actualTotal * 100) / 100;
    Object.keys(groupScores).forEach((k) => {
      groupScores[k].target = Math.round(groupScores[k].target * 100) / 100;
      groupScores[k].actual = Math.round(groupScores[k].actual * 100) / 100;
    });

    const rate = targetTotal > 0 ? actualTotal / targetTotal : 1.0;
    const ratePercent = Math.round(rate * 10000) / 100;

    const selectedEmp = salaries.find((s) => s.employeeCode === assessmentForm.employeeCode);
    const gradeCode = assessmentForm.gradeCode || selectedEmp?.gradeCode;
    const gradeObj = grades.find((g) => g.code === gradeCode);
    const salaryP1 = Number(gradeObj?.salaryP1) || Number(selectedEmp?.salaryP1) || 0;
    const luongP2 = Math.round(salaryP1 * rate);

    return {
      targetTotal,
      actualTotal,
      rate,
      ratePercent,
      salaryP1,
      luongP2,
      groupScores,
    };
  }, [assessmentItems, assessmentForm, salaries, grades]);

  const groupedItems = useMemo(() => {
    const groups = {
      KT: { title: 'Kiến thức chuyên môn & Quy chuẩn GPs', code: 'KT', color: '#2563eb', bg: '#eff6ff', items: [] },
      KN: { title: 'Kỹ năng nghề nghiệp & Vận hành', code: 'KN', color: '#059669', bg: '#ecfdf5', items: [] },
      TD: { title: 'Thái độ & Giá trị cốt lõi Dược Khoa', code: 'TD', color: '#d97706', bg: '#fffbeb', items: [] },
      QL: { title: 'Năng lực Lãnh đạo & Quản lý', code: 'QL', color: '#7c3aed', bg: '#f5f3ff', items: [] },
    };

    assessmentItems.forEach((it, idx) => {
      let g = 'KT';
      if (it.competencyCode?.startsWith('KN')) g = 'KN';
      else if (it.competencyCode?.startsWith('TĐ') || it.competencyCode?.startsWith('TD')) g = 'TD';
      else if (it.competencyCode?.startsWith('QL')) g = 'QL';

      if (groups[g]) {
        groups[g].items.push({ ...it, originalIndex: idx });
      }
    });

    return Object.values(groups).filter((g) => g.items.length > 0);
  }, [assessmentItems]);

  // ================= ACTION HANDLERS =================
  const handleOpenAddCompetency = () => {
    setCompetencyActiveLevelTab(1);
    setEditingCompetency({});
    setCompetencyForm({
      code: '',
      groupCode: 'KT',
      name: '',
      definition: '',
      levels: [
        { level: 1, title: 'Nhận biết', concept: '', behaviors: ['', '', '', '', ''] },
        { level: 2, title: 'Hiểu có hệ thống', concept: '', behaviors: ['', '', '', '', ''] },
        { level: 3, title: 'Ứng dụng thực tiễn', concept: '', behaviors: ['', '', '', '', ''] },
        { level: 4, title: 'Phân tích tổng hợp', concept: '', behaviors: ['', '', '', '', ''] },
        { level: 5, title: 'Đánh giá sáng tạo', concept: '', behaviors: ['', '', '', '', ''] },
      ],
    });
  };

  const handleOpenEditCompetency = (c) => {
    setCompetencyActiveLevelTab(1);
    setEditingCompetency(c);
    const titles = ['Nhận biết', 'Hiểu có hệ thống', 'Ứng dụng thực tiễn', 'Phân tích tổng hợp', 'Đánh giá sáng tạo'];
    const levels = [1, 2, 3, 4, 5].map((lvl, idx) => {
      const existingLvl = (c.levels || []).find((l) => l.level === lvl) || {};
      const rawBehaviors = existingLvl.behaviors || [];
      const behaviors = [0, 1, 2, 3, 4].map((bIdx) => rawBehaviors[bIdx] || '');
      return {
        level: lvl,
        title: existingLvl.title || titles[idx],
        concept: existingLvl.concept || '',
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
  };

  const handleBehaviorChange = (levelNum, behaviorIdx, text) => {
    setCompetencyForm((prev) => {
      const nextLevels = prev.levels.map((lvl) => {
        if (lvl.level !== levelNum) return lvl;
        const nextB = [...(lvl.behaviors || ['', '', '', '', ''])];
        nextB[behaviorIdx] = text;
        return { ...lvl, behaviors: nextB };
      });
      return { ...prev, levels: nextLevels };
    });
  };

  const handlePreFillLevelTemplate = (levelNum) => {
    const titles = ['Nhận biết', 'Hiểu có hệ thống', 'Ứng dụng thực tiễn', 'Phân tích tổng hợp', 'Đánh giá sáng tạo'];
    const sampleConcepts = [
      'Biết khái niệm cơ bản và nhận thức tầm quan trọng của tiêu chuẩn trong công việc.',
      'Hiểu rõ nguyên tắc, quy trình và áp dụng đúng trong công việc thường xuyên.',
      'Vận dụng linh hoạt kiến thức để giải quyết vấn đề và hướng dẫn người khác.',
      'Phân tích, đánh giá hệ thống và đề xuất cải tiến cho tổ chức/bộ phận.',
      'Định hướng chiến lược, sáng tạo phương pháp mới và dẫn dắt tổ chức.',
    ];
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
          title: lvl.title || titles[levelNum - 1],
          concept: lvl.concept || sampleConcepts[levelNum - 1],
          behaviors: nextB,
        };
      });
      return { ...prev, levels: nextLevels };
    });
    showToast(`Đã nạp 5 chỉ báo mẫu cho Cấp ${levelNum}!`, 'info');
  };

  const handleOpenNewAssessment = async (emp) => {
    try {
      // Tìm ngạch lương phù hợp cho nhân sự
      let matchedGrade = grades.find((g) => g.code === emp.gradeCode);
      if (!matchedGrade && emp.positionName) {
        matchedGrade = grades.find(
          (g) => g.name.toLowerCase() === emp.positionName.toLowerCase() || g.code === emp.positionName
        );
      }
      if (!matchedGrade && grades.length > 0) {
        matchedGrade = grades[0];
      }

      const gradeCode = matchedGrade?.code || 'CHUYEN_VIEN_IT';
      const posName = matchedGrade?.name || emp.positionName || 'Chuyên viên IT';

      let standards = [];
      try {
        standards = await apiGet(`/api/v1/payroll/positions/${gradeCode}/standards`);
      } catch {
        standards = await apiGet('/api/v1/payroll/positions/CHUYEN_VIEN_IT/standards');
      }

      // Xác định khối quản lý từ phòng ban
      let block = 'SX';
      const dUpper = (emp.departmentName || '').toUpperCase();
      if (dUpper.includes('R&D') || dUpper.includes('NGHIÊN CỨU')) block = 'R&D';
      else if (dUpper.includes('ĐBCL') || dUpper.includes('DBCL')) block = 'ĐBCL';
      else if (dUpper.includes('KTCL') || dUpper.includes('KIỂM NGHIỆM')) block = 'KTCL';
      else if (dUpper.includes('CƠ ĐIỆN') || dUpper.includes('KỸ THUẬT') || dUpper.includes('BẢO TRÌ')) block = 'KT';
      else if (dUpper.includes('KẾ TOÁN') || dUpper.includes('HÀNH CHÍNH') || dUpper.includes('VĂN PHÒNG') || dUpper.includes('NHÂN SỰ')) block = 'VP';
      else if (dUpper.includes('KINH DOANH') || dUpper.includes('TIẾP THỊ') || dUpper.includes('BÁN HÀNG')) block = 'KD';

      setAssessmentForm({
        period: '2025',
        employeeCode: emp.employeeCode,
        employeeName: emp.employeeName,
        departmentName: emp.departmentName || '',
        positionName: posName,
        blockName: block,
        gradeCode: gradeCode,
        deptHeadNote: '',
        managerNote: '',
        hrNote: '',
        status: 'DRAFT',
        applyToInsurance: true,
      });

      const items = standards.map((st) => {
        const targetLvl = Number(st.targetLevel) || 3;
        const achieved = [];
        for (let l = 1; l <= targetLvl; l++) {
          for (let b = 1; b <= 5; b++) {
            achieved.push(`${l}.${b}`);
          }
        }
        return {
          competencyCode: st.competencyCode,
          competencyName: st.competencyName,
          groupCode: st.groupCode,
          competencyDefinition: st.competencyDefinition,
          weight: st.weight,
          targetLevel: targetLvl,
          previousLevel: targetLvl,
          actualLevel: targetLvl,
          achievedBehaviors: achieved,
          notes: '',
          levels: st.levels || [],
        };
      });

      setAssessmentItems(items);
      setCurrentAssessment(null);
      setExpandedItems({});
      setActiveAssessmentModal(true);
    } catch (err) {
      showToast(`Không thể tải khung chuẩn: ${err.message}`, 'error');
    }
  };

  const handleSwitchEmployeeInModal = (empCode) => {
    const emp = salaries.find((s) => s.employeeCode === empCode);
    if (!emp) return;

    // Nếu nhân sự đã có bản đánh giá trong danh sách
    const existing = assessments.find((a) => a.employeeCode === empCode);
    if (existing) {
      handleViewAssessment(existing.id);
      showToast(`Đã nạp hồ sơ BM01_P2 có sẵn của ${emp.employeeName}`, 'info');
      return;
    }

    let matchedGrade = grades.find((g) => g.code === emp.gradeCode);
    if (!matchedGrade && emp.positionName) {
      matchedGrade = grades.find(
        (g) => g.name.toLowerCase() === emp.positionName.toLowerCase() || g.code === emp.positionName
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
      gradeCode: gradeCode,
    }));

    showToast(`Đã chuyển sang nhân viên: ${emp.employeeName} (${emp.employeeCode})`, 'info');
  };

  const handleSwitchGradeInModal = async (gradeCode) => {
    const g = grades.find((x) => x.code === gradeCode);
    if (!g) return;

    setAssessmentForm((prev) => ({
      ...prev,
      gradeCode: g.code,
      positionName: g.name,
    }));

    try {
      const standards = await apiGet(`/api/v1/payroll/positions/${g.code}/standards`);
      if (standards && standards.length > 0) {
        setAssessmentItems((prevItems) => {
          const prevMap = new Map(prevItems.map((it) => [it.competencyCode, it]));
          return standards.map((st) => {
            const prevItem = prevMap.get(st.competencyCode);
            const actualLevel = prevItem ? prevItem.actualLevel : st.targetLevel;
            let achieved = prevItem?.achievedBehaviors;
            if (!achieved || achieved.length === 0) {
              achieved = [];
              const count = Math.round((Number(actualLevel) || 1.0) / 0.2);
              let c = 0;
              for (let l = 1; l <= 5; l++) {
                for (let b = 1; b <= 5; b++) {
                  if (c < count) {
                    achieved.push(`${l}.${b}`);
                    c++;
                  }
                }
              }
            }
            return {
              competencyCode: st.competencyCode,
              competencyName: st.competencyName,
              groupCode: st.groupCode,
              competencyDefinition: st.competencyDefinition,
              weight: st.weight,
              targetLevel: st.targetLevel,
              previousLevel: st.targetLevel,
              actualLevel,
              achievedBehaviors: achieved,
              notes: '',
              levels: st.levels || [],
            };
          });
        });
        showToast(`Đã áp dụng ngạch "${g.name}" & nạp khung tiêu chuẩn chuẩn hóa (P1: ${formatMoney(g.salaryP1)} đ)`, 'success');
      } else {
        showToast(`Đã chọn ngạch "${g.name}" (Lương P1: ${formatMoney(g.salaryP1)} đ). Giữ 33 tiêu chuẩn ASK.`, 'info');
      }
    } catch {
      showToast(`Đã chọn ngạch "${g.name}" (Lương P1: ${formatMoney(g.salaryP1)} đ)`, 'info');
    }
  };

  const handleViewAssessment = async (assessmentId) => {
    try {
      setLoading(true);
      const res = await apiGet(`/api/v1/payroll/assessments/${assessmentId}`);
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

      const loadedItems = (res.items || []).map((it) => {
        let achieved = it.achievedBehaviors;
        if (!achieved || achieved.length === 0) {
          achieved = [];
          const count = Math.round((Number(it.actualLevel) || 1.0) / 0.2);
          let c = 0;
          for (let l = 1; l <= 5; l++) {
            for (let b = 1; b <= 5; b++) {
              if (c < count) {
                achieved.push(`${l}.${b}`);
                c++;
              }
            }
          }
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
      showToast(`Lỗi tải biểu mẫu: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  // Đặt nhanh cấp độ chẵn (L1 -> L5)
  const handleQuickLevelChange = (originalIndex, targetLvl) => {
    setAssessmentItems((prev) => {
      const next = [...prev];
      const it = next[originalIndex];
      const achieved = [];
      for (let l = 1; l <= targetLvl; l++) {
        for (let b = 1; b <= 5; b++) {
          achieved.push(`${l}.${b}`);
        }
      }
      next[originalIndex] = {
        ...it,
        actualLevel: targetLvl,
        achievedBehaviors: achieved,
      };
      return next;
    });
  };

  // Tích hoặc bỏ tích một chỉ báo hành vi con (1.1 -> 5.5, mỗi ý = +0.2)
  const handleToggleIndicator = (originalIndex, indicatorKey) => {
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
  };

  // Nhập trực tiếp số thập phân (bước nhảy 0.2)
  const handleDirectLevelInput = (originalIndex, val) => {
    const num = Math.min(5, Math.max(0, Math.round(Number(val || 0) * 10) / 10));
    setAssessmentItems((prev) => {
      const next = [...prev];
      const it = next[originalIndex];
      const targetCount = Math.round(num / 0.2);
      const achieved = [];
      let c = 0;
      for (let l = 1; l <= 5; l++) {
        for (let b = 1; b <= 5; b++) {
          if (c < targetCount) {
            achieved.push(`${l}.${b}`);
            c++;
          }
        }
      }
      next[originalIndex] = {
        ...it,
        actualLevel: num,
        achievedBehaviors: achieved,
      };
      return next;
    });
  };

  const handleItemNoteChange = (originalIndex, newNote) => {
    setAssessmentItems((prev) => {
      const next = [...prev];
      next[originalIndex] = { ...next[originalIndex], notes: newNote };
      return next;
    });
  };

  const handleSetAllToTarget = () => {
    setAssessmentItems((prev) =>
      prev.map((it) => {
        const achieved = [];
        for (let l = 1; l <= it.targetLevel; l++) {
          for (let b = 1; b <= 5; b++) {
            achieved.push(`${l}.${b}`);
          }
        }
        return {
          ...it,
          actualLevel: it.targetLevel,
          achievedBehaviors: achieved,
        };
      })
    );
    showToast('Đã đặt tất cả 33 tiêu chí đạt cấp độ chuẩn!', 'info');
  };

  const toggleRowExpand = (code) => {
    setExpandedItems((prev) => ({
      ...prev,
      [code]: !prev[code],
    }));
  };

  const toggleGroupCollapse = (code) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [code]: !prev[code],
    }));
  };

  const handleSaveAssessment = async (newStatus) => {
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

      const res = await apiPost('/api/v1/payroll/assessments', payload);
      showToast(res.message || 'Đã lưu biểu mẫu BM01_P2 thành công!', 'success');
      setActiveAssessmentModal(false);
      loadAssessments();
      loadSalaries();
    } catch (err) {
      showToast(`Lỗi lưu biểu mẫu: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleExportBM01 = () => {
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
    const rows = assessmentItems.map((it, idx) => [
      idx + 1,
      it.competencyCode,
      it.competencyName,
      it.weight,
      it.targetLevel,
      it.previousLevel || it.targetLevel,
      it.actualLevel,
      it.weight * it.targetLevel,
      it.weight * it.actualLevel,
      it.notes || '',
    ]);

    rows.push([]);
    rows.push(['TỔNG ĐIỂM NĂNG LỰC', '', '', '', '', '', '', liveCalculation.targetTotal, liveCalculation.actualTotal, '']);
    rows.push(['TỶ LỆ % NĂNG LỰC P2', '', '', '', '', '', '', '', `${liveCalculation.ratePercent}%`, '']);
    rows.push(['LƯƠNG ĐÓNG BHXH (P2)', '', '', '', '', '', '', '', formatMoney(liveCalculation.luongP2), '']);

    exportToExcel(filename, headers, rows, 'BM01_P2');
    showToast(`Đã xuất file Excel biểu mẫu ${filename}.xlsx`, 'success');
  };

  const handleDownloadTemplate = () => {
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
  };

  const handleImportCsv = async () => {
    if (!importForm.positionCode || !importForm.positionName || !importForm.csvContent) {
      showToast('Vui lòng nhập đầy đủ Mã vị trí, Tên vị trí và nội dung file CSV!', 'warning');
      return;
    }
    try {
      setLoading(true);
      const res = await apiPost('/api/v1/payroll/positions/import-csv', importForm);
      showToast(res.message || 'Import khung năng lực thành công!', 'success');
      setImportModalOpen(false);
      setImportForm({ positionCode: '', positionName: '', csvContent: '' });
      loadPositions();
      loadDictionary();
    } catch (err) {
      showToast(`Lỗi import: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      setImportForm((prev) => ({
        ...prev,
        csvContent: event.target.result,
        positionName: prev.positionName || file.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' '),
      }));
      showToast(`Đã đọc nội dung file: ${file.name}`, 'info');
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleSaveCompetency = async () => {
    if (!competencyForm.code || !competencyForm.name) {
      showToast('Mã và Tên năng lực không được để trống!', 'warning');
      return;
    }
    try {
      setLoading(true);
      const res = await apiPost('/api/v1/payroll/competencies', competencyForm);
      showToast(res.message || 'Đã lưu năng lực thành công!', 'success');
      setEditingCompetency(null);
      loadDictionary();
    } catch (err) {
      showToast(`Lỗi lưu năng lực: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCompetency = async (code) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa năng lực "${code}" khỏi từ điển?`)) return;
    try {
      const res = await apiDelete(`/api/v1/payroll/competencies/${code}`);
      showToast(res.message || 'Đã xóa năng lực!', 'success');
      loadDictionary();
    } catch (err) {
      showToast(`Lỗi xóa: ${err.message}`, 'error');
    }
  };

  const handleSaveGrade = async (e) => {
    e.preventDefault();
    if (!gradeForm.code || !gradeForm.name) {
      showToast('Vui lòng điền mã và tên ngạch lương!', 'warning');
      return;
    }
    try {
      setLoading(true);
      const res = await apiPost('/api/v1/payroll/grades', gradeForm);
      showToast(res.message || 'Đã lưu ngạch bậc lương thành công!', 'success');
      setEditingGrade(null);
      loadGrades();
    } catch (err) {
      showToast(`Lỗi: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteGrade = async (gradeCode, gradeName) => {
    if (
      !window.confirm(
        `Bạn có chắc chắn muốn xóa ngạch lương "${gradeName}" (${gradeCode}) không?\n\nLưu ý: Chỉ có thể xóa các ngạch chưa có nhân sự hoặc hồ sơ BM01_P2 nào áp dụng.`,
      )
    ) {
      return;
    }
    try {
      setLoading(true);
      const res = await apiDelete(`/api/v1/payroll/grades/${encodeURIComponent(gradeCode)}`);
      showToast(res.message || `Đã xóa ngạch lương ${gradeCode} thành công!`, 'success');
      await loadGrades();
    } catch (err) {
      showToast(`Lỗi xóa ngạch lương: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickStatusChange = async (assessmentId, targetStatus, empName) => {
    try {
      setLoading(true);
      const note =
        targetStatus === 'MANAGER_CONFIRMED'
          ? 'Quản lý trực tiếp xác nhận đã kiểm tra thực tế'
          : targetStatus === 'HR_APPROVED'
          ? 'HR & BGĐ phê duyệt áp dụng tỷ lệ P2 vào bảng lương'
          : 'Cập nhật trạng thái';
      const res = await apiPost(`/api/v1/payroll/assessments/${assessmentId}/status`, {
        status: targetStatus,
        note,
      });
      showToast(res.message || `Đã cập nhật trạng thái hồ sơ của ${empName}!`, 'success');
      await loadAssessments();
      if (targetStatus === 'HR_APPROVED') {
        await loadSalaries();
      }
    } catch (err) {
      showToast(`Lỗi duyệt hồ sơ: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  // ================= QUẢN LÝ KHUNG TIÊU CHUẨN VỊ TRÍ =================
  const handleOpenNewPositionFramework = () => {
    const initialMap = {};
    dictionary.forEach((c) => {
      initialMap[c.code] = {
        selected: false,
        weight: 1,
        targetLevel: 3,
      };
    });
    setPosStandardsMap(initialMap);
    setPositionModalForm({
      positionCode: '',
      positionName: '',
    });
    setPosModalGroupFilter('ALL');
    setPosModalSearch('');
    setPositionModalOpen(true);
  };

  const handleOpenEditPositionFramework = async (p) => {
    try {
      setLoading(true);
      const existingStandards = await apiGet(
        `/api/v1/payroll/positions/${encodeURIComponent(p.positionCode)}/standards`,
      );

      const map = {};
      dictionary.forEach((c) => {
        const found = (existingStandards || []).find((st) => st.competencyCode === c.code);
        if (found) {
          map[c.code] = {
            selected: true,
            weight: Number(found.weight) || 1,
            targetLevel: Number(found.targetLevel) || 3,
          };
        } else {
          map[c.code] = {
            selected: false,
            weight: 1,
            targetLevel: 3,
          };
        }
      });

      (existingStandards || []).forEach((st) => {
        if (!map[st.competencyCode]) {
          map[st.competencyCode] = {
            selected: true,
            weight: Number(st.weight) || 1,
            targetLevel: Number(st.targetLevel) || 3,
          };
        }
      });

      setPosStandardsMap(map);
      setPositionModalForm({
        positionCode: p.positionCode,
        positionName: p.positionName,
      });
      setPosModalGroupFilter('ALL');
      setPosModalSearch('');
      setPositionModalOpen(true);
    } catch (err) {
      showToast(`Lỗi tải khung tiêu chuẩn vị trí: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePositionFramework = async (positionCode, positionName) => {
    if (
      !window.confirm(
        `Bạn có chắc chắn muốn xóa bộ khung tiêu chuẩn của vị trí "${positionName}" (${positionCode}) không?\n\nThao tác này sẽ xóa tất cả các tiêu chí đã cài đặt cho vị trí này.`,
      )
    ) {
      return;
    }
    try {
      setLoading(true);
      const res = await apiDelete(`/api/v1/payroll/positions/${encodeURIComponent(positionCode)}`);
      showToast(res.message || `Đã xóa khung vị trí ${positionCode}!`, 'success');
      await loadPositions();
    } catch (err) {
      showToast(`Lỗi xóa khung vị trí: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePositionStandards = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!positionModalForm.positionCode || !positionModalForm.positionName) {
      showToast('Vui lòng nhập đầy đủ mã vị trí và tên vị trí!', 'warning');
      return;
    }

    const selectedItems = [];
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
      return;
    }

    try {
      setPosModalLoading(true);
      const res = await apiPost('/api/v1/payroll/positions/standards', {
        positionCode: positionModalForm.positionCode.trim().toUpperCase().replace(/\s+/g, '_'),
        positionName: positionModalForm.positionName.trim(),
        items: selectedItems,
      });
      showToast(res.message || 'Đã lưu khung tiêu chuẩn vị trí thành công!', 'success');
      setPositionModalOpen(false);
      await loadPositions();
    } catch (err) {
      showToast(`Lỗi lưu khung vị trí: ${err.message}`, 'error');
    } finally {
      setPosModalLoading(false);
    }
  };

  const handleTogglePosCompetency = (code) => {
    setPosStandardsMap((prev) => {
      const current = prev[code] || { selected: false, weight: 1, targetLevel: 3 };
      return {
        ...prev,
        [code]: {
          ...current,
          selected: !current.selected,
        },
      };
    });
  };

  const handleUpdatePosItem = (code, field, val) => {
    setPosStandardsMap((prev) => {
      const current = prev[code] || { selected: true, weight: 1, targetLevel: 3 };
      return {
        ...prev,
        [code]: {
          ...current,
          [field]: val,
        },
      };
    });
  };

  const handleSelectAllPosCompetencies = (selectAll) => {
    setPosStandardsMap((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((c) => {
        next[c] = { ...next[c], selected: selectAll };
      });
      return next;
    });
  };

  const handleBatchGenerate = async () => {
    try {
      setBatchLoading(true);
      const res = await apiPost('/api/v1/payroll/assessments/batch-generate', {
        period: batchPeriod,
        departmentName: batchDept || undefined,
        defaultGradeCode: batchDefaultGrade,
      });
      showToast(res.message || 'Khởi tạo BM01_P2 hàng loạt thành công!', 'success');
      setBatchModalOpen(false);
      await loadAssessments();
      await loadSalaries();
    } catch (err) {
      showToast(`Lỗi tạo hàng loạt: ${err.message}`, 'error');
    } finally {
      setBatchLoading(false);
    }
  };

  const handleExportAssessmentCsv = () => {
    if (!filteredAssessments || filteredAssessments.length === 0) {
      showToast('Không có dữ liệu để xuất!', 'warning');
      return;
    }
    const data = filteredAssessments.map((a, idx) => ({
      STT: idx + 1,
      'Mã NV': a.employeeCode,
      'Họ và tên': a.employeeName,
      'Phòng ban': a.departmentName || '',
      'Vị trí chức danh': a.positionName || '',
      'Ngạch lương': a.gradeName || a.gradeCode || '',
      'Điểm Chuẩn': a.totalTargetScore,
      'Điểm Thực Tế': a.totalActualScore,
      'Tỷ lệ P2 (%)': (Number(a.p2Rate) * 100).toFixed(2) + '%',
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
    const headers = Object.keys(data[0]);
    const rows = data.map((obj) => headers.map((k) => obj[k]));
    exportToExcel(`Bao_Cao_Kiem_Tra_BM01_P2_${new Date().toISOString().slice(0, 10)}`, headers, rows, 'Bao_Cao_BM01_P2');
    showToast('Đã xuất báo cáo Excel kiểm tra BM01_P2 thành công!', 'success');
  };

  const statusCounts = useMemo(() => {
    const counts = {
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

  const assessedCodeSet = useMemo(() => {
    return new Set(assessments.map((a) => a.employeeCode));
  }, [assessments]);

  const filteredSalaries = useMemo(() => {
    return salaries.filter((s) => {
      const q = searchQuery.toLowerCase();
      const matchQ =
        !q ||
        (s.employeeName && s.employeeName.toLowerCase().includes(q)) ||
        (s.employeeCode && s.employeeCode.toLowerCase().includes(q)) ||
        (s.positionName && s.positionName.toLowerCase().includes(q));
      const matchDept = !deptFilter || s.departmentName === deptFilter;
      return matchQ && matchDept;
    });
  }, [salaries, searchQuery, deptFilter]);

  const unassessedSalaries = useMemo(() => {
    return filteredSalaries.filter((s) => !assessedCodeSet.has(s.employeeCode));
  }, [filteredSalaries, assessedCodeSet]);

  const filteredAssessments = useMemo(() => {
    return assessments.filter((a) => {
      const q = searchQuery.toLowerCase();
      const matchQ =
        !q ||
        (a.employeeName && a.employeeName.toLowerCase().includes(q)) ||
        (a.employeeCode && a.employeeCode.toLowerCase().includes(q)) ||
        (a.positionName && a.positionName.toLowerCase().includes(q));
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
    return dictionary.filter((c) => {
      const matchGroup = dictGroupFilter === 'ALL' || c.groupCode === dictGroupFilter;
      const q = searchQuery.toLowerCase();
      const matchQ =
        !q ||
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        (c.definition && c.definition.toLowerCase().includes(q));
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
        (g.description && g.description.toLowerCase().includes(q)) ||
        (g.competencyStandards && g.competencyStandards.toLowerCase().includes(q)),
    );
  }, [grades, searchQuery]);

  const filteredPositions = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return positions;
    return positions.filter(
      (p) =>
        p.positionCode.toLowerCase().includes(q) ||
        p.positionName.toLowerCase().includes(q),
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

  const stats = useMemo(() => {
    const totalEmp = salaries.length;
    const evaluatedEmp = assessments.length;
    const qualifiedEmp = assessments.filter((a) => Number(a.p2Rate) >= 1.0).length;
    const subQualifiedEmp = assessments.filter((a) => Number(a.p2Rate) < 1.0).length;
    const pendingReviewEmp = statusCounts.PENDING_REVIEW;
    const approvedEmp = statusCounts.HR_APPROVED;
    return { totalEmp, evaluatedEmp, qualifiedEmp, subQualifiedEmp, pendingReviewEmp, approvedEmp };
  }, [salaries, assessments, statusCounts]);

  return (
    <div className={embeddedTab ? '' : 'workspace-page'} style={embeddedTab ? {} : { display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <Toast toasts={toasts} />

      {!embeddedTab && (
        <>
          {/* HEADER TRANG */}
          <PageHeader
            title="Đánh giá Năng lực BM01_P2"
            subtitle="Chấm điểm, rà soát và phê duyệt tỷ lệ năng lực P2 (P1 × %P2 = Lương đóng BHXH). Mọi cấu hình Ngạch, Khung vị trí, Từ điển và Lương khoán nằm trong Cài đặt hệ thống."
      >
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          {activeTab === 'assessments' && !readOnly && (
            <button
              onClick={() => {
                if (salaries.length > 0) handleOpenNewAssessment(salaries[0]);
              }}
              className="btn btn-primary"
            >
              <Plus size={16} />
              Tạo Biểu Mẫu BM01_P2
            </button>
          )}

          {activeTab === 'positions' && !readOnly && (
            <>
              <button onClick={handleDownloadTemplate} className="btn btn-secondary">
                <Download size={16} />
                Template Excel
              </button>
              <button onClick={() => setImportModalOpen(true)} className="btn btn-success">
                <Upload size={16} />
                Import Khung Vị Trí
              </button>
            </>
          )}

          {activeTab === 'dictionary' && !readOnly && (
            <button
              onClick={handleOpenAddCompetency}
              className="btn btn-primary"
            >
              <Plus size={16} />
              Thêm Năng Lực Mới
            </button>
          )}

          {activeTab === 'grades' && !readOnly && (
            <button
              onClick={() => {
                setEditingGrade({});
                setGradeForm({
                  code: '',
                  name: '',
                  salaryP1: 10000000,
                  description: '',
                  competencyStandards: '',
                });
              }}
              className="btn btn-primary"
            >
              <Plus size={16} />
              Thêm Ngạch Lương P1
            </button>
          )}
        </div>
      </PageHeader>

      {/* 4 THẺ KPI CHỈ SỐ ĐIỀU HÀNH */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div className="panel" style={{ padding: '16px 20px', borderLeft: '4px solid #4f46e5', background: '#ffffff', borderRadius: '10px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', fontSize: '0.82rem', fontWeight: 600 }}>
            <span>TỔNG NHÂN SỰ</span>
            <Users size={18} style={{ color: '#4f46e5' }} />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0f172a', margin: '6px 0 2px' }}>
            {stats.totalEmp}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
            {departments.length} phòng ban chức năng
          </div>
        </div>

        <div
          className="panel"
          onClick={() => { setActiveTab('assessments'); setStatusFilter('PENDING_REVIEW'); }}
          style={{ padding: '16px 20px', borderLeft: '4px solid #ea580c', background: '#ffffff', borderRadius: '10px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', cursor: 'pointer' }}
          title="Bấm để lọc các hồ sơ chưa kiểm tra"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#ea580c', fontSize: '0.82rem', fontWeight: 600 }}>
            <span>CHƯA ĐƯỢC KIỂM TRA</span>
            <Clock size={18} style={{ color: '#ea580c' }} />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#ea580c', margin: '6px 0 2px' }}>
            {stats.pendingReviewEmp}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#ea580c' }}>
            Chờ Quản lý xác nhận rà soát minh chứng
          </div>
        </div>

        <div
          className="panel"
          onClick={() => { setActiveTab('assessments'); setStatusFilter('MANAGER_CONFIRMED'); }}
          style={{ padding: '16px 20px', borderLeft: '4px solid #2563eb', background: '#ffffff', borderRadius: '10px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', cursor: 'pointer' }}
          title="Bấm để lọc các hồ sơ đã kiểm tra"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#2563eb', fontSize: '0.82rem', fontWeight: 600 }}>
            <span>ĐÃ KIỂM TRA (CHỜ DUYỆT)</span>
            <CheckCircle2 size={18} style={{ color: '#2563eb' }} />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#2563eb', margin: '6px 0 2px' }}>
            {statusCounts.MANAGER_CONFIRMED}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#2563eb' }}>
            Quản lý đã ký xác nhận thực tế
          </div>
        </div>

        <div
          className="panel"
          onClick={() => { setActiveTab('assessments'); setStatusFilter('HR_APPROVED'); }}
          style={{ padding: '16px 20px', borderLeft: '4px solid #059669', background: '#ffffff', borderRadius: '10px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', cursor: 'pointer' }}
          title="Bấm để lọc các hồ sơ đã duyệt P2"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#059669', fontSize: '0.82rem', fontWeight: 600 }}>
            <span>ĐÃ DUYỆT ÁP DỤNG P2</span>
            <ShieldCheck size={18} style={{ color: '#059669' }} />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#059669', margin: '6px 0 2px' }}>
            {stats.approvedEmp}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#059669' }}>
            Đã đồng bộ sang bảng lương BHXH
          </div>
        </div>
      </div>
        </>
      )}

      {/* THANH NÚT THAO TÁC NHANH KHI NHÚNG TRONG CÀI ĐẶT HỆ THỐNG */}
      {embeddedTab && !readOnly && (activeTab === 'positions' || activeTab === 'dictionary' || activeTab === 'grades') && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap', marginBottom: '14px' }}>
          {activeTab === 'positions' && (
            <>
              <button onClick={handleDownloadTemplate} className="btn btn-secondary btn-sm">
                <Download size={15} />
                Template Excel
              </button>
              <button onClick={() => setImportModalOpen(true)} className="btn btn-success btn-sm">
                <Upload size={15} />
                Import Khung Vị Trí
              </button>
            </>
          )}
          {activeTab === 'dictionary' && (
            <button onClick={handleOpenAddCompetency} className="btn btn-primary btn-sm">
              <Plus size={15} />
              Thêm Năng Lực Mới
            </button>
          )}
          {activeTab === 'grades' && (
            <button
              onClick={() => {
                setEditingGrade({});
                setGradeForm({
                  code: '',
                  name: '',
                  salaryP1: 10000000,
                  description: '',
                  competencyStandards: '',
                });
              }}
              className="btn btn-primary btn-sm"
            >
              <Plus size={15} />
              Thêm Ngạch Lương P1
            </button>
          )}
        </div>
      )}

      {/* THANH ĐIỀU HƯỚNG TABS (chỉ ẩn toàn bộ các tab cấu hình khi mở ở trang ngoài Đánh giá BM01_P2) */}
      <div className={embeddedTab ? '' : 'panel'} style={embeddedTab ? {} : { padding: '0', overflow: 'hidden' }}>
        {false && !embeddedTab && (
          <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', padding: '6px 8px', gap: '8px', overflowX: 'auto' }}>
            <button
              className={`btn btn-sm ${activeTab === 'assessments' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('assessments')}
              style={{ borderRadius: '8px' }}
            >
              <FileText size={15} />
              Hồ sơ Đánh giá BM01_P2 ({assessments.length})
            </button>

            <button
              className={`btn btn-sm ${activeTab === 'positions' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('positions')}
              style={{ borderRadius: '8px' }}
            >
              <Layers size={15} />
              Khung Tiêu chuẩn Vị trí & Import ({positions.length})
            </button>

            <button
              className={`btn btn-sm ${activeTab === 'dictionary' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('dictionary')}
              style={{ borderRadius: '8px' }}
            >
              <BookOpen size={15} />
              Từ điển Năng lực ASK ({dictionary.length})
            </button>

            <button
              className={`btn btn-sm ${activeTab === 'grades' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('grades')}
              style={{ borderRadius: '8px' }}
            >
              <Award size={15} />
              Ngạch Lương P1 & JD ({grades.length})
            </button>

            {!isHrRole && (
              <button
                className={`btn btn-sm ${activeTab === 'piecework' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setActiveTab('piecework')}
                style={{
                  borderRadius: '8px',
                  background: activeTab === 'piecework' ? '#0f766e' : undefined,
                  borderColor: activeTab === 'piecework' ? '#0f766e' : undefined,
                  color: activeTab === 'piecework' ? '#ffffff' : undefined,
                  fontWeight: 700,
                }}
              >
                <Sliders size={15} />
                🏭 Lương Khoán & Bậc Tay Nghề ({departmentRates.length} BP / {workers.filter(w => w.isWorker).length} CN)
              </button>
            )}
          </div>
        )}

        {/* NỘI DUNG TỪNG TAB */}
        <div style={embeddedTab ? {} : { padding: '20px' }}>
          {/* ================= TAB 1: DANH SÁCH BIỂU MẪU ĐÁNH GIÁ BM01_P2 ================= */}
          {activeTab === 'assessments' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '16px' }}>
              {/* 1-Click Status Filter Pills Bar */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', padding: '10px 14px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', display: 'flex', alignItems: 'center', gap: '4px', marginRight: '4px' }}>
                  <Filter size={14} /> Lọc trạng thái:
                </span>

                <button
                  onClick={() => setStatusFilter('')}
                  style={{
                    padding: '5px 12px',
                    borderRadius: '999px',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: statusFilter === '' ? '2px solid #4f46e5' : '1px solid #cbd5e1',
                    background: statusFilter === '' ? '#eef2ff' : '#ffffff',
                    color: statusFilter === '' ? '#4338ca' : '#475569',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  Tất cả ({statusCounts.ALL})
                </button>

                <button
                  onClick={() => setStatusFilter('PENDING_REVIEW')}
                  style={{
                    padding: '5px 12px',
                    borderRadius: '999px',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: statusFilter === 'PENDING_REVIEW' ? '2px solid #ea580c' : '1px solid #fed7aa',
                    background: statusFilter === 'PENDING_REVIEW' ? '#ffedd5' : '#ffffff',
                    color: '#c2410c',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <Clock size={13} />
                  Chưa kiểm tra ({statusCounts.PENDING_REVIEW})
                </button>

                <button
                  onClick={() => setStatusFilter('MANAGER_CONFIRMED')}
                  style={{
                    padding: '5px 12px',
                    borderRadius: '999px',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: statusFilter === 'MANAGER_CONFIRMED' ? '2px solid #2563eb' : '1px solid #bfdbfe',
                    background: statusFilter === 'MANAGER_CONFIRMED' ? '#dbeafe' : '#ffffff',
                    color: '#1d4ed8',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <Check size={13} />
                  Đã kiểm tra ({statusCounts.MANAGER_CONFIRMED})
                </button>

                <button
                  onClick={() => setStatusFilter('HR_APPROVED')}
                  style={{
                    padding: '5px 12px',
                    borderRadius: '999px',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: statusFilter === 'HR_APPROVED' ? '2px solid #059669' : '1px solid #a7f3d0',
                    background: statusFilter === 'HR_APPROVED' ? '#d1fae5' : '#ffffff',
                    color: '#047857',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <ShieldCheck size={13} />
                  Đã duyệt P2 ({statusCounts.HR_APPROVED})
                </button>

                <button
                  onClick={() => setStatusFilter('DRAFT')}
                  style={{
                    padding: '5px 12px',
                    borderRadius: '999px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: statusFilter === 'DRAFT' ? '2px solid #64748b' : '1px solid #e2e8f0',
                    background: statusFilter === 'DRAFT' ? '#f1f5f9' : '#ffffff',
                    color: '#475569',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  Bản nháp ({statusCounts.DRAFT})
                </button>
              </div>

              {/* Toolbar tìm kiếm & các nút thao tác hàng loạt */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: 1 }}>
                  <div style={{ position: 'relative', minWidth: '240px', flex: 1, maxWidth: '340px' }}>
                    <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: '#94a3b8' }} />
                    <input
                      type="text"
                      className="form-control"
                      style={{ paddingLeft: '32px', width: '100%' }}
                      placeholder="Tìm theo mã NV, họ tên, vị trí..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>

                  <select
                    className="form-control"
                    value={deptFilter}
                    onChange={(e) => setDeptFilter(e.target.value)}
                    style={{ minWidth: '160px' }}
                  >
                    <option value="">Tất cả phòng ban ({departments.length})</option>
                    {departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  {!readOnly && (
                    <button
                      onClick={() => setBatchModalOpen(true)}
                      className="btn"
                      style={{
                        background: '#fef3c7',
                        color: '#92400e',
                        border: '1px solid #fde68a',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                      title="Khởi tạo sẵn BM01_P2 cho toàn bộ nhân viên chưa lập"
                    >
                      <Zap size={15} style={{ color: '#d97706' }} />
                      Khởi tạo BM01_P2 Hàng Loạt
                    </button>
                  )}

                  <button
                    onClick={handleExportAssessmentCsv}
                    className="btn btn-secondary"
                    style={{ fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                    title="Xuất danh sách hồ sơ kiểm tra ra file Excel (.xlsx)"
                  >
                    <Download size={15} />
                    Xuất Báo Cáo (CSV)
                  </button>

                  {!readOnly && (
                    <button
                      onClick={() => {
                        if (salaries.length > 0) handleOpenNewAssessment(salaries[0]);
                      }}
                      className="btn btn-primary"
                      style={{ fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                    >
                      <Plus size={15} />
                      Tạo Mới BM01_P2
                    </button>
                  )}
                </div>
              </div>

              {/* Bảng hồ sơ BM01_P2 */}
              <div style={{ overflowX: 'auto', border: '1px solid #cbd5e1', borderRadius: '10px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', background: '#ffffff' }}>
                <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ background: '#1e293b', color: '#f8fafc', fontSize: '0.82rem' }}>
                      <th style={{ padding: '12px 14px', width: '90px' }}>Mã NV</th>
                      <th style={{ padding: '12px 14px', width: '160px' }}>Họ và tên</th>
                      <th style={{ padding: '12px 14px', width: '120px' }}>Phòng ban</th>
                      <th style={{ padding: '12px 14px', width: '140px' }}>Vị trí / Ngạch</th>
                      <th style={{ padding: '12px 10px', textAlign: 'center', width: '85px' }}>Điểm Chuẩn</th>
                      <th style={{ padding: '12px 10px', textAlign: 'center', width: '95px' }}>Điểm Thực Tế</th>
                      <th style={{ padding: '12px 10px', textAlign: 'center', width: '90px' }}>Tỷ lệ P2</th>
                      <th style={{ padding: '12px 14px', textAlign: 'right', width: '130px' }}>Lương P1 (Gốc)</th>
                      <th style={{ padding: '12px 14px', textAlign: 'right', width: '140px' }}>Lương P2 (BHXH)</th>
                      <th style={{ padding: '12px 10px', textAlign: 'center', width: '120px' }}>Trạng thái</th>
                      <th style={{ padding: '12px 14px', textAlign: 'center', minWidth: '170px' }}>Thao tác kiểm tra</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAssessments.length === 0 ? (
                      <tr>
                        <td colSpan={11} style={{ padding: '36px', textAlign: 'center', color: '#94a3b8' }}>
                          Chưa có biểu mẫu đánh giá nào phù hợp với bộ lọc hiện tại.
                        </td>
                      </tr>
                    ) : (
                      filteredAssessments.map((a) => {
                        const ratePercent = (Number(a.p2Rate) * 100).toFixed(2);
                        const isPending = a.status === 'PENDING_REVIEW' || a.status === 'DEPT_HEAD_SUBMITTED' || a.status === 'DRAFT';
                        const isChecked = a.status === 'MANAGER_CONFIRMED';
                        const isApproved = a.status === 'HR_APPROVED';

                        return (
                          <tr key={a.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '10px 14px', fontFamily: 'monospace', fontWeight: 700, color: '#4f46e5' }}>
                              {a.employeeCode}
                            </td>
                            <td style={{ padding: '10px 14px', fontWeight: 700, color: '#0f172a' }}>
                              {a.employeeName}
                            </td>
                            <td style={{ padding: '10px 14px', color: '#475569', fontSize: '0.82rem' }}>
                              {a.departmentName || '-'}
                            </td>
                            <td style={{ padding: '10px 14px', color: '#475569', fontSize: '0.8rem' }}>
                              <div style={{ fontWeight: 600, color: '#1e293b' }}>{a.positionName || '-'}</div>
                              {a.gradeName && (
                                <div style={{ fontSize: '0.72rem', color: '#6366f1' }}>{a.gradeName}</div>
                              )}
                            </td>
                            <td style={{ padding: '10px 10px', textAlign: 'center', fontWeight: 600, color: '#64748b' }}>
                              {a.totalTargetScore}
                            </td>
                            <td style={{ padding: '10px 10px', textAlign: 'center', fontWeight: 800, fontSize: '0.95rem', color: '#0f172a' }}>
                              {a.totalActualScore}
                            </td>
                            <td style={{ padding: '10px 10px', textAlign: 'center' }}>
                              <span
                                style={{
                                  display: 'inline-block',
                                  padding: '3px 8px',
                                  borderRadius: '999px',
                                  fontSize: '0.78rem',
                                  fontWeight: 800,
                                  background: Number(a.p2Rate) >= 1.0 ? '#ecfdf5' : Number(a.p2Rate) >= 0.8 ? '#fffbeb' : '#fef2f2',
                                  color: Number(a.p2Rate) >= 1.0 ? '#065f46' : Number(a.p2Rate) >= 0.8 ? '#92400e' : '#991b1b',
                                  border: `1px solid ${Number(a.p2Rate) >= 1.0 ? '#a7f3d0' : Number(a.p2Rate) >= 0.8 ? '#fde68a' : '#fecaca'}`,
                                }}
                              >
                                {ratePercent}%
                              </span>
                            </td>
                            <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 600, color: '#64748b', fontSize: '0.85rem' }}>
                              {formatMoney(a.salaryP1)} đ
                            </td>
                            <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 800, color: '#4f46e5', fontSize: '0.92rem' }}>
                              {formatMoney(a.luongP2Calc || a.luongP2 || a.luongBH)} đ
                            </td>
                            <td style={{ padding: '10px 10px', textAlign: 'center' }}>
                              {isApproved && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '4px', background: '#ecfdf5', color: '#059669', fontSize: '0.74rem', fontWeight: 700, border: '1px solid #a7f3d0' }}>
                                  <ShieldCheck size={12} />
                                  Đã duyệt P2
                                </span>
                              )}
                              {isChecked && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '4px', background: '#eff6ff', color: '#2563eb', fontSize: '0.74rem', fontWeight: 700, border: '1px solid #bfdbfe' }}>
                                  <Check size={12} />
                                  Đã kiểm tra
                                </span>
                              )}
                              {a.status === 'PENDING_REVIEW' && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '4px', background: '#fff7ed', color: '#c2410c', fontSize: '0.74rem', fontWeight: 700, border: '1px solid #fed7aa' }}>
                                  <Clock size={12} />
                                  Chưa kiểm tra
                                </span>
                              )}
                              {a.status === 'DEPT_HEAD_SUBMITTED' && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '4px', background: '#fffbeb', color: '#d97706', fontSize: '0.74rem', fontWeight: 600, border: '1px solid #fde68a' }}>
                                  <Clock size={12} />
                                  Trưởng BP nộp
                                </span>
                              )}
                              {a.status === 'DRAFT' && (
                                <span style={{ display: 'inline-block', padding: '3px 8px', borderRadius: '4px', background: '#f1f5f9', color: '#64748b', fontSize: '0.74rem', border: '1px solid #e2e8f0' }}>
                                  Bản nháp
                                </span>
                              )}
                            </td>
                            <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                              <div style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
                                {!readOnly && isPending && (
                                  <button
                                    onClick={() => handleQuickStatusChange(a.id, 'MANAGER_CONFIRMED', a.employeeName)}
                                    title="Quản lý xác nhận đã kiểm tra thực tế điểm số"
                                    className="btn btn-sm"
                                    style={{
                                      padding: '4px 8px',
                                      fontSize: '0.74rem',
                                      fontWeight: 700,
                                      background: '#eff6ff',
                                      color: '#1d4ed8',
                                      border: '1px solid #bfdbfe',
                                      borderRadius: '6px',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                    }}
                                  >
                                    <Check size={12} />
                                    Đã kiểm tra
                                  </button>
                                )}

                                {!readOnly && isChecked && (
                                  <button
                                    onClick={() => handleQuickStatusChange(a.id, 'HR_APPROVED', a.employeeName)}
                                    title="HR/BGĐ duyệt chính thức và tự động đồng bộ sang bảng lương"
                                    className="btn btn-sm"
                                    style={{
                                      padding: '4px 8px',
                                      fontSize: '0.74rem',
                                      fontWeight: 700,
                                      background: '#ecfdf5',
                                      color: '#047857',
                                      border: '1px solid #a7f3d0',
                                      borderRadius: '6px',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                    }}
                                  >
                                    <ShieldCheck size={12} />
                                    Duyệt P2
                                  </button>
                                )}

                                <button
                                  onClick={() => handleViewAssessment(a.id)}
                                  className="btn btn-sm btn-secondary"
                                  style={{ padding: '4px 8px', fontSize: '0.74rem', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                  title="Mở toàn bộ biểu mẫu chi tiết BM01_P2"
                                >
                                  <Edit2 size={12} />
                                  Mở BM01_P2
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

              {/* Danh sách nhân viên chưa lập biểu mẫu */}
              {unassessedSalaries.length > 0 ? (
                <div style={{ marginTop: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <UserCheck size={16} style={{ color: '#4f46e5' }} />
                      Danh sách nhân sự chưa lập Biểu mẫu BM01_P2 ({unassessedSalaries.length} người)
                    </h4>
                    <span style={{ fontSize: '0.78rem', color: '#64748b' }}>Bấm "+ Lập BM01_P2" để nạp sẵn khung chuẩn vị trí và chấm điểm</span>
                  </div>

                  <div style={{ maxHeight: '280px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                    <table className="data-table" style={{ width: '100%', fontSize: '0.82rem' }}>
                      <thead>
                        <tr style={{ background: '#f8fafc', color: '#475569', position: 'sticky', top: 0, zIndex: 1 }}>
                          <th style={{ padding: '8px 12px', textAlign: 'left' }}>Mã NV</th>
                          <th style={{ padding: '8px 12px', textAlign: 'left' }}>Họ và tên</th>
                          <th style={{ padding: '8px 12px', textAlign: 'left' }}>Phòng ban</th>
                          <th style={{ padding: '8px 12px', textAlign: 'left' }}>Vị trí chức danh</th>
                          <th style={{ padding: '8px 12px', textAlign: 'left' }}>Ngạch lương (P1)</th>
                          <th style={{ padding: '8px 12px', textAlign: 'right' }}>Lương đóng BH hiện tại</th>
                          <th style={{ padding: '8px 12px', textAlign: 'center' }}>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {unassessedSalaries.slice(0, 50).map((s) => (
                          <tr key={s.employeeCode} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '8px 12px', fontFamily: 'monospace', fontWeight: 600, color: '#475569' }}>
                              {s.employeeCode}
                            </td>
                            <td style={{ padding: '8px 12px', fontWeight: 600, color: '#0f172a' }}>{s.employeeName}</td>
                            <td style={{ padding: '8px 12px', color: '#64748b' }}>{s.departmentName || '-'}</td>
                            <td style={{ padding: '8px 12px', color: '#64748b' }}>{s.positionName || '-'}</td>
                            <td style={{ padding: '8px 12px', color: '#4f46e5', fontWeight: 600 }}>{s.gradeName || s.gradeCode || '-'}</td>
                            <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 700, color: '#0f172a' }}>
                              {formatMoney(s.luongBH)} đ
                            </td>
                            <td style={{ padding: '8px 12px', textAlign: 'center' }}>
                              <button
                                onClick={() => handleOpenNewAssessment(s)}
                                className="btn btn-sm btn-secondary"
                                style={{ padding: '4px 8px', fontSize: '0.75rem', borderColor: '#c7d2fe', color: '#4338ca' }}
                              >
                                <Plus size={12} />
                                Lập BM01_P2
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div style={{ marginTop: '8px', padding: '14px 18px', background: '#ecfdf5', borderRadius: '8px', border: '1px solid #a7f3d0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#065f46' }}>
                    <CheckCircle2 size={20} style={{ color: '#059669' }} />
                    <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>
                      Toàn bộ 100% nhân sự công ty đã được lập hồ sơ đánh giá năng lực BM01_P2 trong hệ thống.
                    </span>
                  </div>
                  <span style={{ fontSize: '0.8rem', color: '#047857', fontWeight: 700 }}>
                    144 / 144 hồ sơ
                  </span>
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 2: KHUNG TIÊU CHUẨN VỊ TRÍ & IMPORT ================= */}
          {activeTab === 'positions' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '16px' }}>
              {/* Toolbar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: 1 }}>
                  <div style={{ position: 'relative', minWidth: '260px', flex: 1, maxWidth: '380px' }}>
                    <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: '#94a3b8' }} />
                    <input
                      type="text"
                      className="form-control"
                      style={{ paddingLeft: '32px', width: '100%' }}
                      placeholder="Tìm vị trí công việc, chức danh..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>
                    Hiển thị {filteredPositions.length} / {positions.length} khung vị trí
                  </span>
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  {!readOnly && (
                    <>
                      <button
                        onClick={handleOpenNewPositionFramework}
                        className="btn btn-primary"
                        style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem' }}
                      >
                        <Plus size={15} />
                        Tạo Khung Vị Trí Mới
                      </button>

                      <button
                        onClick={() => setImportModalOpen(true)}
                        className="btn btn-success"
                        style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem' }}
                      >
                        <Upload size={15} />
                        Import CSV
                      </button>

                      <button
                        onClick={handleDownloadTemplate}
                        className="btn btn-secondary"
                        style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem' }}
                      >
                        <Download size={15} />
                        Template Excel
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Notice giải thích */}
              <div className="notice info" style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '8px', padding: '12px 16px' }}>
                <Info size={18} style={{ color: '#2563eb', flexShrink: 0, marginTop: '2px' }} />
                <div style={{ fontSize: '0.8rem', color: '#1e3a8a', lineHeight: 1.45 }}>
                  <strong>Thiết lập Bộ Khung Tiêu Chuẩn Năng Lực Theo Từng Vị Trí Công Việc:</strong>
                  <p style={{ margin: '3px 0 0' }}>
                    Mỗi vị trí có thể chọn số lượng tiêu chuẩn phù hợp từ Từ điển ASK (tổng 34 năng lực gốc), cài đặt trọng số và cấp độ chuẩn để tính tổng điểm chuẩn (VD: 170 điểm). Bấm <strong>"⚙️ Sửa & Chọn Tiêu Chí"</strong> để thêm bớt tiêu chuẩn trực tiếp từ từ điển.
                  </p>
                </div>
              </div>

              {/* Grid các vị trí */}
              {filteredPositions.length === 0 ? (
                <div style={{ padding: '36px', textAlign: 'center', color: '#94a3b8', background: '#f8fafc', borderRadius: '10px', border: '1px dashed #cbd5e1' }}>
                  Không tìm thấy khung vị trí nào phù hợp. Bấm "Tạo Khung Vị Trí Mới" để bắt đầu thiết lập.
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
                  {filteredPositions.map((p) => (
                    <div
                      key={p.positionCode}
                      className="panel"
                      style={{
                        padding: '18px',
                        border: '1px solid #e2e8f0',
                        borderRadius: '12px',
                        background: '#ffffff',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                          <div>
                            <span
                              style={{
                                fontSize: '0.74rem',
                                fontFamily: 'monospace',
                                fontWeight: 800,
                                padding: '2px 8px',
                                background: '#e0e7ff',
                                borderRadius: '4px',
                                color: '#3730a3',
                              }}
                            >
                              {p.positionCode}
                            </span>
                            <h4 style={{ margin: '8px 0 4px', fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>
                              {p.positionName}
                            </h4>
                          </div>

                          <div
                            style={{
                              width: '36px',
                              height: '36px',
                              borderRadius: '8px',
                              background: '#eef2ff',
                              color: '#4f46e5',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            <Briefcase size={18} />
                          </div>
                        </div>

                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: '1fr 1fr',
                            gap: '8px',
                            margin: '14px 0',
                            padding: '12px',
                            background: '#f8fafc',
                            borderRadius: '8px',
                            border: '1px solid #f1f5f9',
                          }}
                        >
                          <div>
                            <span style={{ fontSize: '0.72rem', color: '#64748b', display: 'block', fontWeight: 600 }}>
                              Số tiêu chuẩn:
                            </span>
                            <strong style={{ fontSize: '1.05rem', color: '#0f172a' }}>
                              {p.competencyCount} / {dictionary.length}
                            </strong>
                          </div>

                          <div>
                            <span style={{ fontSize: '0.72rem', color: '#64748b', display: 'block', fontWeight: 600 }}>
                              Tổng điểm chuẩn:
                            </span>
                            <strong style={{ fontSize: '1.15rem', color: '#4f46e5', fontWeight: 800 }}>
                              {p.totalTargetScore} đ
                            </strong>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '6px', marginTop: '8px', paddingTop: '10px', borderTop: '1px solid #f1f5f9' }}>
                        <button
                          onClick={() => handleOpenEditPositionFramework(p)}
                          className="btn btn-sm btn-primary"
                          style={{ flex: 1, fontSize: '0.76rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                        >
                          <Sliders size={13} />
                          Sửa & Chọn Tiêu Chí
                        </button>

                        <button
                          onClick={() => {
                            setImportForm({
                              positionCode: `${p.positionCode}_COPY`,
                              positionName: `${p.positionName} (Bản sao)`,
                              csvContent: '',
                            });
                            setImportModalOpen(true);
                          }}
                          className="btn btn-sm btn-secondary"
                          style={{ padding: '6px 8px' }}
                          title="Sao chép khung cho vị trí mới"
                        >
                          <Copy size={13} />
                        </button>

                        {!readOnly && (
                          <button
                            onClick={() => handleDeletePositionFramework(p.positionCode, p.positionName)}
                            className="btn btn-sm"
                            style={{
                              padding: '6px 8px',
                              color: '#ef4444',
                              background: '#fef2f2',
                              border: '1px solid #fecaca',
                              borderRadius: '6px',
                              cursor: 'pointer',
                            }}
                            title="Xóa bộ khung tiêu chuẩn của vị trí này"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 3: TỪ ĐIỂN NĂNG LỰC ASK ================= */}
          {activeTab === 'dictionary' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {[
                    { key: 'ALL', label: 'Tất cả' },
                    { key: 'KT', label: 'Kiến thức (KT)' },
                    { key: 'KN', label: 'Kỹ năng (KN)' },
                    { key: 'TD', label: 'Thái độ (TĐ)' },
                    { key: 'QL', label: 'Quản lý (QL)' },
                  ].map((g) => (
                    <button
                      key={g.key}
                      onClick={() => setDictGroupFilter(g.key)}
                      className={`btn btn-sm ${dictGroupFilter === g.key ? 'btn-primary' : 'btn-secondary'}`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>

                <div style={{ position: 'relative', width: '240px' }}>
                  <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: '#94a3b8' }} />
                  <input
                    type="text"
                    className="form-control"
                    style={{ paddingLeft: '32px', width: '100%' }}
                    placeholder="Tìm theo mã hoặc tên..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                <table className="data-table" style={{ width: '100%' }}>
                  <thead>
                    <tr style={{ background: '#1e293b', color: '#ffffff' }}>
                      <th style={{ padding: '10px 14px', width: '90px' }}>Mã</th>
                      <th style={{ padding: '10px 14px', width: '120px' }}>Nhóm ASK</th>
                      <th style={{ padding: '10px 14px' }}>Tên năng lực</th>
                      <th style={{ padding: '10px 14px' }}>Khái niệm & Phạm vi năng lực</th>
                      <th style={{ padding: '10px 14px', textAlign: 'center', width: '160px' }}>Tiêu chuẩn 5 cấp độ</th>
                      <th style={{ padding: '10px 14px', textAlign: 'center', width: '90px' }}>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDictionary.map((c) => (
                      <tr key={c.code} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '10px 14px', fontFamily: 'monospace', fontWeight: 700, color: '#4f46e5' }}>
                          {c.code}
                        </td>
                        <td style={{ padding: '10px 14px' }}>
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '2px 8px',
                              borderRadius: '4px',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              background: c.groupCode === 'KT' ? '#eff6ff' : c.groupCode === 'KN' ? '#ecfdf5' : '#fffbeb',
                              color: c.groupCode === 'KT' ? '#1d4ed8' : c.groupCode === 'KN' ? '#047857' : '#b45309',
                            }}
                          >
                            {c.groupCode === 'KT' ? 'Kiến thức' : c.groupCode === 'KN' ? 'Kỹ năng' : 'Thái độ'}
                          </span>
                        </td>
                        <td style={{ padding: '10px 14px', fontWeight: 600, color: '#0f172a' }}>{c.name}</td>
                        <td style={{ padding: '10px 14px', color: '#475569', fontSize: '0.82rem', maxWidth: '350px' }}>
                          {c.definition || '-'}
                        </td>
                        <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                          <button
                            onClick={() => setViewingDetailItem(c)}
                            style={{ background: 'transparent', border: 'none', color: '#4f46e5', fontWeight: 600, fontSize: '0.78rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                          >
                            <Info size={13} />
                            Xem hành vi 1.1 - 5.5
                          </button>
                        </td>
                        <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                          <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                            <button
                              onClick={() => handleOpenEditCompetency(c)}
                              style={{ background: '#f1f5f9', border: 'none', padding: '4px 6px', borderRadius: '4px', cursor: 'pointer', color: '#475569' }}
                              title="Chỉnh sửa năng lực và chi tiết hành vi 1.1 - 5.5"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              onClick={() => handleDeleteCompetency(c.code)}
                              style={{ background: '#fef2f2', border: 'none', padding: '4px 6px', borderRadius: '4px', cursor: 'pointer', color: '#ef4444' }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= TAB 4: DANH MỤC NGẠCH LƯƠNG P1 & JD ================= */}
          {activeTab === 'grades' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '16px' }}>
              {/* Toolbar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: 1 }}>
                  <div style={{ position: 'relative', minWidth: '260px', flex: 1, maxWidth: '380px' }}>
                    <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: '#94a3b8' }} />
                    <input
                      type="text"
                      className="form-control"
                      style={{ paddingLeft: '32px', width: '100%' }}
                      placeholder="Tìm theo mã ngạch, tên chức danh, JD..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>
                    Hiển thị {filteredGrades.length} / {grades.length} ngạch lương P1
                  </span>
                </div>

                {!readOnly && (
                  <button
                    onClick={() => {
                      setEditingGrade({});
                      setGradeForm({
                        code: '',
                        name: '',
                        salaryP1: 10000000,
                        description: '',
                        competencyStandards: '',
                      });
                    }}
                    className="btn btn-primary"
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.84rem' }}
                  >
                    <Plus size={16} />
                    Tạo Ngạch Lương Mới
                  </button>
                )}
              </div>

              {/* Grid các ngạch lương */}
              {filteredGrades.length === 0 ? (
                <div style={{ padding: '36px', textAlign: 'center', color: '#94a3b8', background: '#f8fafc', borderRadius: '10px', border: '1px dashed #cbd5e1' }}>
                  Không tìm thấy ngạch lương nào phù hợp với từ khóa "{searchQuery}". Bấm "Tạo Ngạch Lương Mới" để thêm mới.
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px' }}>
                  {filteredGrades.map((g) => (
                    <div
                      key={g.code}
                      className="panel"
                      style={{
                        padding: '18px',
                        border: '1px solid #e2e8f0',
                        borderRadius: '12px',
                        background: '#ffffff',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                          <div>
                            <span
                              style={{
                                fontSize: '0.74rem',
                                fontFamily: 'monospace',
                                fontWeight: 800,
                                padding: '3px 8px',
                                background: '#e0e7ff',
                                borderRadius: '6px',
                                color: '#3730a3',
                                display: 'inline-block',
                              }}
                            >
                              {g.code}
                            </span>
                            <h4 style={{ margin: '8px 0 2px', fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>
                              {g.name}
                            </h4>
                          </div>

                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <span style={{ fontSize: '0.72rem', color: '#64748b', display: 'block', fontWeight: 600 }}>Lương chuẩn P1</span>
                            <strong style={{ fontSize: '1.2rem', color: '#4f46e5', fontWeight: 800 }}>{formatVND(g.salaryP1)}</strong>
                          </div>
                        </div>

                        <div style={{ marginTop: '8px', marginBottom: '12px' }}>
                          {Number(g.employeeCount || 0) > 0 ? (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                background: '#ecfdf5',
                                color: '#047857',
                                padding: '3px 8px',
                                borderRadius: '999px',
                                border: '1px solid #a7f3d0',
                              }}
                            >
                              <Users size={12} />
                              {g.employeeCount} nhân sự đang áp dụng
                            </span>
                          ) : (
                            <span
                              style={{
                                display: 'inline-block',
                                fontSize: '0.72rem',
                                color: '#94a3b8',
                                background: '#f1f5f9',
                                padding: '2px 8px',
                                borderRadius: '999px',
                              }}
                            >
                              Chưa có nhân sự gán ngạch này
                            </span>
                          )}
                        </div>

                        <div style={{ margin: '10px 0', fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <div style={{ background: '#f8fafc', padding: '10px', borderRadius: '8px', border: '1px solid #f1f5f9' }}>
                            <strong style={{ color: '#334155', display: 'block', marginBottom: '2px' }}>Mô tả công việc (JD):</strong>
                            <p style={{ margin: 0, color: '#64748b', lineHeight: 1.45, fontSize: '0.78rem' }}>
                              {g.description || 'Chưa cập nhật mô tả chi tiết'}
                            </p>
                          </div>

                          <div style={{ background: '#f8fafc', padding: '10px', borderRadius: '8px', border: '1px solid #f1f5f9' }}>
                            <strong style={{ color: '#334155', display: 'block', marginBottom: '2px' }}>Tiêu chuẩn năng lực yêu cầu:</strong>
                            <p style={{ margin: 0, color: '#64748b', lineHeight: 1.45, fontSize: '0.78rem' }}>
                              {g.competencyStandards || 'Chưa cập nhật tiêu chuẩn'}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', alignItems: 'center', paddingTop: '12px', borderTop: '1px solid #f1f5f9', marginTop: '6px' }}>
                        {!readOnly && (
                          <>
                            <button
                              onClick={() => {
                                setEditingGrade(g);
                                setGradeForm({
                                  code: g.code,
                                  name: g.name,
                                  salaryP1: Number(g.salaryP1) || 0,
                                  description: g.description || '',
                                  competencyStandards: g.competencyStandards || '',
                                });
                              }}
                              className="btn btn-sm btn-secondary"
                              style={{ padding: '5px 10px', fontSize: '0.76rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                            >
                              <Edit2 size={13} />
                              Sửa
                            </button>

                            <button
                              onClick={() => handleDeleteGrade(g.code, g.name)}
                              className="btn btn-sm"
                              style={{
                                padding: '5px 10px',
                                fontSize: '0.76rem',
                                color: '#ef4444',
                                background: '#fef2f2',
                                border: '1px solid #fecaca',
                                borderRadius: '6px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                cursor: 'pointer',
                              }}
                              title={Number(g.employeeCount || 0) > 0 ? `Đang có ${g.employeeCount} nhân sự sử dụng ngạch này` : 'Xóa ngạch lương'}
                            >
                              <Trash2 size={13} />
                              Xóa
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 5: THIẾT LẬP LƯƠNG KHOÁN & BẬC TAY NGHỀ ================= */}
          {activeTab === 'piecework' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', padding: '16px' }}>
              {/* Card Giải Thích Công Thức Quy Chế Lương */}
              <div
                style={{
                  background: 'linear-gradient(135deg, #f0fdf4 0%, #ecfeff 100%)',
                  border: '1px solid #a7f3d0',
                  borderRadius: '12px',
                  padding: '18px 22px',
                  boxShadow: '0 2px 5px rgba(0,0,0,0.03)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                  <div style={{ background: '#059669', color: '#fff', borderRadius: '8px', padding: '6px' }}>
                    <Sliders size={20} />
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#065f46' }}>
                      Quy Chế Tính Lương Kết Hợp: Hành Chính + Khoán Sản Phẩm + Tăng Ca
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.82rem', color: '#047857' }}>
                      Áp dụng theo đúng nguyên tắc phân bổ đối tượng công nhân sản xuất vs khối văn phòng/gián tiếp
                    </p>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
                  <div style={{ background: '#ffffff', borderRadius: '10px', padding: '14px', border: '1px solid #d1fae5' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                      <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '2px 8px', borderRadius: '6px', fontSize: '0.78rem' }}>1</span>
                      Lương Hành Chính (HC)
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#475569', lineHeight: 1.5, background: '#f8fafc', padding: '8px', borderRadius: '6px', fontFamily: 'monospace' }}>
                      HC = (Công thực tế + Phép) / 26 × Ngạch P1 × %P2 × KPI Cá nhân × KPI Bộ phận
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#059669', marginTop: '6px' }}>
                      ✓ Tính theo thực tế ngày công, trừ nghỉ không lương bình thường.
                    </div>
                  </div>

                  <div style={{ background: '#ffffff', borderRadius: '10px', padding: '14px', border: '1px solid #d1fae5' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                      <span style={{ background: '#dcfce7', color: '#15803d', padding: '2px 8px', borderRadius: '6px', fontSize: '0.78rem' }}>2</span>
                      Lương Khoán Sản Phẩm (SP)
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#475569', lineHeight: 1.5, background: '#f8fafc', padding: '8px', borderRadius: '6px', fontFamily: 'monospace' }}>
                      SP = Đơn giá bộ phận × Hệ số bậc tay nghề × Tổng giờ làm
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#ea580c', marginTop: '6px' }}>
                      ⚠️ <b>Chỉ áp dụng đối tượng công nhân sản xuất</b> (Văn phòng SP = 0).
                    </div>
                  </div>

                  <div style={{ background: '#ffffff', borderRadius: '10px', padding: '14px', border: '1px solid #d1fae5' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                      <span style={{ background: '#fef3c7', color: '#b45309', padding: '2px 8px', borderRadius: '6px', fontSize: '0.78rem' }}>3</span>
                      Phụ Trội Tăng Ca (OT)
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#475569', lineHeight: 1.5, background: '#f8fafc', padding: '8px', borderRadius: '6px', fontFamily: 'monospace' }}>
                      OT CN = Giờ tăng ca × 50% × Đơn giá bộ phận (Khoán theo giờ)
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#0284c7', marginTop: '6px' }}>
                      ✓ Khối văn phòng tính OT theo tỷ lệ lương ngạch / giờ bình thường.
                    </div>
                  </div>
                </div>
              </div>

              {/* 2 Khối Cấu Hình Ngang Hàng: ĐỊNH MỨC BỘ PHẬN + BẬC TAY NGHỀ */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px' }}>
                {/* Panel 1: Định Mức Bộ Phận */}
                <div className="panel" style={{ padding: '18px', background: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 700, color: '#1e293b' }}>
                        🏭 Định Mức Lương Khoán Bộ Phận ({departmentRates.length})
                      </h4>
                      <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                        Mức lương khoán mặc định (VNĐ/giờ) theo từng phân xưởng
                      </span>
                    </div>
                    {!readOnly && !isManagerRole && (
                      <button
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          setDeptRateForm({ departmentName: '', baseHourlyRate: 38000, supportSkillMultiplier: 1.0, description: '' });
                          setDeptRateModalOpen(true);
                        }}
                        style={{ fontSize: '0.78rem' }}
                      >
                        <Plus size={14} /> Thêm Bộ Phận
                      </button>
                    )}
                  </div>

                  <div style={{ overflowX: 'auto' }}>
                    <table className="table" style={{ width: '100%', fontSize: '0.82rem' }}>
                      <thead>
                        <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                          <th style={{ padding: '8px 10px', textAlign: 'left' }}>Phòng Ban / Phân Xưởng</th>
                          <th style={{ padding: '8px 10px', textAlign: 'right' }}>Mức Khoán (VNĐ/giờ)</th>
                          <th style={{ padding: '8px 10px', textAlign: 'center' }}>Hệ Số Hỗ Trợ</th>
                          <th style={{ padding: '8px 10px', textAlign: 'left' }}>Mô tả</th>
                          {!readOnly && <th style={{ padding: '8px 10px', textAlign: 'center', width: '90px' }}>Thao tác</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {departmentRates.map((d) => (
                          <tr key={d.departmentName} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '8px 10px', fontWeight: 600, color: '#0f172a' }}>
                              {d.departmentName}
                            </td>
                            <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 700, color: '#0284c7' }}>
                              {formatVND(d.baseHourlyRate)}
                            </td>
                            <td style={{ padding: '8px 10px', textAlign: 'center', fontWeight: 700, color: '#c2410c' }}>
                              x{Number(d.supportSkillMultiplier || 1.0).toFixed(2)}
                            </td>
                            <td style={{ padding: '8px 10px', color: '#64748b', fontSize: '0.76rem' }}>
                              {d.description || '—'}
                            </td>
                            {!readOnly && (
                              <td style={{ padding: '8px 10px', textAlign: 'center' }}>
                                <div style={{ display: 'inline-flex', gap: '6px' }}>
                                  <button
                                    onClick={() => {
                                      setDeptRateForm({
                                        ...d,
                                        supportSkillMultiplier: d.supportSkillMultiplier ?? 1.0,
                                      });
                                      setDeptRateModalOpen(true);
                                    }}
                                    className="btn btn-sm btn-secondary"
                                    style={{ padding: '3px 8px', fontSize: '0.72rem' }}
                                    title="Sửa định mức"
                                  >
                                    <Edit2 size={12} />
                                  </button>
                                  {!isManagerRole && (
                                    <button
                                      onClick={() => handleDeleteDeptRate(d.departmentName)}
                                      className="btn btn-sm"
                                      style={{ padding: '3px 8px', fontSize: '0.72rem', color: '#ef4444', background: '#fef2f2', border: '1px solid #fecaca' }}
                                      title="Xóa định mức"
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  )}
                                </div>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Panel 2: Danh Mục Bậc Tay Nghề */}
                <div className="panel" style={{ padding: '18px', background: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 700, color: '#1e293b' }}>
                        🎖️ Danh Mục Bậc Tay Nghề ({skillGrades.length})
                      </h4>
                      <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                        Hệ số nhân với lương khoán bộ phận (SP = Mức khoán × Hệ số × Giờ)
                      </span>
                    </div>
                    {!readOnly && !isManagerRole && (
                      <button
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          setSkillGradeForm({ code: `BAC_${skillGrades.length + 1}`, name: `Bậc ${skillGrades.length + 1}/7`, multiplier: 1.0, description: '' });
                          setSkillGradeModalOpen(true);
                        }}
                        style={{ fontSize: '0.78rem' }}
                      >
                        <Plus size={14} /> Thêm Bậc
                      </button>
                    )}
                  </div>

                  <div style={{ overflowX: 'auto' }}>
                    <table className="table" style={{ width: '100%', fontSize: '0.82rem' }}>
                      <thead>
                        <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                          <th style={{ padding: '8px 10px', textAlign: 'left' }}>Mã & Tên Bậc</th>
                          <th style={{ padding: '8px 10px', textAlign: 'center' }}>Hệ Số Nhân</th>
                          <th style={{ padding: '8px 10px', textAlign: 'left' }}>Mô tả tiêu chuẩn</th>
                          {!readOnly && <th style={{ padding: '8px 10px', textAlign: 'center', width: '90px' }}>Thao tác</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {skillGrades.map((sg) => (
                          <tr key={sg.code} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '8px 10px' }}>
                              <div style={{ fontWeight: 700, color: '#0f172a' }}>{sg.name}</div>
                              <code style={{ fontSize: '0.72rem', color: '#64748b' }}>{sg.code}</code>
                            </td>
                            <td style={{ padding: '8px 10px', textAlign: 'center' }}>
                              <span style={{
                                padding: '3px 10px',
                                borderRadius: '999px',
                                fontWeight: 800,
                                fontSize: '0.82rem',
                                background: sg.multiplier >= 1.5 ? '#fef3c7' : '#ecfdf5',
                                color: sg.multiplier >= 1.5 ? '#b45309' : '#047857',
                                border: '1px solid currentColor',
                              }}>
                                x{Number(sg.multiplier).toFixed(2)}
                              </span>
                            </td>
                            <td style={{ padding: '8px 10px', color: '#64748b', fontSize: '0.76rem' }}>
                              {sg.description || '—'}
                            </td>
                            {!readOnly && (
                              <td style={{ padding: '8px 10px', textAlign: 'center' }}>
                                <div style={{ display: 'inline-flex', gap: '6px' }}>
                                  <button
                                    onClick={() => {
                                      setSkillGradeForm(sg);
                                      setSkillGradeModalOpen(true);
                                    }}
                                    className="btn btn-sm btn-secondary"
                                    style={{ padding: '3px 8px', fontSize: '0.72rem' }}
                                    title="Sửa bậc thợ"
                                  >
                                    <Edit2 size={12} />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteSkillGrade(sg.code, sg.name)}
                                    className="btn btn-sm"
                                    style={{ padding: '3px 8px', fontSize: '0.72rem', color: '#ef4444', background: '#fef2f2', border: '1px solid #fecaca' }}
                                    title="Xóa bậc thợ"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Panel 3: Phân Loại Công Nhân & Gán Bậc Thợ Cho Toàn Bộ Nhân Sự */}
              <div className="panel" style={{ padding: '20px', background: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
                  <div>
                    <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Users size={18} color="#059669" />
                      Phân Loại Đối Tượng & Gán Bậc Tay Nghề Cho Nhân Sự ({filteredWorkers.length}/{workers.length})
                    </h4>
                    <p style={{ margin: '4px 0 0 0', fontSize: '0.78rem', color: '#64748b' }}>
                      Công nhân hưởng Lương khoán SP = Đơn giá × Hệ số bậc × Tổng giờ. Khối văn phòng hưởng Lương hành chính P1/P2.
                    </p>
                  </div>

                  {/* Summary Badges */}
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <div style={{ padding: '6px 12px', background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '8px', fontSize: '0.8rem', fontWeight: 700, color: '#065f46' }}>
                      🏭 Công nhân hưởng SP: {workers.filter(w => w.isWorker).length}
                    </div>
                    <div style={{ padding: '6px 12px', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '0.8rem', fontWeight: 700, color: '#475569' }}>
                      🏢 Khối văn phòng / Gián tiếp: {workers.filter(w => !w.isWorker).length}
                    </div>
                  </div>
                </div>

                {/* Filters Toolbar */}
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '16px', padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  {/* Search */}
                  <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
                    <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: '#94a3b8' }} />
                    <input
                      type="text"
                      className="form-control"
                      style={{ paddingLeft: '32px', fontSize: '0.82rem', width: '100%' }}
                      placeholder="Tìm theo Mã NV, Họ tên, Bộ phận..."
                      value={workerSearch}
                      onChange={(e) => setWorkerSearch(e.target.value)}
                    />
                  </div>

                  {/* Filter Role */}
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <button
                      className={`btn btn-sm ${workerFilter === 'ALL' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setWorkerFilter('ALL')}
                      style={{ fontSize: '0.76rem', borderRadius: '6px' }}
                    >
                      Tất cả ({workers.length})
                    </button>
                    <button
                      className={`btn btn-sm ${workerFilter === 'WORKER' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setWorkerFilter('WORKER')}
                      style={{ fontSize: '0.76rem', borderRadius: '6px', background: workerFilter === 'WORKER' ? '#059669' : undefined, color: workerFilter === 'WORKER' ? '#fff' : undefined }}
                    >
                      🏭 Công nhân ({workers.filter(w => w.isWorker).length})
                    </button>
                    <button
                      className={`btn btn-sm ${workerFilter === 'OFFICE' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setWorkerFilter('OFFICE')}
                      style={{ fontSize: '0.76rem', borderRadius: '6px' }}
                    >
                      🏢 Văn phòng ({workers.filter(w => !w.isWorker).length})
                    </button>
                  </div>

                  {/* Filter Dept */}
                  <select
                    className="form-control"
                    style={{ minWidth: '180px', fontSize: '0.82rem' }}
                    value={workerDeptFilter}
                    onChange={(e) => setWorkerDeptFilter(e.target.value)}
                  >
                    <option value="">-- Tất cả phòng ban / phân xưởng --</option>
                    {departments.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                {/* Table of Workers */}
                <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                  <table className="table" style={{ width: '100%', fontSize: '0.82rem' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                        <th style={{ padding: '10px', textAlign: 'center', width: '50px' }}>STT</th>
                        <th style={{ padding: '10px', textAlign: 'left', width: '90px' }}>Mã NV</th>
                        <th style={{ padding: '10px', textAlign: 'left' }}>Họ và tên</th>
                        <th style={{ padding: '10px', textAlign: 'left' }}>Bộ phận</th>
                        <th style={{ padding: '10px', textAlign: 'center', width: '160px' }}>Đối tượng lương</th>
                        <th style={{ padding: '10px', textAlign: 'left', width: '170px' }}>Bậc tay nghề</th>
                        <th style={{ padding: '10px', textAlign: 'center', width: '90px' }}>Hệ số</th>
                        <th style={{ padding: '10px', textAlign: 'right', width: '150px' }}>Đơn giá khoán (VNĐ/h)</th>
                        {!readOnly && <th style={{ padding: '10px', textAlign: 'center', width: '90px' }}>Thao tác</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredWorkers.map((w, idx) => (
                        <tr
                          key={w.employeeCode}
                          style={{
                            borderBottom: '1px solid #f1f5f9',
                            background: w.isWorker ? '#f0fdf4' : '#ffffff',
                          }}
                        >
                          <td style={{ padding: '10px', textAlign: 'center', color: '#94a3b8' }}>
                            {idx + 1}
                          </td>
                          <td style={{ padding: '10px', fontWeight: 700, color: '#334155' }}>
                            {w.employeeCode}
                          </td>
                          <td style={{ padding: '10px' }}>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>{w.employeeName}</div>
                            <div style={{ fontSize: '0.74rem', color: '#64748b' }}>{w.positionName || '—'}</div>
                          </td>
                          <td style={{ padding: '10px', color: '#475569', fontWeight: 600 }}>
                            {w.departmentName || 'Chưa phân bổ'}
                          </td>
                          <td style={{ padding: '10px', textAlign: 'center' }}>
                            <button
                              type="button"
                              onClick={() => {
                                if (readOnly) return;
                                handleWorkerFieldChange(w.employeeCode, 'isWorker', !w.isWorker);
                              }}
                              style={{
                                padding: '4px 10px',
                                borderRadius: '999px',
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                border: '1px solid',
                                cursor: readOnly ? 'default' : 'pointer',
                                background: w.isWorker ? '#dcfce7' : '#f1f5f9',
                                color: w.isWorker ? '#15803d' : '#64748b',
                                borderColor: w.isWorker ? '#86efac' : '#cbd5e1',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                            >
                              {w.isWorker ? '🏭 Công nhân (SP)' : '🏢 Văn phòng (HC)'}
                            </button>
                          </td>
                          <td style={{ padding: '10px' }}>
                            {w.isWorker ? (
                              <select
                                className="form-control"
                                style={{ padding: '4px 8px', fontSize: '0.78rem' }}
                                value={w.skillGradeCode || 'BAC_1'}
                                disabled={readOnly}
                                onChange={(e) => handleWorkerFieldChange(w.employeeCode, 'skillGradeCode', e.target.value)}
                              >
                                {skillGrades.map((sg) => (
                                  <option key={sg.code} value={sg.code}>
                                    {sg.name} (x{Number(sg.multiplier).toFixed(2)})
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span style={{ fontSize: '0.76rem', color: '#94a3b8' }}>— Không áp dụng —</span>
                            )}
                          </td>
                          <td style={{ padding: '10px', textAlign: 'center' }}>
                            {w.isWorker ? (
                              <span style={{ fontWeight: 800, color: '#047857', fontSize: '0.82rem' }}>
                                x{Number(w.skillMultiplier || 1.0).toFixed(2)}
                              </span>
                            ) : (
                              <span style={{ color: '#94a3b8' }}>—</span>
                            )}
                          </td>
                          <td style={{ padding: '10px', textAlign: 'right' }}>
                            {w.isWorker ? (
                              <div>
                                <input
                                  type="number"
                                  className="form-control"
                                  style={{
                                    width: '110px',
                                    textAlign: 'right',
                                    fontSize: '0.78rem',
                                    display: 'inline-block',
                                    padding: '3px 6px',
                                    fontWeight: 700,
                                    color: '#0369a1',
                                  }}
                                  disabled={readOnly}
                                  value={w.customPieceworkHourlyRate ?? w.departmentBaseHourlyRate}
                                  onChange={(e) => handleWorkerFieldChange(w.employeeCode, 'customPieceworkHourlyRate', Number(e.target.value))}
                                />
                                <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '2px' }}>
                                  Định mức BP: {formatVND(w.departmentBaseHourlyRate)}
                                </div>
                              </div>
                            ) : (
                              <span style={{ color: '#94a3b8', fontSize: '0.76rem' }}>0 đ</span>
                            )}
                          </td>
                          {!readOnly && (
                            <td style={{ padding: '10px', textAlign: 'center' }}>
                              <button
                                onClick={() => handleSaveWorkerAssignment(w)}
                                className="btn btn-sm btn-primary"
                                style={{ padding: '4px 10px', fontSize: '0.74rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                              >
                                <Check size={12} />
                                Lưu
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ================= MODAL ĐỊNH MỨC KHOÁN BỘ PHẬN ================= */}
      {deptRateModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.7)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div className="panel" style={{ width: '100%', maxWidth: '480px', padding: '24px', background: '#fff', borderRadius: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
                🏭 Thiết Lập Định Mức Khoán Bộ Phận
              </h3>
              <button className="btn btn-sm btn-secondary" onClick={() => setDeptRateModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveDeptRate}>
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '6px' }}>
                  Tên phòng ban / Phân xưởng:
                </label>
                <input
                  type="text"
                  className="form-control"
                  style={{ width: '100%' }}
                  placeholder="VD: PX1,3 hoặc PX5 hoặc CĐ..."
                  value={deptRateForm.departmentName}
                  disabled={isManagerRole}
                  onChange={(e) => setDeptRateForm({ ...deptRateForm, departmentName: e.target.value })}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '6px' }}>
                    Mức lương khoán mặc định (VNĐ/giờ):
                  </label>
                  <input
                    type="number"
                    className="form-control"
                    style={{ width: '100%' }}
                    value={deptRateForm.baseHourlyRate}
                    onChange={(e) => setDeptRateForm({ ...deptRateForm, baseHourlyRate: Number(e.target.value) })}
                    required
                  />
                  <span style={{ fontSize: '0.74rem', color: '#64748b' }}>
                    Hiển thị: {formatVND(deptRateForm.baseHourlyRate)} / giờ
                  </span>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '6px' }}>
                    Mốc hệ số hỗ trợ (khi nơi khác sang):
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min="0.5"
                    max="3"
                    className="form-control"
                    style={{ width: '100%' }}
                    value={deptRateForm.supportSkillMultiplier ?? 1.0}
                    onChange={(e) => setDeptRateForm({ ...deptRateForm, supportSkillMultiplier: Number(e.target.value) })}
                    required
                  />
                  <span style={{ fontSize: '0.74rem', color: '#c2410c' }}>
                    Nhân sự sang hỗ trợ bộ phận này × {Number(deptRateForm.supportSkillMultiplier || 1).toFixed(2)}
                  </span>
                </div>
              </div>

              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '6px' }}>
                  Mô tả / Ghi chú:
                </label>
                <textarea
                  className="form-control"
                  rows={3}
                  style={{ width: '100%' }}
                  placeholder="Ghi chú về dòng sản phẩm hoặc định mức khoán..."
                  value={deptRateForm.description || ''}
                  onChange={(e) => setDeptRateForm({ ...deptRateForm, description: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setDeptRateModalOpen(false)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary">
                  Lưu Định Mức
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL BẬC TAY NGHỀ & HỆ SỐ ================= */}
      {skillGradeModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.7)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div className="panel" style={{ width: '100%', maxWidth: '480px', padding: '24px', background: '#fff', borderRadius: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
                🎖️ Thiết Lập Bậc Tay Nghề & Hệ Số
              </h3>
              <button className="btn btn-sm btn-secondary" onClick={() => setSkillGradeModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveSkillGrade}>
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '6px' }}>
                  Mã bậc (Duy nhất):
                </label>
                <input
                  type="text"
                  className="form-control"
                  style={{ width: '100%' }}
                  placeholder="VD: BAC_1, BAC_2..."
                  value={skillGradeForm.code}
                  onChange={(e) => setSkillGradeForm({ ...skillGradeForm, code: e.target.value })}
                  required
                />
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '6px' }}>
                  Tên bậc thợ:
                </label>
                <input
                  type="text"
                  className="form-control"
                  style={{ width: '100%' }}
                  placeholder="VD: Bậc 1/7, Thợ chính..."
                  value={skillGradeForm.name}
                  onChange={(e) => setSkillGradeForm({ ...skillGradeForm, name: e.target.value })}
                  required
                />
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '6px' }}>
                  Hệ số nhân (Nhân với lương khoán bộ phận):
                </label>
                <input
                  type="number"
                  step="0.05"
                  className="form-control"
                  style={{ width: '100%' }}
                  value={skillGradeForm.multiplier}
                  onChange={(e) => setSkillGradeForm({ ...skillGradeForm, multiplier: Number(e.target.value) })}
                  required
                />
                <span style={{ fontSize: '0.74rem', color: '#64748b' }}>
                  VD: 1.0 = 100%, 1.2 = 120%, 1.5 = 150%
                </span>
              </div>

              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '6px' }}>
                  Mô tả / Tiêu chuẩn tay nghề:
                </label>
                <textarea
                  className="form-control"
                  rows={3}
                  style={{ width: '100%' }}
                  placeholder="Mô tả tiêu chuẩn bậc thợ..."
                  value={skillGradeForm.description || ''}
                  onChange={(e) => setSkillGradeForm({ ...skillGradeForm, description: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setSkillGradeModalOpen(false)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary">
                  Lưu Bậc Thợ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL BIỂU MẪU ĐÁNH GIÁ BM01_P2 CHUẨN ================= */}
      {activeAssessmentModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.75)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            className="panel"
            style={{
              width: '100%',
              maxWidth: '1100px',
              maxHeight: '92vh',
              padding: 0,
              display: 'flex',
              flexDirection: 'column',
              borderRadius: '12px',
              overflow: 'hidden',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            }}
          >
            {/* Header Modal */}
            <div style={{ padding: '16px 24px', background: '#0f172a', color: '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
                    BIỂU MẪU ĐÁNH GIÁ NĂNG LỰC NHÂN VIÊN
                  </h3>
                  <span style={{ padding: '2px 8px', background: '#4f46e5', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700, fontFamily: 'monospace' }}>
                    BM01_P2
                  </span>
                </div>
                <p style={{ margin: '4px 0 0', fontSize: '0.75rem', color: '#94a3b8' }}>
                  Mã hiệu: BM01_P2 · Lần ban hành: 02 · Ngày ban hành: 15/04/2025 · CTY CP Dược Khoa
                </p>
              </div>

              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={handleSetAllToTarget}
                  className="btn btn-sm btn-secondary"
                  style={{ background: '#1e293b', color: '#fde047', borderColor: '#334155' }}
                  title="Đặt nhanh tất cả 33 tiêu chí đạt cấp độ chuẩn"
                >
                  <Zap size={14} />
                  Đạt chuẩn tất cả
                </button>
                <button
                  type="button"
                  onClick={handleExportBM01}
                  className="btn btn-sm btn-secondary"
                  style={{ background: '#1e293b', color: '#cbd5e1', borderColor: '#334155' }}
                >
                  <Download size={14} />
                  Xuất BM01
                </button>
                <button
                  type="button"
                  onClick={() => setActiveAssessmentModal(false)}
                  style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px' }}
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* THÔNG TIN NHÂN SỰ & THIẾT LẬP VỊ TRÍ TỪ NGẠCH LƯƠNG */}
            <div
              style={{
                padding: '14px 24px',
                background: '#f8fafc',
                borderBottom: '1px solid #e2e8f0',
                display: 'grid',
                gridTemplateColumns: 'minmax(250px, 1.4fr) minmax(280px, 1.6fr) minmax(180px, 1fr) minmax(140px, 0.8fr)',
                gap: '14px',
                alignItems: 'start',
              }}
            >
              {/* CỘT 1: CHỌN NHÂN VIÊN */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                  <Users size={13} style={{ display: 'inline', marginRight: '4px', verticalAlign: '-1px' }} />
                  Nhân viên đánh giá:
                </label>
                <select
                  className="form-control"
                  value={assessmentForm.employeeCode}
                  onChange={(e) => handleSwitchEmployeeInModal(e.target.value)}
                  style={{ width: '100%', fontSize: '0.82rem', fontWeight: 600, background: '#ffffff', borderColor: '#cbd5e1' }}
                >
                  {salaries.map((s) => (
                    <option key={s.employeeCode} value={s.employeeCode}>
                      {s.employeeCode} — {s.employeeName} ({s.departmentName || 'Chưa gán PB'})
                    </option>
                  ))}
                </select>
                <div style={{ marginTop: '4px', fontSize: '0.72rem', color: '#64748b' }}>
                  Phòng ban: <strong style={{ color: '#0f172a' }}>{assessmentForm.departmentName || 'Chưa rõ'}</strong>
                </div>
              </div>

              {/* CỘT 2: CHỌN VỊ TRÍ TỪ NGẠCH LƯƠNG (P1) */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#1e40af', marginBottom: '4px' }}>
                  <Briefcase size={13} style={{ display: 'inline', marginRight: '4px', verticalAlign: '-1px' }} />
                  Vị trí công việc (Chọn từ Ngạch Lương P1) <span style={{ color: '#dc2626' }}>*</span>:
                </label>
                <select
                  className="form-control"
                  value={assessmentForm.gradeCode || ''}
                  onChange={(e) => handleSwitchGradeInModal(e.target.value)}
                  style={{
                    width: '100%',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    color: '#1e3a8a',
                    borderColor: '#93c5fd',
                    background: '#eff6ff',
                  }}
                >
                  <option value="">-- Chọn ngạch lương / vị trí --</option>
                  {grades.map((g) => (
                    <option key={g.code} value={g.code}>
                      {g.name} — P1: {formatMoney(g.salaryP1)} đ [{g.code}]
                    </option>
                  ))}
                </select>
                <div style={{ marginTop: '4px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem' }}>
                  <span style={{ color: '#64748b' }}>Mức P1 cơ bản áp dụng:</span>
                  <span style={{ fontWeight: 800, color: '#2563eb', fontSize: '0.82rem' }}>
                    {formatVND(liveCalculation.salaryP1)}
                  </span>
                </div>
              </div>

              {/* CỘT 3: KHỐI QUẢN LÝ */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                  <Building2 size={13} style={{ display: 'inline', marginRight: '4px', verticalAlign: '-1px' }} />
                  Khối quản lý:
                </label>
                <select
                  className="form-control"
                  value={assessmentForm.blockName || 'SX'}
                  onChange={(e) => setAssessmentForm((prev) => ({ ...prev, blockName: e.target.value }))}
                  style={{ width: '100%', fontSize: '0.82rem', background: '#ffffff', borderColor: '#cbd5e1' }}
                >
                  <option value="SX">Khối Sản xuất (SX)</option>
                  <option value="R&D">Khối Nghiên cứu & Phát triển (R&D)</option>
                  <option value="ĐBCL">Khối Đảm bảo chất lượng (ĐBCL)</option>
                  <option value="KTCL">Khối Kiểm tra chất lượng (KTCL)</option>
                  <option value="KT">Khối Kỹ thuật - Bảo trì (KT)</option>
                  <option value="VP">Khối Văn phòng - Hành chính (VP)</option>
                  <option value="KD">Khối Kinh doanh - Tiếp thị (KD)</option>
                </select>
                <div style={{ marginTop: '4px', fontSize: '0.72rem', color: '#64748b' }}>
                  Chức danh: <strong style={{ color: '#0f172a' }}>{assessmentForm.positionName}</strong>
                </div>
              </div>

              {/* CỘT 4: KỲ ĐÁNH GIÁ */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                  <Clock size={13} style={{ display: 'inline', marginRight: '4px', verticalAlign: '-1px' }} />
                  Kỳ đánh giá:
                </label>
                <input
                  type="text"
                  className="form-control"
                  value={assessmentForm.period || '2025'}
                  onChange={(e) => setAssessmentForm((prev) => ({ ...prev, period: e.target.value }))}
                  style={{ width: '100%', fontSize: '0.82rem', fontWeight: 600, background: '#ffffff', borderColor: '#cbd5e1' }}
                  placeholder="2025 / Đợt 1..."
                />
                <div style={{ marginTop: '4px', fontSize: '0.72rem', color: '#059669', fontWeight: 600 }}>
                  ✓ BM01_P2 Lần 02 (15/4/2025)
                </div>
              </div>
            </div>

            {/* Bảng 33 tiêu chuẩn phân nhóm */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '16px 24px' }}>
              {groupedItems.map((group) => {
                const isCollapsed = collapsedGroups[group.code];
                const groupTarget = liveCalculation.groupScores[group.code]?.target || 0;
                const groupActual = liveCalculation.groupScores[group.code]?.actual || 0;
                const groupRate = groupTarget > 0 ? ((groupActual / groupTarget) * 100).toFixed(1) : 100;

                return (
                  <div key={group.code} style={{ marginBottom: '16px', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
                    {/* Header Group */}
                    <div
                      onClick={() => toggleGroupCollapse(group.code)}
                      style={{
                        padding: '10px 16px',
                        background: group.bg,
                        borderBottom: '1px solid #e2e8f0',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        cursor: 'pointer',
                        userSelect: 'none',
                      }}
                    >
                      <strong style={{ color: group.color, fontSize: '0.88rem' }}>
                        {group.code === 'KT' ? '🧠 ' : group.code === 'KN' ? '⚡ ' : '🌟 '}
                        {group.title} ({group.items.length} tiêu chí)
                      </strong>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '0.82rem' }}>
                        <span style={{ fontWeight: 600 }}>
                          Điểm: <strong style={{ color: '#4f46e5' }}>{groupActual}</strong> / {groupTarget} (
                          <span style={{ color: Number(groupRate) >= 100 ? '#059669' : '#d97706', fontWeight: 700 }}>
                            {groupRate}%
                          </span>
                          )
                        </span>
                        {isCollapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
                      </div>
                    </div>

                    {!isCollapsed && (
                      <table className="data-table" style={{ width: '100%', fontSize: '0.82rem' }}>
                        <thead>
                          <tr style={{ background: '#f8fafc', color: '#475569' }}>
                            <th style={{ padding: '8px 10px', width: '70px' }}>Mã</th>
                            <th style={{ padding: '8px 12px' }}>Tên năng lực</th>
                            <th style={{ padding: '8px 6px', textAlign: 'center', width: '50px' }}>Trọng số</th>
                            <th style={{ padding: '8px 6px', textAlign: 'center', width: '50px' }}>Chuẩn</th>
                            <th style={{ padding: '8px 10px', textAlign: 'center', width: '270px' }}>Cấp độ thực tế (+0.2/ý)</th>
                            <th style={{ padding: '8px 6px', textAlign: 'center', width: '60px' }}>Điểm</th>
                            <th style={{ padding: '8px 12px' }}>Ghi chú / Ý kiến bộ phận / Minh chứng</th>
                          </tr>
                        </thead>
                        <tbody>
                          {group.items.map((it) => {
                            const isExpanded = !!expandedItems[it.competencyCode];
                            const actualScore = Math.round(it.weight * it.actualLevel * 100) / 100;

                            return (
                              <React.Fragment key={it.competencyCode}>
                                <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                                  <td style={{ padding: '8px 10px', fontFamily: 'monospace', fontWeight: 700, color: '#4f46e5' }}>
                                    {it.competencyCode}
                                  </td>
                                  <td style={{ padding: '8px 12px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                      <strong style={{ color: '#0f172a' }}>{it.competencyName}</strong>
                                      <button
                                        type="button"
                                        onClick={() => toggleRowExpand(it.competencyCode)}
                                        style={{ background: 'transparent', border: 'none', color: '#4f46e5', cursor: 'pointer', padding: '2px' }}
                                        title="Xem & Tích chọn 25 chỉ báo hành vi 1.1 - 5.5 (+0.2 đ/ý)"
                                      >
                                        <Info size={14} />
                                      </button>
                                    </div>
                                    <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>{it.competencyDefinition}</div>
                                  </td>
                                  <td style={{ padding: '8px 6px', textAlign: 'center', fontWeight: 700, color: '#64748b' }}>
                                    {it.weight}
                                  </td>
                                  <td style={{ padding: '8px 6px', textAlign: 'center', fontWeight: 700, color: '#4f46e5' }}>
                                    L{it.targetLevel}
                                  </td>
                                  <td style={{ padding: '8px 8px', textAlign: 'center' }}>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'center' }}>
                                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                        {/* Nút chọn nhanh mốc chẵn L1 -> L5 */}
                                        <div style={{ display: 'inline-flex', gap: '2px', background: '#f1f5f9', padding: '2px', borderRadius: '6px' }}>
                                          {[1, 2, 3, 4, 5].map((lvl) => {
                                            const isMatch = Math.floor(it.actualLevel) === lvl && it.actualLevel >= lvl;
                                            return (
                                              <button
                                                key={lvl}
                                                type="button"
                                                onClick={() => handleQuickLevelChange(it.originalIndex, lvl)}
                                                style={{
                                                  width: '24px',
                                                  height: '24px',
                                                  borderRadius: '4px',
                                                  border: 'none',
                                                  cursor: 'pointer',
                                                  fontWeight: 700,
                                                  fontSize: '0.72rem',
                                                  background: isMatch ? '#4f46e5' : 'transparent',
                                                  color: isMatch ? '#ffffff' : '#475569',
                                                }}
                                                title={`Đặt nhanh Cấp ${lvl} (Tự chọn đủ ${lvl * 5} chỉ báo)`}
                                              >
                                                {lvl}
                                              </button>
                                            );
                                          })}
                                        </div>

                                        {/* Ô nhập số lẻ trực tiếp (bước nhảy 0.2) */}
                                        <input
                                          type="number"
                                          step="0.2"
                                          min="0"
                                          max="5"
                                          value={it.actualLevel}
                                          onChange={(e) => handleDirectLevelInput(it.originalIndex, e.target.value)}
                                          style={{
                                            width: '50px',
                                            padding: '2px 4px',
                                            fontSize: '0.8rem',
                                            fontWeight: 800,
                                            textAlign: 'center',
                                            borderRadius: '4px',
                                            border: '1px solid #93c5fd',
                                            color: '#1e40af',
                                            background: '#eff6ff',
                                          }}
                                          title="Nhập trực tiếp cấp độ lẻ (bước nhảy 0.2)"
                                        />
                                      </div>

                                      {/* Nút bung mở 25 checkbox hành vi */}
                                      <button
                                        type="button"
                                        onClick={() => toggleRowExpand(it.competencyCode)}
                                        style={{
                                          background: isExpanded ? '#e0e7ff' : '#f8fafc',
                                          border: `1px solid ${isExpanded ? '#818cf8' : '#e2e8f0'}`,
                                          borderRadius: '4px',
                                          padding: '2px 8px',
                                          fontSize: '0.72rem',
                                          color: isExpanded ? '#3730a3' : '#64748b',
                                          cursor: 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '4px',
                                          fontWeight: 600,
                                        }}
                                      >
                                        <Sliders size={11} />
                                        {isExpanded ? 'Thu gọn 25 chỉ báo' : `Tích 25 ý con (${it.achievedBehaviors?.length || 0}/25 ý · L${it.actualLevel})`}
                                      </button>
                                    </div>
                                  </td>
                                  <td style={{ padding: '8px 6px', textAlign: 'center', fontWeight: 800, color: '#0f172a', fontSize: '0.9rem' }}>
                                    {actualScore.toFixed(1)}
                                  </td>
                                  <td style={{ padding: '8px 12px' }}>
                                    <input
                                      type="text"
                                      className="form-control"
                                      style={{ padding: '4px 8px', fontSize: '0.75rem', width: '100%' }}
                                      placeholder="Ghi chú minh chứng..."
                                      value={it.notes || ''}
                                      onChange={(e) => handleItemNoteChange(it.originalIndex, e.target.value)}
                                    />
                                  </td>
                                </tr>

                                {/* Dòng bung chi tiết 25 chỉ báo hành vi 1.1 -> 5.5 (+0.2 đ/chỉ báo) */}
                                {isExpanded && (
                                  <tr style={{ background: '#f8fafc' }}>
                                    <td colSpan={7} style={{ padding: '12px 16px', borderBottom: '1px solid #e2e8f0' }}>
                                      <div style={{ marginBottom: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0f172a' }}>
                                          Bảng đánh giá 25 chỉ báo hành vi cụ thể (Mỗi chỉ báo đạt = +0.2 điểm cấp độ):
                                        </div>
                                        <div style={{ fontSize: '0.75rem', color: '#4f46e5', fontWeight: 700 }}>
                                          Đã đạt {it.achievedBehaviors?.length || 0} / 25 chỉ báo = L{it.actualLevel} (Điểm: {actualScore.toFixed(1)})
                                        </div>
                                      </div>

                                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '10px', fontSize: '0.72rem' }}>
                                        {[1, 2, 3, 4, 5].map((lvlNum) => {
                                          const lvlObj = (it.levels || []).find((l) => l.level === lvlNum) || {
                                            level: lvlNum,
                                            title: `Cấp ${lvlNum}`,
                                            concept: '',
                                            behaviors: [],
                                          };
                                          const titles = ['Nhận biết', 'Hiểu có hệ thống', 'Ứng dụng thực tiễn', 'Phân tích tổng hợp', 'Đánh giá sáng tạo'];
                                          const lvlTitle = lvlObj.title || titles[lvlNum - 1];

                                          return (
                                            <div
                                              key={lvlNum}
                                              style={{
                                                padding: '10px',
                                                background: '#ffffff',
                                                border: '1px solid #cbd5e1',
                                                borderRadius: '8px',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: '6px',
                                                boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                                              }}
                                            >
                                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '4px' }}>
                                                <strong style={{ color: '#1e40af', fontSize: '0.75rem' }}>
                                                  Cấp {lvlNum}: {lvlTitle}
                                                </strong>
                                                <span style={{ fontSize: '0.68rem', color: '#64748b' }}>
                                                  {lvlNum}.1 → {lvlNum}.5
                                                </span>
                                              </div>

                                              {lvlObj.concept && (
                                                <p style={{ margin: '2px 0 4px', color: '#64748b', lineHeight: 1.25, fontStyle: 'italic', fontSize: '0.68rem' }}>
                                                  {lvlObj.concept}
                                                </p>
                                              )}

                                              {/* 5 Checkboxes cho cấp độ này */}
                                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '2px' }}>
                                                {[0, 1, 2, 3, 4].map((bIdx) => {
                                                  const indicatorKey = `${lvlNum}.${bIdx + 1}`;
                                                  const rawText = (lvlObj.behaviors && lvlObj.behaviors[bIdx]) || '';
                                                  // Clean prefix if already starts with 1.1.
                                                  const displayText = rawText.replace(new RegExp(`^${lvlNum}\\.${bIdx + 1}\\.?\\s*`), '');
                                                  const isChecked = (it.achievedBehaviors || []).includes(indicatorKey);

                                                  return (
                                                    <label
                                                      key={indicatorKey}
                                                      style={{
                                                        display: 'flex',
                                                        alignItems: 'flex-start',
                                                        gap: '6px',
                                                        cursor: 'pointer',
                                                        fontSize: '0.7rem',
                                                        padding: '4px 6px',
                                                        borderRadius: '4px',
                                                        background: isChecked ? '#ecfdf5' : '#f8fafc',
                                                        border: `1px solid ${isChecked ? '#a7f3d0' : '#f1f5f9'}`,
                                                        lineHeight: 1.3,
                                                        userSelect: 'none',
                                                        transition: 'all 0.1s ease',
                                                      }}
                                                    >
                                                      <input
                                                        type="checkbox"
                                                        checked={isChecked}
                                                        onChange={() => handleToggleIndicator(it.originalIndex, indicatorKey)}
                                                        style={{ marginTop: '2px', cursor: 'pointer' }}
                                                      />
                                                      <span style={{ flex: 1, color: isChecked ? '#065f46' : '#334155', fontWeight: isChecked ? 600 : 400 }}>
                                                        <strong style={{ color: isChecked ? '#047857' : '#475569' }}>{indicatorKey}.</strong>{' '}
                                                        {displayText || `Yêu cầu hành vi ${indicatorKey}`}
                                                      </span>
                                                      <span style={{ fontSize: '0.65rem', color: isChecked ? '#059669' : '#94a3b8', fontWeight: 700, flexShrink: 0 }}>
                                                        +0.2
                                                      </span>
                                                    </label>
                                                  );
                                                })}
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                );
              })}
            </div>

            {/* BẢNG TỔNG KẾT STICKY TẠI ĐÁY */}
            <div style={{ padding: '14px 24px', background: '#0f172a', color: '#ffffff', borderTop: '1px solid #1e293b', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
              <div style={{ display: 'flex', gap: '24px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8', display: 'block', textTransform: 'uppercase' }}>Điểm Chuẩn</span>
                  <strong style={{ fontSize: '1.25rem', color: '#cbd5e1' }}>{liveCalculation.targetTotal} điểm</strong>
                </div>

                <div>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8', display: 'block', textTransform: 'uppercase' }}>Điểm Thực Tế</span>
                  <strong style={{ fontSize: '1.25rem', color: '#fde047' }}>{liveCalculation.actualTotal} điểm</strong>
                </div>

                <div>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8', display: 'block', textTransform: 'uppercase' }}>Tỷ lệ Năng lực (P2)</span>
                  <strong style={{ fontSize: '1.5rem', color: '#4ade80' }}>{liveCalculation.ratePercent}%</strong>
                </div>

                <div>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8', display: 'block', textTransform: 'uppercase' }}>Lương đóng BHXH (P2)</span>
                  <strong style={{ fontSize: '1.25rem', color: '#818cf8' }}>{formatVND(liveCalculation.luongP2)}</strong>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => handleSaveAssessment('DRAFT')}
                  className="btn btn-secondary"
                  style={{ background: '#1e293b', color: '#cbd5e1', borderColor: '#334155' }}
                >
                  Lưu nháp
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveAssessment('HR_APPROVED')}
                  className="btn btn-success"
                >
                  <ShieldCheck size={16} />
                  Duyệt & Áp dụng Lương BHXH
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL XEM CHI TIẾT 5 CẤP ĐỘ NĂNG LỰC ================= */}
      {viewingDetailItem && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.75)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            className="panel"
            style={{
              width: '100%',
              maxWidth: '720px',
              maxHeight: '88vh',
              padding: 0,
              display: 'flex',
              flexDirection: 'column',
              borderRadius: '12px',
              overflow: 'hidden',
            }}
          >
            <div style={{ padding: '16px 20px', background: '#0f172a', color: '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontSize: '0.75rem', fontFamily: 'monospace', padding: '2px 6px', background: '#4f46e5', borderRadius: '4px' }}>
                  {viewingDetailItem.code || viewingDetailItem.competencyCode}
                </span>
                <h3 style={{ margin: '6px 0 0', fontSize: '1.05rem', fontWeight: 700 }}>
                  {viewingDetailItem.name || viewingDetailItem.competencyName}
                </h3>
              </div>
              <button
                onClick={() => setViewingDetailItem(null)}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '0.82rem' }}>
              <div style={{ padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <strong style={{ color: '#334155', display: 'block', marginBottom: '4px' }}>Khái niệm năng lực:</strong>
                <p style={{ margin: 0, color: '#64748b', lineHeight: 1.5 }}>
                  {viewingDetailItem.definition || viewingDetailItem.competencyDefinition || 'Chưa cập nhật'}
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <strong style={{ color: '#0f172a' }}>5 Cấp độ chuẩn & Yêu cầu hành vi cụ thể (1.1 - 5.5):</strong>
                {(viewingDetailItem.levels || []).map((lvl) => (
                  <div key={lvl.level} style={{ padding: '12px', border: '1px solid #e2e8f0', borderRadius: '8px', background: '#ffffff' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <span style={{ width: '22px', height: '22px', borderRadius: '50%', background: '#4f46e5', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.75rem' }}>
                        {lvl.level}
                      </span>
                      <strong style={{ color: '#0f172a' }}>{lvl.title}: {lvl.concept}</strong>
                    </div>
                    {lvl.behaviors && lvl.behaviors.length > 0 && (
                      <ul style={{ margin: '6px 0 0', paddingLeft: '32px', color: '#475569', lineHeight: 1.4 }}>
                        {lvl.behaviors.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL IMPORT CSV KHUNG VỊ TRÍ ================= */}
      {importModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.75)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            className="panel"
            style={{
              width: '100%',
              maxWidth: '600px',
              padding: 0,
              borderRadius: '12px',
              overflow: 'hidden',
            }}
          >
            <div style={{ padding: '16px 20px', background: '#0f172a', color: '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Upload size={18} style={{ color: '#10b981' }} />
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Import Khung Tiêu Chuẩn Năng Lực Vị Trí</h3>
              </div>
              <button
                onClick={() => setImportModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '0.82rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Mã vị trí (*):</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="VD: CHUYEN_VIEN_QC"
                    value={importForm.positionCode}
                    onChange={(e) => setImportForm({ ...importForm, positionCode: e.target.value.toUpperCase().replace(/\s+/g, '_') })}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Tên vị trí (*):</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="VD: Chuyên viên QC"
                    value={importForm.positionName}
                    onChange={(e) => setImportForm({ ...importForm, positionName: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Chọn file CSV / Excel từ máy tính:</label>
                <input
                  type="file"
                  accept=".csv, text/csv, .txt"
                  onChange={handleFileUpload}
                  className="form-control"
                  style={{ background: '#f8fafc' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Hoặc dán nội dung CSV vào đây:</label>
                <textarea
                  rows={5}
                  className="form-control"
                  style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}
                  placeholder="Dán nội dung bảng CSV vào đây..."
                  value={importForm.csvContent}
                  onChange={(e) => setImportForm({ ...importForm, csvContent: e.target.value })}
                />
              </div>

              <div className="notice info" style={{ margin: 0 }}>
                <strong>Tự động thêm mới:</strong> Nếu file import có các mã năng lực mới chưa có trong Từ điển ASK, hệ thống sẽ tự động thêm mới vào từ điển dùng chung.
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '10px', borderTop: '1px solid #f1f5f9' }}>
                <button
                  type="button"
                  onClick={() => setImportModalOpen(false)}
                  className="btn btn-secondary"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleImportCsv}
                  disabled={loading}
                  className="btn btn-success"
                >
                  <Upload size={14} />
                  Xác nhận Import Khung
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL THÊM / SỬA NĂNG LỰC TỪ ĐIỂN ================= */}
      {editingCompetency && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.75)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            className="panel"
            style={{
              width: '100%',
              maxWidth: '860px',
              maxHeight: '90vh',
              padding: 0,
              borderRadius: '12px',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            }}
          >
            {/* Modal Header */}
            <div style={{ padding: '16px 24px', background: '#0f172a', color: '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <BookOpen size={20} style={{ color: '#818cf8' }} />
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>
                    {editingCompetency.code ? `Chỉnh Sửa Tiêu Chuẩn Năng Lực [${editingCompetency.code}]` : 'Thêm Tiêu Chuẩn Năng Lực Mới Vào Từ Điển ASK'}
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: '#94a3b8' }}>
                    Chuẩn hóa theo 5 cấp độ hành vi cụ thể (1.1 → 5.5) · Quy đổi 0.2 điểm / hành vi
                  </p>
                </div>
              </div>
              <button
                onClick={() => setEditingCompetency(null)}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '20px 24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px', fontSize: '0.82rem' }}>
              {/* PHẦN 1: THÔNG TIN CHUNG */}
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(140px, 1fr) minmax(160px, 1.2fr) minmax(280px, 2fr)', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Mã năng lực (*):</label>
                  <input
                    type="text"
                    className="form-control"
                    disabled={!!editingCompetency.code}
                    placeholder="VD: KT.67, KN.120"
                    value={competencyForm.code}
                    onChange={(e) => setCompetencyForm({ ...competencyForm, code: e.target.value.toUpperCase().trim() })}
                    style={{ fontWeight: 700, fontFamily: 'monospace', color: '#4f46e5' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Nhóm ASK (*):</label>
                  <select
                    className="form-control"
                    value={competencyForm.groupCode}
                    onChange={(e) => setCompetencyForm({ ...competencyForm, groupCode: e.target.value })}
                    style={{ fontWeight: 600 }}
                  >
                    <option value="KT">🧠 Kiến thức (KT)</option>
                    <option value="KN">⚡ Kỹ năng (KN)</option>
                    <option value="TD">🌟 Thái độ (TĐ)</option>
                    <option value="QL">👑 Quản lý (QL)</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Tên tiêu chuẩn năng lực (*):</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="VD: Kiến thức về kiểm nghiệm vi sinh và quy chuẩn GLP..."
                    value={competencyForm.name}
                    onChange={(e) => setCompetencyForm({ ...competencyForm, name: e.target.value })}
                    style={{ fontWeight: 600 }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Khái niệm & Định nghĩa chung:</label>
                <textarea
                  rows={2}
                  className="form-control"
                  placeholder="Mô tả phạm vi áp dụng, ý nghĩa và mục tiêu của năng lực này trong tổ chức..."
                  value={competencyForm.definition}
                  onChange={(e) => setCompetencyForm({ ...competencyForm, definition: e.target.value })}
                />
              </div>

              {/* PHẦN 2: THIẾT LẬP 5 CẤP ĐỘ VÀ TỪNG CHỈ BÁO HÀNH VI ĐỘC LẬP (1.1 -> 5.5) */}
              <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', overflow: 'hidden', marginTop: '4px' }}>
                {/* Level Tabs */}
                <div style={{ display: 'flex', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', overflowX: 'auto' }}>
                  {[1, 2, 3, 4, 5].map((lvl) => {
                    const titles = ['Nhận biết', 'Hiểu có hệ thống', 'Ứng dụng thực tiễn', 'Phân tích tổng hợp', 'Đánh giá sáng tạo'];
                    const isActive = competencyActiveLevelTab === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setCompetencyActiveLevelTab(lvl)}
                        style={{
                          flex: 1,
                          padding: '10px 12px',
                          border: 'none',
                          borderBottom: isActive ? '3px solid #4f46e5' : '3px solid transparent',
                          background: isActive ? '#ffffff' : 'transparent',
                          color: isActive ? '#4f46e5' : '#64748b',
                          fontWeight: isActive ? 700 : 500,
                          fontSize: '0.8rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          whiteSpace: 'nowrap',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <span style={{ width: '18px', height: '18px', borderRadius: '50%', background: isActive ? '#4f46e5' : '#cbd5e1', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.72rem', fontWeight: 800 }}>
                          {lvl}
                        </span>
                        Cấp {lvl}: {titles[lvl - 1]}
                      </button>
                    );
                  })}
                </div>

                {/* Level Content */}
                {(() => {
                  const currentLvlObj = (competencyForm.levels || []).find((l) => l.level === competencyActiveLevelTab) || {
                    level: competencyActiveLevelTab,
                    title: '',
                    concept: '',
                    behaviors: ['', '', '', '', ''],
                  };
                  const lvlNum = competencyActiveLevelTab;

                  return (
                    <div style={{ padding: '16px', background: '#ffffff', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontWeight: 800, color: '#1e40af', fontSize: '0.88rem' }}>
                            Khái niệm Cấp độ {lvlNum} ({currentLvlObj.title}):
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handlePreFillLevelTemplate(lvlNum)}
                          className="btn btn-sm btn-secondary"
                          style={{ fontSize: '0.75rem', borderColor: '#c7d2fe', color: '#4338ca' }}
                        >
                          <Zap size={13} />
                          Nạp mẫu 5 chỉ báo Cấp {lvlNum}
                        </button>
                      </div>

                      <input
                        type="text"
                        className="form-control"
                        placeholder={`Tóm tắt khái quát mức độ thành thạo ở Cấp độ ${lvlNum}...`}
                        value={currentLvlObj.concept || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCompetencyForm((prev) => ({
                            ...prev,
                            levels: prev.levels.map((l) => (l.level === lvlNum ? { ...l, concept: val } : l)),
                          }));
                        }}
                        style={{ fontSize: '0.82rem' }}
                      />

                      <div style={{ marginTop: '4px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                          <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.8rem' }}>
                            5 Yêu cầu hành vi cụ thể (Mỗi chỉ báo được đánh giá = +0.2 điểm):
                          </span>
                          <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                            Mã hành vi: {lvlNum}.1 → {lvlNum}.5
                          </span>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {[0, 1, 2, 3, 4].map((bIdx) => {
                            const indicatorKey = `${lvlNum}.${bIdx + 1}`;
                            const behaviorText = (currentLvlObj.behaviors && currentLvlObj.behaviors[bIdx]) || '';
                            return (
                              <div
                                key={bIdx}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '8px',
                                  background: '#f8fafc',
                                  padding: '6px 10px',
                                  borderRadius: '6px',
                                  border: '1px solid #e2e8f0',
                                }}
                              >
                                <span
                                  style={{
                                    fontFamily: 'monospace',
                                    fontWeight: 800,
                                    fontSize: '0.8rem',
                                    padding: '3px 8px',
                                    borderRadius: '4px',
                                    background: '#e0e7ff',
                                    color: '#3730a3',
                                    minWidth: '42px',
                                    textAlign: 'center',
                                    flexShrink: 0,
                                  }}
                                >
                                  {indicatorKey}
                                </span>

                                <input
                                  type="text"
                                  className="form-control"
                                  placeholder={`Mô tả yêu cầu hành vi cụ thể ${indicatorKey}...`}
                                  value={behaviorText}
                                  onChange={(e) => handleBehaviorChange(lvlNum, bIdx, e.target.value)}
                                  style={{ fontSize: '0.82rem', background: '#ffffff', flex: 1 }}
                                />

                                <span style={{ fontSize: '0.72rem', color: '#059669', fontWeight: 700, flexShrink: 0, padding: '2px 6px', background: '#ecfdf5', borderRadius: '4px' }}>
                                  +0.2 đ
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  Hệ thống tự động lưu 5 cấp độ và 25 chỉ báo hành vi tương ứng vào Từ điển ASK
                </span>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setEditingCompetency(null)}
                    className="btn btn-secondary"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveCompetency}
                    disabled={loading}
                    className="btn btn-primary"
                  >
                    <CheckCircle2 size={16} />
                    Lưu Vào Từ Điển ASK
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL THIẾT LẬP KHUNG TIÊU CHUẨN NĂNG LỰC THEO VỊ TRÍ ================= */}
      {positionModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.75)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            className="panel"
            style={{
              width: '100%',
              maxWidth: '1050px',
              maxHeight: '94vh',
              padding: 0,
              borderRadius: '12px',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.3)',
            }}
          >
            {/* Header Modal */}
            <div
              style={{
                padding: '16px 24px',
                background: '#0f172a',
                color: '#ffffff',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Briefcase size={20} style={{ color: '#818cf8' }} />
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
                    {positionModalForm.positionCode ? `Khung Tiêu Chuẩn: ${positionModalForm.positionName}` : 'Thiết Lập Khung Tiêu Chuẩn Năng Lực Cho Vị Trí Mới'}
                  </h3>
                </div>
                <p style={{ margin: '4px 0 0', fontSize: '0.76rem', color: '#94a3b8' }}>
                  Chọn các tiêu chí từ Từ điển ASK ({dictionary.length} tiêu chuẩn gốc), thiết lập Trọng số (W) và Cấp độ chuẩn (L1-L5) tương ứng cho vị trí này.
                </p>
              </div>

              <button
                onClick={() => setPositionModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Thông tin Vị Trí & Thanh KPI */}
            <div style={{ padding: '16px 24px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.2fr 1fr', gap: '12px', alignItems: 'flex-end' }}>
                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '0.8rem', color: '#334155', marginBottom: '4px' }}>
                    Chọn nhanh từ Ngạch Lương (P1):
                  </label>
                  <select
                    className="form-control"
                    style={{ fontSize: '0.82rem' }}
                    value={positionModalForm.positionCode}
                    onChange={(e) => {
                      const code = e.target.value;
                      const g = grades.find((gr) => gr.code === code);
                      if (g) {
                        setPositionModalForm({
                          positionCode: g.code,
                          positionName: g.name,
                        });
                      }
                    }}
                  >
                    <option value="">-- Hoặc nhập tên & mã tự do bên cạnh --</option>
                    {grades.map((g) => (
                      <option key={g.code} value={g.code}>
                        {g.name} ({formatMoney(g.salaryP1)} đ) - [{g.code}]
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '0.8rem', color: '#334155', marginBottom: '4px' }}>
                    Tên vị trí công việc / Chức danh (*):
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="VD: Kiểm nghiệm viên Chất lượng (QC)"
                    value={positionModalForm.positionName}
                    onChange={(e) => setPositionModalForm({ ...positionModalForm, positionName: e.target.value })}
                    style={{ fontSize: '0.82rem' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: '0.8rem', color: '#334155', marginBottom: '4px' }}>
                    Mã vị trí (*):
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="VD: KIEM_NGHIEM_QC"
                    value={positionModalForm.positionCode}
                    onChange={(e) => setPositionModalForm({ ...positionModalForm, positionCode: e.target.value.toUpperCase().replace(/\s+/g, '_') })}
                    style={{ fontSize: '0.82rem', fontFamily: 'monospace', fontWeight: 700 }}
                  />
                </div>
              </div>

              {/* Dải KPI tổng điểm & nút chọn nhanh */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#ffffff', padding: '10px 16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
                  <div>
                    <span style={{ fontSize: '0.72rem', color: '#64748b', display: 'block' }}>Tiêu chí đã chọn:</span>
                    <strong style={{ fontSize: '1.1rem', color: '#0f172a' }}>
                      {posModalStats.selectedCount} / {dictionary.length} tiêu chí
                    </strong>
                  </div>

                  <div style={{ borderLeft: '1px solid #e2e8f0', paddingLeft: '20px' }}>
                    <span style={{ fontSize: '0.72rem', color: '#64748b', display: 'block' }}>Tổng điểm chuẩn (Σ W × L):</span>
                    <strong style={{ fontSize: '1.25rem', color: '#4f46e5', fontWeight: 800 }}>
                      {posModalStats.totalTargetScore} điểm
                    </strong>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => handleSelectAllPosCompetencies(true)}
                    className="btn btn-sm btn-secondary"
                    style={{ fontSize: '0.75rem' }}
                  >
                    ✓ Chọn tất cả ({dictionary.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectAllPosCompetencies(false)}
                    className="btn btn-sm btn-secondary"
                    style={{ fontSize: '0.75rem' }}
                  >
                    ✕ Bỏ chọn tất cả
                  </button>
                </div>
              </div>
            </div>

            {/* Bộ lọc nhóm và danh sách tiêu chí */}
            <div style={{ padding: '12px 24px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {[
                  { key: 'ALL', label: 'Tất cả tiêu chuẩn' },
                  { key: 'KT', label: 'Kiến thức (KT)' },
                  { key: 'KN', label: 'Kỹ năng (KN)' },
                  { key: 'TD', label: 'Thái độ (TĐ)' },
                  { key: 'QL', label: 'Quản lý (QL)' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setPosModalGroupFilter(tab.key)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '6px',
                      fontSize: '0.76rem',
                      fontWeight: posModalGroupFilter === tab.key ? 700 : 500,
                      cursor: 'pointer',
                      border: posModalGroupFilter === tab.key ? '1px solid #4f46e5' : '1px solid #cbd5e1',
                      background: posModalGroupFilter === tab.key ? '#eef2ff' : '#ffffff',
                      color: posModalGroupFilter === tab.key ? '#4338ca' : '#475569',
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div style={{ position: 'relative', width: '240px' }}>
                <Search size={13} style={{ position: 'absolute', left: '8px', top: '9px', color: '#94a3b8' }} />
                <input
                  type="text"
                  className="form-control"
                  placeholder="Tìm mã hoặc tên năng lực..."
                  value={posModalSearch}
                  onChange={(e) => setPosModalSearch(e.target.value)}
                  style={{ paddingLeft: '28px', fontSize: '0.78rem' }}
                />
              </div>
            </div>

            {/* Danh sách các năng lực với checkbox, trọng số, cấp độ */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '16px 24px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {dictionary
                .filter((c) => {
                  const matchG = posModalGroupFilter === 'ALL' || c.groupCode === posModalGroupFilter;
                  const q = posModalSearch.toLowerCase().trim();
                  const matchQ = !q || c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || (c.definition && c.definition.toLowerCase().includes(q));
                  return matchG && matchQ;
                })
                .map((c) => {
                  const itemState = posStandardsMap[c.code] || { selected: false, weight: 1, targetLevel: 3 };
                  const isSelected = !!itemState.selected;
                  const itemScore = (Number(itemState.weight) || 1) * (Number(itemState.targetLevel) || 3);

                  let groupColor = '#2563eb';
                  let groupBg = '#eff6ff';
                  if (c.groupCode === 'KN') { groupColor = '#059669'; groupBg = '#ecfdf5'; }
                  else if (c.groupCode === 'TD') { groupColor = '#d97706'; groupBg = '#fffbeb'; }
                  else if (c.groupCode === 'QL') { groupColor = '#7c3aed'; groupBg = '#f5f3ff'; }

                  return (
                    <div
                      key={c.code}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: isSelected ? '1px solid #818cf8' : '1px solid #e2e8f0',
                        background: isSelected ? '#ffffff' : '#f8fafc',
                        boxShadow: isSelected ? '0 1px 3px rgba(79, 70, 229, 0.08)' : 'none',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      {/* Checkbox & Thông tin năng lực */}
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', flex: 1 }}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleTogglePosCompetency(c.code)}
                          style={{ width: '18px', height: '18px', marginTop: '2px', cursor: 'pointer', accentColor: '#4f46e5' }}
                        />

                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span
                              style={{
                                fontSize: '0.72rem',
                                fontFamily: 'monospace',
                                fontWeight: 800,
                                padding: '2px 6px',
                                borderRadius: '4px',
                                background: groupBg,
                                color: groupColor,
                              }}
                            >
                              {c.code}
                            </span>
                            <strong
                              style={{
                                fontSize: '0.86rem',
                                color: isSelected ? '#0f172a' : '#64748b',
                                cursor: 'pointer',
                              }}
                              onClick={() => handleTogglePosCompetency(c.code)}
                            >
                              {c.name}
                            </strong>
                          </div>
                          {c.definition && (
                            <p style={{ margin: '3px 0 0', fontSize: '0.74rem', color: '#94a3b8', lineHeight: 1.35 }}>
                              {c.definition}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Trọng số & Cấp độ chuẩn nếu được chọn */}
                      {isSelected ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexShrink: 0 }}>
                          {/* Trọng số */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 600 }}>Trọng số (W):</span>
                            <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: '6px', overflow: 'hidden' }}>
                              <button
                                type="button"
                                onClick={() => handleUpdatePosItem(c.code, 'weight', Math.max(1, (Number(itemState.weight) || 1) - 1))}
                                style={{ padding: '3px 8px', border: 'none', background: '#f1f5f9', cursor: 'pointer', fontWeight: 700 }}
                              >
                                -
                              </button>
                              <span style={{ width: '28px', textAlign: 'center', fontSize: '0.82rem', fontWeight: 700 }}>
                                {itemState.weight || 1}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleUpdatePosItem(c.code, 'weight', (Number(itemState.weight) || 1) + 1)}
                                style={{ padding: '3px 8px', border: 'none', background: '#f1f5f9', cursor: 'pointer', fontWeight: 700 }}
                              >
                                +
                              </button>
                            </div>
                          </div>

                          {/* Cấp độ chuẩn (L1 -> L5) */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 600 }}>Cấp độ chuẩn (L):</span>
                            <div style={{ display: 'flex', gap: '2px' }}>
                              {[1, 2, 3, 4, 5].map((lvl) => (
                                <button
                                  key={lvl}
                                  type="button"
                                  onClick={() => handleUpdatePosItem(c.code, 'targetLevel', lvl)}
                                  style={{
                                    width: '28px',
                                    height: '26px',
                                    borderRadius: '4px',
                                    fontSize: '0.75rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    border: Number(itemState.targetLevel) === lvl ? '1px solid #4f46e5' : '1px solid #cbd5e1',
                                    background: Number(itemState.targetLevel) === lvl ? '#4f46e5' : '#ffffff',
                                    color: Number(itemState.targetLevel) === lvl ? '#ffffff' : '#475569',
                                  }}
                                  title={`Cấp độ ${lvl}`}
                                >
                                  L{lvl}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Điểm chuẩn */}
                          <div style={{ minWidth: '55px', textAlign: 'right' }}>
                            <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#4f46e5' }}>
                              = {itemScore} đ
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleTogglePosCompetency(c.code)}
                            style={{ border: 'none', background: 'transparent', color: '#94a3b8', cursor: 'pointer', padding: '4px' }}
                            title="Bỏ tiêu chí này khỏi khung"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleTogglePosCompetency(c.code)}
                          className="btn btn-sm"
                          style={{
                            fontSize: '0.74rem',
                            padding: '4px 10px',
                            background: '#ffffff',
                            border: '1px dashed #cbd5e1',
                            color: '#475569',
                            cursor: 'pointer',
                          }}
                        >
                          + Chọn tiêu chí
                        </button>
                      )}
                    </div>
                  );
                })}
            </div>

            {/* Footer Modal */}
            <div
              style={{
                padding: '14px 24px',
                background: '#ffffff',
                borderTop: '1px solid #e2e8f0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                Đang chọn: <strong style={{ color: '#0f172a' }}>{posModalStats.selectedCount}</strong> tiêu chuẩn · Tổng điểm chuẩn:{' '}
                <strong style={{ color: '#4f46e5' }}>{posModalStats.totalTargetScore} điểm</strong>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setPositionModalOpen(false)}
                  className="btn btn-secondary"
                  disabled={posModalLoading}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleSavePositionStandards}
                  disabled={posModalLoading}
                  className="btn btn-primary"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <CheckCircle2 size={16} />
                  {posModalLoading ? 'Đang lưu...' : 'Lưu Khung Tiêu Chuẩn Vị Trí'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL KHỞI TẠO BM01_P2 HÀNG LOẠT ================= */}
      {batchModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.75)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            className="panel"
            style={{
              width: '100%',
              maxWidth: '520px',
              padding: 0,
              borderRadius: '12px',
              overflow: 'hidden',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
            }}
          >
            <div
              style={{
                padding: '16px 20px',
                background: '#0f172a',
                color: '#ffffff',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Zap size={18} style={{ color: '#f59e0b' }} />
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>
                  Khởi Tạo Biểu Mẫu BM01_P2 Hàng Loạt
                </h3>
              </div>
              <button
                onClick={() => setBatchModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '0.84rem' }}>
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '12px',
                  color: '#334155',
                  lineHeight: 1.5,
                }}
              >
                <strong>⚡ Tự động hóa thiết lập hồ sơ:</strong>
                <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                  Hệ thống sẽ quét toàn bộ nhân viên chưa có phiếu BM01_P2 trong kỳ, tự động áp dụng ngạch lương và bộ khung tiêu chuẩn tương ứng, đồng thời đưa vào trạng thái <span style={{ color: '#ea580c', fontWeight: 700 }}>"Chưa kiểm tra"</span> để quản lý thẩm định.
                </p>
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Kỳ đánh giá (*):
                </label>
                <select
                  className="form-control"
                  value={batchPeriod}
                  onChange={(e) => setBatchPeriod(e.target.value)}
                >
                  <option value="2025">Năm 2025</option>
                  <option value="2026">Năm 2026</option>
                  <option value="2024">Năm 2024</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Phạm vi phòng ban:
                </label>
                <select
                  className="form-control"
                  value={batchDept}
                  onChange={(e) => setBatchDept(e.target.value)}
                >
                  <option value="">Toàn bộ công ty (Tất cả nhân viên chưa lập)</option>
                  {departments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Ngạch lương mặc định (khi nhân sự chưa gán ngạch):
                </label>
                <select
                  className="form-control"
                  value={batchDefaultGrade}
                  onChange={(e) => setBatchDefaultGrade(e.target.value)}
                >
                  {grades.map((g) => (
                    <option key={g.code} value={g.code}>
                      {g.name} ({formatMoney(g.salaryP1)} đ) - [{g.code}]
                    </option>
                  ))}
                </select>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '8px',
                  paddingTop: '12px',
                  borderTop: '1px solid #e2e8f0',
                  marginTop: '6px',
                }}
              >
                <button
                  type="button"
                  onClick={() => setBatchModalOpen(false)}
                  className="btn btn-secondary"
                  disabled={batchLoading}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleBatchGenerate}
                  disabled={batchLoading}
                  className="btn btn-primary"
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  {batchLoading ? (
                    'Đang xử lý...'
                  ) : (
                    <>
                      <Zap size={16} />
                      Bắt Đầu Khởi Tạo Hàng Loạt
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL THÊM / SỬA NGẠCH LƯƠNG P1 ================= */}
      {editingGrade && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.75)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            className="panel"
            style={{
              width: '100%',
              maxWidth: '560px',
              padding: 0,
              borderRadius: '12px',
              overflow: 'hidden',
            }}
          >
            <div style={{ padding: '16px 20px', background: '#0f172a', color: '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>
                {editingGrade.code ? `Sửa Ngạch Lương ${editingGrade.code}` : 'Thêm Ngạch Lương Vị Trí (P1)'}
              </h3>
              <button
                onClick={() => setEditingGrade(null)}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveGrade} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '0.82rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Mã ngạch (*):</label>
                  <input
                    type="text"
                    className="form-control"
                    disabled={!!editingGrade.code}
                    placeholder="VD: KIEM_NGHIEM_QC"
                    value={gradeForm.code}
                    onChange={(e) => setGradeForm({ ...gradeForm, code: e.target.value.toUpperCase().replace(/\s+/g, '_') })}
                  />
                  <span style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '2px', display: 'block' }}>
                    Viết hoa không dấu, ngăn cách bằng dấu _
                  </span>
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <label style={{ fontWeight: 600, color: '#334155' }}>Mức lương chuẩn P1 (*):</label>
                    <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#4f46e5' }}>{formatVND(gradeForm.salaryP1 || 0)}</span>
                  </div>
                  <input
                    type="number"
                    step="500000"
                    className="form-control"
                    value={gradeForm.salaryP1}
                    onChange={(e) => setGradeForm({ ...gradeForm, salaryP1: Number(e.target.value) })}
                    style={{ fontWeight: 700, color: '#4f46e5' }}
                  />
                  <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '6px' }}>
                    {[8000000, 10000000, 12000000, 15000000, 18000000, 20000000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setGradeForm({ ...gradeForm, salaryP1: amt })}
                        style={{
                          fontSize: '0.7rem',
                          padding: '2px 5px',
                          borderRadius: '4px',
                          border: gradeForm.salaryP1 === amt ? '1px solid #4f46e5' : '1px solid #cbd5e1',
                          background: gradeForm.salaryP1 === amt ? '#eef2ff' : '#ffffff',
                          color: gradeForm.salaryP1 === amt ? '#4338ca' : '#475569',
                          cursor: 'pointer',
                        }}
                      >
                        {formatMoney(amt)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Tên chức danh / Ngạch (*):</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="VD: Kiểm nghiệm viên Chất lượng (QC)"
                  value={gradeForm.name}
                  onChange={(e) => setGradeForm({ ...gradeForm, name: e.target.value })}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Mô tả công việc (JD):</label>
                <textarea
                  rows={2}
                  className="form-control"
                  placeholder="Mô tả chức năng nhiệm vụ vị trí này..."
                  value={gradeForm.description}
                  onChange={(e) => setGradeForm({ ...gradeForm, description: e.target.value })}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Tiêu chuẩn năng lực đòi hỏi:</label>
                <textarea
                  rows={2}
                  className="form-control"
                  placeholder="Các kỹ năng và tiêu chuẩn cần có..."
                  value={gradeForm.competencyStandards}
                  onChange={(e) => setGradeForm({ ...gradeForm, competencyStandards: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '10px', borderTop: '1px solid #f1f5f9' }}>
                <button
                  type="button"
                  onClick={() => setEditingGrade(null)}
                  className="btn btn-secondary"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="btn btn-primary"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <CheckCircle2 size={15} />
                  Lưu Ngạch Lương
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
