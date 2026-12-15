import { useCallback, useEffect, useState } from 'react';
import { GitBranch, Layers, Network, RefreshCw, TrendingUp } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import { Button } from '../components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { useAuth } from '../context/AuthContext';
import useToast from '../hooks/useToast';
import {
  orgStructureApi,
  type EmployeeOption,
  type JobProfileRecord,
  type OrgDelegationRecord,
  type OrgJobLevel,
  type OrgPositionRecord,
  type OrgTreeResponse,
  type SalaryGradeRecord,
} from '../services/orgStructureApi';
import CareerLadderTab from './organization/CareerLadderTab';
import DelegationSimulatorTab from './organization/DelegationSimulatorTab';
import OrgChartTab from './organization/OrgChartTab';
import PositionsTab from './organization/PositionsTab';

export default function OrganizationPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canViewTree = hasPermission('org_structure.org_chart', 'view') || hasPermission('org_structure', 'view');
  const canViewPositions = hasPermission('org_structure.positions', 'view') || hasPermission('org_structure', 'view');
  const canViewCareer = hasPermission('org_structure.career_grades', 'view') || hasPermission('org_structure', 'view');

  const canEditTree = hasPermission('org_structure.org_chart', 'edit') || hasPermission('org_structure.org_chart', 'create');
  const canEditPositions = hasPermission('org_structure.positions', 'edit') || hasPermission('org_structure.positions', 'create');
  const canEditCareer = hasPermission('org_structure.career_grades', 'edit') || hasPermission('org_structure.career_grades', 'create');
  const canEditOrg = hasPermission('org_structure', 'edit') || hasPermission('org_structure', 'create');
  const canSetSalary =
    hasPermission('org_structure.career_grades', 'approve') ||
    hasPermission('settings.grades', 'edit');

  const [activeTab, setActiveTab] = useState('tree');
  const [loading, setLoading] = useState(true);
  const [treeData, setTreeData] = useState<OrgTreeResponse | null>(null);
  const [positions, setPositions] = useState<OrgPositionRecord[]>([]);
  const [jobLevels, setJobLevels] = useState<OrgJobLevel[]>([]);
  const [salaryGrades, setSalaryGrades] = useState<SalaryGradeRecord[]>([]);
  const [jobProfiles, setJobProfiles] = useState<JobProfileRecord[]>([]);
  const [delegations, setDelegations] = useState<OrgDelegationRecord[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [selectedUnitId, setSelectedUnitId] = useState<number | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [treeRes, posRes, levelsRes, gradesRes, profilesRes, delegRes, empRes] = await Promise.all([
        orgStructureApi.getOrgTree(false),
        orgStructureApi.listPositions(),
        orgStructureApi.getJobLevels(),
        orgStructureApi.listSalaryGrades(),
        orgStructureApi.listJobProfiles(),
        orgStructureApi.listDelegations(false),
        orgStructureApi.listEmployees(),
      ]);
      setTreeData(treeRes);
      setPositions(posRes);
      setJobLevels(levelsRes);
      setSalaryGrades(gradesRes);
      setJobProfiles(profilesRes);
      setDelegations(delegRes);
      setEmployees(Array.isArray(empRes) ? empRes : []);
    } catch (err: any) {
      showToast(err?.message || 'Không thể tải dữ liệu cơ cấu tổ chức.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleJumpToPositions = (unitId: number) => {
    setSelectedUnitId(unitId);
    setActiveTab('positions');
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Cơ cấu Tổ chức & Phê duyệt (HRMS VIP)"
        subtitle="Quản trị cây Công ty → Chi nhánh / Nhà máy → Khối → Phòng → Mảng → Tổ / Nhóm, tuyến báo cáo trực tiếp, kiêm nhiệm và mô phỏng luồng duyệt Request."
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadAll()} disabled={loading}>
            <RefreshCw className={`size-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>
        }
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="flex h-auto flex-wrap justify-start gap-1 bg-card border border-border p-1">
          {canViewTree && (
            <TabsTrigger value="tree" className="gap-1.5">
              <Network className="size-4" />
              Sơ đồ Tổ chức ({treeData?.stats.totalUnits ?? 0})
            </TabsTrigger>
          )}
          {canViewPositions && (
            <TabsTrigger value="positions" className="gap-1.5">
              <Layers className="size-4" />
              Vị trí, Tuyến báo cáo & Kiêm nhiệm ({positions.length})
            </TabsTrigger>
          )}
          {canViewCareer && (
            <TabsTrigger value="career" className="gap-1.5">
              <TrendingUp className="size-4" />
              Sơ đồ Ngạch bậc, JD & P2 ({jobProfiles.length})
            </TabsTrigger>
          )}
          <TabsTrigger value="simulator" className="gap-1.5">
            <GitBranch className="size-4" />
            Mô phỏng Luồng duyệt & Ủy quyền
          </TabsTrigger>
        </TabsList>

        <TabsContent value="tree">
          <OrgChartTab
            data={treeData}
            canEdit={canEditTree}
            onRefresh={loadAll}
            onSelectUnitForPositions={handleJumpToPositions}
            showToast={showToast}
          />
        </TabsContent>

        <TabsContent value="positions">
          <PositionsTab
            units={treeData?.flat || []}
            positions={positions}
            jobLevels={jobLevels}
            jobProfiles={jobProfiles}
            employees={employees}
            selectedUnitId={selectedUnitId}
            onSelectUnitId={setSelectedUnitId}
            canEdit={canEditPositions}
            onRefresh={loadAll}
            showToast={showToast}
          />
        </TabsContent>

        <TabsContent value="career">
          <CareerLadderTab
            flatUnits={treeData?.flat || []}
            jobLevels={jobLevels}
            salaryGrades={salaryGrades}
            jobProfiles={jobProfiles}
            canEdit={canEditCareer}
            canSetSalary={canSetSalary}
            onRefresh={loadAll}
            showToast={showToast}
          />
        </TabsContent>

        <TabsContent value="simulator">
          <DelegationSimulatorTab
            employees={employees}
            positions={positions}
            delegations={delegations}
            canEdit={canEditOrg}
            onRefresh={loadAll}
            showToast={showToast}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
