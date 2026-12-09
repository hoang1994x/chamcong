import { useEffect, useState } from 'react';
import { Download, Plus, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import PageHeader from '../components/PageHeader';
import { isReadOnly } from '../config/roles';
import { useAuth } from '../context/AuthContext';
import useToast from '../hooks/useToast';
import { AssessmentModal } from './salary-grade/AssessmentModal';
import { AssessmentsTab } from './salary-grade/AssessmentsTab';
import { BatchGenerateModal } from './salary-grade/BatchGenerateModal';
import { CompetencyDetailModal } from './salary-grade/CompetencyDetailModal';
import { CompetencyEditModal } from './salary-grade/CompetencyEditModal';
import { DictionaryTab } from './salary-grade/DictionaryTab';
import { GradeEditModal } from './salary-grade/GradeEditModal';
import { GradesTab } from './salary-grade/GradesTab';
import { ImportPositionModal } from './salary-grade/ImportPositionModal';
import { DeptRateModal, SkillGradeModal } from './salary-grade/PieceworkModals';
import { PieceworkTab } from './salary-grade/PieceworkTab';
import { PositionStandardsModal } from './salary-grade/PositionStandardsModal';
import { PositionsTab } from './salary-grade/PositionsTab';
import { SalaryGradeKpiCards } from './salary-grade/SalaryGradeKpiCards';
import type { SalaryGradeTabKey } from './salary-grade/types';
import { useAssessmentEditor } from './salary-grade/useAssessmentEditor';
import { usePieceworkData } from './salary-grade/usePieceworkData';
import { useSalaryGradeData } from './salary-grade/useSalaryGradeData';
import { useSalaryGradePageModals } from './salary-grade/useSalaryGradePageModals';

export interface SalaryGradeP2PageProps {
  embeddedTab?: SalaryGradeTabKey;
}

export default function SalaryGradeP2Page({ embeddedTab }: SalaryGradeP2PageProps) {
  const { user } = useAuth();
  const isHrRole = user?.role === 'hr';
  const isManagerRole = user?.role === 'manager';
  const readOnly = isManagerRole ? false : Boolean(isReadOnly(user?.role, '/thiet-lap'));
  const { showToast } = useToast();

  // 5 Tab chính: assessments, positions, dictionary, grades, piecework
  const [activeTab, setActiveTab] = useState<SalaryGradeTabKey>(embeddedTab || 'assessments');
  useEffect(() => {
    if (embeddedTab) setActiveTab(embeddedTab);
  }, [embeddedTab]);

  const data = useSalaryGradeData(showToast);
  const piecework = usePieceworkData(isHrRole, showToast);
  const editor = useAssessmentEditor({
    grades: data.grades,
    salaries: data.salaries,
    assessments: data.assessments,
    showToast,
    setLoading: data.setLoading,
    loadAssessments: data.loadAssessments,
    loadSalaries: data.loadSalaries,
  });

  const modals = useSalaryGradePageModals({
    grades: data.grades,
    salaries: data.salaries,
    positions: data.positions,
    dictionary: data.dictionary,
    assessments: data.assessments,
    assessedCodeSet: data.assessedCodeSet,
    showToast,
    handleSaveCompetency: data.handleSaveCompetency,
    handleSaveGrade: data.handleSaveGrade,
    fetchPositionStandards: data.fetchPositionStandards,
    savePositionStandards: data.savePositionStandards,
    handleImportCsv: data.handleImportCsv,
    batchGenerateAssessments: data.batchGenerateAssessments,
  });

  const tabBody = (
    <div className={embeddedTab ? '' : 'p-5'}>
      {activeTab === 'assessments' && (
        <AssessmentsTab
          readOnly={readOnly}
          searchQuery={modals.searchQuery}
          onSearchChange={modals.setSearchQuery}
          deptFilter={modals.deptFilter}
          onDeptFilterChange={modals.setDeptFilter}
          statusFilter={modals.statusFilter}
          onStatusFilterChange={modals.setStatusFilter}
          departments={data.departments}
          statusCounts={data.statusCounts}
          filteredAssessments={modals.filteredAssessments}
          unassessedSalaries={modals.unassessedSalaries}
          salariesCount={data.salaries.length}
          onOpenBatchModal={() => modals.setBatchModalOpen(true)}
          onExportCsv={modals.handleExportAssessmentCsv}
          onOpenNewAssessment={editor.handleOpenNewAssessment}
          firstSalaryEmp={data.salaries[0]}
          onQuickStatusChange={data.handleQuickStatusChange}
          onViewAssessment={editor.handleViewAssessment}
        />
      )}

      {activeTab === 'positions' && (
        <PositionsTab
          readOnly={readOnly}
          searchQuery={modals.searchQuery}
          onSearchChange={modals.setSearchQuery}
          filteredPositions={modals.filteredPositions}
          totalPositions={data.positions.length}
          dictionaryLength={data.dictionary.length}
          onOpenNewPosition={modals.handleOpenNewPositionFramework}
          onOpenImportModal={() => modals.setImportModalOpen(true)}
          onDownloadTemplate={data.handleDownloadTemplate}
          onEditPosition={modals.handleOpenEditPositionFramework}
          onCopyPosition={(p) => {
            modals.setImportForm({
              positionCode: `${p.positionCode}_COPY`,
              positionName: `${p.positionName} (Bản sao)`,
              csvContent: '',
            });
            modals.setImportModalOpen(true);
          }}
          onDeletePosition={data.handleDeletePositionFramework}
        />
      )}

      {activeTab === 'dictionary' && (
        <DictionaryTab
          dictGroupFilter={modals.dictGroupFilter}
          onGroupFilterChange={modals.setDictGroupFilter}
          searchQuery={modals.searchQuery}
          onSearchChange={modals.setSearchQuery}
          filteredDictionary={modals.filteredDictionary}
          onViewDetail={modals.setViewingDetailItem}
          onEditCompetency={modals.handleOpenEditCompetency}
          onDeleteCompetency={data.handleDeleteCompetency}
        />
      )}

      {activeTab === 'grades' && (
        <GradesTab
          readOnly={readOnly}
          searchQuery={modals.searchQuery}
          onSearchChange={modals.setSearchQuery}
          filteredGrades={modals.filteredGrades}
          totalGrades={data.grades.length}
          onCreateGrade={modals.openCreateGradeModal}
          onEditGrade={modals.openEditGradeModal}
          onDeleteGrade={data.handleDeleteGrade}
        />
      )}

      {activeTab === 'piecework' && (
        <PieceworkTab
          readOnly={readOnly}
          isManagerRole={isManagerRole}
          departments={data.departments}
          departmentRates={piecework.departmentRates}
          skillGrades={piecework.skillGrades}
          workers={piecework.workers}
          filteredWorkers={piecework.filteredWorkers}
          workerFilter={piecework.workerFilter}
          onWorkerFilterChange={piecework.setWorkerFilter}
          workerDeptFilter={piecework.workerDeptFilter}
          onWorkerDeptFilterChange={piecework.setWorkerDeptFilter}
          workerSearch={piecework.workerSearch}
          onWorkerSearchChange={piecework.setWorkerSearch}
          onOpenNewDeptRate={() => {
            piecework.setDeptRateForm({
              departmentName: '',
              baseHourlyRate: 38000,
              supportSkillMultiplier: 1.0,
              description: '',
            });
            piecework.setDeptRateModalOpen(true);
          }}
          onOpenEditDeptRate={(d) => {
            piecework.setDeptRateForm({
              departmentName: d.departmentName,
              baseHourlyRate: d.baseHourlyRate,
              supportSkillMultiplier: d.supportSkillMultiplier ?? 1.0,
              description: d.description || '',
            });
            piecework.setDeptRateModalOpen(true);
          }}
          onDeleteDeptRate={piecework.handleDeleteDeptRate}
          onOpenNewSkillGrade={() => {
            const nextIdx = piecework.skillGrades.length + 1;
            piecework.setSkillGradeForm({
              code: `BAC_${nextIdx}`,
              name: `Bậc ${nextIdx}/7`,
              multiplier: 1.0,
              description: '',
            });
            piecework.setSkillGradeModalOpen(true);
          }}
          onOpenEditSkillGrade={(sg) => {
            piecework.setSkillGradeForm({
              code: sg.code,
              name: sg.name,
              multiplier: sg.multiplier,
              description: sg.description || '',
            });
            piecework.setSkillGradeModalOpen(true);
          }}
          onDeleteSkillGrade={piecework.handleDeleteSkillGrade}
          onWorkerFieldChange={piecework.handleWorkerFieldChange}
          onSaveWorkerAssignment={piecework.handleSaveWorkerAssignment}
        />
      )}
    </div>
  );

  return (
    <div className={embeddedTab ? '' : 'flex min-w-0 flex-col gap-5'}>
      {!embeddedTab && (
        <>
          <PageHeader
            title="Đánh giá Năng lực BM01_P2"
            subtitle="Chấm điểm, rà soát và phê duyệt tỷ lệ năng lực P2 (P1 × %P2 = Lương đóng BHXH). Mọi cấu hình Ngạch, Khung vị trí, Từ điển và Lương khoán nằm trong Cài đặt hệ thống."
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {activeTab === 'assessments' && !readOnly && (
                  <Button
                    type="button"
                    onClick={() => {
                      if (data.salaries.length > 0) {
                        void editor.handleOpenNewAssessment(data.salaries[0]);
                      }
                    }}
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    Tạo Biểu Mẫu BM01_P2
                  </Button>
                )}

                {activeTab === 'positions' && !readOnly && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={data.handleDownloadTemplate}
                    >
                      <Download className="size-4" aria-hidden="true" />
                      Template Excel
                    </Button>
                    <Button
                      type="button"
                      onClick={() => modals.setImportModalOpen(true)}
                      className="bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      <Upload className="size-4" aria-hidden="true" />
                      Import Khung Vị Trí
                    </Button>
                  </>
                )}

                {activeTab === 'dictionary' && !readOnly && (
                  <Button type="button" onClick={modals.handleOpenAddCompetency}>
                    <Plus className="size-4" aria-hidden="true" />
                    Thêm Năng Lực Mới
                  </Button>
                )}

                {activeTab === 'grades' && !readOnly && (
                  <Button type="button" onClick={modals.openCreateGradeModal}>
                    <Plus className="size-4" aria-hidden="true" />
                    Thêm Ngạch Lương P1
                  </Button>
                )}
              </div>
            }
          />

          <SalaryGradeKpiCards
            stats={data.stats}
            statusCounts={data.statusCounts}
            departmentsCount={data.departments.length}
            onFilterStatus={(status) => {
              setActiveTab('assessments');
              modals.setStatusFilter(status);
            }}
          />
        </>
      )}

      {/* Thanh nút thao tác nhanh khi nhúng trong Cài đặt hệ thống */}
      {embeddedTab &&
        !readOnly &&
        (activeTab === 'positions' || activeTab === 'dictionary' || activeTab === 'grades') && (
          <div className="mb-3.5 flex flex-wrap justify-end gap-2">
            {activeTab === 'positions' && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={data.handleDownloadTemplate}
                >
                  <Download className="size-3.5" aria-hidden="true" />
                  Template Excel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => modals.setImportModalOpen(true)}
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  <Upload className="size-3.5" aria-hidden="true" />
                  Import Khung Vị Trí
                </Button>
              </>
            )}
            {activeTab === 'dictionary' && (
              <Button type="button" size="sm" onClick={modals.handleOpenAddCompetency}>
                <Plus className="size-3.5" aria-hidden="true" />
                Thêm Năng Lực Mới
              </Button>
            )}
            {activeTab === 'grades' && (
              <Button type="button" size="sm" onClick={modals.openCreateGradeModal}>
                <Plus className="size-3.5" aria-hidden="true" />
                Thêm Ngạch Lương P1
              </Button>
            )}
          </div>
        )}

      {embeddedTab ? tabBody : <Card className="gap-0 overflow-hidden py-0">{tabBody}</Card>}

      {/* Modals */}
      <DeptRateModal
        open={piecework.deptRateModalOpen}
        onOpenChange={piecework.setDeptRateModalOpen}
        form={piecework.deptRateForm}
        setForm={piecework.setDeptRateForm}
        isManagerRole={isManagerRole}
        onSubmit={piecework.handleSaveDeptRate}
      />

      <SkillGradeModal
        open={piecework.skillGradeModalOpen}
        onOpenChange={piecework.setSkillGradeModalOpen}
        form={piecework.skillGradeForm}
        setForm={piecework.setSkillGradeForm}
        onSubmit={piecework.handleSaveSkillGrade}
      />

      <AssessmentModal
        open={editor.activeAssessmentModal}
        onOpenChange={editor.setActiveAssessmentModal}
        salaries={data.salaries}
        grades={data.grades}
        assessmentForm={editor.assessmentForm}
        setAssessmentForm={editor.setAssessmentForm}
        groupedItems={editor.groupedItems}
        expandedItems={editor.expandedItems}
        collapsedGroups={editor.collapsedGroups}
        liveCalculation={editor.liveCalculation}
        onSwitchEmployee={editor.handleSwitchEmployeeInModal}
        onSwitchGrade={editor.handleSwitchGradeInModal}
        onSetAllToTarget={editor.handleSetAllToTarget}
        onExportBM01={editor.handleExportBM01}
        onToggleGroupCollapse={editor.toggleGroupCollapse}
        onToggleRowExpand={editor.toggleRowExpand}
        onQuickLevelChange={editor.handleQuickLevelChange}
        onDirectLevelInput={editor.handleDirectLevelInput}
        onToggleIndicator={editor.handleToggleIndicator}
        onItemNoteChange={editor.handleItemNoteChange}
        onSaveAssessment={editor.handleSaveAssessment}
      />

      <CompetencyDetailModal
        item={modals.viewingDetailItem}
        onClose={() => modals.setViewingDetailItem(null)}
      />

      <ImportPositionModal
        open={modals.importModalOpen}
        onOpenChange={modals.setImportModalOpen}
        form={modals.importForm}
        setForm={modals.setImportForm}
        loading={data.loading}
        onFileUpload={modals.handleFileUpload}
        onImport={modals.handleImportCsvSubmit}
      />

      <CompetencyEditModal
        editingCompetency={modals.editingCompetency}
        onClose={() => modals.setEditingCompetency(null)}
        form={modals.competencyForm}
        setForm={modals.setCompetencyForm}
        activeLevelTab={modals.competencyActiveLevelTab}
        onActiveLevelTabChange={modals.setCompetencyActiveLevelTab}
        loading={data.loading}
        onBehaviorChange={modals.handleBehaviorChange}
        onPreFillTemplate={modals.handlePreFillLevelTemplate}
        onSave={modals.onSaveCompetency}
      />

      <PositionStandardsModal
        open={modals.positionModalOpen}
        onOpenChange={modals.setPositionModalOpen}
        form={modals.positionModalForm}
        setForm={modals.setPositionModalForm}
        grades={data.grades}
        dictionary={data.dictionary}
        standardsMap={modals.posStandardsMap}
        groupFilter={modals.posModalGroupFilter}
        onGroupFilterChange={modals.setPosModalGroupFilter}
        search={modals.posModalSearch}
        onSearchChange={modals.setPosModalSearch}
        stats={modals.posModalStats}
        saving={modals.posModalLoading}
        onSelectAll={modals.handleSelectAllPosCompetencies}
        onToggleCompetency={modals.handleTogglePosCompetency}
        onUpdateItem={modals.handleUpdatePosItem}
        onSave={modals.handleSavePositionStandards}
      />

      <BatchGenerateModal
        open={modals.batchModalOpen}
        onOpenChange={modals.setBatchModalOpen}
        batchPeriod={modals.batchPeriod}
        onBatchPeriodChange={modals.setBatchPeriod}
        batchDept={modals.batchDept}
        onBatchDeptChange={modals.setBatchDept}
        batchDefaultGrade={modals.batchDefaultGrade}
        onBatchDefaultGradeChange={modals.setBatchDefaultGrade}
        departments={data.departments}
        grades={data.grades}
        loading={modals.batchLoading}
        onGenerate={modals.handleBatchGenerate}
      />

      <GradeEditModal
        editingGrade={modals.editingGrade}
        onClose={() => modals.setEditingGrade(null)}
        form={modals.gradeForm}
        setForm={modals.setGradeForm}
        loading={data.loading}
        onSubmit={modals.onSaveGrade}
      />
    </div>
  );
}
