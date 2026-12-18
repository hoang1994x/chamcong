import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { MYSQL_POOL } from '../database/mysql/mysql-pool.module';

export type CandidateStage =
  | 'NEW'
  | 'SCREENING'
  | 'INTERVIEW'
  | 'OFFER'
  | 'HIRED'
  | 'REJECTED'
  | 'TALENT_POOL';

export type CandidateSource =
  | 'WEBSITE'
  | 'TOPCV'
  | 'REFERRAL'
  | 'FACEBOOK'
  | 'HEADHUNT'
  | 'OTHER';

export type ProbationResult = 'IN_PROGRESS' | 'PASS' | 'EXTEND' | 'FAIL';

export type ContractType =
  | 'PROBATION'
  | 'FIXED_12M'
  | 'FIXED_36M'
  | 'INDEFINITE'
  | 'SEASONAL';

export type ContractStatus = 'ACTIVE' | 'EXPIRED' | 'TERMINATED' | 'RENEWED';

export type HrDocType =
  | 'CV'
  | 'ID_CARD'
  | 'DEGREE'
  | 'CERTIFICATE'
  | 'HEALTH_CHECK'
  | 'CONTRACT'
  | 'DECISION'
  | 'OTHER';

function toIsoDate(val: any): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).slice(0, 10);
}

function addDaysIso(startIso: string, days: number): string {
  const d = new Date(`${startIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function diffDaysFromToday(isoDate: string | null): number | null {
  if (!isoDate) return null;
  const target = new Date(`${isoDate}T00:00:00Z`).getTime();
  const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`).getTime();
  return Math.round((target - today) / 86_400_000);
}

@Injectable()
export class HrLifecycleService {
  constructor(@Inject(MYSQL_POOL) private readonly pool: Pool) {}

  // =========================================================================
  // 1. RECRUITMENT OPENINGS (Synced directly from DK Request recruitment_requests)
  // =========================================================================

  async listRecruitmentOpenings() {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT rr.id, rr.request_id, rr.position, rr.quantity,
              rr.probation_start_date, rr.probation_salary, rr.official_salary,
              rr.recruitment_reason, rr.education_level, rr.major, rr.experience,
              rr.contract_type, rr.work_location, rr.job_description, rr.created_at,
              CASE
                WHEN rs.isCanceled = 1 THEN 'canceled'
                WHEN rs.isBlocked = 1 THEN 'rejected'
                WHEN r.isCompleted = 1 THEN 'approved'
                ELSE 'pending'
              END AS request_status,
              r.requestor_id AS requester_user_id,
              COALESCE(nv.full_name, CONCAT('User #', r.requestor_id)) AS requester_name,
              nv.department AS requester_department,
              (SELECT COUNT(*) FROM hr_candidates c WHERE c.recruitment_request_id = rr.id) AS total_candidates,
              (SELECT COUNT(*) FROM hr_candidates c WHERE c.recruitment_request_id = rr.id AND c.stage IN ('INTERVIEW','OFFER')) AS interview_count,
              (SELECT COUNT(*) FROM hr_candidates c WHERE c.recruitment_request_id = rr.id AND c.stage = 'HIRED') AS hired_count
       FROM recruitment_requests rr
       LEFT JOIN requests r ON r.id = rr.request_id
       LEFT JOIN request_statuses rs ON rs.request_id = r.id
       LEFT JOIN employees nv ON nv.id = r.requestor_id
       ORDER BY rr.created_at DESC, rr.id DESC`,
    );

    return rows.map((r) => ({
      id: Number(r.id),
      requestId: Number(r.request_id),
      position: String(r.position || ''),
      quantity: Number(r.quantity || 1),
      probationStartDate: toIsoDate(r.probation_start_date),
      probationSalary: r.probation_salary != null ? Number(r.probation_salary) : null,
      officialSalary: r.official_salary != null ? Number(r.official_salary) : null,
      recruitmentReason: r.recruitment_reason ? String(r.recruitment_reason) : null,
      educationLevel: r.education_level ? String(r.education_level) : null,
      major: r.major ? String(r.major) : null,
      experience: r.experience ? String(r.experience) : null,
      contractType: r.contract_type ? String(r.contract_type) : null,
      workLocation: r.work_location ? String(r.work_location) : null,
      jobDescription: r.job_description ? String(r.job_description) : null,
      requestStatus: r.request_status ? String(r.request_status) : 'pending',
      requesterName: String(r.requester_name || ''),
      requesterDepartment: r.requester_department ? String(r.requester_department) : null,
      totalCandidates: Number(r.total_candidates || 0),
      interviewCount: Number(r.interview_count || 0),
      hiredCount: Number(r.hired_count || 0),
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
    }));
  }

  // =========================================================================
  // 2. CANDIDATES & CV MANAGEMENT (ATS)
  // =========================================================================

  async listCandidates(filters?: {
    recruitmentRequestId?: number;
    stage?: CandidateStage;
    orgUnitId?: number;
    search?: string;
  }) {
    const conds: string[] = [];
    const params: any[] = [];

    if (filters?.recruitmentRequestId != null) {
      conds.push('c.recruitment_request_id = ?');
      params.push(Number(filters.recruitmentRequestId));
    }
    if (filters?.stage) {
      conds.push('c.stage = ?');
      params.push(filters.stage);
    }
    if (filters?.orgUnitId != null) {
      conds.push('c.org_unit_id = ?');
      params.push(Number(filters.orgUnitId));
    }
    if (filters?.search?.trim()) {
      const like = `%${filters.search.trim()}%`;
      conds.push('(c.full_name LIKE ? OR c.phone LIKE ? OR c.email LIKE ? OR c.candidate_code LIKE ?)');
      params.push(like, like, like, like);
    }

    const whereSql = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT c.*,
              rr.position AS request_position,
              rr.request_id AS parent_request_id,
              rr.job_description AS request_job_description,
              rr.education_level AS request_education_level,
              rr.experience AS request_experience,
              u.name AS org_unit_name,
              p.title AS position_title,
              p.code AS position_code,
              p.description AS position_description,
              jp.responsibilities AS profile_responsibilities,
              jp.requirements AS profile_requirements,
              COALESCE(iv.full_name, '') AS interviewer_name
       FROM hr_candidates c
       LEFT JOIN recruitment_requests rr ON rr.id = c.recruitment_request_id
       LEFT JOIN org_units u ON u.id = c.org_unit_id
       LEFT JOIN org_positions p ON p.id = c.position_id
       LEFT JOIN hr_job_profiles jp ON jp.id = p.job_profile_id
       LEFT JOIN employees iv ON iv.id = c.interviewer_user_id
       ${whereSql}
       ORDER BY c.created_at DESC, c.id DESC`,
      params,
    );

