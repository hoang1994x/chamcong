import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { MYSQL_POOL } from '../database/mysql/mysql-pool.module';
import type {
  ApprovalRuleStep,
  ApprovalSimulationResult,
  AssignmentType,
  CareerTrack,
  EmployeeAssignmentDetail,
  JobProfileCompetency,
  JobProfileRecord,
  OrgAssigneeSummary,
  OrgDelegationRecord,
  OrgJobLevel,
  OrgPositionRecord,
  OrgUnitNode,
  OrgUnitType,
  SalaryGradeRecord,
  SimulatedApprovalStep,
} from './org-structure.types';

const VALID_UNIT_TYPES: ReadonlySet<OrgUnitType> = new Set([
  'GROUP',
  'COMPANY',
  'BRANCH',
  'FACTORY',
  'DIVISION',
  'DEPARTMENT',
  'SECTION',
  'TEAM',
]);

const VALID_ASSIGNMENT_TYPES: ReadonlySet<AssignmentType> = new Set([
  'PRIMARY',
  'CONCURRENT',
  'ACTING',
  'SECONDMENT',
]);

function toIsoDate(val: any): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).slice(0, 10);
}

function toIsoDateTime(val: any): string {
  if (val instanceof Date) return val.toISOString();
  return String(val || '');
}

