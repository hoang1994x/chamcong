import { OrgStructureService } from '../../src/org-structure/org-structure.service';

/**
 * Unit tests verifying real-world DK Pharma org scenarios (Phụ lục 2 — QĐ 104-26/QĐ-DK):
 * 1. Nhóm CNTT reports directly to Trưởng phòng Kỹ thuật (skips Phó phòng).
 * 2. Tổ Cơ điện reports Tổ trưởng -> Phó Trưởng phòng KT -> Trưởng phòng KT.
 * 3. Trưởng phòng KT kiêm Phó GĐ Nhà máy:
 *    - Defaults to highest rank_order (Phó GĐ Nhà máy, rank=50) when submitting requests (Decision #3).
 *    - Automatically deduplicates/merges when the same person appears in 2 steps of a flow.
 * 4. Active delegation substitutes the approver seamlessly.
 */
describe('OrgStructureService (Approval Simulation & Dual-Hat)', () => {
  const createMockService = () => {
    const mockPool: any = { query: jest.fn() };
    const service = new OrgStructureService(mockPool);
    return { service, mockPool };
  };

  it('routes Nhóm CNTT directly to Trưởng phòng Kỹ thuật (skipping Phó phòng) and merges Dual-Hat Phó GĐ Nhà máy', async () => {
    const { service } = createMockService();

    jest.spyOn(service, 'resolveRequesterContext').mockResolvedValue({
      userId: 101,
      employeeCode: 'CNTT01',
      employeeName: 'Nguyễn Văn IT',
      activeAssignment: {
        id: 1,
        employeeCode: 'CNTT01',
        userId: 101,
        employeeName: 'Nguyễn Văn IT',
        email: 'it@dkpharma.io.vn',
        positionId: 10,
        positionCode: 'POS_NV_CNTT',
        positionTitle: 'Chuyên viên CNTT',
        jobLevelCode: 'STAFF',
        jobLevelName: 'Nhân viên',
        rankOrder: 10,
        orgUnitId: 5,
        orgUnitCode: 'PKT_CNTT',
        orgUnitName: 'Nhóm CNTT',
        orgUnitType: 'TEAM',
        orgUnitTreePath: '/1/2/4/5/',
        reportsToPositionId: 2, // Direct to Trưởng phòng KT!
        financialApprovalLimit: null,
        assignmentType: 'PRIMARY',
        decisionNumber: '104-26/QĐ-DK',
        effectiveFrom: '2026-12-01',
        effectiveTo: null,
        isActive: true,
        note: null,
      },
      allActiveAssignments: [],
    });

    // Reporting chain from POS_NV_CNTT: hop 1 is directly Trưởng phòng KT (Anh A, userId=10)
    jest.spyOn(service, 'climbReportingChain').mockResolvedValue([
      {
        hop: 1,
        positionId: 2,
        positionTitle: 'Trưởng phòng Kỹ thuật',
        rankOrder: 40,
        financialApprovalLimit: 20_000_000,
        holder: {
          userId: 10,
          employeeCode: 'TPKT01',
          employeeName: 'Anh A',
          positionId: 2,
          positionTitle: 'Trưởng phòng Kỹ thuật',
          rankOrder: 40,
          financialApprovalLimit: 20_000_000,
          reportsToPositionId: 1,
        },
      },
    ]);

    // Ancestor FACTORY head is ALSO Anh A (kiêm Phó GĐ Nhà máy!)
    jest.spyOn(service, 'resolveAncestorUnitHead').mockResolvedValue({
      userId: 10,
      employeeCode: 'TPKT01',
      employeeName: 'Anh A',
      positionId: 3,
      positionTitle: 'Phó Giám đốc Nhà máy',
      rankOrder: 50,
      financialApprovalLimit: 50_000_000,
      reportsToPositionId: 1,
      unitName: 'Nhà máy Dược Khoa',
    });

    jest.spyOn(service, 'resolveActiveDelegate').mockResolvedValue(null);

    const res = await service.simulateApprovalFlow({
      userIdOrCode: 101,
      steps: [
        { name: 'Quản lý trực tiếp', approver_type: 'REPORTING_LINE', level: 1 },
        { name: 'Lãnh đạo Nhà máy', approver_type: 'ANCESTOR_UNIT_HEAD', unit_type: 'FACTORY' },
      ],
    });

    // Anh A appears only ONCE in finalSteps, with both roles merged!
    expect(res.finalSteps).toHaveLength(1);
    expect(res.finalSteps[0].userId).toBe(10);
    expect(res.finalSteps[0].positionTitles).toEqual([
      'Trưởng phòng Kỹ thuật',
      'Phó Giám đốc Nhà máy',
    ]);
    expect(res.trace[1].status).toBe('MERGED_DUPLICATE');
  });

  it('routes Tổ Cơ điện through 3 levels (Tổ trưởng -> Phó phòng -> Trưởng phòng) and applies active delegation', async () => {
    const { service } = createMockService();

    jest.spyOn(service, 'resolveRequesterContext').mockResolvedValue({
      userId: 202,
      employeeCode: 'CD01',
      employeeName: 'Trần Văn Cơ Khí',
      activeAssignment: {
        id: 2,
        employeeCode: 'CD01',
        userId: 202,
        employeeName: 'Trần Văn Cơ Khí',
        email: null,
        positionId: 20,
        positionCode: 'POS_NV_CD',
        positionTitle: 'Nhân viên Cơ khí',
        jobLevelCode: 'STAFF',
        jobLevelName: 'Nhân viên',
        rankOrder: 10,
        orgUnitId: 6,
        orgUnitCode: 'PKT_CD',
        orgUnitName: 'Tổ Cơ điện',
        orgUnitType: 'TEAM',
        orgUnitTreePath: '/1/2/4/6/',
        reportsToPositionId: 19,
        financialApprovalLimit: null,
        assignmentType: 'PRIMARY',
        decisionNumber: null,
        effectiveFrom: '2026-12-01',
        effectiveTo: null,
        isActive: true,
        note: null,
      },
      allActiveAssignments: [],
    });

    jest.spyOn(service, 'climbReportingChain').mockResolvedValue([
      {
        hop: 1,
        positionId: 19,
        positionTitle: 'Tổ trưởng Tổ Cơ điện',
        rankOrder: 20,
        financialApprovalLimit: null,
        holder: {
          userId: 30,
          employeeCode: 'TTCD01',
          employeeName: 'Tổ trưởng C',
          positionId: 19,
          positionTitle: 'Tổ trưởng Tổ Cơ điện',
          rankOrder: 20,
          financialApprovalLimit: null,
          reportsToPositionId: 18,
        },
      },
      {
        hop: 2,
        positionId: 18,
        positionTitle: 'Phó Trưởng phòng Kỹ thuật',
        rankOrder: 30,
        financialApprovalLimit: null,
        holder: {
          userId: 20,
          employeeCode: 'PTPKT01',
          employeeName: 'Phó phòng B',
          positionId: 18,
          positionTitle: 'Phó Trưởng phòng Kỹ thuật',
          rankOrder: 30,
          financialApprovalLimit: null,
          reportsToPositionId: 2,
        },
      },
      {
        hop: 3,
        positionId: 2,
        positionTitle: 'Trưởng phòng Kỹ thuật',
        rankOrder: 40,
        financialApprovalLimit: 20_000_000,
        holder: {
          userId: 10,
          employeeCode: 'TPKT01',
          employeeName: 'Anh A',
          positionId: 2,
          positionTitle: 'Trưởng phòng Kỹ thuật',
          rankOrder: 40,
          financialApprovalLimit: 20_000_000,
          reportsToPositionId: 1,
        },
      },
    ]);

    // Phó phòng B is on leave and delegated to Anh D (userId=99)
    jest.spyOn(service, 'resolveActiveDelegate').mockImplementation(async (uid) => {
      if (uid === 20) {
        return {
          userId: 99,
          employeeCode: 'UQ99',
          employeeName: 'Anh D (Được ủy quyền)',
          reason: 'Đi công tác',
        };
      }
      return null;
    });

    const res = await service.simulateApprovalFlow({
      userIdOrCode: 202,
      steps: [{ name: 'Cấp quản lý đến Trưởng phòng', approver_type: 'REPORTING_CHAIN_UNTIL_RANK', target_rank: 40 }],
    });

    expect(res.finalSteps).toHaveLength(3);
    expect(res.finalSteps.map((s) => s.userId)).toEqual([30, 99, 10]);
    expect(res.finalSteps[1].delegatedFromUserId).toBe(20);
    expect(res.finalSteps[1].delegatedFromName).toBe('Phó phòng B');
  });

  it('skips self-approval when requester is also the resolved approver', async () => {
    const { service } = createMockService();

    jest.spyOn(service, 'resolveRequesterContext').mockResolvedValue({
      userId: 10,
      employeeCode: 'TPKT01',
      employeeName: 'Anh A',
      activeAssignment: {
        id: 3,
        employeeCode: 'TPKT01',
        userId: 10,
        employeeName: 'Anh A',
        email: null,
        positionId: 3,
        positionCode: 'POS_PGD_NM',
        positionTitle: 'Phó Giám đốc Nhà máy',
        jobLevelCode: 'FACTORY_VP',
        jobLevelName: 'Phó Giám đốc Nhà máy',
        rankOrder: 50, // Highest rank_order chosen by default!
        orgUnitId: 2,
        orgUnitCode: 'NM_DK',
        orgUnitName: 'Nhà máy Dược Khoa',
        orgUnitType: 'FACTORY',
        orgUnitTreePath: '/1/2/',
        reportsToPositionId: 1,
        financialApprovalLimit: 50_000_000,
        assignmentType: 'CONCURRENT',
        decisionNumber: null,
        effectiveFrom: '2026-12-01',
        effectiveTo: null,
        isActive: true,
        note: null,
      },
      allActiveAssignments: [],
    });

    jest.spyOn(service, 'resolveAncestorUnitHead').mockResolvedValue({
      userId: 10,
      employeeCode: 'TPKT01',
      employeeName: 'Anh A',
      positionId: 3,
      positionTitle: 'Phó Giám đốc Nhà máy',
      rankOrder: 50,
      financialApprovalLimit: 50_000_000,
      reportsToPositionId: 1,
      unitName: 'Nhà máy Dược Khoa',
    });

    const res = await service.simulateApprovalFlow({
      userIdOrCode: 10,
      steps: [{ name: 'Lãnh đạo Nhà máy', approver_type: 'ANCESTOR_UNIT_HEAD', unit_type: 'FACTORY' }],
    });

    expect(res.requester.activePositionTitle).toBe('Phó Giám đốc Nhà máy');
    expect(res.finalSteps).toHaveLength(0);
    expect(res.trace[0].status).toBe('SKIPPED_SELF');
  });

  it('derives Org-Tree authorization scope automatically for Dual-Hat manager (Trưởng phòng KT kiêm Phó GĐ Nhà máy)', async () => {
    const { service, mockPool } = createMockService();

    // 1st query: active assignments (2 seats: Phó GĐ Nhà máy rank=50, Trưởng phòng KT rank=40)
    mockPool.query
      .mockResolvedValueOnce([
        [
          {
            assignment_type: 'CONCURRENT',
            position_id: 3,
            position_code: 'POS_PGD_NM',
            position_title: 'Phó Giám đốc Nhà máy',
            is_unit_head: 1,
            is_unit_deputy: 0,
            rank_order: 50,
            org_unit_id: 2,
            org_unit_code: 'KHOI_SX',
            org_unit_name: 'Khối Sản Xuất',
            unit_type: 'DIVISION',
            tree_path: '/1/32/2/',
            legacy_company_code: 'CT1',
          },
          {
            assignment_type: 'PRIMARY',
            position_id: 2,
            position_code: 'POS_TP_KT',
            position_title: 'Trưởng phòng Kỹ thuật',
            is_unit_head: 1,
            is_unit_deputy: 0,
            rank_order: 40,
            org_unit_id: 4,
            org_unit_code: 'PKT',
            org_unit_name: 'Kỹ Thuật',
            unit_type: 'DEPARTMENT',
            tree_path: '/1/4/',
            legacy_company_code: 'CT00001',
          },
        ],
      ])
      // 2nd query: subtree of Khối Sản Xuất (/1/32/2/%)
      .mockResolvedValueOnce([
        [
          { id: 2, code: 'KHOI_SX', name: 'Khối Sản Xuất', unit_type: 'DIVISION' },
          { id: 20, code: 'PX1', name: 'PX1', unit_type: 'DEPARTMENT' },
          { id: 21, code: 'PX2', name: 'PX2', unit_type: 'DEPARTMENT' },
        ],
      ])
      // 3rd query: enclosing companies of /1/32/2/
      .mockResolvedValueOnce([[{ code: 'CT00001' }, { code: 'CT_1' }]])
      // 4th query: subtree of Kỹ Thuật (/1/4/%)
      .mockResolvedValueOnce([
        [
          { id: 4, code: 'PKT', name: 'Kỹ Thuật', unit_type: 'DEPARTMENT' },
          { id: 5, code: 'PKT_CNTT', name: 'Nhóm CNTT', unit_type: 'TEAM' },
          { id: 6, code: 'PKT_CD', name: 'Tổ Cơ Điện', unit_type: 'TEAM' },
        ],
      ])
      // 5th query: enclosing companies of /1/4/
      .mockResolvedValueOnce([[{ code: 'CT00001' }]])
      // 6th query: nearest company for primary position (/1/32/2/) -> CT_1
      .mockResolvedValueOnce([[{ id: 32, code: 'CT_1', tree_path: '/1/32/' }]])
      // 7th query: all departments inside CT_1
      .mockResolvedValueOnce([[{ name: 'Khối Sản Xuất', unit_type: 'DIVISION' }, { name: 'PX1', unit_type: 'DEPARTMENT' }]]);

    const scope = await service.getUserOrgAuthorizationScope('TPKT01');

    expect(scope.derivedRole).toBe('manager');
    expect(scope.highestRankOrder).toBe(50);
    expect(scope.allowedDepartments).toEqual(
      expect.arrayContaining(['Khối Sản Xuất', 'PX1', 'PX2', 'Kỹ Thuật', 'Nhóm CNTT', 'Tổ Cơ Điện']),
    );
    expect(scope.managedCompanyCodes).toEqual(expect.arrayContaining(['CT00001', 'CT_1']));
    expect(scope.activePositions).toHaveLength(2);
  });
});