    return rows.map((r) => {
      let p2Scores: any = null;
      if (r.p2_preliminary_scores) {
        try {
          p2Scores =
            typeof r.p2_preliminary_scores === 'string'
              ? JSON.parse(r.p2_preliminary_scores)
              : r.p2_preliminary_scores;
        } catch {
          p2Scores = null;
        }
      }
      return {
        id: Number(r.id),
        candidateCode: String(r.candidate_code),
        recruitmentRequestId: r.recruitment_request_id != null ? Number(r.recruitment_request_id) : null,
        parentRequestId: r.parent_request_id != null ? Number(r.parent_request_id) : null,
        orgUnitId: r.org_unit_id != null ? Number(r.org_unit_id) : null,
        orgUnitName: r.org_unit_name ? String(r.org_unit_name) : null,
        positionId: r.position_id != null ? Number(r.position_id) : null,
        positionCode: r.position_code ? String(r.position_code) : null,
        positionTitle: r.position_title ? String(r.position_title) : null,
        appliedPositionTitle: String(r.applied_position_title || r.request_position || r.position_title || ''),
        jobDescription:
          (r.job_description && String(r.job_description)) ||
          (r.request_job_description && String(r.request_job_description)) ||
          (r.profile_responsibilities &&
            `${String(r.profile_responsibilities)}${
              r.profile_requirements ? `\n\nYêu cầu:\n${String(r.profile_requirements)}` : ''
            }`) ||
          (r.position_description && String(r.position_description)) ||
          null,
        requestEducationLevel: r.request_education_level ? String(r.request_education_level) : null,
        requestExperience: r.request_experience ? String(r.request_experience) : null,
        fullName: String(r.full_name),
        phone: r.phone ? String(r.phone) : null,
        email: r.email ? String(r.email) : null,
        gender: r.gender ? String(r.gender) : null,
        birthDate: toIsoDate(r.birth_date),
        educationLevel: r.education_level ? String(r.education_level) : null,
        major: r.major ? String(r.major) : null,
        experienceYears: r.experience_years != null ? Number(r.experience_years) : null,
        source: r.source as CandidateSource,
        cvFileUrl: r.cv_file_url ? String(r.cv_file_url) : null,
        cvFileName: r.cv_file_name ? String(r.cv_file_name) : null,
        stage: r.stage as CandidateStage,
        interviewDate: r.interview_date ? new Date(r.interview_date).toISOString() : null,
        interviewLocation: r.interview_location ? String(r.interview_location) : null,
        interviewerUserId: r.interviewer_user_id != null ? Number(r.interviewer_user_id) : null,
        interviewerName: r.interviewer_name ? String(r.interviewer_name) : null,
        interviewScore: r.interview_score != null ? Number(r.interview_score) : null,
        interviewNotes: r.interview_notes ? String(r.interview_notes) : null,
        p2PreliminaryScores: p2Scores,
        expectedSalary: r.expected_salary != null ? Number(r.expected_salary) : null,
        offeredSalary: r.offered_salary != null ? Number(r.offered_salary) : null,
        onboardDate: toIsoDate(r.onboard_date),
        convertedEmployeeCode: r.converted_employee_code ? String(r.converted_employee_code) : null,
        convertedUserId: r.converted_user_id != null ? Number(r.converted_user_id) : null,
        createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
      };
    });
  }

  async createCandidate(dto: {
    fullName: string;
    recruitmentRequestId?: number | null;
    orgUnitId?: number | null;
    positionId?: number | null;
    appliedPositionTitle?: string | null;
    phone?: string | null;
    email?: string | null;
    gender?: string | null;
    birthDate?: string | null;
    educationLevel?: string | null;
    major?: string | null;
    experienceYears?: number | null;
    source?: CandidateSource;
    cvFileUrl?: string | null;
    cvFileName?: string | null;
    expectedSalary?: number | null;
    interviewNotes?: string | null;
    createdBy?: number | null;
  }) {
    const fullName = String(dto.fullName || '').trim();
    if (!fullName) throw new BadRequestException('Họ tên ứng viên là bắt buộc.');

    const year = new Date().getFullYear();
    const [[cntRow]] = await this.pool.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS c FROM hr_candidates WHERE YEAR(created_at) = ?',
      [year],
    );
    const seq = String(Number(cntRow?.c || 0) + 1).padStart(3, '0');
    const candidateCode = `UV-${year}-${seq}-${Math.floor(10 + Math.random() * 89)}`;

    const [ins] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO hr_candidates
         (candidate_code, recruitment_request_id, org_unit_id, position_id, applied_position_title,
          full_name, phone, email, gender, birth_date, education_level, major, experience_years,
          source, cv_file_url, cv_file_name, expected_salary, interview_notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        candidateCode,
        dto.recruitmentRequestId != null ? Number(dto.recruitmentRequestId) : null,
        dto.orgUnitId != null ? Number(dto.orgUnitId) : null,
        dto.positionId != null ? Number(dto.positionId) : null,
        dto.appliedPositionTitle?.trim() || null,
        fullName,
        dto.phone?.trim() || null,
        dto.email?.trim() || null,
        dto.gender?.trim() || null,
        dto.birthDate || null,
        dto.educationLevel?.trim() || null,
        dto.major?.trim() || null,
        dto.experienceYears != null ? Number(dto.experienceYears) : null,
        dto.source || 'OTHER',
        dto.cvFileUrl?.trim() || null,
        dto.cvFileName?.trim() || null,
        dto.expectedSalary != null ? Number(dto.expectedSalary) : null,
        dto.interviewNotes?.trim() || null,
        dto.createdBy != null ? Number(dto.createdBy) : null,
      ],
    );

    return { id: ins.insertId, candidateCode, fullName };
  }

  async updateCandidate(
    id: number,
    dto: Partial<{
      recruitmentRequestId: number | null;
      orgUnitId: number | null;
      positionId: number | null;
      appliedPositionTitle: string | null;
      fullName: string;
      phone: string | null;
      email: string | null;
      gender: string | null;
      birthDate: string | null;
      educationLevel: string | null;
      major: string | null;
      experienceYears: number | null;
      source: CandidateSource;
      cvFileUrl: string | null;
      cvFileName: string | null;
      stage: CandidateStage;
      interviewDate: string | null;
      interviewScore: number | null;
      interviewNotes: string | null;
      expectedSalary: number | null;
      offeredSalary: number | null;
      onboardDate: string | null;
    }>,
  ) {
    const fieldMap: Array<[keyof typeof dto, string]> = [
      ['recruitmentRequestId', 'recruitment_request_id'],
      ['orgUnitId', 'org_unit_id'],
      ['positionId', 'position_id'],
      ['appliedPositionTitle', 'applied_position_title'],
      ['fullName', 'full_name'],
      ['phone', 'phone'],
      ['email', 'email'],
      ['gender', 'gender'],
      ['birthDate', 'birth_date'],
      ['educationLevel', 'education_level'],
      ['major', 'major'],
      ['experienceYears', 'experience_years'],
      ['source', 'source'],
      ['cvFileUrl', 'cv_file_url'],
      ['cvFileName', 'cv_file_name'],
      ['stage', 'stage'],
      ['interviewDate', 'interview_date'],
      ['interviewScore', 'interview_score'],
      ['interviewNotes', 'interview_notes'],
      ['expectedSalary', 'expected_salary'],
      ['offeredSalary', 'offered_salary'],
      ['onboardDate', 'onboard_date'],
    ];

    const sets: string[] = [];
    const params: any[] = [];
    for (const [key, col] of fieldMap) {
      if (dto[key] !== undefined) {
        sets.push(`${col} = ?`);
        params.push(dto[key] === '' ? null : dto[key]);
      }
    }
    if (sets.length === 0) return { ok: true, id };

    params.push(id);
    const [res] = await this.pool.query<ResultSetHeader>(
      `UPDATE hr_candidates SET ${sets.join(', ')} WHERE id = ?`,
      params,
    );
    if (res.affectedRows === 0) {
      throw new NotFoundException(`Không tìm thấy ứng viên #${id}.`);
    }
    return { ok: true, id };
  }

  async deleteCandidate(id: number) {
    await this.pool.query('DELETE FROM hr_candidates WHERE id = ?', [id]);
    return { ok: true, id };
  }

  /**
   * Lấy từ điển năng lực P2 (34 tiêu chí chuẩn của công ty) + năng lực gắn riêng cho vị trí (nếu có)
   */
  async listP2Competencies(positionCode?: string) {
    const [dictRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT id, code, groupCode, name, definition, levelsJson
       FROM att_competency_dictionary
       WHERE status = 1
       ORDER BY groupCode ASC, code ASC`,
    );

    const dictionary = dictRows.map((r) => {
      let levels: Array<{ level: number; title: string; concept: string; behaviors?: string[] }> = [];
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
    });

    let positionCompetencies: Array<{ competencyCode: string; weight: number; targetLevel: number }> = [];
    if (positionCode?.trim()) {
      const [posRows] = await this.pool.query<RowDataPacket[]>(
        `SELECT competencyCode, weight, targetLevel
         FROM att_position_competencies
         WHERE positionCode = ?
         ORDER BY sortOrder ASC, id ASC`,
        [positionCode.trim()],
      );
      if (posRows.length > 0) {
        positionCompetencies = posRows.map((r) => ({
          competencyCode: String(r.competencyCode),
          weight: Number(r.weight || 1),
          targetLevel: Number(r.targetLevel || 3),
        }));
      } else {
        // Kế thừa tự động Khung P2 từ Bản Mô tả Công việc chuẩn (hr_job_profiles) gắn trên vị trí
        const [jpRows] = await this.pool.query<RowDataPacket[]>(
          `SELECT jpc.competency_code AS competencyCode, jpc.weight, jpc.target_level AS targetLevel
           FROM org_positions op
           INNER JOIN hr_job_profile_competencies jpc ON jpc.job_profile_id = op.job_profile_id
           WHERE op.code = ?
           ORDER BY jpc.sort_order ASC, jpc.id ASC`,
          [positionCode.trim()],
        );
        positionCompetencies = jpRows.map((r) => ({
          competencyCode: String(r.competencyCode),
          weight: Number(r.weight || 1),
          targetLevel: Number(r.targetLevel || 3),
        }));
      }
    }

    return { dictionary, positionCompetencies };
  }

  /**
   * Pass CV -> Hẹn lịch phỏng vấn trực tiếp
   */
  async passCvAndScheduleInterview(
    id: number,
    dto: {
      interviewDate: string;
      interviewLocation?: string | null;
      interviewerUserId?: number | null;
      jobDescription?: string | null;
      interviewNotes?: string | null;
    },
  ) {
    if (!dto.interviewDate) {
      throw new BadRequestException('Vui lòng chọn ngày giờ hẹn phỏng vấn trực tiếp.');
    }
    const [res] = await this.pool.query<ResultSetHeader>(
      `UPDATE hr_candidates
       SET stage = 'INTERVIEW',
           interview_date = ?,
           interview_location = ?,
           interviewer_user_id = ?,
           job_description = COALESCE(?, job_description),
           interview_notes = COALESCE(?, interview_notes)
       WHERE id = ?`,
      [
        dto.interviewDate,
        dto.interviewLocation?.trim() || null,
        dto.interviewerUserId != null ? Number(dto.interviewerUserId) : null,
        dto.jobDescription?.trim() || null,
        dto.interviewNotes?.trim() || null,
        id,
      ],
    );
    if (res.affectedRows === 0) {
      throw new NotFoundException(`Không tìm thấy ứng viên #${id}.`);
    }
    return { ok: true, id, stage: 'INTERVIEW' };
  }

  /**
   * Lưu bảng chấm P2 sơ bộ trực tiếp trên app lúc phỏng vấn + chốt kết quả phỏng vấn
   */
  async saveLiveInterviewEvaluation(
    id: number,
    dto: {
      items: Array<{
        code: string;
        name: string;
        groupCode?: string;
        targetLevel?: number;
        assessedLevel: number;
        weight?: number;
        note?: string;
      }>;
      recommendedP2Level?: string | null;
      interviewNotes?: string | null;
      offeredSalary?: number | null;
      nextStage?: CandidateStage;
      evaluatedBy?: number | null;
    },
  ) {
    const items = Array.isArray(dto.items) ? dto.items : [];
    let weightedSum = 0;
    let totalWeight = 0;
    for (const item of items) {
      const w = Number(item.weight || 1);
      const lvl = Math.max(0, Math.min(5, Number(item.assessedLevel || 0)));
      if (lvl > 0) {
        weightedSum += lvl * w;
        totalWeight += w;
      }
    }
    const averageLevel = totalWeight > 0 ? Number((weightedSum / totalWeight).toFixed(2)) : 0;
    const totalScore = totalWeight > 0 ? Math.round((averageLevel / 5) * 100) : null;

    const scorecardPayload = {
      items,
      averageLevel,
      totalScore,
      recommendedP2Level: dto.recommendedP2Level || null,
      evaluatedBy: dto.evaluatedBy ?? null,
      evaluatedAt: new Date().toISOString(),
    };

    const nextStage: CandidateStage = dto.nextStage || 'INTERVIEW';
    const [res] = await this.pool.query<ResultSetHeader>(
      `UPDATE hr_candidates
       SET p2_preliminary_scores = ?,
           interview_score = COALESCE(?, interview_score),
           interview_notes = ?,
           offered_salary = COALESCE(?, offered_salary),
           stage = ?
       WHERE id = ?`,
      [
        JSON.stringify(scorecardPayload),
        totalScore,
        dto.interviewNotes?.trim() || null,
        dto.offeredSalary != null ? Number(dto.offeredSalary) : null,
        nextStage,
        id,
      ],
    );
    if (res.affectedRows === 0) {
      throw new NotFoundException(`Không tìm thấy ứng viên #${id}.`);
    }
    return { ok: true, id, averageLevel, totalScore, stage: nextStage };
  }

  // =========================================================================
  // 3. 1-CLICK: PASS PHỎNG VẤN -> TẠO HỒ SƠ NHÂN SỰ THỬ VIỆC TỪ CV
  // =========================================================================

  async convertCandidateToEmployee(
    candidateId: number,
    dto: {
      employeeCode?: string;
      orgUnitId?: number | null;
      positionId?: number | null;
      onboardDate?: string;
      probationDays?: number;
      probationSalary?: number | null;
      officialSalary?: number | null;
      decisionNumber?: string | null;
      createdBy?: number | null;
    },
  ) {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();

      const [candRows] = await conn.query<RowDataPacket[]>(
        `SELECT c.*, rr.probation_salary AS rr_prob_sal, rr.official_salary AS rr_off_sal
         FROM hr_candidates c
         LEFT JOIN recruitment_requests rr ON rr.id = c.recruitment_request_id
         WHERE c.id = ? FOR UPDATE`,
        [candidateId],
      );
      if (candRows.length === 0) {
        throw new NotFoundException(`Không tìm thấy ứng viên #${candidateId}.`);
      }
      const cand = candRows[0];
      if (cand.converted_employee_code) {
        throw new BadRequestException(
          `Ứng viên này đã được tiếp nhận thành nhân viên ${cand.converted_employee_code}.`,
        );
      }

      // Generate or validate employeeCode
      let empCode = String(dto.employeeCode || '').trim().toUpperCase();
      if (!empCode) {
        const [[maxRow]] = await conn.query<RowDataPacket[]>(
          'SELECT COUNT(*) AS c FROM employees',
        );
        empCode = `NV${String(Number(maxRow?.c || 0) + 1001).padStart(4, '0')}`;
      }

      const [dupRows] = await conn.query<RowDataPacket[]>(
        'SELECT id FROM employees WHERE employee_code = ? LIMIT 1',
        [empCode],
      );
      if (dupRows.length > 0) {
        throw new BadRequestException(`Mã nhân viên "${empCode}" đã tồn tại.`);
      }

      const orgUnitId = dto.orgUnitId ?? cand.org_unit_id ?? null;
      const positionId = dto.positionId ?? cand.position_id ?? null;
      const startDate = dto.onboardDate || toIsoDate(cand.onboard_date) || new Date().toISOString().slice(0, 10);
      const probationDays = Number(dto.probationDays || 60);
      const endDate = addDaysIso(startDate, probationDays);
      const probSalary =
        dto.probationSalary ??
        (cand.offered_salary != null ? Number(cand.offered_salary) : null) ??
        (cand.rr_prob_sal != null ? Number(cand.rr_prob_sal) : null);
      const offSalary =
        dto.officialSalary ??
        (cand.rr_off_sal != null ? Number(cand.rr_off_sal) : null) ??
        probSalary;

      // Resolve legacy department code & name + position title from org_units / org_positions
      let maPhongBan: string | null = null;
      let deptName: string | null = null;
      let posTitle: string = cand.applied_position_title || 'Nhân viên mới';
      let evaluatorUserId: number | null = null;

      if (orgUnitId != null) {
        const [uRows] = await conn.query<RowDataPacket[]>(
          'SELECT name, legacy_department_code FROM org_units WHERE id = ? LIMIT 1',
          [Number(orgUnitId)],
        );
        if (uRows[0]) {
          deptName = String(uRows[0].name);
          maPhongBan = uRows[0].legacy_department_code ? String(uRows[0].legacy_department_code) : null;
        }
      }

      if (positionId != null) {
        const [pRows] = await conn.query<RowDataPacket[]>(
          'SELECT title, reports_to_position_id FROM org_positions WHERE id = ? LIMIT 1',
          [Number(positionId)],
        );
        if (pRows[0]) {
          posTitle = String(pRows[0].title);
          if (pRows[0].reports_to_position_id != null) {
            const [mgrRows] = await conn.query<RowDataPacket[]>(
              `SELECT user_id FROM employee_assignments
               WHERE position_id = ? AND is_active = 1 AND user_id IS NOT NULL
               LIMIT 1`,
              [Number(pRows[0].reports_to_position_id)],
            );
            evaluatorUserId = mgrRows[0]?.user_id != null ? Number(mgrRows[0].user_id) : null;
          }
        }
      }

      // 1. Create nhanvien record (NhanVienMoi = 1 -> Probation)
      const isMale = /nam|male/i.test(String(cand.gender || '')) ? 1 : 0;
      const [nvIns] = await conn.query<ResultSetHeader>(
        `INSERT INTO employees
           (employee_code, full_name, gender_code, hire_date, job_title, birth_date,
            phone, Email, education_level, base_salary, contract_salary,
            company_code, department_code, department, is_new_employee, is_inactive, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'CT00001', ?, ?, 1, 0, ?)`,
        [
          empCode,
          String(cand.full_name),
          isMale,
          `${startDate} 00:00:00`,
          posTitle,
          cand.birth_date ? `${toIsoDate(cand.birth_date)} 00:00:00` : null,
          cand.phone || null,
          cand.email || null,
          cand.education_level || null,
          probSalary ?? 0,
          offSalary ?? 0,
          maPhongBan,
          deptName,
          `Tiếp nhận từ CV ứng viên ${cand.candidate_code}`,
        ],
      );
      const userId = nvIns.insertId;

      // 2. Create PRIMARY assignment in employee_assignments
      if (positionId != null && orgUnitId != null) {
        await conn.query(
          `INSERT INTO employee_assignments
             (employee_code, user_id, position_id, org_unit_id, assignment_type, decision_number, effective_from, is_active, note)
           VALUES (?, ?, ?, ?, 'PRIMARY', ?, ?, 1, 'Bổ nhiệm tiếp nhận thử việc từ tuyển dụng')`,
          [empCode, userId, Number(positionId), Number(orgUnitId), dto.decisionNumber || null, startDate],
        );
      }

      // 3. Create Probation Evaluation record
      const [probIns] = await conn.query<ResultSetHeader>(
        `INSERT INTO hr_probation_evaluations
           (employee_code, user_id, candidate_id, position_id, org_unit_id, evaluator_user_id,
            start_date, end_date, probation_salary, proposed_official_salary, result)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'IN_PROGRESS')`,
        [
          empCode,
          userId,
          candidateId,
          positionId != null ? Number(positionId) : null,
          orgUnitId != null ? Number(orgUnitId) : null,
          evaluatorUserId,
          startDate,
          endDate,
          probSalary,
          offSalary,
        ],
      );

      // 4. Create Probation Contract
      const contractNumber = `HDTV-${empCode}-${startDate.slice(0, 4)}`;
      await conn.query(
        `INSERT INTO hr_contracts
           (employee_code, user_id, contract_number, contract_type, start_date, end_date,
            base_salary, status, signed_date, note)
         VALUES (?, ?, ?, 'PROBATION', ?, ?, ?, 'ACTIVE', ?, 'Tự động khởi tạo khi tiếp nhận từ CV')`,
        [empCode, userId, contractNumber, startDate, endDate, probSalary, startDate],
      );

      // 5. Copy CV file to hr_documents
      if (cand.cv_file_url) {
        await conn.query(
          `INSERT INTO hr_documents
             (employee_code, user_id, doc_type, title, file_url, file_name, issued_date, note, created_by)
           VALUES (?, ?, 'CV', ?, ?, ?, ?, 'CV gốc từ hồ sơ ứng tuyển', ?)`,
          [
            empCode,
            userId,
            `CV ứng tuyển — ${cand.full_name}`,
            String(cand.cv_file_url),
            cand.cv_file_name ? String(cand.cv_file_name) : null,
            startDate,
            dto.createdBy ?? null,
          ],
        );
      }

      // 6. Log timeline events
      await conn.query(
        `INSERT INTO hr_employee_events
           (employee_code, user_id, event_type, event_date, title, description, decision_number, created_by)
         VALUES
           (?, ?, 'HIRED_FROM_CV', ?, ?, ?, ?, ?),
           (?, ?, 'PROBATION_START', ?, ?, ?, ?, ?)`,
        [
          empCode,
          userId,
          startDate,
          `Tiếp nhận nhân sự từ CV (${cand.candidate_code})`,
          `Pass phỏng vấn vị trí ${posTitle}${deptName ? ` — ${deptName}` : ''}`,
          dto.decisionNumber || null,
          dto.createdBy ?? null,
          empCode,
          userId,
          startDate,
          `Bắt đầu thử việc (${probationDays} ngày)`,
          `Thời gian thử việc từ ${startDate} đến ${endDate}`,
          contractNumber,
          dto.createdBy ?? null,
        ],
      );

      // 7. Update candidate status to HIRED
      await conn.query(
        `UPDATE hr_candidates
         SET stage = 'HIRED', onboard_date = ?, converted_employee_code = ?, converted_user_id = ?
         WHERE id = ?`,
        [startDate, empCode, userId, candidateId],
      );

      await conn.commit();
      return {
        ok: true,
        employeeCode: empCode,
        userId,
        probationEvaluationId: probIns.insertId,
        contractNumber,
        startDate,
        endDate,
      };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  // =========================================================================
  // 4. PROBATION EVALUATIONS (Quản lý Kết quả Thử việc)
  // =========================================================================

  async listProbations(filters?: { result?: ProbationResult }) {
    const conds: string[] = [];
    const params: any[] = [];
    if (filters?.result) {
      conds.push('pe.result = ?');
      params.push(filters.result);
    }
    const whereSql = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT pe.*,
              COALESCE(nv.full_name, pe.employee_code) AS employee_name,
              nv.Email AS employee_email,
              COALESCE(ev.full_name, '') AS evaluator_name,
              u.name AS org_unit_name,
              p.title AS position_title
       FROM hr_probation_evaluations pe
       LEFT JOIN employees nv ON nv.id = pe.user_id OR nv.employee_code = pe.employee_code
       LEFT JOIN employees ev ON ev.id = pe.evaluator_user_id
       LEFT JOIN org_units u ON u.id = pe.org_unit_id
       LEFT JOIN org_positions p ON p.id = pe.position_id
       ${whereSql}
       ORDER BY FIELD(pe.result, 'IN_PROGRESS', 'EXTEND', 'PASS', 'FAIL'), pe.end_date ASC`,
      params,
    );

    return rows.map((r) => {
      const endDate = toIsoDate(r.end_date);
      const daysRemaining = diffDaysFromToday(endDate);
      return {
        id: Number(r.id),
        employeeCode: String(r.employee_code),
        userId: r.user_id != null ? Number(r.user_id) : null,
        employeeName: String(r.employee_name || r.employee_code),
        employeeEmail: r.employee_email ? String(r.employee_email) : null,
        candidateId: r.candidate_id != null ? Number(r.candidate_id) : null,
        orgUnitId: r.org_unit_id != null ? Number(r.org_unit_id) : null,
        orgUnitName: r.org_unit_name ? String(r.org_unit_name) : null,
        positionId: r.position_id != null ? Number(r.position_id) : null,
        positionTitle: r.position_title ? String(r.position_title) : null,
        evaluatorUserId: r.evaluator_user_id != null ? Number(r.evaluator_user_id) : null,
        evaluatorName: r.evaluator_name ? String(r.evaluator_name) : null,
        startDate: toIsoDate(r.start_date),
        endDate,
        daysRemaining,
        probationSalary: r.probation_salary != null ? Number(r.probation_salary) : null,
        proposedOfficialSalary:
          r.proposed_official_salary != null ? Number(r.proposed_official_salary) : null,
        scoreProfessional: r.score_professional != null ? Number(r.score_professional) : null,
        scoreAttitude: r.score_attitude != null ? Number(r.score_attitude) : null,
        scoreTeamwork: r.score_teamwork != null ? Number(r.score_teamwork) : null,
        scorePerformance: r.score_performance != null ? Number(r.score_performance) : null,
        totalScore: r.total_score != null ? Number(r.total_score) : null,
        managerComment: r.manager_comment ? String(r.manager_comment) : null,
        hrComment: r.hr_comment ? String(r.hr_comment) : null,
        result: r.result as ProbationResult,
        extendedToDate: toIsoDate(r.extended_to_date),
        decidedAt: r.decided_at ? new Date(r.decided_at).toISOString() : null,
      };
    });
  }

  async evaluateProbation(
    id: number,
    dto: {
      scoreProfessional?: number | null;
      scoreAttitude?: number | null;
      scoreTeamwork?: number | null;
      scorePerformance?: number | null;
      managerComment?: string | null;
      hrComment?: string | null;
      result: ProbationResult;
      extendedToDate?: string | null;
      officialContractType?: ContractType;
      officialSalary?: number | null;
      officialContractMonths?: number;
      decidedBy?: number | null;
    },
  ) {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();

      const [rows] = await conn.query<RowDataPacket[]>(
        'SELECT * FROM hr_probation_evaluations WHERE id = ? FOR UPDATE',
        [id],
      );
      if (rows.length === 0) {
        throw new NotFoundException(`Không tìm thấy hồ sơ thử việc #${id}.`);
      }
      const prob = rows[0];

      const scores = [
        dto.scoreProfessional,
        dto.scoreAttitude,
        dto.scoreTeamwork,
        dto.scorePerformance,
      ].filter((v): v is number => v != null && !Number.isNaN(Number(v)));
      const totalScore =
        scores.length > 0
          ? Math.round(scores.reduce((a, b) => a + Number(b), 0) / scores.length)
          : null;

      const today = new Date().toISOString().slice(0, 10);
      const nextEndDate =
        dto.result === 'EXTEND' && dto.extendedToDate ? dto.extendedToDate : toIsoDate(prob.end_date);

      await conn.query(
        `UPDATE hr_probation_evaluations
         SET score_professional = ?, score_attitude = ?, score_teamwork = ?, score_performance = ?,
             total_score = ?, manager_comment = ?, hr_comment = ?, result = ?,
             end_date = ?, extended_to_date = ?,
             decided_at = IF(? IN ('PASS','EXTEND','FAIL'), NOW(), decided_at),
             decided_by = ?
         WHERE id = ?`,
        [
          dto.scoreProfessional ?? null,
          dto.scoreAttitude ?? null,
          dto.scoreTeamwork ?? null,
          dto.scorePerformance ?? null,
          totalScore,
          dto.managerComment?.trim() || null,
          dto.hrComment?.trim() || null,
          dto.result,
          nextEndDate,
          dto.extendedToDate || null,
          dto.result,
          dto.decidedBy ?? null,
          id,
        ],
      );

      const empCode = String(prob.employee_code);
      const userId = prob.user_id != null ? Number(prob.user_id) : null;

      if (dto.result === 'PASS') {
        const officialSalary =
          dto.officialSalary ??
          (prob.proposed_official_salary != null ? Number(prob.proposed_official_salary) : null);
        const contractType: ContractType = dto.officialContractType || 'FIXED_12M';
        const contractEndDate =
          contractType === 'INDEFINITE'
            ? null
            : addDaysIso(today, (dto.officialContractMonths || (contractType === 'FIXED_36M' ? 36 : 12)) * 30);

        // Turn off probation flag on nhanvien
        await conn.query(
          `UPDATE employees
           SET is_new_employee = 0, contract_signed_date = ?, contract_salary = COALESCE(?, contract_salary)
           WHERE employee_code = ?`,
          [`${today} 00:00:00`, officialSalary, empCode],
        );

        // Mark probation contract as RENEWED & create official contract
        await conn.query(
          `UPDATE hr_contracts SET status = 'RENEWED'
           WHERE employee_code = ? AND contract_type = 'PROBATION' AND status = 'ACTIVE'`,
          [empCode],
        );
        const contractNumber = `HDLD-${empCode}-${today.slice(0, 4)}`;
        await conn.query(
          `INSERT INTO hr_contracts
             (employee_code, user_id, contract_number, contract_type, start_date, end_date,
              base_salary, status, signed_date, note)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, 'Tự động ký sau khi Đạt thử việc')`,
          [empCode, userId, contractNumber, contractType, today, contractEndDate, officialSalary, today],
        );

        await conn.query(
          `INSERT INTO hr_employee_events
             (employee_code, user_id, event_type, event_date, title, description, decision_number, created_by)
           VALUES (?, ?, 'PROBATION_PASS', ?, 'Đạt thử việc — Chuyển Nhân sự Chính thức', ?, ?, ?)`,
          [
            empCode,
            userId,
            today,
            `Điểm đánh giá: ${totalScore ?? '—'}/100. Ký HĐ chính thức ${contractNumber}.`,
            contractNumber,
            dto.decidedBy ?? null,
          ],
        );
      } else if (dto.result === 'EXTEND') {
        await conn.query(
          `INSERT INTO hr_employee_events
             (employee_code, user_id, event_type, event_date, title, description, created_by)
           VALUES (?, ?, 'PROBATION_EXTEND', ?, 'Gia hạn thời gian thử việc', ?, ?)`,
          [
            empCode,
            userId,
            today,
            `Gia hạn thử việc đến ngày ${dto.extendedToDate || nextEndDate}. ${dto.hrComment || ''}`.trim(),
            dto.decidedBy ?? null,
          ],
        );
      } else if (dto.result === 'FAIL') {
        await conn.query('UPDATE employees SET is_inactive = 1 WHERE employee_code = ?', [empCode]);
        await conn.query(
          `UPDATE hr_contracts SET status = 'TERMINATED' WHERE employee_code = ? AND status = 'ACTIVE'`,
          [empCode],
        );
        await conn.query(
          `INSERT INTO hr_employee_events
             (employee_code, user_id, event_type, event_date, title, description, created_by)
           VALUES (?, ?, 'PROBATION_FAIL', ?, 'Không đạt thử việc', ?, ?)`,
          [empCode, userId, today, dto.hrComment || dto.managerComment || 'Kết thúc thử việc', dto.decidedBy ?? null],
        );
      }

      await conn.commit();
      return { ok: true, id, result: dto.result, totalScore };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  // =========================================================================
  // 5. CONTRACTS, DOCUMENTS, TIMELINE & EMPLOYEE 360 PROFILE
  // =========================================================================

  async getEmployee360(employeeCode: string) {
    const code = String(employeeCode || '').trim();
    const [empRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT id, employee_code AS MaNhanVien, full_name AS TenNhanVien, machine_user_id AS MaChamCong, gender_code AS GioiTinh, hire_date AS NgayVaoLamViec,
              job_title AS ChucVu, birth_date AS NgaySinh, national_id AS CMND, phone AS DienThoaiLienHe, Email, education_level AS TrinhDo,
              base_salary AS TienLuong, contract_salary AS LuongHopDong, contract_signed_date AS NgayKyHopDong, department,
              is_new_employee AS NhanVienMoi, is_inactive AS NghiViecTamThoi, notes AS GhiChu, avatar
       FROM employees
       WHERE employee_code = ? LIMIT 1`,
      [code],
    );
    if (empRows.length === 0) {
      throw new NotFoundException(`Không tìm thấy hồ sơ nhân sự "${code}".`);
    }
    const emp = empRows[0];

    const [assignments] = await this.pool.query<RowDataPacket[]>(
      `SELECT ea.*, p.code AS position_code, p.title AS position_title,
              jl.name AS job_level_name, jl.rank_order,
              u.code AS org_unit_code, u.name AS org_unit_name, u.unit_type
       FROM employee_assignments ea
       INNER JOIN org_positions p ON p.id = ea.position_id
       INNER JOIN org_job_levels jl ON jl.id = p.job_level_id
       INNER JOIN org_units u ON u.id = ea.org_unit_id
       WHERE ea.employee_code = ?
       ORDER BY ea.is_active DESC, jl.rank_order DESC, ea.effective_from DESC`,
      [code],
    );

    const [probations] = await this.pool.query<RowDataPacket[]>(
      `SELECT pe.*, COALESCE(ev.full_name, '') AS evaluator_name
       FROM hr_probation_evaluations pe
       LEFT JOIN employees ev ON ev.id = pe.evaluator_user_id
       WHERE pe.employee_code = ?
       ORDER BY pe.start_date DESC`,
      [code],
    );

    const [contracts] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM hr_contracts WHERE employee_code = ? ORDER BY start_date DESC`,
      [code],
    );

    const [events] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM hr_employee_events WHERE employee_code = ? ORDER BY event_date DESC, id DESC`,
      [code],
    );

    const [documents] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM hr_documents WHERE employee_code = ? ORDER BY created_at DESC`,
      [code],
    );

    const [candRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT id, candidate_code, source, interview_score, interview_notes, cv_file_url, cv_file_name
       FROM hr_candidates WHERE converted_employee_code = ? LIMIT 1`,
      [code],
    );

    return {
      employee: {
        id: Number(emp.id),
        employeeCode: String(emp.MaNhanVien),
        employeeName: String(emp.TenNhanVien || emp.MaNhanVien),
        machineUserId: emp.MaChamCong != null ? Number(emp.MaChamCong) : null,
        gender: emp.GioiTinh ? 'Nam' : 'Nữ',
        hireDate: toIsoDate(emp.NgayVaoLamViec),
        title: emp.ChucVu ? String(emp.ChucVu) : '',
        birthDate: toIsoDate(emp.NgaySinh),
        idCard: emp.CMND ? String(emp.CMND) : null,
        phone: emp.DienThoaiLienHe ? String(emp.DienThoaiLienHe) : null,
        email: emp.Email ? String(emp.Email) : null,
        educationLevel: emp.TrinhDo ? String(emp.TrinhDo) : null,
        baseSalary: Number(emp.TienLuong || 0),
        contractSalary: Number(emp.LuongHopDong || 0),
        contractSignedDate: toIsoDate(emp.NgayKyHopDong),
        departmentName: emp.department ? String(emp.department) : null,
        isProbation: Boolean(emp.NhanVienMoi),
        isInactive: Boolean(emp.NghiViecTamThoi),
        note: emp.GhiChu ? String(emp.GhiChu) : null,
        avatar: emp.avatar ? String(emp.avatar) : null,
      },
      sourceCandidate: candRows[0]
        ? {
            id: Number(candRows[0].id),
            candidateCode: String(candRows[0].candidate_code),
            source: String(candRows[0].source),
            interviewScore: candRows[0].interview_score != null ? Number(candRows[0].interview_score) : null,
            interviewNotes: candRows[0].interview_notes ? String(candRows[0].interview_notes) : null,
            cvFileUrl: candRows[0].cv_file_url ? String(candRows[0].cv_file_url) : null,
            cvFileName: candRows[0].cv_file_name ? String(candRows[0].cv_file_name) : null,
          }
        : null,
      assignments: assignments.map((a) => ({
        id: Number(a.id),
        positionCode: String(a.position_code),
        positionTitle: String(a.position_title),
        jobLevelName: String(a.job_level_name),
        rankOrder: Number(a.rank_order),
        orgUnitName: String(a.org_unit_name),
        unitType: String(a.unit_type),
        assignmentType: String(a.assignment_type),
        decisionNumber: a.decision_number ? String(a.decision_number) : null,
        effectiveFrom: toIsoDate(a.effective_from),
        effectiveTo: toIsoDate(a.effective_to),
        isActive: Boolean(a.is_active),
      })),
      probations: probations.map((p) => ({
        id: Number(p.id),
        startDate: toIsoDate(p.start_date),
        endDate: toIsoDate(p.end_date),
        daysRemaining: diffDaysFromToday(toIsoDate(p.end_date)),
        evaluatorName: p.evaluator_name ? String(p.evaluator_name) : null,
        totalScore: p.total_score != null ? Number(p.total_score) : null,
        result: String(p.result),
        managerComment: p.manager_comment ? String(p.manager_comment) : null,
        hrComment: p.hr_comment ? String(p.hr_comment) : null,
      })),
      contracts: contracts.map((c) => ({
        id: Number(c.id),
        contractNumber: String(c.contract_number),
        contractType: String(c.contract_type),
        startDate: toIsoDate(c.start_date),
        endDate: toIsoDate(c.end_date),
        daysRemaining: diffDaysFromToday(toIsoDate(c.end_date)),
        baseSalary: c.base_salary != null ? Number(c.base_salary) : null,
        insuranceSalary: c.insurance_salary != null ? Number(c.insurance_salary) : null,
        status: String(c.status),
        attachmentUrl: c.attachment_url ? String(c.attachment_url) : null,
        signedDate: toIsoDate(c.signed_date),
        note: c.note ? String(c.note) : null,
      })),
      events: events.map((e) => ({
        id: Number(e.id),
        eventType: String(e.event_type),
        eventDate: toIsoDate(e.event_date),
        title: String(e.title),
        description: e.description ? String(e.description) : null,
        decisionNumber: e.decision_number ? String(e.decision_number) : null,
      })),
      documents: documents.map((d) => ({
        id: Number(d.id),
        docType: String(d.doc_type),
        title: String(d.title),
        fileUrl: String(d.file_url),
        fileName: d.file_name ? String(d.file_name) : null,
        issuedDate: toIsoDate(d.issued_date),
        expiryDate: toIsoDate(d.expiry_date),
        note: d.note ? String(d.note) : null,
      })),
    };
  }

  async createContract(dto: {
    employeeCode: string;
    contractNumber: string;
    contractType: ContractType;
    startDate: string;
    endDate?: string | null;
    baseSalary?: number | null;
    insuranceSalary?: number | null;
    allowanceSummary?: string | null;
    signedDate?: string | null;
    attachmentUrl?: string | null;
    note?: string | null;
    createdBy?: number | null;
  }) {
    const [empRows] = await this.pool.query<RowDataPacket[]>(
      'SELECT id FROM employees WHERE employee_code = ? LIMIT 1',
      [dto.employeeCode.trim()],
    );
    const userId = empRows[0]?.id != null ? Number(empRows[0].id) : null;

    const [ins] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO hr_contracts
         (employee_code, user_id, contract_number, contract_type, start_date, end_date,
          base_salary, insurance_salary, allowance_summary, status, attachment_url, signed_date, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?)`,
      [
        dto.employeeCode.trim(),
        userId,
        dto.contractNumber.trim(),
        dto.contractType,
        dto.startDate,
        dto.endDate || null,
        dto.baseSalary != null ? Number(dto.baseSalary) : null,
        dto.insuranceSalary != null ? Number(dto.insuranceSalary) : null,
        dto.allowanceSummary?.trim() || null,
        dto.attachmentUrl?.trim() || null,
        dto.signedDate || dto.startDate,
        dto.note?.trim() || null,
      ],
    );

    await this.pool.query(
      `INSERT INTO hr_employee_events
         (employee_code, user_id, event_type, event_date, title, description, decision_number, created_by)
       VALUES (?, ?, 'CONTRACT_SIGNED', ?, ?, ?, ?, ?)`,
      [
        dto.employeeCode.trim(),
        userId,
        dto.signedDate || dto.startDate,
        `Ký hợp đồng lao động (${dto.contractType})`,
        `Số HĐ: ${dto.contractNumber.trim()} — hiệu lực từ ${dto.startDate}${dto.endDate ? ` đến ${dto.endDate}` : ' (không xác định thời hạn)'}`,
        dto.contractNumber.trim(),
        dto.createdBy ?? null,
      ],
    );

    return { id: ins.insertId };
  }

  async addDocument(dto: {
    employeeCode: string;
    docType: HrDocType;
    title: string;
    fileUrl: string;
    fileName?: string | null;
    issuedDate?: string | null;
    expiryDate?: string | null;
    note?: string | null;
    createdBy?: number | null;
  }) {
    const [empRows] = await this.pool.query<RowDataPacket[]>(
      'SELECT id FROM employees WHERE employee_code = ? LIMIT 1',
      [dto.employeeCode.trim()],
    );
    const userId = empRows[0]?.id != null ? Number(empRows[0].id) : null;

    const [ins] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO hr_documents
         (employee_code, user_id, doc_type, title, file_url, file_name, issued_date, expiry_date, note, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        dto.employeeCode.trim(),
        userId,
        dto.docType,
        dto.title.trim(),
        dto.fileUrl.trim(),
        dto.fileName?.trim() || null,
        dto.issuedDate || null,
        dto.expiryDate || null,
        dto.note?.trim() || null,
        dto.createdBy ?? null,
      ],
    );
    return { id: ins.insertId };
  }

  async deleteDocument(id: number) {
    await this.pool.query('DELETE FROM hr_documents WHERE id = ?', [id]);
    return { ok: true, id };
  }

  // =========================================================================
  // 6. DASHBOARD HR VIP ALERTS
  // =========================================================================

  async getDashboardAlerts() {
    const [expiringProbations] = await this.pool.query<RowDataPacket[]>(
      `SELECT pe.id, pe.employee_code, pe.end_date,
              COALESCE(nv.full_name, pe.employee_code) AS employee_name,
              u.name AS org_unit_name, p.title AS position_title
       FROM hr_probation_evaluations pe
       LEFT JOIN employees nv ON nv.id = pe.user_id OR nv.employee_code = pe.employee_code
       LEFT JOIN org_units u ON u.id = pe.org_unit_id
       LEFT JOIN org_positions p ON p.id = pe.position_id
       WHERE pe.result = 'IN_PROGRESS' AND pe.end_date <= DATE_ADD(CURDATE(), INTERVAL 15 DAY)
       ORDER BY pe.end_date ASC
       LIMIT 10`,
    );

    const [expiringContracts] = await this.pool.query<RowDataPacket[]>(
      `SELECT c.id, c.employee_code, c.contract_number, c.contract_type, c.end_date,
              COALESCE(nv.full_name, c.employee_code) AS employee_name
       FROM hr_contracts c
       LEFT JOIN employees nv ON nv.id = c.user_id OR nv.employee_code = c.employee_code
       WHERE c.status = 'ACTIVE' AND c.end_date IS NOT NULL
         AND c.end_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
       ORDER BY c.end_date ASC
       LIMIT 10`,
    );

    const [[candStats]] = await this.pool.query<RowDataPacket[]>(
      `SELECT
         COUNT(*) AS total_active_candidates,
         SUM(CASE WHEN stage = 'INTERVIEW' THEN 1 ELSE 0 END) AS interview_candidates,
         SUM(CASE WHEN stage = 'OFFER' THEN 1 ELSE 0 END) AS offer_candidates
       FROM hr_candidates
       WHERE stage IN ('NEW','SCREENING','INTERVIEW','OFFER')`,
    );

    const [[openReqStats]] = await this.pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS open_recruitment_requests
       FROM recruitment_requests rr
       LEFT JOIN requests r ON r.id = rr.request_id
       LEFT JOIN request_statuses rs ON rs.request_id = r.id
       WHERE COALESCE(rs.isCanceled, 0) = 0 AND COALESCE(rs.isBlocked, 0) = 0`,
    );

    return {
      expiringProbations: expiringProbations.map((r) => ({
        id: Number(r.id),
        employeeCode: String(r.employee_code),
        employeeName: String(r.employee_name),
        orgUnitName: r.org_unit_name ? String(r.org_unit_name) : null,
        positionTitle: r.position_title ? String(r.position_title) : null,
        endDate: toIsoDate(r.end_date),
        daysRemaining: diffDaysFromToday(toIsoDate(r.end_date)),
      })),
      expiringContracts: expiringContracts.map((r) => ({
        id: Number(r.id),
        employeeCode: String(r.employee_code),
        employeeName: String(r.employee_name),
        contractNumber: String(r.contract_number),
        contractType: String(r.contract_type),
        endDate: toIsoDate(r.end_date),
        daysRemaining: diffDaysFromToday(toIsoDate(r.end_date)),
      })),
      counts: {
        expiringProbations: expiringProbations.length,
        expiringContracts: expiringContracts.length,
        activeCandidates: Number(candStats?.total_active_candidates || 0),
        interviewCandidates: Number(candStats?.interview_candidates || 0),
        offerCandidates: Number(candStats?.offer_candidates || 0),
        openRecruitmentRequests: Number(openReqStats?.open_recruitment_requests || 0),
      },
    };
  }
}