function parseJsonArray<T = any>(val: any): T[] {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string' && val.trim()) {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

@Injectable()
export class OrgStructureService {
  constructor(@Inject(MYSQL_POOL) private readonly pool: Pool) {}

  // =========================================================================
  // 1. JOB LEVELS
  // =========================================================================

  async listJobLevels(): Promise<OrgJobLevel[]> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT jl.id, jl.code, jl.career_track, jl.grade_code, jl.name, jl.rank_order,
              jl.salary_p1_min, jl.salary_p1_max, jl.next_level_id, jl.description,
              jl.promotion_criteria, jl.is_active,
              nl.name AS next_level_name
       FROM org_job_levels jl
       LEFT JOIN org_job_levels nl ON nl.id = jl.next_level_id
       WHERE jl.is_active = 1
       ORDER BY jl.rank_order ASC, jl.id ASC`,
    );
    return rows.map((r) => ({
      id: Number(r.id),
      code: String(r.code),
      careerTrack: (r.career_track === 'MANAGEMENT' ? 'MANAGEMENT' : 'IC') as CareerTrack,
      gradeCode: r.grade_code ? String(r.grade_code) : null,
      name: String(r.name),
      rankOrder: Number(r.rank_order),
      salaryP1Min: r.salary_p1_min != null ? Number(r.salary_p1_min) : null,
      salaryP1Max: r.salary_p1_max != null ? Number(r.salary_p1_max) : null,
      nextLevelId: r.next_level_id != null ? Number(r.next_level_id) : null,
      nextLevelName: r.next_level_name ? String(r.next_level_name) : null,
      description: r.description ? String(r.description) : null,
      promotionCriteria: r.promotion_criteria ? String(r.promotion_criteria) : null,
      isActive: Boolean(r.is_active),
    }));
  }

  async createJobLevel(dto: {
    code: string;
    name: string;
    rankOrder: number;
    careerTrack?: CareerTrack;
    gradeCode?: string | null;
    salaryP1Min?: number | null;
    salaryP1Max?: number | null;
    nextLevelId?: number | null;
    description?: string | null;
    promotionCriteria?: string | null;
  }) {
    const code = String(dto.code || '').trim().toUpperCase();
    const name = String(dto.name || '').trim();
    if (!code || !name) {
      throw new BadRequestException('Mã cấp bậc và tên chức vụ là bắt buộc.');
    }
    const [ins] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO org_job_levels
         (code, career_track, grade_code, name, rank_order, salary_p1_min, salary_p1_max, next_level_id, description, promotion_criteria, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        code,
        dto.careerTrack === 'MANAGEMENT' ? 'MANAGEMENT' : 'IC',
        dto.gradeCode?.trim().toUpperCase() || null,
        name,
        Number(dto.rankOrder || 10),
        dto.salaryP1Min != null ? Number(dto.salaryP1Min) : null,
        dto.salaryP1Max != null ? Number(dto.salaryP1Max) : null,
        dto.nextLevelId != null ? Number(dto.nextLevelId) : null,
        dto.description?.trim() || null,
        dto.promotionCriteria?.trim() || null,
      ],
    );
    return { id: ins.insertId, code, name, rankOrder: Number(dto.rankOrder || 10) };
  }

  async updateJobLevel(
    id: number,
    dto: {
      name?: string;
      rankOrder?: number;
      careerTrack?: CareerTrack;
      gradeCode?: string | null;
      salaryP1Min?: number | null;
      salaryP1Max?: number | null;
      nextLevelId?: number | null;
      description?: string | null;
      promotionCriteria?: string | null;
    },
  ) {
    const sets: string[] = [];
    const params: any[] = [];
    if (dto.name !== undefined) {
      const name = String(dto.name).trim();
      if (!name) throw new BadRequestException('Tên cấp bậc không được để trống.');
      sets.push('name = ?');
      params.push(name);
    }
    if (dto.rankOrder !== undefined) {
      sets.push('rank_order = ?');
      params.push(Number(dto.rankOrder));
    }
    if (dto.careerTrack !== undefined) {
      sets.push('career_track = ?');
      params.push(dto.careerTrack === 'MANAGEMENT' ? 'MANAGEMENT' : 'IC');
    }
    if (dto.gradeCode !== undefined) {
      sets.push('grade_code = ?');
      params.push(dto.gradeCode ? String(dto.gradeCode).trim().toUpperCase() : null);
    }
    if (dto.salaryP1Min !== undefined) {
      sets.push('salary_p1_min = ?');
      params.push(dto.salaryP1Min != null ? Number(dto.salaryP1Min) : null);
    }
    if (dto.salaryP1Max !== undefined) {
      sets.push('salary_p1_max = ?');
      params.push(dto.salaryP1Max != null ? Number(dto.salaryP1Max) : null);
    }
    if (dto.nextLevelId !== undefined) {
      sets.push('next_level_id = ?');
      params.push(dto.nextLevelId != null ? Number(dto.nextLevelId) : null);
    }
    if (dto.description !== undefined) {
      sets.push('description = ?');
      params.push(dto.description ? String(dto.description).trim() : null);
    }
    if (dto.promotionCriteria !== undefined) {
      sets.push('promotion_criteria = ?');
      params.push(dto.promotionCriteria ? String(dto.promotionCriteria).trim() : null);
    }
    if (sets.length === 0) return { ok: true, id };
    params.push(id);
    const [res] = await this.pool.query<ResultSetHeader>(
      `UPDATE org_job_levels SET ${sets.join(', ')} WHERE id = ?`,
      params,
    );
    if (res.affectedRows === 0) {
      throw new NotFoundException(`Không tìm thấy cấp bậc chức vụ #${id}.`);
    }
    return { ok: true, id };
  }

  async deleteJobLevel(id: number) {
    const [used] = await this.pool.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS c FROM org_positions WHERE job_level_id = ? AND is_active = 1',
      [id],
    );
    if (Number(used[0]?.c || 0) > 0) {
      throw new BadRequestException('Cấp bậc này đang được gán cho vị trí định biên. Hãy chuyển vị trí sang cấp bậc khác trước.');
    }
    await this.pool.query('UPDATE org_job_levels SET is_active = 0 WHERE id = ?', [id]);
    return { ok: true, id };
  }

  // =========================================================================
  // 2. ORG UNITS (TREE)
  // =========================================================================

  async getOrgTree(includeInactive = false): Promise<{
    tree: OrgUnitNode[];
    flat: OrgUnitNode[];
    stats: {
      totalUnits: number;
      totalPositions: number;
      activeAssignments: number;
      concurrentAssignments: number;
      vacantHeadUnits: number;
    };
  }> {
    const whereClause = includeInactive ? '' : 'WHERE u.is_active = 1';
    const [unitRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT u.*,
              hp.title AS head_position_title,
              dp.title AS deputy_position_title
       FROM org_units u
       LEFT JOIN org_positions hp ON hp.id = u.head_position_id
       LEFT JOIN org_positions dp ON dp.id = u.deputy_position_id
       ${whereClause}
       ORDER BY u.tree_level ASC, u.sort_order ASC, u.name ASC`,
    );

    const [posCountRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT org_unit_id, COUNT(*) AS cnt
       FROM org_positions
       WHERE is_active = 1
       GROUP BY org_unit_id`,
    );
    const posCountByUnit = new Map<number, number>(
      posCountRows.map((r) => [Number(r.org_unit_id), Number(r.cnt)]),
    );

    const [assignRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT ea.id, ea.employee_code, ea.user_id, ea.position_id, ea.org_unit_id,
              ea.assignment_type, ea.decision_number, ea.effective_from, ea.effective_to,
              COALESCE(nv.full_name, ea.employee_code) AS employee_name,
              nv.Email AS email,
              nv.avatar AS avatar
       FROM employee_assignments ea
       LEFT JOIN employees nv ON nv.id = ea.user_id OR nv.employee_code = ea.employee_code
       WHERE ea.is_active = 1
         AND (ea.effective_to IS NULL OR ea.effective_to >= CURDATE())`,
    );

    const assigneesByPosition = new Map<number, OrgAssigneeSummary[]>();
    const directEmpCodesByUnit = new Map<number, Set<string>>();
    let concurrentCount = 0;

    for (const r of assignRows) {
      const unitId = Number(r.org_unit_id);
      const posId = Number(r.position_id);
      const empCode = String(r.employee_code);
      if (r.assignment_type !== 'PRIMARY') concurrentCount++;

      if (!directEmpCodesByUnit.has(unitId)) directEmpCodesByUnit.set(unitId, new Set());
      directEmpCodesByUnit.get(unitId)!.add(empCode);

      if (!assigneesByPosition.has(posId)) assigneesByPosition.set(posId, []);
      const list = assigneesByPosition.get(posId)!;
      if (!list.some((item) => item.assignmentId === Number(r.id))) {
        list.push({
          assignmentId: Number(r.id),
          employeeCode: empCode,
          userId: r.user_id != null ? Number(r.user_id) : null,
          employeeName: String(r.employee_name || empCode),
          email: r.email ? String(r.email) : null,
          avatar: r.avatar ? String(r.avatar) : null,
          assignmentType: r.assignment_type as AssignmentType,
          decisionNumber: r.decision_number ? String(r.decision_number) : null,
          effectiveFrom: toIsoDate(r.effective_from) || '',
          effectiveTo: toIsoDate(r.effective_to),
        });
      }
    }

    const nodeMap = new Map<number, OrgUnitNode>();
    const flat: OrgUnitNode[] = [];

    for (const r of unitRows) {
      const id = Number(r.id);
      const headPosId = r.head_position_id != null ? Number(r.head_position_id) : null;
      const node: OrgUnitNode = {
        id,
        code: String(r.code),
        name: String(r.name),
        shortName: r.short_name ? String(r.short_name) : null,
        unitType: r.unit_type as OrgUnitType,
        parentId: r.parent_id != null ? Number(r.parent_id) : null,
        treePath: String(r.tree_path || `/${id}/`),
        treeLevel: Number(r.tree_level || 0),
        headPositionId: headPosId,
        headPositionTitle: r.head_position_title ? String(r.head_position_title) : null,
        headAssignees: headPosId ? assigneesByPosition.get(headPosId) || [] : [],
        deputyPositionId: r.deputy_position_id != null ? Number(r.deputy_position_id) : null,
        deputyPositionTitle: r.deputy_position_title ? String(r.deputy_position_title) : null,
        functionalTag: r.functional_tag ? String(r.functional_tag) : null,
        legacyCompanyCode: r.legacy_company_code ? String(r.legacy_company_code) : null,
        legacyDepartmentCode: r.legacy_department_code ? String(r.legacy_department_code) : null,
        locationId: r.location_id != null ? Number(r.location_id) : null,
        costCenterCode: r.cost_center_code ? String(r.cost_center_code) : null,
        description: r.description ? String(r.description) : null,
        sortOrder: Number(r.sort_order || 0),
        isActive: Boolean(r.is_active),
        directEmployeeCount: directEmpCodesByUnit.get(id)?.size || 0,
        totalEmployeeCount: 0,
        positionCount: posCountByUnit.get(id) || 0,
        children: [],
      };
      nodeMap.set(id, node);
      flat.push(node);
    }

    const roots: OrgUnitNode[] = [];
    for (const node of flat) {
      if (node.parentId != null && nodeMap.has(node.parentId)) {
        nodeMap.get(node.parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    }

    // Aggregate subtree unique employees bottom-up
    const collectSubtreeCodes = (node: OrgUnitNode): Set<string> => {
      const codes = new Set<string>(directEmpCodesByUnit.get(node.id) || []);
      for (const child of node.children) {
        for (const c of collectSubtreeCodes(child)) codes.add(c);
      }
      node.totalEmployeeCount = codes.size;
      return codes;
    };
    for (const root of roots) collectSubtreeCodes(root);

    const vacantHeadUnits = flat.filter(
      (u) => u.isActive && u.headPositionId != null && u.headAssignees.length === 0,
    ).length;

    const totalPositions = Array.from(posCountByUnit.values()).reduce((a, b) => a + b, 0);

    return {
      tree: roots,
      flat,
      stats: {
        totalUnits: flat.length,
        totalPositions,
        activeAssignments: assignRows.length,
        concurrentAssignments: concurrentCount,
        vacantHeadUnits,
      },
    };
  }

  async createOrgUnit(dto: {
    code: string;
    name: string;
    shortName?: string;
    unitType?: OrgUnitType;
    parentId?: number | null;
    functionalTag?: string | null;
    locationId?: number | null;
    costCenterCode?: string | null;
    description?: string | null;
    sortOrder?: number;
    autoCreateDefaultPositions?: boolean;
  }) {
    const code = String(dto.code || '').trim().toUpperCase();
    const name = String(dto.name || '').trim();
    const unitType: OrgUnitType = dto.unitType && VALID_UNIT_TYPES.has(dto.unitType) ? dto.unitType : 'DEPARTMENT';

    if (!code) throw new BadRequestException('Mã đơn vị (code) là bắt buộc.');
    if (!name) throw new BadRequestException('Tên đơn vị (name) là bắt buộc.');

    let parentPath = '/';
    let treeLevel = 0;
    let parentId: number | null = dto.parentId != null ? Number(dto.parentId) : null;

    if (parentId != null) {
      const [parentRows] = await this.pool.query<RowDataPacket[]>(
        'SELECT id, tree_path, tree_level FROM org_units WHERE id = ?',
        [parentId],
      );
      if (parentRows.length === 0) {
        throw new NotFoundException(`Không tìm thấy đơn vị cha #${parentId}.`);
      }
      parentPath = String(parentRows[0].tree_path || `/${parentId}/`);
      treeLevel = Number(parentRows[0].tree_level || 0) + 1;
    }

    const [ins] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO org_units
         (code, name, short_name, unit_type, parent_id, tree_path, tree_level, functional_tag, location_id, cost_center_code, description, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        code,
        name,
        dto.shortName?.trim() || null,
        unitType,
        parentId,
        parentPath,
        treeLevel,
        dto.functionalTag?.trim().toUpperCase() || null,
        dto.locationId != null ? Number(dto.locationId) : null,
        dto.costCenterCode?.trim() || null,
        dto.description?.trim() || null,
        Number(dto.sortOrder || 0),
      ],
    );

    const newId = ins.insertId;
    const finalPath = parentPath.endsWith('/') ? `${parentPath}${newId}/` : `${parentPath}/${newId}/`;
    await this.pool.query('UPDATE org_units SET tree_path = ? WHERE id = ?', [finalPath, newId]);

    await this.syncUnitToLegacyTables(newId);

    if (dto.autoCreateDefaultPositions) {
      await this.createDefaultPositionsForUnit(newId, code, name, unitType, parentId);
    }

    return { id: newId, code, name, unitType, parentId, treePath: finalPath, treeLevel };
  }

  private async createDefaultPositionsForUnit(
    unitId: number,
    unitCode: string,
    unitName: string,
    unitType: OrgUnitType,
    parentId: number | null,
  ) {
    const levelCode =
      unitType === 'TEAM'
        ? 'TEAM_LEAD'
        : unitType === 'SECTION'
          ? 'DEPUTY_HEAD'
          : unitType === 'FACTORY' || unitType === 'BRANCH'
            ? 'FACTORY_DIR'
            : unitType === 'DIVISION'
              ? 'FACTORY_VP'
              : 'DEPT_HEAD';

    const [levels] = await this.pool.query<RowDataPacket[]>(
      'SELECT id, code FROM org_job_levels WHERE code IN (?, "STAFF")',
      [levelCode],
    );
    const headLevelId = levels.find((l) => l.code === levelCode)?.id || levels[0]?.id;
    const staffLevelId = levels.find((l) => l.code === 'STAFF')?.id || headLevelId;
    if (!headLevelId) return;

    let parentHeadPosId: number | null = null;
    if (parentId != null) {
      const [pRows] = await this.pool.query<RowDataPacket[]>(
        'SELECT head_position_id FROM org_units WHERE id = ?',
        [parentId],
      );
      parentHeadPosId = pRows[0]?.head_position_id != null ? Number(pRows[0].head_position_id) : null;
    }

    const headPrefix = unitType === 'TEAM' ? 'Tổ trưởng' : unitType === 'SECTION' ? 'Phụ trách' : 'Trưởng';
    const [headIns] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO org_positions (code, title, org_unit_id, job_level_id, reports_to_position_id, headcount_limit, is_unit_head)
       VALUES (?, ?, ?, ?, ?, 1, 1)`,
      [`POS_HEAD_${unitCode}`, `${headPrefix} ${unitName}`, unitId, headLevelId, parentHeadPosId],
    );
    await this.pool.query('UPDATE org_units SET head_position_id = ? WHERE id = ?', [headIns.insertId, unitId]);

    await this.pool.query(
      `INSERT INTO org_positions (code, title, org_unit_id, job_level_id, reports_to_position_id, headcount_limit, is_unit_head)
       VALUES (?, ?, ?, ?, ?, 20, 0)`,
      [`POS_STAFF_${unitCode}`, `Nhân viên ${unitName}`, unitId, staffLevelId, headIns.insertId],
    );
  }

  async updateOrgUnit(
    id: number,
    dto: {
      name?: string;
      shortName?: string | null;
      unitType?: OrgUnitType;
      parentId?: number | null;
      headPositionId?: number | null;
      deputyPositionId?: number | null;
      functionalTag?: string | null;
      locationId?: number | null;
      costCenterCode?: string | null;
      description?: string | null;
      sortOrder?: number;
      isActive?: boolean;
    },
  ) {
    const [existingRows] = await this.pool.query<RowDataPacket[]>(
      'SELECT * FROM org_units WHERE id = ?',
      [id],
    );
    if (existingRows.length === 0) {
      throw new NotFoundException(`Không tìm thấy đơn vị tổ chức #${id}.`);
    }
    const current = existingRows[0];

    const updates: string[] = [];
    const params: any[] = [];

    if (dto.name !== undefined) {
      const name = String(dto.name).trim();
      if (!name) throw new BadRequestException('Tên đơn vị không được để trống.');
      updates.push('name = ?');
      params.push(name);
    }
    if (dto.shortName !== undefined) {
      updates.push('short_name = ?');
      params.push(dto.shortName ? String(dto.shortName).trim() : null);
    }
    if (dto.unitType !== undefined) {
      if (!VALID_UNIT_TYPES.has(dto.unitType)) {
        throw new BadRequestException(`Loại đơn vị không hợp lệ: ${dto.unitType}`);
      }
      updates.push('unit_type = ?');
      params.push(dto.unitType);
    }
    if (dto.headPositionId !== undefined) {
      updates.push('head_position_id = ?');
      params.push(dto.headPositionId != null ? Number(dto.headPositionId) : null);
    }
    if (dto.deputyPositionId !== undefined) {
      updates.push('deputy_position_id = ?');
      params.push(dto.deputyPositionId != null ? Number(dto.deputyPositionId) : null);
    }
    if (dto.functionalTag !== undefined) {
      updates.push('functional_tag = ?');
      params.push(dto.functionalTag ? String(dto.functionalTag).trim().toUpperCase() : null);
    }
    if (dto.locationId !== undefined) {
      updates.push('location_id = ?');
      params.push(dto.locationId != null ? Number(dto.locationId) : null);
    }
    if (dto.costCenterCode !== undefined) {
      updates.push('cost_center_code = ?');
      params.push(dto.costCenterCode ? String(dto.costCenterCode).trim() : null);
    }
    if (dto.description !== undefined) {
      updates.push('description = ?');
      params.push(dto.description ? String(dto.description).trim() : null);
    }
    if (dto.sortOrder !== undefined) {
      updates.push('sort_order = ?');
      params.push(Number(dto.sortOrder));
    }
    if (dto.isActive !== undefined) {
      updates.push('is_active = ?');
      params.push(dto.isActive ? 1 : 0);
    }

    let parentChanged = false;
    let newParentPath = '/';
    let newLevel = 0;

    if (dto.parentId !== undefined) {
      const nextParentId = dto.parentId != null ? Number(dto.parentId) : null;
      if (nextParentId === id) {
        throw new BadRequestException('Đơn vị không thể là đơn vị cha của chính nó.');
      }
      if (nextParentId !== (current.parent_id != null ? Number(current.parent_id) : null)) {
        if (nextParentId != null) {
          const [pRows] = await this.pool.query<RowDataPacket[]>(
            'SELECT id, tree_path, tree_level FROM org_units WHERE id = ?',
            [nextParentId],
          );
          if (pRows.length === 0) {
            throw new NotFoundException(`Không tìm thấy đơn vị cha #${nextParentId}.`);
          }
          const targetPath = String(pRows[0].tree_path || '');
          const selfPath = String(current.tree_path || `/${id}/`);
          if (targetPath.startsWith(selfPath)) {
            throw new BadRequestException('Không thể di chuyển đơn vị vào bên trong đơn vị con của chính nó.');
          }
          newParentPath = targetPath;
          newLevel = Number(pRows[0].tree_level || 0) + 1;
        }
        updates.push('parent_id = ?');
        params.push(nextParentId);
        parentChanged = true;
      }
    }

    if (updates.length > 0) {
      params.push(id);
      await this.pool.query(`UPDATE org_units SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    if (parentChanged) {
      const oldPath = String(current.tree_path || `/${id}/`);
      const nextPath = newParentPath.endsWith('/') ? `${newParentPath}${id}/` : `${newParentPath}/${id}/`;
      const levelDelta = newLevel - Number(current.tree_level || 0);

      // Update self and entire subtree materialized path + level
      await this.pool.query(
        `UPDATE org_units
         SET tree_path = CONCAT(?, SUBSTRING(tree_path, ?)),
             tree_level = tree_level + ?
         WHERE tree_path LIKE ?`,
        [nextPath, oldPath.length + 1, levelDelta, `${oldPath}%`],
      );
    }

    await this.syncSubtreeToLegacyTables(id);

    return { ok: true, id };
  }

  /**
   * Đồng bộ 1 đơn vị org_units -> bảng cũ congty / phongban (giữ tương thích 100% với Chấm công & Request cũ)
   */
  async syncUnitToLegacyTables(unitId: number): Promise<void> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      'SELECT * FROM org_units WHERE id = ? LIMIT 1',
      [unitId],
    );
    if (rows.length === 0) return;
    const unit = rows[0];

    if (unit.unit_type === 'COMPANY') {
      let legacyCode = unit.legacy_company_code ? String(unit.legacy_company_code).trim() : '';
      if (!legacyCode) {
        const clean = String(unit.code || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 7);
        const [dup] = await this.pool.query<RowDataPacket[]>(
          'SELECT company_code AS MaCongTy FROM companies WHERE company_code = ? LIMIT 1',
          [clean || `CT${String(unitId).padStart(5, '0')}`],
        );
        legacyCode =
          clean && dup.length === 0
            ? clean
            : `CT${String(unitId).padStart(5, '0')}`.slice(0, 7);
        await this.pool.query('UPDATE org_units SET legacy_company_code = ? WHERE id = ?', [
          legacyCode,
          unitId,
        ]);
      }
      const shortTen = String(unit.name || '').trim().slice(0, 50);
      await this.pool.query(
        `INSERT INTO companies (company_code, name) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE name = VALUES(name)`,
        [legacyCode, shortTen],
      );
      return;
    }

    if (unit.unit_type === 'DEPARTMENT' || unit.legacy_department_code) {
      // Find nearest ancestor COMPANY in tree_path
      const pathIds = String(unit.tree_path || '')
        .split('/')
        .filter(Boolean)
        .map(Number)
        .filter((n) => !Number.isNaN(n));
      let companyCode: string | null = unit.legacy_company_code
        ? String(unit.legacy_company_code).trim()
        : null;

      if (pathIds.length > 0) {
        const [compRows] = await this.pool.query<RowDataPacket[]>(
          `SELECT legacy_company_code FROM org_units
           WHERE id IN (?) AND unit_type = 'COMPANY' AND legacy_company_code IS NOT NULL
           ORDER BY tree_level DESC LIMIT 1`,
          [pathIds],
        );
        if (compRows[0]?.legacy_company_code) {
          companyCode = String(compRows[0].legacy_company_code).trim();
        }
      }

      if (companyCode) {
        await this.pool.query('UPDATE org_units SET legacy_company_code = ? WHERE id = ?', [
          companyCode,
          unitId,
        ]);
      }

      let legacyDeptCode = unit.legacy_department_code
        ? String(unit.legacy_department_code).trim()
        : '';
      if (!legacyDeptCode && unit.unit_type === 'DEPARTMENT') {
        legacyDeptCode = `PB${String(unitId).padStart(5, '0')}`.slice(0, 7);
        const [exPb] = await this.pool.query<RowDataPacket[]>(
          'SELECT department_code AS MaPhongBan FROM departments WHERE name = ? LIMIT 1',
          [String(unit.name).trim()],
        );
        if (exPb[0]?.MaPhongBan) {
          legacyDeptCode = String(exPb[0].MaPhongBan).trim();
        } else {
          await this.pool.query(
            `INSERT INTO departments (department_code, company_code, name) VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE company_code = VALUES(company_code), name = VALUES(name)`,
            [legacyDeptCode, companyCode, String(unit.name).trim()],
          );
        }
        await this.pool.query('UPDATE org_units SET legacy_department_code = ? WHERE id = ?', [
          legacyDeptCode,
          unitId,
        ]);
      }

      if (legacyDeptCode) {
        await this.pool.query(
          'UPDATE departments SET company_code = COALESCE(?, company_code), name = ? WHERE department_code = ?',
          [companyCode, String(unit.name).trim(), legacyDeptCode],
        );
        if (companyCode) {
          await this.pool.query(
            'UPDATE employees SET company_code = ? WHERE department_code = ?',
            [companyCode, legacyDeptCode],
          );
        }
      }
    }
  }

  /**
   * Đồng bộ cả nhánh con sang bảng cũ congty / phongban khi di chuyển đơn vị cha
   */
  async syncSubtreeToLegacyTables(rootUnitId: number): Promise<void> {
    const [rootRows] = await this.pool.query<RowDataPacket[]>(
      'SELECT tree_path FROM org_units WHERE id = ? LIMIT 1',
      [rootUnitId],
    );
    if (rootRows.length === 0) return;
    const [subtree] = await this.pool.query<RowDataPacket[]>(
      'SELECT id FROM org_units WHERE tree_path LIKE ? ORDER BY tree_level ASC',
      [`${rootRows[0].tree_path}%`],
    );
    for (const row of subtree) {
      await this.syncUnitToLegacyTables(Number(row.id));
    }
  }

  /**
   * Kéo danh sách Công ty từ server HRM cũ -> upsert đồng thời vào org_units (COMPANY) và bảng congty
   */
  async syncCompaniesFromHrm(headers?: { authorization?: string; cookie?: string }) {
    const hrmBase = (
      process.env.HRM_AUTH_BASE_URL ||
      process.env.VITE_HRM_ROOT_URL ||
      'https://hrmserver.dkpharma.io.vn'
    ).replace(/\/+$/, '');
    const apiBase = (process.env.HRM_API_BASE_URL || '').replace(/\/+$/, '');

    const candidates = [
      `${hrmBase}/api/v1/companies`,
      `${hrmBase}/companies`,
      ...(apiBase ? [`${apiBase}/companies`] : []),
    ];

    const reqHeaders: Record<string, string> = { Accept: 'application/json' };
    if (headers?.authorization) reqHeaders.Authorization = headers.authorization;
    if (headers?.cookie) reqHeaders.Cookie = headers.cookie;
    if (!reqHeaders.Authorization && process.env.HRM_API_TOKEN) {
      reqHeaders.Authorization = `Bearer ${process.env.HRM_API_TOKEN}`;
    }

    let rawList: any[] | null = null;
    let lastError = 'Không thể kết nối đến máy chủ HRM cũ.';

    for (const url of [...new Set(candidates)]) {
      try {
        const res = await fetch(url, { headers: reqHeaders, signal: AbortSignal.timeout(6000) });
        if (res.status === 404) continue;
        const text = await res.text();
        let json: any = null;
        try {
          json = text ? JSON.parse(text) : null;
        } catch {
          json = null;
        }
        if (!res.ok) {
          lastError = `Server HRM trả lỗi ${res.status}: ${json?.message || 'Dịch vụ HRM hoặc MySQL HRM đang tạm ngưng.'}`;
          continue;
        }
        const list = Array.isArray(json)
          ? json
          : Array.isArray(json?.data)
            ? json.data
            : Array.isArray(json?.items)
              ? json.items
              : Array.isArray(json?.companies)
                ? json.companies
                : null;
        if (list) {
          rawList = list;
          break;
        }
      } catch (err: any) {
        lastError = err?.message || lastError;
      }
    }

    if (!rawList) {
      throw new BadRequestException(
        `Không thể kéo danh sách Công ty từ HRM cũ (${lastError}). Hãy đảm bảo server HRM đang chạy hoặc thêm công ty trực tiếp tại đây.`,
      );
    }

    let created = 0;
    let updated = 0;
    const synced: Array<{ code: string; name: string }> = [];

    // Find root holding company (CT00001 or top-level unit) so synced HRM companies become level-2 children
    const [rootRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT id FROM org_units WHERE code = 'CT00001' OR parent_id IS NULL ORDER BY (code = 'CT00001') DESC, id ASC LIMIT 1`,
    );
    const rootCompanyId: number | null = rootRows[0]?.id != null ? Number(rootRows[0].id) : null;

    for (const item of rawList) {
      const rawName = String(
        item?.name || item?.companyName || item?.TenCongTy || item?.title || '',
      ).trim();
      if (!rawName) continue;
      const rawCode = String(
        item?.code || item?.companyCode || item?.MaCongTy || `CT_${item?.id || synced.length + 1}`,
      )
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]+/g, '_')
        .slice(0, 40);

      const [existing] = await this.pool.query<RowDataPacket[]>(
        `SELECT id FROM org_units
         WHERE (code = ? OR LOWER(name) = LOWER(?)) AND unit_type = 'COMPANY'
         LIMIT 1`,
        [rawCode, rawName],
      );

      if (existing.length > 0) {
        const id = Number(existing[0].id);
        await this.pool.query('UPDATE org_units SET name = ?, is_active = 1 WHERE id = ?', [
          rawName,
          id,
        ]);
        await this.syncUnitToLegacyTables(id);
        updated++;
      } else {
        const createdUnit = await this.createOrgUnit({
          code: rawCode,
          name: rawName,
          unitType: 'COMPANY',
          parentId: rootCompanyId,
          autoCreateDefaultPositions: false,
        });
        await this.syncUnitToLegacyTables(createdUnit.id);
        created++;
      }
      synced.push({ code: rawCode, name: rawName });
    }

    return {
      ok: true,
      total: synced.length,
      created,
      updated,
      companies: synced,
    };
  }

  /**
   * Tính toán phạm vi phân quyền tự động từ Cơ cấu Tổ chức VIP (bao gồm cả vị trí Chính thức & Kiêm nhiệm).
   * - Cấp bậc >= 70 (VP/CEO): gợi ý role 'director' (xem toàn nhánh/toàn công ty)
   * - Cấp bậc >= 20 (Tổ trưởng/Phó phòng/Trưởng phòng/Phó GĐ/GĐ Nhà máy) hoặc đứng đầu/cấp phó đơn vị: gợi ý role 'manager'
   * - Gom toàn bộ tên đơn vị trong cây con (tree_path LIKE) của mọi vị trí quản lý -> allowedDepartments
   */
  async getUserOrgAuthorizationScope(employeeCodeOrUserId: string | number): Promise<{
    derivedRole: 'employee' | 'manager' | 'director' | null;
    highestRankOrder: number | null;
    allowedDepartments: string[];
    companyDepartments: string[];
    managedOrgUnitIds: number[];
    managedCompanyCodes: string[];
    activePositions: Array<{
      positionId: number;
      positionCode: string;
      positionTitle: string;
      orgUnitId: number;
      orgUnitName: string;
      unitType: OrgUnitType;
      rankOrder: number;
      assignmentType: AssignmentType;
      isUnitHead: boolean;
      isUnitDeputy: boolean;
    }>;
  }> {
    const raw = String(employeeCodeOrUserId || '').trim();
    if (!raw) {
      return {
        derivedRole: null,
        highestRankOrder: null,
        allowedDepartments: [],
        companyDepartments: [],
        managedOrgUnitIds: [],
        managedCompanyCodes: [],
        activePositions: [],
      };
    }

    const isNumeric = /^\d+$/.test(raw);
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT ea.assignment_type,
              p.id AS position_id, p.code AS position_code, p.title AS position_title,
              p.is_unit_head, p.is_unit_deputy,
              jl.rank_order,
              u.id AS org_unit_id, u.code AS org_unit_code, u.name AS org_unit_name,
              u.unit_type, u.tree_path, u.legacy_company_code
       FROM employee_assignments ea
       INNER JOIN org_positions p ON p.id = ea.position_id AND p.is_active = 1
       INNER JOIN org_job_levels jl ON jl.id = p.job_level_id
       INNER JOIN org_units u ON u.id = ea.org_unit_id AND u.is_active = 1
       WHERE ea.is_active = 1
         AND (ea.effective_to IS NULL OR ea.effective_to >= CURDATE())
         AND (${isNumeric ? 'ea.user_id = ? OR ea.employee_code = ?' : 'ea.employee_code = ?'})
       ORDER BY jl.rank_order DESC, FIELD(ea.assignment_type, 'PRIMARY', 'ACTING', 'CONCURRENT', 'SECONDMENT')`,
      isNumeric ? [Number(raw), raw] : [raw],
    );

    if (rows.length === 0) {
      return {
        derivedRole: null,
        highestRankOrder: null,
        allowedDepartments: [],
        companyDepartments: [],
        managedOrgUnitIds: [],
        managedCompanyCodes: [],
        activePositions: [],
      };
    }

    const activePositions = rows.map((r) => ({
      positionId: Number(r.position_id),
      positionCode: String(r.position_code),
      positionTitle: String(r.position_title),
      orgUnitId: Number(r.org_unit_id),
      orgUnitName: String(r.org_unit_name),
      unitType: r.unit_type as OrgUnitType,
      rankOrder: Number(r.rank_order),
      assignmentType: r.assignment_type as AssignmentType,
      isUnitHead: Boolean(r.is_unit_head),
      isUnitDeputy: Boolean(r.is_unit_deputy),
    }));

    const highestRankOrder = Math.max(...activePositions.map((p) => p.rankOrder));
    const hasManagementSeat = activePositions.some(
      (p) => p.rankOrder >= 20 || p.isUnitHead || p.isUnitDeputy,
    );

    const derivedRole: 'employee' | 'manager' | 'director' =
      highestRankOrder >= 70 ? 'director' : hasManagementSeat ? 'manager' : 'employee';

    const managedUnitIds = new Set<number>();
    const allowedDeptNames = new Set<string>();
    const managedCompanyCodes = new Set<string>();

    // Collect all subtree units for every management position (PRIMARY + CONCURRENT)
    const managementRows = rows.filter(
      (r) => Number(r.rank_order) >= 20 || Boolean(r.is_unit_head) || Boolean(r.is_unit_deputy),
    );

    for (const r of managementRows) {
      const treePath = String(r.tree_path || `/${r.org_unit_id}/`);
      const [subRows] = await this.pool.query<RowDataPacket[]>(
        `SELECT id, code, name, unit_type, legacy_company_code
         FROM org_units
         WHERE is_active = 1 AND tree_path LIKE ?`,
        [`${treePath}%`],
      );
      for (const s of subRows) {
        managedUnitIds.add(Number(s.id));
        if (s.unit_type === 'COMPANY') {
          managedCompanyCodes.add(String(s.code));
        } else if (s.unit_type !== 'GROUP') {
          allowedDeptNames.add(String(s.name).trim());
        }
      }

      // Also include enclosing COMPANY code of the managed unit
      const ancestorIds = treePath
        .split('/')
        .filter(Boolean)
        .map(Number)
        .filter((n) => !Number.isNaN(n));
      if (ancestorIds.length > 0) {
        const [compRows] = await this.pool.query<RowDataPacket[]>(
          `SELECT code FROM org_units WHERE id IN (?) AND unit_type = 'COMPANY' AND is_active = 1`,
          [ancestorIds],
        );
        for (const c of compRows) managedCompanyCodes.add(String(c.code));
      }
    }

    // Also collect all departments inside the user's enclosing COMPANY(s) for DataScope = 'company'
    const companyDeptNames = new Set<string>();
    const primaryTreePath = String(rows[0].tree_path || `/${rows[0].org_unit_id}/`);
    const primaryAncestors = primaryTreePath
      .split('/')
      .filter(Boolean)
      .map(Number)
      .filter((n) => !Number.isNaN(n));
    if (primaryAncestors.length > 0) {
      const [nearestComp] = await this.pool.query<RowDataPacket[]>(
        `SELECT id, code, tree_path FROM org_units
         WHERE id IN (?) AND unit_type = 'COMPANY' AND is_active = 1
         ORDER BY tree_level DESC LIMIT 1`,
        [primaryAncestors],
      );
      if (nearestComp[0]) {
        managedCompanyCodes.add(String(nearestComp[0].code));
        const [compUnits] = await this.pool.query<RowDataPacket[]>(
          `SELECT name, unit_type FROM org_units
           WHERE is_active = 1 AND tree_path LIKE ? AND unit_type NOT IN ('GROUP','COMPANY')`,
          [`${nearestComp[0].tree_path}%`],
        );
        for (const cu of compUnits) {
          companyDeptNames.add(String(cu.name).trim());
        }
      }
    }

    return {
      derivedRole,
      highestRankOrder,
      allowedDepartments: Array.from(allowedDeptNames),
      companyDepartments: Array.from(companyDeptNames),
      managedOrgUnitIds: Array.from(managedUnitIds),
      managedCompanyCodes: Array.from(managedCompanyCodes),
      activePositions,
    };
  }

  async deleteOrgUnit(id: number) {
    const [childRows] = await this.pool.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS c FROM org_units WHERE parent_id = ? AND is_active = 1',
      [id],
    );
    if (Number(childRows[0]?.c || 0) > 0) {
      throw new BadRequestException('Vui lòng di chuyển hoặc vô hiệu hóa các đơn vị con trước khi xóa.');
    }
    const [assignRows] = await this.pool.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS c FROM employee_assignments WHERE org_unit_id = ? AND is_active = 1',
      [id],
    );
    if (Number(assignRows[0]?.c || 0) > 0) {
      throw new BadRequestException('Đơn vị vẫn còn nhân sự đang phân công. Hãy điều chuyển nhân sự trước.');
    }
    await this.pool.query('UPDATE org_units SET is_active = 0 WHERE id = ?', [id]);
    return { ok: true, id };
  }

  // =========================================================================
  // 3. POSITIONS (POSITION TREE)
  // =========================================================================

  async listPositions(filters?: {
    orgUnitId?: number;
    includeSubtree?: boolean;
    includeInactive?: boolean;
  }): Promise<OrgPositionRecord[]> {
    const conds: string[] = [];
    const params: any[] = [];

    if (!filters?.includeInactive) {
      conds.push('p.is_active = 1');
    }

    if (filters?.orgUnitId != null) {
      if (filters.includeSubtree) {
        const [uRows] = await this.pool.query<RowDataPacket[]>(
          'SELECT tree_path FROM org_units WHERE id = ?',
          [Number(filters.orgUnitId)],
        );
        if (uRows.length > 0) {
          conds.push('u.tree_path LIKE ?');
          params.push(`${uRows[0].tree_path}%`);
        } else {
          conds.push('p.org_unit_id = ?');
          params.push(Number(filters.orgUnitId));
        }
      } else {
        conds.push('p.org_unit_id = ?');
        params.push(Number(filters.orgUnitId));
      }
    }

    const whereSql = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT p.*,
              u.code AS org_unit_code,
              u.name AS org_unit_name,
              u.unit_type AS org_unit_type,
              jl.code AS job_level_code,
              jl.name AS job_level_name,
              jl.rank_order AS rank_order,
              jp.code AS job_profile_code,
              jp.title AS job_profile_title,
              COALESCE(p.salary_grade_id, jp.salary_grade_id) AS eff_salary_grade_id,
              sg.grade_number AS grade_number,
              sg.code AS grade_code,
              sg.name AS grade_name,
              rp.code AS reports_to_code,
              rp.title AS reports_to_title
       FROM org_positions p
       INNER JOIN org_units u ON u.id = p.org_unit_id
       INNER JOIN org_job_levels jl ON jl.id = p.job_level_id
       LEFT JOIN hr_job_profiles jp ON jp.id = p.job_profile_id
       LEFT JOIN att_salary_grades sg ON sg.id = COALESCE(p.salary_grade_id, jp.salary_grade_id)
       LEFT JOIN org_positions rp ON rp.id = p.reports_to_position_id
       ${whereSql}
       ORDER BY jl.rank_order DESC, u.sort_order ASC, p.title ASC`,
      params,
    );

    const posIds = rows.map((r) => Number(r.id));
    const assigneesByPos = new Map<number, OrgAssigneeSummary[]>();
    const p2CountByCode = new Map<string, number>();

    if (posIds.length > 0) {
      const posCodes = rows.map((r) => String(r.code));
      const [p2Rows] = await this.pool.query<RowDataPacket[]>(
        `SELECT positionCode, COUNT(*) AS cnt
         FROM att_position_competencies
         WHERE positionCode IN (?)
         GROUP BY positionCode`,
        [posCodes],
      );
      for (const r of p2Rows) {
        p2CountByCode.set(String(r.positionCode), Number(r.cnt || 0));
      }
      const [assignRows] = await this.pool.query<RowDataPacket[]>(
        `SELECT ea.id, ea.employee_code, ea.user_id, ea.position_id,
                ea.assignment_type, ea.decision_number, ea.effective_from, ea.effective_to,
                COALESCE(nv.full_name, ea.employee_code) AS employee_name,
                nv.Email AS email,
                nv.avatar AS avatar
         FROM employee_assignments ea
         LEFT JOIN employees nv ON nv.id = ea.user_id OR nv.employee_code = ea.employee_code
         WHERE ea.position_id IN (?)
           AND ea.is_active = 1
           AND (ea.effective_to IS NULL OR ea.effective_to >= CURDATE())`,
        [posIds],
      );
      for (const r of assignRows) {
        const pid = Number(r.position_id);
        if (!assigneesByPos.has(pid)) assigneesByPos.set(pid, []);
        const list = assigneesByPos.get(pid)!;
        if (!list.some((x) => x.assignmentId === Number(r.id))) {
          list.push({
            assignmentId: Number(r.id),
            employeeCode: String(r.employee_code),
            userId: r.user_id != null ? Number(r.user_id) : null,
            employeeName: String(r.employee_name || r.employee_code),
            email: r.email ? String(r.email) : null,
            avatar: r.avatar ? String(r.avatar) : null,
            assignmentType: r.assignment_type as AssignmentType,
            decisionNumber: r.decision_number ? String(r.decision_number) : null,
            effectiveFrom: toIsoDate(r.effective_from) || '',
            effectiveTo: toIsoDate(r.effective_to),
          });
        }
      }
    }

    return rows.map((r) => {
      const id = Number(r.id);
      return {
        id,
        code: String(r.code),
        title: String(r.title),
        orgUnitId: Number(r.org_unit_id),
        orgUnitCode: String(r.org_unit_code),
        orgUnitName: String(r.org_unit_name),
        orgUnitType: r.org_unit_type as OrgUnitType,
        jobLevelId: Number(r.job_level_id),
        jobLevelCode: String(r.job_level_code),
        jobLevelName: String(r.job_level_name),
        rankOrder: Number(r.rank_order),
        jobProfileId: r.job_profile_id != null ? Number(r.job_profile_id) : null,
        jobProfileCode: r.job_profile_code ? String(r.job_profile_code) : null,
        jobProfileTitle: r.job_profile_title ? String(r.job_profile_title) : null,
        salaryGradeId: r.eff_salary_grade_id != null ? Number(r.eff_salary_grade_id) : null,
        gradeNumber: r.grade_number != null ? Number(r.grade_number) : null,
        gradeCode: r.grade_code ? String(r.grade_code) : null,
        gradeName: r.grade_name ? String(r.grade_name) : null,
        reportsToPositionId: r.reports_to_position_id != null ? Number(r.reports_to_position_id) : null,
        reportsToPositionCode: r.reports_to_code ? String(r.reports_to_code) : null,
        reportsToPositionTitle: r.reports_to_title ? String(r.reports_to_title) : null,
        dottedReportsToPositionId:
          r.dotted_reports_to_position_id != null ? Number(r.dotted_reports_to_position_id) : null,
        headcountLimit: Number(r.headcount_limit || 1),
        financialApprovalLimit:
          r.financial_approval_limit != null ? Number(r.financial_approval_limit) : null,
        roleTags: parseJsonArray<string>(r.role_tags),
        isUnitHead: Boolean(r.is_unit_head),
        isUnitDeputy: Boolean(r.is_unit_deputy),
        description: r.description ? String(r.description) : null,
        isActive: Boolean(r.is_active),
        p2CompetencyCount: p2CountByCode.get(String(r.code)) || 0,
        assignees: assigneesByPos.get(id) || [],
      };
    });
  }

  private async assertNoPositionCycle(positionId: number, candidateParentId: number | null) {
    if (candidateParentId == null) return;
    if (candidateParentId === positionId) {
      throw new BadRequestException('Vị trí không thể báo cáo trực tiếp cho chính nó.');
    }
    const visited = new Set<number>([positionId]);
    let cursor: number | null = candidateParentId;
    let hops = 0;
    while (cursor != null && hops < 30) {
      if (visited.has(cursor)) {
        throw new BadRequestException('Phát hiện vòng lặp trong tuyến báo cáo vị trí (reports_to_position_id).');
      }
      visited.add(cursor);
      const [rows] = await this.pool.query<RowDataPacket[]>(
        'SELECT reports_to_position_id FROM org_positions WHERE id = ?',
        [cursor],
      );
      cursor = rows[0]?.reports_to_position_id != null ? Number(rows[0].reports_to_position_id) : null;
      hops++;
    }
  }

  async createPosition(dto: {
    code: string;
    title: string;
    orgUnitId: number;
    jobLevelId: number;
    jobProfileId?: number | null;
    salaryGradeId?: number | null;
    reportsToPositionId?: number | null;
    dottedReportsToPositionId?: number | null;
    headcountLimit?: number;
    financialApprovalLimit?: number | null;
    roleTags?: string[];
    isUnitHead?: boolean;
    isUnitDeputy?: boolean;
    description?: string | null;
  }) {
    const code = String(dto.code || '').trim().toUpperCase();
    const title = String(dto.title || '').trim();
    if (!code || !title) {
      throw new BadRequestException('Mã vị trí (code) và tên chức danh (title) là bắt buộc.');
    }

    const [ins] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO org_positions
         (code, title, org_unit_id, job_level_id, job_profile_id, salary_grade_id, reports_to_position_id, dotted_reports_to_position_id,
          headcount_limit, financial_approval_limit, role_tags, is_unit_head, is_unit_deputy, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        code,
        title,
        Number(dto.orgUnitId),
        Number(dto.jobLevelId),
        dto.jobProfileId != null ? Number(dto.jobProfileId) : null,
        dto.salaryGradeId != null ? Number(dto.salaryGradeId) : null,
        dto.reportsToPositionId != null ? Number(dto.reportsToPositionId) : null,
        dto.dottedReportsToPositionId != null ? Number(dto.dottedReportsToPositionId) : null,
        Number(dto.headcountLimit || 1),
        dto.financialApprovalLimit != null ? Number(dto.financialApprovalLimit) : null,
        dto.roleTags && dto.roleTags.length > 0 ? JSON.stringify(dto.roleTags) : null,
        dto.isUnitHead ? 1 : 0,
        dto.isUnitDeputy ? 1 : 0,
        dto.description?.trim() || null,
      ],
    );

    const posId = ins.insertId;
    if (dto.isUnitHead) {
      await this.pool.query('UPDATE org_units SET head_position_id = ? WHERE id = ?', [
        posId,
        Number(dto.orgUnitId),
      ]);
    }
    if (dto.isUnitDeputy) {
      await this.pool.query('UPDATE org_units SET deputy_position_id = ? WHERE id = ?', [
        posId,
        Number(dto.orgUnitId),
      ]);
    }

    return { id: posId, code, title };
  }

  async updatePosition(
    id: number,
    dto: {
      title?: string;
      orgUnitId?: number;
      jobLevelId?: number;
      jobProfileId?: number | null;
      salaryGradeId?: number | null;
      reportsToPositionId?: number | null;
      dottedReportsToPositionId?: number | null;
      headcountLimit?: number;
      financialApprovalLimit?: number | null;
      roleTags?: string[] | null;
      isUnitHead?: boolean;
      isUnitDeputy?: boolean;
      description?: string | null;
      isActive?: boolean;
    },
  ) {
    const [existing] = await this.pool.query<RowDataPacket[]>(
      'SELECT * FROM org_positions WHERE id = ?',
      [id],
    );
    if (existing.length === 0) {
      throw new NotFoundException(`Không tìm thấy vị trí #${id}.`);
    }

    if (dto.reportsToPositionId !== undefined) {
      await this.assertNoPositionCycle(
        id,
        dto.reportsToPositionId != null ? Number(dto.reportsToPositionId) : null,
      );
    }

    const updates: string[] = [];
    const params: any[] = [];
    const targetUnitId = dto.orgUnitId != null ? Number(dto.orgUnitId) : Number(existing[0].org_unit_id);

    if (dto.title !== undefined) {
      updates.push('title = ?');
      params.push(String(dto.title).trim());
    }
    if (dto.orgUnitId !== undefined) {
      updates.push('org_unit_id = ?');
      params.push(targetUnitId);
    }
    if (dto.jobLevelId !== undefined) {
      updates.push('job_level_id = ?');
      params.push(Number(dto.jobLevelId));
    }
    if (dto.jobProfileId !== undefined) {
      updates.push('job_profile_id = ?');
      params.push(dto.jobProfileId != null ? Number(dto.jobProfileId) : null);
    }
    if (dto.salaryGradeId !== undefined) {
      updates.push('salary_grade_id = ?');
      params.push(dto.salaryGradeId != null ? Number(dto.salaryGradeId) : null);
    }
    if (dto.reportsToPositionId !== undefined) {
      updates.push('reports_to_position_id = ?');
      params.push(dto.reportsToPositionId != null ? Number(dto.reportsToPositionId) : null);
    }
    if (dto.dottedReportsToPositionId !== undefined) {
      updates.push('dotted_reports_to_position_id = ?');
      params.push(dto.dottedReportsToPositionId != null ? Number(dto.dottedReportsToPositionId) : null);
    }
    if (dto.headcountLimit !== undefined) {
      updates.push('headcount_limit = ?');
      params.push(Number(dto.headcountLimit));
    }
    if (dto.financialApprovalLimit !== undefined) {
      updates.push('financial_approval_limit = ?');
      params.push(dto.financialApprovalLimit != null ? Number(dto.financialApprovalLimit) : null);
    }
    if (dto.roleTags !== undefined) {
      updates.push('role_tags = ?');
      params.push(dto.roleTags && dto.roleTags.length > 0 ? JSON.stringify(dto.roleTags) : null);
    }
    if (dto.isUnitHead !== undefined) {
      updates.push('is_unit_head = ?');
      params.push(dto.isUnitHead ? 1 : 0);
    }
    if (dto.isUnitDeputy !== undefined) {
      updates.push('is_unit_deputy = ?');
      params.push(dto.isUnitDeputy ? 1 : 0);
    }
    if (dto.description !== undefined) {
      updates.push('description = ?');
      params.push(dto.description ? String(dto.description).trim() : null);
    }
    if (dto.isActive !== undefined) {
      updates.push('is_active = ?');
      params.push(dto.isActive ? 1 : 0);
    }

    if (updates.length > 0) {
      params.push(id);
      await this.pool.query(`UPDATE org_positions SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    if (dto.isUnitHead) {
      await this.pool.query('UPDATE org_units SET head_position_id = ? WHERE id = ?', [id, targetUnitId]);
    }
    if (dto.isUnitDeputy) {
      await this.pool.query('UPDATE org_units SET deputy_position_id = ? WHERE id = ?', [id, targetUnitId]);
    }

    return { ok: true, id };
  }

  async deletePosition(id: number) {
    const [assignRows] = await this.pool.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS c FROM employee_assignments WHERE position_id = ? AND is_active = 1',
      [id],
    );
    if (Number(assignRows[0]?.c || 0) > 0) {
      throw new BadRequestException('Vị trí vẫn còn nhân sự đang đảm nhiệm. Hãy kết thúc phân công trước.');
    }
    await this.pool.query('UPDATE org_positions SET is_active = 0 WHERE id = ?', [id]);
    await this.pool.query('UPDATE org_units SET head_position_id = NULL WHERE head_position_id = ?', [id]);
    await this.pool.query('UPDATE org_units SET deputy_position_id = NULL WHERE deputy_position_id = ?', [id]);
    return { ok: true, id };
  }

  /**
   * Lấy Khung Năng lực P2 đang gán cho 1 vị trí (đồng bộ trực tiếp với att_position_competencies)
   */
  async getPositionP2Framework(positionId: number) {
    const [posRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT p.id, p.code, p.title, p.job_profile_id, u.name AS org_unit_name
       FROM org_positions p
       INNER JOIN org_units u ON u.id = p.org_unit_id
       WHERE p.id = ? LIMIT 1`,
      [positionId],
    );
    if (posRows.length === 0) {
      throw new NotFoundException(`Không tìm thấy vị trí #${positionId}.`);
    }
    const pos = posRows[0];

    let [items] = await this.pool.query<RowDataPacket[]>(
      `SELECT pc.competencyCode, pc.weight, pc.targetLevel, pc.sortOrder,
              d.groupCode, d.name AS competencyName
       FROM att_position_competencies pc
       LEFT JOIN att_competency_dictionary d ON d.code = pc.competencyCode
       WHERE pc.positionCode = ?
       ORDER BY pc.sortOrder ASC, pc.id ASC`,
      [String(pos.code)],
    );

    let inheritedFromProfile = false;
    if (items.length === 0 && pos.job_profile_id != null) {
      const [jpItems] = await this.pool.query<RowDataPacket[]>(
        `SELECT jpc.competency_code AS competencyCode, jpc.weight, jpc.target_level AS targetLevel,
                jpc.sort_order AS sortOrder, d.groupCode, d.name AS competencyName
         FROM hr_job_profile_competencies jpc
         LEFT JOIN att_competency_dictionary d ON d.code = jpc.competency_code
         WHERE jpc.job_profile_id = ?
         ORDER BY jpc.sort_order ASC, jpc.id ASC`,
        [Number(pos.job_profile_id)],
      );
      if (jpItems.length > 0) {
        items = jpItems;
        inheritedFromProfile = true;
      }
    }

    const [dictRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT id, code, groupCode, name, definition, levelsJson
       FROM att_competency_dictionary
       WHERE status = 1
       ORDER BY groupCode ASC, code ASC`,
    );

    return {
      position: {
        id: Number(pos.id),
        code: String(pos.code),
        title: String(pos.title),
        orgUnitName: String(pos.org_unit_name),
      },
      inheritedFromProfile,
      items: items.map((r) => ({
        competencyCode: String(r.competencyCode),
        competencyName: String(r.competencyName || r.competencyCode),
        groupCode: String(r.groupCode || ''),
        weight: Number(r.weight || 10),
        targetLevel: Number(r.targetLevel || 3),
        sortOrder: Number(r.sortOrder || 0),
      })),
      dictionary: dictRows.map((r) => {
        let levels: any[] = [];
        try {
          levels = typeof r.levelsJson === 'string' ? JSON.parse(r.levelsJson) : r.levelsJson || [];
        } catch {
          levels = [];
        }
        return {
          id: Number(r.id),
          code: String(r.code),
          groupCode: String(r.groupCode || ''),
          name: String(r.name),
          definition: r.definition ? String(r.definition) : '',
          levels,
        };
      }),
    };
  }

  /**
   * Lưu Khung Năng lực P2 cho 1 vị trí -> tự động đồng bộ cho Phỏng vấn trực tiếp & Đánh giá BM01_P2
   */
  async savePositionP2Framework(
    positionId: number,
    items: Array<{ competencyCode: string; weight: number; targetLevel: number }>,
  ) {
    const [posRows] = await this.pool.query<RowDataPacket[]>(
      'SELECT id, code, title FROM org_positions WHERE id = ? LIMIT 1',
      [positionId],
    );
    if (posRows.length === 0) {
      throw new NotFoundException(`Không tìm thấy vị trí #${positionId}.`);
    }
    const posCode = String(posRows[0].code);
    const posTitle = String(posRows[0].title);

    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query('DELETE FROM att_position_competencies WHERE positionCode = ?', [posCode]);

      const validItems = (Array.isArray(items) ? items : []).filter((it) => it?.competencyCode?.trim());
      for (let i = 0; i < validItems.length; i++) {
        const it = validItems[i];
        await conn.query(
          `INSERT INTO att_position_competencies
             (positionCode, positionName, competencyCode, weight, targetLevel, sortOrder)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            posCode,
            posTitle,
            String(it.competencyCode).trim(),
            Math.max(1, Number(it.weight || 10)),
            Math.max(1, Math.min(5, Number(it.targetLevel || 3))),
            i + 1,
          ],
        );
      }

      await conn.commit();
      return { ok: true, positionCode: posCode, count: validItems.length };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  // =========================================================================
  // 3A. SALARY GRADES (BẢNG NGẠCH LƯƠNG 1..N: MIN/MAX + NGÀY CÔNG + HIỆU QUẢ)
  // =========================================================================

  async listSalaryGrades(): Promise<SalaryGradeRecord[]> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT sg.*,
              (SELECT COUNT(*) FROM hr_job_profiles jp WHERE jp.salary_grade_id = sg.id AND jp.is_active = 1) AS profile_count
       FROM att_salary_grades sg
       WHERE sg.is_active = 1
       ORDER BY COALESCE(sg.grade_number, 9999) ASC, sg.code ASC, sg.id ASC`,
    );
    return rows.map((r) => ({
      id: Number(r.id),
      gradeNumber: r.grade_number != null ? Number(r.grade_number) : null,
      code: String(r.code),
      name: String(r.name),
      salaryP1: r.salaryP1 != null ? Number(r.salaryP1) : null,
      salaryMin: r.salary_min != null ? Number(r.salary_min) : null,
      salaryMax: r.salary_max != null ? Number(r.salary_max) : null,
      workdaySalary: r.workday_salary != null ? Number(r.workday_salary) : null,
      performanceSalary: r.performance_salary != null ? Number(r.performance_salary) : null,
      description: r.description ? String(r.description) : null,
      isActive: Boolean(r.is_active ?? 1),
      profileCount: Number(r.profile_count || 0),
    }));
  }

  async initSalaryGradeRange(from = 1, to = 50, prefix = 'N') {
    const start = Math.max(1, Math.min(200, Math.floor(Number(from) || 1)));
    const end = Math.max(start, Math.min(200, Math.floor(Number(to) || 50)));
    const cleanPrefix = String(prefix || 'N').trim().toUpperCase() || 'N';

    const [existing] = await this.pool.query<RowDataPacket[]>(
      'SELECT code, grade_number FROM att_salary_grades',
    );
    const existingCodes = new Set(existing.map((r) => String(r.code).toUpperCase()));
    const existingNums = new Set(
      existing.filter((r) => r.grade_number != null).map((r) => Number(r.grade_number)),
    );

    let created = 0;
    for (let n = start; n <= end; n++) {
      const code = `${cleanPrefix}${String(n).padStart(2, '0')}`;
      if (existingCodes.has(code) || existingNums.has(n)) continue;
      await this.pool.query(
        `INSERT INTO att_salary_grades
           (grade_number, code, name, salaryP1, salary_min, salary_max, workday_salary, performance_salary, is_active)
         VALUES (?, ?, ?, NULL, NULL, NULL, NULL, NULL, 1)`,
        [n, code, `Ngạch ${n}`],
      );
      created++;
    }
    return { ok: true, created, from: start, to: end };
  }

  async saveSalaryGrade(
    id: number | null,
    dto: {
      gradeNumber?: number | null;
      code?: string;
      name: string;
      salaryP1?: number | null;
      salaryMin?: number | null;
      salaryMax?: number | null;
      workdaySalary?: number | null;
      performanceSalary?: number | null;
      description?: string | null;
    },
  ) {
    const name = String(dto.name || '').trim();
    if (!name) throw new BadRequestException('Tên ngạch là bắt buộc.');

    const workday = dto.workdaySalary != null ? Number(dto.workdaySalary) : null;
    const perf = dto.performanceSalary != null ? Number(dto.performanceSalary) : null;
    const computedTotal =
      dto.salaryP1 != null
        ? Number(dto.salaryP1)
        : workday != null || perf != null
          ? (workday || 0) + (perf || 0)
          : null;

    if (id == null) {
      const num = dto.gradeNumber != null ? Number(dto.gradeNumber) : null;
      const code = String(dto.code || (num != null ? `N${String(num).padStart(2, '0')}` : ''))
        .trim()
        .toUpperCase();
      if (!code) throw new BadRequestException('Mã ngạch (VD: N12) là bắt buộc.');
      const [ins] = await this.pool.query<ResultSetHeader>(
        `INSERT INTO att_salary_grades
           (grade_number, code, name, salaryP1, salary_min, salary_max, workday_salary, performance_salary, description, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          num,
          code,
          name,
          computedTotal,
          dto.salaryMin != null ? Number(dto.salaryMin) : null,
          dto.salaryMax != null ? Number(dto.salaryMax) : null,
          workday,
          perf,
          dto.description?.trim() || null,
        ],
      );
      return { ok: true, id: ins.insertId };
    }

    await this.pool.query(
      `UPDATE att_salary_grades
       SET grade_number = ?,
           name = ?,
           salaryP1 = ?,
           salary_min = ?,
           salary_max = ?,
           workday_salary = ?,
           performance_salary = ?,
           description = ?
       WHERE id = ?`,
      [
        dto.gradeNumber != null ? Number(dto.gradeNumber) : null,
        name,
        computedTotal,
        dto.salaryMin != null ? Number(dto.salaryMin) : null,
        dto.salaryMax != null ? Number(dto.salaryMax) : null,
        workday,
        perf,
        dto.description?.trim() || null,
        id,
      ],
    );
    return { ok: true, id };
  }

  async deleteSalaryGrade(id: number) {
    await this.pool.query('UPDATE att_salary_grades SET is_active = 0 WHERE id = ?', [id]);
    await this.pool.query('UPDATE hr_job_profiles SET salary_grade_id = NULL WHERE salary_grade_id = ?', [id]);
    await this.pool.query('UPDATE org_positions SET salary_grade_id = NULL WHERE salary_grade_id = ?', [id]);
    return { ok: true, id };
  }

  // =========================================================================
  // 3B. JOB PROFILES (THƯ VIỆN CHỨC DANH GẮN BỘ PHẬN + NGẠCH + JD & KHUNG P2)
  // =========================================================================

  async listJobProfiles(filters?: { orgUnitId?: number; salaryGradeId?: number }): Promise<JobProfileRecord[]> {
    const conds: string[] = ['jp.is_active = 1'];
    const params: any[] = [];
    if (filters?.orgUnitId != null) {
      conds.push('jp.org_unit_id = ?');
      params.push(Number(filters.orgUnitId));
    }
    if (filters?.salaryGradeId != null) {
      conds.push('jp.salary_grade_id = ?');
      params.push(Number(filters.salaryGradeId));
    }

    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT jp.*,
              u.code AS org_unit_code,
              u.name AS org_unit_name,
              jl.code AS job_level_code,
              jl.name AS job_level_name,
              jl.career_track,
              jl.rank_order,
              sg.grade_number AS sg_grade_number,
              sg.code AS sg_grade_code,
              sg.name AS sg_grade_name,
              sg.salary_min AS sg_salary_min,
              sg.salary_max AS sg_salary_max,
              sg.workday_salary AS sg_workday_salary,
              sg.performance_salary AS sg_performance_salary,
              sg.salaryP1 AS sg_salary_p1,
              np.code AS next_profile_code,
              np.title AS next_profile_title,
              (SELECT COUNT(*) FROM org_positions op WHERE op.job_profile_id = jp.id AND op.is_active = 1) AS position_count
       FROM hr_job_profiles jp
       INNER JOIN org_job_levels jl ON jl.id = jp.job_level_id
       LEFT JOIN org_units u ON u.id = jp.org_unit_id
       LEFT JOIN att_salary_grades sg ON sg.id = jp.salary_grade_id
       LEFT JOIN hr_job_profiles np ON np.id = jp.next_profile_id
       WHERE ${conds.join(' AND ')}
       ORDER BY COALESCE(u.name, 'ZZZ') ASC, COALESCE(sg.grade_number, 9999) ASC, jl.rank_order ASC, jp.title ASC`,
      params,
    );

    const ids = rows.map((r) => Number(r.id));
    const compMap = new Map<number, JobProfileCompetency[]>();
    if (ids.length > 0) {
      const [cRows] = await this.pool.query<RowDataPacket[]>(
        `SELECT jpc.job_profile_id, jpc.competency_code, jpc.weight, jpc.target_level, jpc.sort_order,
                d.name AS competency_name, d.groupCode AS group_code
         FROM hr_job_profile_competencies jpc
         LEFT JOIN att_competency_dictionary d ON d.code = jpc.competency_code
         WHERE jpc.job_profile_id IN (?)
         ORDER BY jpc.sort_order ASC, jpc.id ASC`,
        [ids],
      );
      for (const c of cRows) {
        const pid = Number(c.job_profile_id);
        if (!compMap.has(pid)) compMap.set(pid, []);
        compMap.get(pid)!.push({
          competencyCode: String(c.competency_code),
          competencyName: String(c.competency_name || c.competency_code),
          groupCode: String(c.group_code || ''),
          weight: Number(c.weight || 20),
          targetLevel: Number(c.target_level || 3),
          sortOrder: Number(c.sort_order || 0),
        });
      }
    }

    return rows.map((r) => ({
      id: Number(r.id),
      code: String(r.code),
      title: String(r.title),
      jobFamily: String(r.job_family || 'Chung'),
      orgUnitId: r.org_unit_id != null ? Number(r.org_unit_id) : null,
      orgUnitCode: r.org_unit_code ? String(r.org_unit_code) : null,
      orgUnitName: r.org_unit_name ? String(r.org_unit_name) : null,
      jobLevelId: Number(r.job_level_id),
      jobLevelCode: String(r.job_level_code),
      jobLevelName: String(r.job_level_name),
      salaryGradeId: r.salary_grade_id != null ? Number(r.salary_grade_id) : null,
      gradeNumber: r.sg_grade_number != null ? Number(r.sg_grade_number) : null,
      gradeCode: r.sg_grade_code ? String(r.sg_grade_code) : null,
      gradeName: r.sg_grade_name ? String(r.sg_grade_name) : null,
      gradeSalaryMin: r.sg_salary_min != null ? Number(r.sg_salary_min) : null,
      gradeSalaryMax: r.sg_salary_max != null ? Number(r.sg_salary_max) : null,
      gradeWorkdaySalary: r.sg_workday_salary != null ? Number(r.sg_workday_salary) : null,
      gradePerformanceSalary: r.sg_performance_salary != null ? Number(r.sg_performance_salary) : null,
      gradeSalaryP1: r.sg_salary_p1 != null ? Number(r.sg_salary_p1) : null,
      careerTrack: (r.career_track === 'MANAGEMENT' ? 'MANAGEMENT' : 'IC') as CareerTrack,
      rankOrder: Number(r.rank_order),
      nextProfileId: r.next_profile_id != null ? Number(r.next_profile_id) : null,
      nextProfileCode: r.next_profile_code ? String(r.next_profile_code) : null,
      nextProfileTitle: r.next_profile_title ? String(r.next_profile_title) : null,
      salaryP1Default: r.salary_p1_default != null ? Number(r.salary_p1_default) : null,
      summary: r.summary ? String(r.summary) : null,
      responsibilities: r.responsibilities ? String(r.responsibilities) : null,
      requirements: r.requirements ? String(r.requirements) : null,
      kpis: r.kpis ? String(r.kpis) : null,
      promotionRequirements: r.promotion_requirements ? String(r.promotion_requirements) : null,
      isActive: Boolean(r.is_active),
      positionCount: Number(r.position_count || 0),
      competencies: compMap.get(Number(r.id)) || [],
    }));
  }

  async saveJobProfile(
    id: number | null,
    dto: {
      code?: string;
      title: string;
      jobFamily?: string;
      orgUnitId?: number | null;
      jobLevelId: number;
      salaryGradeId?: number | null;
      nextProfileId?: number | null;
      salaryP1Default?: number | null;
      summary?: string | null;
      responsibilities?: string | null;
      requirements?: string | null;
      kpis?: string | null;
      promotionRequirements?: string | null;
      competencies?: Array<{ competencyCode: string; weight: number; targetLevel: number }>;
    },
  ) {
    const title = String(dto.title || '').trim();
    if (!title) throw new BadRequestException('Tên chức danh / JD là bắt buộc.');

    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      let profileId = id;

      if (profileId == null) {
        const code = String(dto.code || '').trim().toUpperCase();
        if (!code) throw new BadRequestException('Mã hồ sơ chức danh (VD: JD_CV_KTD) là bắt buộc.');
        const [ins] = await conn.query<ResultSetHeader>(
          `INSERT INTO hr_job_profiles
             (code, title, job_family, org_unit_id, job_level_id, salary_grade_id, next_profile_id, salary_p1_default,
              summary, responsibilities, requirements, kpis, promotion_requirements, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
          [
            code,
            title,
            dto.jobFamily?.trim() || 'Chung',
            dto.orgUnitId != null ? Number(dto.orgUnitId) : null,
            Number(dto.jobLevelId),
            dto.salaryGradeId != null ? Number(dto.salaryGradeId) : null,
            dto.nextProfileId != null ? Number(dto.nextProfileId) : null,
            dto.salaryP1Default != null ? Number(dto.salaryP1Default) : null,
            dto.summary?.trim() || null,
            dto.responsibilities?.trim() || null,
            dto.requirements?.trim() || null,
            dto.kpis?.trim() || null,
            dto.promotionRequirements?.trim() || null,
          ],
        );
        profileId = ins.insertId;
      } else {
        if (dto.nextProfileId != null && Number(dto.nextProfileId) === profileId) {
          throw new BadRequestException('Chức danh không thể trỏ thăng tiến tới chính nó.');
        }
        await conn.query(
          `UPDATE hr_job_profiles
           SET title = ?, job_family = ?, org_unit_id = ?, job_level_id = ?, salary_grade_id = ?, next_profile_id = ?,
               salary_p1_default = ?, summary = ?, responsibilities = ?,
               requirements = ?, kpis = ?, promotion_requirements = ?
           WHERE id = ?`,
          [
            title,
            dto.jobFamily?.trim() || 'Chung',
            dto.orgUnitId != null ? Number(dto.orgUnitId) : null,
            Number(dto.jobLevelId),
            dto.salaryGradeId != null ? Number(dto.salaryGradeId) : null,
            dto.nextProfileId != null ? Number(dto.nextProfileId) : null,
            dto.salaryP1Default != null ? Number(dto.salaryP1Default) : null,
            dto.summary?.trim() || null,
            dto.responsibilities?.trim() || null,
            dto.requirements?.trim() || null,
            dto.kpis?.trim() || null,
            dto.promotionRequirements?.trim() || null,
            profileId,
          ],
        );
      }

      if (Array.isArray(dto.competencies)) {
        await conn.query('DELETE FROM hr_job_profile_competencies WHERE job_profile_id = ?', [
          profileId,
        ]);
        const valid = dto.competencies.filter((c) => c?.competencyCode?.trim());
        for (let i = 0; i < valid.length; i++) {
          const c = valid[i];
          await conn.query(
            `INSERT INTO hr_job_profile_competencies
               (job_profile_id, competency_code, weight, target_level, sort_order)
             VALUES (?, ?, ?, ?, ?)`,
            [
              profileId,
              String(c.competencyCode).trim(),
              Math.max(1, Number(c.weight || 20)),
              Math.max(1, Math.min(5, Number(c.targetLevel || 3))),
              i + 1,
            ],
          );
        }
      }

      await conn.commit();
      return { ok: true, id: profileId };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async deleteJobProfile(id: number) {
    await this.pool.query('UPDATE hr_job_profiles SET is_active = 0 WHERE id = ?', [id]);
    await this.pool.query('UPDATE org_positions SET job_profile_id = NULL WHERE job_profile_id = ?', [id]);
    return { ok: true, id };
  }

  // =========================================================================
  // 4. EMPLOYEE ASSIGNMENTS (PRIMARY + CONCURRENT / DUAL-HAT)
  // =========================================================================

  async listAssignments(filters?: {
    employeeCode?: string;
    userId?: number;
    positionId?: number;
    orgUnitId?: number;
    assignmentType?: AssignmentType;
    activeOnly?: boolean;
  }): Promise<EmployeeAssignmentDetail[]> {
    const conds: string[] = [];
    const params: any[] = [];

    if (filters?.activeOnly !== false) {
      conds.push('ea.is_active = 1 AND (ea.effective_to IS NULL OR ea.effective_to >= CURDATE())');
    }
    if (filters?.employeeCode) {
      conds.push('ea.employee_code = ?');
      params.push(String(filters.employeeCode).trim());
    }
    if (filters?.userId != null) {
      conds.push('ea.user_id = ?');
      params.push(Number(filters.userId));
    }
    if (filters?.positionId != null) {
      conds.push('ea.position_id = ?');
      params.push(Number(filters.positionId));
    }
    if (filters?.orgUnitId != null) {
      conds.push('ea.org_unit_id = ?');
      params.push(Number(filters.orgUnitId));
    }
    if (filters?.assignmentType) {
      conds.push('ea.assignment_type = ?');
      params.push(filters.assignmentType);
    }

    const whereSql = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT ea.*,
              COALESCE(nv.full_name, ea.employee_code) AS employee_name,
              nv.Email AS email,
              p.code AS position_code,
              p.title AS position_title,
              p.reports_to_position_id,
              p.financial_approval_limit,
              jl.code AS job_level_code,
              jl.name AS job_level_name,
              jl.rank_order,
              u.code AS org_unit_code,
              u.name AS org_unit_name,
              u.unit_type AS org_unit_type,
              u.tree_path AS org_unit_tree_path
       FROM employee_assignments ea
       INNER JOIN org_positions p ON p.id = ea.position_id
       INNER JOIN org_job_levels jl ON jl.id = p.job_level_id
       INNER JOIN org_units u ON u.id = ea.org_unit_id
       LEFT JOIN employees nv ON nv.id = ea.user_id
       ${whereSql}
       ORDER BY jl.rank_order DESC, FIELD(ea.assignment_type, 'PRIMARY', 'ACTING', 'CONCURRENT', 'SECONDMENT'), ea.effective_from DESC`,
      params,
    );

    return rows.map((r) => ({
      id: Number(r.id),
      employeeCode: String(r.employee_code),
      userId: r.user_id != null ? Number(r.user_id) : null,
      employeeName: String(r.employee_name || r.employee_code),
      email: r.email ? String(r.email) : null,
      positionId: Number(r.position_id),
      positionCode: String(r.position_code),
      positionTitle: String(r.position_title),
      jobLevelCode: String(r.job_level_code),
      jobLevelName: String(r.job_level_name),
      rankOrder: Number(r.rank_order),
      orgUnitId: Number(r.org_unit_id),
      orgUnitCode: String(r.org_unit_code),
      orgUnitName: String(r.org_unit_name),
      orgUnitType: r.org_unit_type as OrgUnitType,
      orgUnitTreePath: String(r.org_unit_tree_path || '/'),
      reportsToPositionId: r.reports_to_position_id != null ? Number(r.reports_to_position_id) : null,
      financialApprovalLimit:
        r.financial_approval_limit != null ? Number(r.financial_approval_limit) : null,
      assignmentType: r.assignment_type as AssignmentType,
      decisionNumber: r.decision_number ? String(r.decision_number) : null,
      effectiveFrom: toIsoDate(r.effective_from) || '',
      effectiveTo: toIsoDate(r.effective_to),
      isActive: Boolean(r.is_active),
      note: r.note ? String(r.note) : null,
    }));
  }

  async assignEmployee(dto: {
    employeeCode?: string;
    userId?: number;
    positionId: number;
    assignmentType?: AssignmentType;
    decisionNumber?: string | null;
    effectiveFrom?: string;
    effectiveTo?: string | null;
    note?: string | null;
    replaceExistingPrimary?: boolean;
  }) {
    const assignmentType: AssignmentType =
      dto.assignmentType && VALID_ASSIGNMENT_TYPES.has(dto.assignmentType)
        ? dto.assignmentType
        : 'PRIMARY';

    // Resolve employee from nhanvien
    let empRow: RowDataPacket | null = null;
    if (dto.userId != null) {
      const [rows] = await this.pool.query<RowDataPacket[]>(
        'SELECT id, employee_code AS MaNhanVien, full_name AS TenNhanVien FROM employees WHERE id = ? LIMIT 1',
        [Number(dto.userId)],
      );
      empRow = rows[0] || null;
    } else if (dto.employeeCode) {
      const [rows] = await this.pool.query<RowDataPacket[]>(
        'SELECT id, employee_code AS MaNhanVien, full_name AS TenNhanVien FROM employees WHERE employee_code = ? LIMIT 1',
        [String(dto.employeeCode).trim()],
      );
      empRow = rows[0] || null;
    }

    if (!empRow) {
      throw new NotFoundException('Không tìm thấy nhân viên trong hệ thống.');
    }

    const [posRows] = await this.pool.query<RowDataPacket[]>(
      'SELECT id, org_unit_id, title FROM org_positions WHERE id = ? AND is_active = 1',
      [Number(dto.positionId)],
    );
    if (posRows.length === 0) {
      throw new NotFoundException(`Không tìm thấy vị trí #${dto.positionId}.`);
    }

    const employeeCode = String(empRow.MaNhanVien);
    const userId = Number(empRow.id);
    const orgUnitId = Number(posRows[0].org_unit_id);
    const effectiveFrom = dto.effectiveFrom || new Date().toISOString().slice(0, 10);

    // If assigning a new PRIMARY position and replaceExistingPrimary is true (default true), close old PRIMARY
    if (assignmentType === 'PRIMARY' && dto.replaceExistingPrimary !== false) {
      await this.pool.query(
        `UPDATE employee_assignments
         SET is_active = 0, effective_to = COALESCE(effective_to, ?)
         WHERE employee_code = ? AND assignment_type = 'PRIMARY' AND is_active = 1`,
        [effectiveFrom, employeeCode],
      );
    }

    const [ins] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO employee_assignments
         (employee_code, user_id, position_id, org_unit_id, assignment_type, decision_number, effective_from, effective_to, is_active, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [
        employeeCode,
        userId,
        Number(dto.positionId),
        orgUnitId,
        assignmentType,
        dto.decisionNumber?.trim() || null,
        effectiveFrom,
        dto.effectiveTo || null,
        dto.note?.trim() || null,
      ],
    );

    return {
      id: ins.insertId,
      employeeCode,
      userId,
      positionId: Number(dto.positionId),
      orgUnitId,
      assignmentType,
    };
  }

  async endAssignment(id: number, effectiveTo?: string) {
    const endDate = effectiveTo || new Date().toISOString().slice(0, 10);
    const [res] = await this.pool.query<ResultSetHeader>(
      'UPDATE employee_assignments SET is_active = 0, effective_to = ? WHERE id = ?',
      [endDate, id],
    );
    if (res.affectedRows === 0) {
      throw new NotFoundException(`Không tìm thấy bản ghi bổ nhiệm #${id}.`);
    }
    return { ok: true, id, effectiveTo: endDate };
  }

  // =========================================================================
  // 5. DELEGATIONS
  // =========================================================================

  async listDelegations(activeOnly = false): Promise<OrgDelegationRecord[]> {
    const whereSql = activeOnly
      ? 'WHERE d.is_active = 1 AND d.end_at >= NOW()'
      : '';
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT d.*,
              nv1.employee_code AS delegator_code,
              COALESCE(nv1.full_name, CONCAT('User #', d.delegator_user_id)) AS delegator_name,
              nv2.employee_code AS delegate_code,
              COALESCE(nv2.full_name, CONCAT('User #', d.delegate_user_id)) AS delegate_name,
              p.code AS position_code,
              p.title AS position_title
       FROM org_delegations d
       LEFT JOIN employees nv1 ON nv1.id = d.delegator_user_id
       LEFT JOIN employees nv2 ON nv2.id = d.delegate_user_id
       LEFT JOIN org_positions p ON p.id = d.position_id
       ${whereSql}
       ORDER BY d.start_at DESC`,
    );

    return rows.map((r) => ({
      id: Number(r.id),
      delegatorUserId: Number(r.delegator_user_id),
      delegatorCode: r.delegator_code ? String(r.delegator_code) : null,
      delegatorName: String(r.delegator_name),
      delegateUserId: Number(r.delegate_user_id),
      delegateCode: r.delegate_code ? String(r.delegate_code) : null,
      delegateName: String(r.delegate_name),
      positionId: r.position_id != null ? Number(r.position_id) : null,
      positionCode: r.position_code ? String(r.position_code) : null,
      positionTitle: r.position_title ? String(r.position_title) : null,
      requestTypeIds: r.request_type_ids ? parseJsonArray<number>(r.request_type_ids) : null,
      startAt: toIsoDateTime(r.start_at),
      endAt: toIsoDateTime(r.end_at),
      reason: r.reason ? String(r.reason) : null,
      isActive: Boolean(r.is_active),
    }));
  }

  async createDelegation(dto: {
    delegatorUserId: number;
    delegateUserId: number;
    positionId?: number | null;
    requestTypeIds?: number[] | null;
    startAt: string;
    endAt: string;
    reason?: string | null;
    createdBy?: number | null;
  }) {
    if (Number(dto.delegatorUserId) === Number(dto.delegateUserId)) {
      throw new BadRequestException('Không thể tự ủy quyền cho chính mình.');
    }
    const [ins] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO org_delegations
         (delegator_user_id, delegate_user_id, position_id, request_type_ids, start_at, end_at, reason, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(dto.delegatorUserId),
        Number(dto.delegateUserId),
        dto.positionId != null ? Number(dto.positionId) : null,
        dto.requestTypeIds && dto.requestTypeIds.length > 0 ? JSON.stringify(dto.requestTypeIds) : null,
        dto.startAt,
        dto.endAt,
        dto.reason?.trim() || null,
        dto.createdBy != null ? Number(dto.createdBy) : null,
      ],
    );
    return { id: ins.insertId };
  }

  async revokeDelegation(id: number) {
    await this.pool.query('UPDATE org_delegations SET is_active = 0 WHERE id = ?', [id]);
    return { ok: true, id };
  }

  async resolveActiveDelegate(
    userId: number,
    positionId?: number | null,
    requestTypeId?: number | null,
  ): Promise<{ userId: number; employeeCode: string | null; employeeName: string; reason: string | null } | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT d.delegate_user_id, d.position_id, d.request_type_ids, d.reason,
              nv.employee_code AS delegate_code,
              COALESCE(nv.full_name, CONCAT('User #', d.delegate_user_id)) AS delegate_name
       FROM org_delegations d
       LEFT JOIN employees nv ON nv.id = d.delegate_user_id
       WHERE d.delegator_user_id = ?
         AND d.is_active = 1
         AND d.start_at <= NOW()
         AND d.end_at >= NOW()
       ORDER BY (d.position_id IS NOT NULL) DESC, d.id DESC`,
      [userId],
    );

    for (const r of rows) {
      if (r.position_id != null && positionId != null && Number(r.position_id) !== Number(positionId)) {
        continue;
      }
      if (r.request_type_ids && requestTypeId != null) {
        const allowed = parseJsonArray<number>(r.request_type_ids).map(Number);
        if (allowed.length > 0 && !allowed.includes(Number(requestTypeId))) {
          continue;
        }
      }
      return {
        userId: Number(r.delegate_user_id),
        employeeCode: r.delegate_code ? String(r.delegate_code) : null,
        employeeName: String(r.delegate_name),
        reason: r.reason ? String(r.reason) : null,
      };
    }
    return null;
  }

  // =========================================================================
  // 6. ORG-AWARE APPROVAL RESOLVER & SIMULATOR
  //    Implements Decision #3: Concurrent employee defaults to HIGHEST rank_order
  // =========================================================================

  /**
   * Lấy vị trí hoạt động cao nhất (rank_order DESC) của người dùng (hoặc preferredPositionId nếu truyền vào).
   */
  async resolveRequesterContext(
    userIdOrCode: number | string,
    preferredPositionId?: number | null,
  ): Promise<{
    userId: number;
    employeeCode: string;
    employeeName: string;
    activeAssignment: EmployeeAssignmentDetail | null;
    allActiveAssignments: EmployeeAssignmentDetail[];
  }> {
    const isNumeric = typeof userIdOrCode === 'number' || /^\d+$/.test(String(userIdOrCode).trim());
    const [empRows] = await this.pool.query<RowDataPacket[]>(
      isNumeric
        ? 'SELECT id, employee_code AS MaNhanVien, full_name AS TenNhanVien FROM employees WHERE id = ? OR employee_code = ? LIMIT 1'
        : 'SELECT id, employee_code AS MaNhanVien, full_name AS TenNhanVien FROM employees WHERE employee_code = ? LIMIT 1',
      isNumeric ? [Number(userIdOrCode), String(userIdOrCode).trim()] : [String(userIdOrCode).trim()],
    );
    if (empRows.length === 0) {
      throw new NotFoundException(`Không tìm thấy nhân sự "${userIdOrCode}".`);
    }
    const emp = empRows[0];
    const allActive = await this.listAssignments({
      employeeCode: String(emp.MaNhanVien),
      activeOnly: true,
    });

    // Already ordered by rank_order DESC, PRIMARY first -> index 0 is highest rank_order!
    let activeAssignment: EmployeeAssignmentDetail | null = null;
    if (preferredPositionId != null) {
      activeAssignment =
        allActive.find((a) => a.positionId === Number(preferredPositionId)) || allActive[0] || null;
    } else {
      activeAssignment = allActive[0] || null;
    }

    return {
      userId: Number(emp.id),
      employeeCode: String(emp.MaNhanVien),
      employeeName: String(emp.TenNhanVien || emp.MaNhanVien),
      activeAssignment,
      allActiveAssignments: allActive,
    };
  }

  private async getActiveHolderOfPosition(positionId: number): Promise<{
    userId: number;
    employeeCode: string;
    employeeName: string;
    positionId: number;
    positionTitle: string;
    rankOrder: number;
    financialApprovalLimit: number | null;
    reportsToPositionId: number | null;
  } | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT p.id AS position_id, p.title AS position_title, p.reports_to_position_id,
              p.financial_approval_limit, jl.rank_order,
              ea.user_id, ea.employee_code,
              COALESCE(nv.full_name, ea.employee_code) AS employee_name
       FROM org_positions p
       INNER JOIN org_job_levels jl ON jl.id = p.job_level_id
       LEFT JOIN employee_assignments ea
         ON ea.position_id = p.id
         AND ea.is_active = 1
         AND (ea.effective_to IS NULL OR ea.effective_to >= CURDATE())
       LEFT JOIN employees nv ON nv.id = ea.user_id
       WHERE p.id = ? AND p.is_active = 1
       ORDER BY FIELD(ea.assignment_type, 'PRIMARY', 'ACTING', 'CONCURRENT', 'SECONDMENT'), ea.id ASC
       LIMIT 1`,
      [positionId],
    );
    if (rows.length === 0 || rows[0].user_id == null) return null;
    const r = rows[0];
    return {
      userId: Number(r.user_id),
      employeeCode: String(r.employee_code),
      employeeName: String(r.employee_name),
      positionId: Number(r.position_id),
      positionTitle: String(r.position_title),
      rankOrder: Number(r.rank_order),
      financialApprovalLimit:
        r.financial_approval_limit != null ? Number(r.financial_approval_limit) : null,
      reportsToPositionId: r.reports_to_position_id != null ? Number(r.reports_to_position_id) : null,
    };
  }

  private async getPositionMeta(positionId: number) {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT p.id, p.code, p.title, p.reports_to_position_id, p.financial_approval_limit, jl.rank_order
       FROM org_positions p
       INNER JOIN org_job_levels jl ON jl.id = p.job_level_id
       WHERE p.id = ? AND p.is_active = 1
       LIMIT 1`,
      [positionId],
    );
    return rows[0] || null;
  }

  /**
   * Leo cây báo cáo (reports_to_position_id) từ vị trí bắt đầu.
   */
  async climbReportingChain(
    startPositionId: number,
    options?: { maxHops?: number; stopAtRank?: number },
  ) {
    const maxHops = options?.maxHops ?? 10;
    const chain: Array<{
      hop: number;
      positionId: number;
      positionTitle: string;
      rankOrder: number;
      financialApprovalLimit: number | null;
      holder: Awaited<ReturnType<OrgStructureService['getActiveHolderOfPosition']>>;
    }> = [];

    const visited = new Set<number>([startPositionId]);
    const startMeta = await this.getPositionMeta(startPositionId);
    let nextPosId: number | null =
      startMeta?.reports_to_position_id != null ? Number(startMeta.reports_to_position_id) : null;

    let hop = 1;
    while (nextPosId != null && hop <= maxHops && !visited.has(nextPosId)) {
      visited.add(nextPosId);
      const meta = await this.getPositionMeta(nextPosId);
      if (!meta) break;

      const holder = await this.getActiveHolderOfPosition(nextPosId);
      const rankOrder = Number(meta.rank_order);
      chain.push({
        hop,
        positionId: Number(meta.id),
        positionTitle: String(meta.title),
        rankOrder,
        financialApprovalLimit:
          meta.financial_approval_limit != null ? Number(meta.financial_approval_limit) : null,
        holder,
      });

      if (options?.stopAtRank != null && rankOrder >= options.stopAtRank) {
        break;
      }
      nextPosId = meta.reports_to_position_id != null ? Number(meta.reports_to_position_id) : null;
      hop++;
    }

    return chain;
  }

  /**
   * Tìm người đứng đầu (hoặc cấp phó) của đơn vị tổ tiên theo unit_type (VD: DEPARTMENT, DIVISION, FACTORY).
   */
  async resolveAncestorUnitHead(
    orgUnitTreePath: string,
    targetUnitType: OrgUnitType,
    useDeputy = false,
  ) {
    const ids = String(orgUnitTreePath || '')
      .split('/')
      .filter(Boolean)
      .map(Number)
      .filter((n) => !Number.isNaN(n));
    if (ids.length === 0) return null;

    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT id, code, name, unit_type, tree_level, head_position_id, deputy_position_id
       FROM org_units
       WHERE id IN (?) AND unit_type = ? AND is_active = 1
       ORDER BY tree_level DESC
       LIMIT 1`,
      [ids, targetUnitType],
    );
    if (rows.length === 0) return null;
    const unit = rows[0];
    const targetPosId = useDeputy
      ? unit.deputy_position_id ?? unit.head_position_id
      : unit.head_position_id;
    if (targetPosId == null) return null;

    const holder = await this.getActiveHolderOfPosition(Number(targetPosId));
    return holder ? { ...holder, unitName: String(unit.name) } : null;
  }

  /**
   * Mô phỏng toàn bộ luồng phê duyệt cho 1 nhân sự + bộ quy tắc bước duyệt.
   * Áp dụng: Điều kiện rẽ nhánh -> Skip-self -> Active Delegation -> Auto-dedup người kiêm nhiệm.
   */
  async simulateApprovalFlow(input: {
    userIdOrCode: number | string;
    steps: ApprovalRuleStep[];
    amount?: number;
    leaveDays?: number;
    requestTypeId?: number;
    preferredPositionId?: number | null;
  }): Promise<ApprovalSimulationResult> {
    const ctx = await this.resolveRequesterContext(input.userIdOrCode, input.preferredPositionId);
    const active = ctx.activeAssignment;
    const trace: SimulatedApprovalStep[] = [];
    const finalSteps: SimulatedApprovalStep[] = [];
    const seenUserIndex = new Map<number, number>();

    const checkConditions = async (cond?: ApprovalRuleStep['conditions']): Promise<string | null> => {
      if (!cond) return null;
      if (cond.min_amount != null && (input.amount == null || input.amount < cond.min_amount)) {
        return `Bỏ qua vì giá trị (${input.amount ?? 0}) < ngưỡng tối thiểu (${cond.min_amount})`;
      }
      if (cond.max_amount != null && input.amount != null && input.amount > cond.max_amount) {
        return `Bỏ qua vì giá trị (${input.amount}) > ngưỡng tối đa (${cond.max_amount})`;
      }
      if (cond.min_leave_days != null && (input.leaveDays == null || input.leaveDays < cond.min_leave_days)) {
        return `Bỏ qua vì số ngày (${input.leaveDays ?? 0}) < ngưỡng (${cond.min_leave_days})`;
      }
      if (cond.unit_codes && cond.unit_codes.length > 0 && active) {
        const [unitRows] = await this.pool.query<RowDataPacket[]>(
          'SELECT id FROM org_units WHERE code IN (?) AND is_active = 1',
          [cond.unit_codes],
        );
        const pathIds = new Set(active.orgUnitTreePath.split('/').filter(Boolean).map(Number));
        const matched = unitRows.some((r) => pathIds.has(Number(r.id)));
        if (!matched) {
          return `Bỏ qua vì nhân sự không thuộc nhánh đơn vị [${cond.unit_codes.join(', ')}]`;
        }
      }
      return null;
    };

    const pushResolved = async (
      label: string,
      approverType: string,
      candidate: {
        userId: number;
        employeeCode: string | null;
        employeeName: string;
        positionId?: number | null;
        positionTitle: string;
      } | null,
      reason: string,
    ) => {
      if (!candidate) {
        trace.push({
          stepOrder: trace.length + 1,
          label,
          approverType,
          userId: null,
          employeeCode: null,
          employeeName: null,
          positionTitles: [],
          status: 'VACANT_POSITION',
          reason: `${reason} (Vị trí đang trống người đảm nhiệm)`,
        });
        return;
      }

      // Skip self
      if (candidate.userId === ctx.userId) {
        trace.push({
          stepOrder: trace.length + 1,
          label,
          approverType,
          userId: candidate.userId,
          employeeCode: candidate.employeeCode,
          employeeName: candidate.employeeName,
          positionTitles: [candidate.positionTitle],
          status: 'SKIPPED_SELF',
          reason: 'Bỏ qua vì trùng với người tạo đề xuất (chống tự duyệt)',
        });
        return;
      }

      // Check active delegation
      let effectiveUserId = candidate.userId;
      let effectiveCode = candidate.employeeCode;
      let effectiveName = candidate.employeeName;
      let delegatedFromUserId: number | null = null;
      let delegatedFromName: string | null = null;
      let finalReason = reason;

      const delegation = await this.resolveActiveDelegate(
        candidate.userId,
        candidate.positionId,
        input.requestTypeId,
      );
      if (delegation && delegation.userId !== ctx.userId) {
        delegatedFromUserId = candidate.userId;
        delegatedFromName = candidate.employeeName;
        effectiveUserId = delegation.userId;
        effectiveCode = delegation.employeeCode;
        effectiveName = delegation.employeeName;
        finalReason = `${reason} → Ủy quyền cho ${delegation.employeeName}${delegation.reason ? ` (${delegation.reason})` : ''}`;
      }

      // Auto-dedup concurrent approver
      if (seenUserIndex.has(effectiveUserId)) {
        const existingIdx = seenUserIndex.get(effectiveUserId)!;
        const target = finalSteps[existingIdx];
        if (!target.positionTitles.includes(candidate.positionTitle)) {
          target.positionTitles.push(candidate.positionTitle);
        }
        target.mergedRoles = target.mergedRoles || [target.label];
        if (!target.mergedRoles.includes(label)) target.mergedRoles.push(label);

        trace.push({
          stepOrder: trace.length + 1,
          label,
          approverType,
          userId: effectiveUserId,
          employeeCode: effectiveCode,
          employeeName: effectiveName,
          positionTitles: [candidate.positionTitle],
          delegatedFromUserId,
          delegatedFromName,
          status: 'MERGED_DUPLICATE',
          reason: `Tự động gộp vào Bước ${target.stepOrder} (cùng người duyệt kiêm nhiệm: ${effectiveName})`,
        });
        return;
      }

      const resolved: SimulatedApprovalStep = {
        stepOrder: finalSteps.length + 1,
        label,
        approverType,
        userId: effectiveUserId,
        employeeCode: effectiveCode,
        employeeName: effectiveName,
        positionTitles: [candidate.positionTitle],
        delegatedFromUserId,
        delegatedFromName,
        status: 'RESOLVED',
        reason: finalReason,
      };
      seenUserIndex.set(effectiveUserId, finalSteps.length);
      finalSteps.push(resolved);
      trace.push({ ...resolved, stepOrder: trace.length + 1 });
    };

    for (const step of input.steps || []) {
      const label = step.name || step.approver_type;
      const skipReason = await checkConditions(step.conditions);
      if (skipReason) {
        trace.push({
          stepOrder: trace.length + 1,
          label,
          approverType: step.approver_type,
          userId: null,
          employeeCode: null,
          employeeName: null,
          positionTitles: [],
          status: 'SKIPPED_CONDITION',
          reason: skipReason,
        });
        continue;
      }

      switch (step.approver_type) {
        case 'REPORTING_LINE':
        case 'DIRECT_MANAGER': {
          const level = step.approver_type === 'DIRECT_MANAGER' ? 1 : Number(step.level || 1);
          if (!active) {
            await pushResolved(label, step.approver_type, null, 'Nhân sự chưa được gán vị trí trong sơ đồ tổ chức');
            break;
          }
          const chain = await this.climbReportingChain(active.positionId, { maxHops: level });
          const target = chain[level - 1];
          await pushResolved(
            label,
            step.approver_type,
            target?.holder || null,
            target
              ? `Tuyến báo cáo bậc ${level}: ${target.positionTitle}`
              : `Không tìm thấy cấp báo cáo bậc ${level} từ ${active.positionTitle}`,
          );
          break;
        }

        case 'REPORTING_CHAIN_UNTIL_RANK': {
          if (!active) {
            await pushResolved(label, step.approver_type, null, 'Nhân sự chưa được gán vị trí');
            break;
          }
          const targetRank = Number(step.target_rank || 40);
          const chain = await this.climbReportingChain(active.positionId, {
            maxHops: 8,
            stopAtRank: targetRank,
          });
          for (const node of chain) {
            await pushResolved(
              `${label} (${node.positionTitle})`,
              step.approver_type,
              node.holder,
              `Leo tuyến báo cáo đến cấp rank >= ${targetRank}: ${node.positionTitle}`,
            );
          }
          break;
        }

        case 'ANCESTOR_UNIT_HEAD':
        case 'DEPARTMENT_LEADER': {
          const targetType: OrgUnitType =
            step.approver_type === 'DEPARTMENT_LEADER' ? 'DEPARTMENT' : step.unit_type || 'DEPARTMENT';
          if (!active) {
            await pushResolved(label, step.approver_type, null, 'Nhân sự chưa được gán đơn vị');
            break;
          }
          const head = await this.resolveAncestorUnitHead(
            active.orgUnitTreePath,
            targetType,
            Boolean(step.use_deputy),
          );
          await pushResolved(
            label,
            step.approver_type,
            head,
            head
              ? `${step.use_deputy ? 'Cấp phó' : 'Lãnh đạo'} đơn vị ${targetType} (${head.unitName})`
              : `Không tìm thấy lãnh đạo cấp ${targetType} phía trên ${active.orgUnitName}`,
          );
          break;
        }

        case 'POSITION_CODE': {
          const code = String(step.position_code || '').trim().toUpperCase();
          const [pRows] = await this.pool.query<RowDataPacket[]>(
            'SELECT id, title FROM org_positions WHERE code = ? AND is_active = 1 LIMIT 1',
            [code],
          );
          const holder = pRows[0] ? await this.getActiveHolderOfPosition(Number(pRows[0].id)) : null;
          await pushResolved(
            label,
            step.approver_type,
            holder,
            pRows[0] ? `Vị trí định biên ${code} (${pRows[0].title})` : `Không tìm thấy vị trí ${code}`,
          );
          break;
        }

        case 'FUNCTIONAL_UNIT_HEAD':
        case 'FUNCTIONAL_LEADER':
        case 'CEO': {
          const tag =
            step.approver_type === 'CEO'
              ? 'BGD'
              : String(step.functional_tag || step.department || '').trim().toUpperCase();
          const [uRows] = await this.pool.query<RowDataPacket[]>(
            `SELECT id, name, head_position_id FROM org_units
             WHERE (functional_tag = ? OR name = ?) AND is_active = 1
             ORDER BY (functional_tag = ?) DESC, tree_level ASC
             LIMIT 1`,
            [tag, step.department || tag, tag],
          );
          const holder =
            uRows[0]?.head_position_id != null
              ? await this.getActiveHolderOfPosition(Number(uRows[0].head_position_id))
              : null;
          await pushResolved(
            label,
            step.approver_type,
            holder,
            uRows[0] ? `Trưởng khối/phòng chức năng ${uRows[0].name}` : `Không tìm thấy đơn vị chức năng ${tag}`,
          );
          break;
        }

        case 'FINANCIAL_APPROVER': {
          if (!active) {
            await pushResolved(label, step.approver_type, null, 'Nhân sự chưa được gán vị trí');
            break;
          }
          const requiredAmount = Number(input.amount || 0);
          const chain = await this.climbReportingChain(active.positionId, { maxHops: 10 });
          const matched =
            chain.find(
              (n) => n.financialApprovalLimit != null && n.financialApprovalLimit >= requiredAmount,
            ) || chain[chain.length - 1];
          await pushResolved(
            label,
            step.approver_type,
            matched?.holder || null,
            matched
              ? `Duyệt hạn mức tài chính (${requiredAmount.toLocaleString('vi-VN')}đ): ${matched.positionTitle}`
              : 'Không tìm thấy cấp có hạn mức tài chính phù hợp',
          );
          break;
        }

        case 'SPECIFIC_USER': {
          if (step.user_id) {
            const [uRows] = await this.pool.query<RowDataPacket[]>(
              'SELECT id, employee_code AS MaNhanVien, full_name AS TenNhanVien, job_title AS ChucVu FROM employees WHERE id = ? LIMIT 1',
              [Number(step.user_id)],
            );
            const u = uRows[0];
            await pushResolved(
              label,
              step.approver_type,
              u
                ? {
                    userId: Number(u.id),
                    employeeCode: String(u.MaNhanVien || ''),
                    employeeName: String(u.TenNhanVien || u.MaNhanVien),
                    positionTitle: String(u.ChucVu || 'Người duyệt chỉ định'),
                  }
                : null,
              'Người duyệt chỉ định trực tiếp',
            );
          }
          break;
        }

        default:
          break;
      }
    }

    return {
      requester: {
        userId: ctx.userId,
        employeeCode: ctx.employeeCode,
        employeeName: ctx.employeeName,
        activePositionId: active?.positionId ?? null,
        activePositionCode: active?.positionCode ?? null,
        activePositionTitle: active?.positionTitle ?? null,
        activeOrgUnitName: active?.orgUnitName ?? null,
        rankOrder: active?.rankOrder ?? null,
        allActivePositions: ctx.allActiveAssignments.map((a) => ({
          positionId: a.positionId,
          positionCode: a.positionCode,
          positionTitle: a.positionTitle,
          orgUnitName: a.orgUnitName,
          rankOrder: a.rankOrder,
          assignmentType: a.assignmentType,
        })),
      },
      finalSteps,
      trace,
    };
  }
}
