import React, { useState, useEffect, useMemo } from 'react';
import { useDispatch } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import {
    Box,
    Typography,
    Paper,
    Tabs,
    Tab,
    Button,
    Alert,
    AlertColor,
    Snackbar,
    Card,
    CardContent,
    Grid,
    Avatar,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    LinearProgress,
} from '@mui/material';
import ShieldIcon from '@mui/icons-material/Shield';
import PeopleIcon from '@mui/icons-material/People';
import ListAltIcon from '@mui/icons-material/ListAlt';
import AddIcon from '@mui/icons-material/Add';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import ManageAccountsIcon from '@mui/icons-material/ManageAccounts';
import AccountTreeIcon from '@mui/icons-material/AccountTree';
import TuneIcon from '@mui/icons-material/Tune';
import HistoryEduIcon from '@mui/icons-material/HistoryEdu';
import BusinessIcon from '@mui/icons-material/Business';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';

import RoleModal from './RoleModal';
import UserPermissionModal from './UserPermissionModal';
import WorkflowConfigModal from './WorkflowConfigModal';
import RequestTypeModal from './RequestTypeModal';
import RequestTypesTab from './RequestTypesTab';
import DepartmentsTab from './DepartmentsTab';
import WorkflowsTab from './WorkflowsTab';
import StationeryItemsTab from './StationeryItemsTab';
import RolesTab from './RolesTab';
import UsersRbacTab from './UsersRbacTab';
import PermissionMatrixTab from './PermissionMatrixTab';
import AuditLogsTab from './AuditLogsTab';

import { fetchDepartments } from '../../redux/slice/departmentSlice';
import {
    useRequestTypesQuery,
    useWorkflowsQuery,
    REQUEST_TYPES_QUERY_KEY,
    WORKFLOWS_QUERY_KEY,
} from '../../hooks/queries';
import {
    getAllRoles,
    getAllPermissions,
    createRole,
    updateRole,
    deleteRole,
    assignRolesToUser,
    assignPermissionsToUser,
} from '../../services/rbacService';
import { getAllUsersService } from '../../services/usersService';
import {
    updateWorkflowService,
    resetWorkflowToDefaultService,
} from '../../services/workflowService';
import {
    createRequestTypeService,
    updateRequestTypeService,
    deleteRequestTypeService,
} from '../../services/requestTypeService';
import {
    getAllDepartment,
    createDepartmentService,
    updateDepartmentService,
    deleteDepartmentService,
    transferRequestTypesDepartmentService,
} from '../../services/departmentService';

function Settings() {
    const dispatch = useDispatch();
    const queryClient = useQueryClient();
    const [currentTab, setCurrentTab] = useState(0);

    // TanStack Query cho RequestTypes & Workflows
    const { data: queriedRequestTypes = [], isLoading: isLoadingTypes } = useRequestTypesQuery();
    const { data: queriedWorkflows = [], isLoading: isLoadingWorkflows } = useWorkflowsQuery();

    const requestTypes = useMemo(
        () => (Array.isArray(queriedRequestTypes) ? queriedRequestTypes : []),
        [queriedRequestTypes],
    );
    const workflows = useMemo(
        () => (Array.isArray(queriedWorkflows) ? queriedWorkflows : []),
        [queriedWorkflows],
    );

    // Dữ liệu Roles, Permissions, Users & Departments
    const [roles, setRoles] = useState<any[]>([]);
    const [permissionsAll, setPermissionsAll] = useState<any[]>([]);
    const [permissionsGrouped, setPermissionsGrouped] = useState<Record<string, any[]>>({});
    const [users, setUsers] = useState<any[]>([]);
    const [departmentsData, setDepartmentsData] = useState<any[]>([]);
    const [loadingRbac, setLoadingRbac] = useState(false);

    const [toast, setToast] = useState<{ open: boolean; message: string; severity: AlertColor }>({
        open: false,
        message: '',
        severity: 'success',
    });

    // Modals
    const [roleModalOpen, setRoleModalOpen] = useState(false);
    const [selectedRole, setSelectedRole] = useState<any>(null);
    const [userModalOpen, setUserModalOpen] = useState(false);
    const [selectedUser, setSelectedUser] = useState<any>(null);
    const [workflowModalOpen, setWorkflowModalOpen] = useState(false);
    const [selectedWorkflow, setSelectedWorkflow] = useState<any>(null);
    const [requestTypeModalOpen, setRequestTypeModalOpen] = useState(false);
    const [selectedRequestType, setSelectedRequestType] = useState<any>(null);
    const [initialDepartmentForModal, setInitialDepartmentForModal] = useState<string>('');

    // Dialog xác nhận xóa
    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
    const [roleToDelete, setRoleToDelete] = useState<any>(null);
    const [deleteRequestTypeConfirmOpen, setDeleteRequestTypeConfirmOpen] = useState(false);
    const [requestTypeToDelete, setRequestTypeToDelete] = useState<any>(null);

    const fetchRbacAndUsers = async () => {
        try {
            setLoadingRbac(true);
            const [rolesRes, permsRes, usersRes, deptsRes] = await Promise.all([
                getAllRoles(),
                getAllPermissions(),
                getAllUsersService(),
                getAllDepartment(),
            ]);

            setRoles((rolesRes as any)?.data || []);
            setPermissionsAll((permsRes as any)?.data?.all || []);
            setPermissionsGrouped((permsRes as any)?.data?.grouped || {});

            const rawUsers =
                (usersRes as any)?.result ||
                (usersRes as any)?.data ||
                (Array.isArray(usersRes) ? usersRes : []);
            setUsers(rawUsers);
            setDepartmentsData(Array.isArray(deptsRes) ? deptsRes : []);
        } catch (err) {
            console.error('Error fetching RBAC data:', err);
            setToast({
                open: true,
                message: 'Không thể tải dữ liệu phân quyền. Vui lòng kiểm tra kết nối mạng!',
                severity: 'error',
            });
        } finally {
            setLoadingRbac(false);
        }
    };

    const refreshAllData = async () => {
        await Promise.all([
            fetchRbacAndUsers(),
            queryClient.invalidateQueries({ queryKey: REQUEST_TYPES_QUERY_KEY }),
            queryClient.invalidateQueries({ queryKey: WORKFLOWS_QUERY_KEY }),
        ]);
        dispatch(fetchDepartments() as any);
    };

    useEffect(() => {
        fetchRbacAndUsers();
    }, []);

    const departmentsList = useMemo<string[]>(() => {
        const set = new Set<string>();
        departmentsData.forEach((d: any) => {
            const name = d.name || d.departmentName;
            if (name) set.add(name.trim());
        });
        users.forEach((u: any) => {
            if (u.department) set.add(u.department.trim());
        });
        requestTypes.forEach((rt: any) => {
            const dept = rt.despartmentName || rt.departmentName;
            if (dept) set.add(dept.trim());
        });
        return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
    }, [departmentsData, users, requestTypes]);

    // --- Xử lý Phòng ban & Chuyển Nghiệp vụ ---
    const handleCreateDepartment = async (payload: {
        name: string;
        description?: string;
        team_leader?: number | null;
    }) => {
        await createDepartmentService(payload);
        setToast({
            open: true,
            message: `Đã tạo phòng ban "${payload.name}" thành công!`,
            severity: 'success',
        });
        await refreshAllData();
    };

    const handleUpdateDepartment = async (
        oldName: string,
        payload: { newName?: string; description?: string; team_leader?: number | null },
    ) => {
        await updateDepartmentService(oldName, payload);
        setToast({
            open: true,
            message: `Đã cập nhật phòng ban "${payload.newName || oldName}" thành công!`,
            severity: 'success',
        });
        await refreshAllData();
    };

    const handleDeleteDepartment = async (name: string, fallbackDepartment?: string) => {
        await deleteDepartmentService(name, fallbackDepartment);
        setToast({
            open: true,
            message: `Đã xóa phòng ban "${name}" thành công!`,
            severity: 'success',
        });
        await refreshAllData();
    };

    const handleTransferRequestTypes = async (payload: {
        requestTypeIds: number[];
        targetDepartment: string;
        syncWorkflowDepartment: boolean;
    }) => {
        const res = await transferRequestTypesDepartmentService(payload);
        setToast({
            open: true,
            message:
                res?.message ||
                `Đã chuyển ${payload.requestTypeIds.length} nghiệp vụ đề nghị sang phòng ban "${payload.targetDepartment}"!`,
            severity: 'success',
        });
        await refreshAllData();
    };

    const handleQuickChangeDepartment = async (requestTypeId: number, targetDepartment: string) => {
        try {
            await transferRequestTypesDepartmentService({
                requestTypeIds: [requestTypeId],
                targetDepartment,
                syncWorkflowDepartment: true,
            });
            setToast({
                open: true,
                message: `Đã chuyển đề nghị #${requestTypeId} sang phòng ban "${targetDepartment}" thành công!`,
                severity: 'success',
            });
            await refreshAllData();
        } catch (err: any) {
            setToast({
                open: true,
                message: err.response?.data?.message || err.message || 'Lỗi khi chuyển phòng ban',
                severity: 'error',
            });
        }
    };

    // --- Xử lý RequestType ---
    const handleSaveRequestType = async (payload: any) => {
        if (selectedRequestType?.id) {
            await updateRequestTypeService(selectedRequestType.id, payload);
            setToast({
                open: true,
                message: `Đã cập nhật loại đề nghị "${payload.name}" thành công!`,
                severity: 'success',
            });
        } else {
            await createRequestTypeService(payload);
            setToast({
                open: true,
                message: `Đã tạo mới loại đề nghị "${payload.name}" thành công!`,
                severity: 'success',
            });
        }
        await refreshAllData();
        dispatch(fetchDepartments() as any);
    };

    const handleConfirmDeleteRequestType = async () => {
        if (!requestTypeToDelete) return;
        try {
            await deleteRequestTypeService(requestTypeToDelete.id);
            setToast({
                open: true,
                message: `Đã xóa loại đề nghị "${requestTypeToDelete.name}" thành công!`,
                severity: 'success',
            });
            setDeleteRequestTypeConfirmOpen(false);
            setRequestTypeToDelete(null);
            await refreshAllData();
            dispatch(fetchDepartments() as any);
        } catch (err: any) {
            setToast({
                open: true,
                message: err.response?.data?.message || err.message || 'Lỗi khi xóa loại đề nghị',
                severity: 'error',
            });
        }
    };

    // --- Xử lý Role ---
    const handleSaveRole = async (roleData: any) => {
        if (roleData.id) {
            await updateRole(roleData.id, roleData);
            setToast({
                open: true,
                message: `Đã cập nhật vai trò "${roleData.name}" thành công!`,
                severity: 'success',
            });
        } else {
            await createRole(roleData);
            setToast({
                open: true,
                message: `Đã tạo mới vai trò "${roleData.name}" thành công!`,
                severity: 'success',
            });
        }
        await fetchRbacAndUsers();
    };

    const handleConfirmDeleteRole = async () => {
        if (!roleToDelete) return;
        try {
            await deleteRole(roleToDelete.id);
            setToast({
                open: true,
                message: `Đã xóa vai trò "${roleToDelete.name}" thành công!`,
                severity: 'success',
            });
            setDeleteConfirmOpen(false);
            setRoleToDelete(null);
            await fetchRbacAndUsers();
        } catch (err: any) {
            setToast({
                open: true,
                message: err.response?.data?.error || err.message || 'Lỗi khi xóa vai trò',
                severity: 'error',
            });
        }
    };

    // --- Xử lý User Permissions ---
    const handleSaveUserPermissions = async (userId: any, roleIds: any, permissions: any) => {
        await Promise.all([
            assignRolesToUser(userId, roleIds),
            assignPermissionsToUser(userId, permissions),
        ]);
        setToast({
            open: true,
            message: 'Đã lưu cấu hình phân quyền cho nhân viên thành công!',
            severity: 'success',
        });
        await fetchRbacAndUsers();
    };

    // --- Xử lý Workflow ---
    const handleSaveWorkflow = async (requestTypeId: any, data: any) => {
        await updateWorkflowService(requestTypeId, data);
        setToast({
            open: true,
            message: 'Đã cập nhật quy trình phê duyệt thành công!',
            severity: 'success',
        });
        await refreshAllData();
    };

    const handleResetWorkflow = async (requestTypeId: any) => {
        await resetWorkflowToDefaultService(requestTypeId);
        setToast({
            open: true,
            message: 'Đã khôi phục quy trình phê duyệt về mặc định!',
            severity: 'success',
        });
        await refreshAllData();
    };

    const loading = loadingRbac || isLoadingTypes || isLoadingWorkflows;

    return (
        <Box sx={{ p: { xs: 1.5, sm: 3 }, maxWidth: 1400, mx: 'auto', minHeight: '100vh', backgroundColor: '#f8fafc' }}>
            {/* Banner Header */}
            <Paper
                elevation={0}
                sx={{
                    p: 3,
                    mb: 3,
                    borderRadius: 3,
                    background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 50%, #3b82f6 100%)',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 2,
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Avatar sx={{ width: 54, height: 54, bgcolor: 'rgba(255,255,255,0.2)' }}>
                        <AdminPanelSettingsIcon sx={{ fontSize: 32, color: '#fff' }} aria-hidden="true" />
                    </Avatar>
                    <Box>
                        <Typography variant="h5" fontWeight="bold">
                            Cài Đặt Hệ Thống & Quản Trị Động
                        </Typography>
                        <Typography variant="body2" sx={{ opacity: 0.9, mt: 0.5 }}>
                            Cấu hình loại đề nghị động, biểu mẫu form, luồng phê duyệt và phân quyền nhân sự
                        </Typography>
                    </Box>
                </Box>

                <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                    <Button
                        variant="contained"
                        startIcon={<AddIcon aria-hidden="true" />}
                        onClick={() => {
                            setSelectedRequestType(null);
                            setRequestTypeModalOpen(true);
                        }}
                        sx={{
                            backgroundColor: '#fff',
                            color: '#1e3a8a',
                            fontWeight: '600',
                            textTransform: 'none',
                            '&:hover': { backgroundColor: '#f1f5f9' },
                        }}
                    >
                        Thêm Loại Đề Nghị Mới
                    </Button>
                    <Button
                        variant="outlined"
                        startIcon={<AddIcon aria-hidden="true" />}
                        onClick={() => {
                            setSelectedRole(null);
                            setRoleModalOpen(true);
                        }}
                        sx={{
                            backgroundColor: 'rgba(255,255,255,0.15)',
                            borderColor: 'rgba(255,255,255,0.6)',
                            color: '#fff',
                            fontWeight: '600',
                            textTransform: 'none',
                            '&:hover': {
                                backgroundColor: 'rgba(255,255,255,0.25)',
                                borderColor: '#fff',
                            },
                        }}
                    >
                        Tạo Vai Trò Mới
                    </Button>
                </Box>
            </Paper>

            {/* Thống kê nhanh */}
            <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid item xs={6} sm={3}>
                    <Card elevation={0} sx={{ borderRadius: 2, border: '1px solid #e2e8f0' }}>
                        <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 2 }}>
                            <Avatar sx={{ bgcolor: '#e0f2fe', color: '#0284c7' }}>
                                <TuneIcon aria-hidden="true" />
                            </Avatar>
                            <Box>
                                <Typography variant="h6" fontWeight="bold">
                                    {requestTypes.length}
                                </Typography>
                                <Typography variant="body2" color="text.secondary">
                                    Loại đề nghị động
                                </Typography>
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={6} sm={3}>
                    <Card elevation={0} sx={{ borderRadius: 2, border: '1px solid #e2e8f0' }}>
                        <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 2 }}>
                            <Avatar sx={{ bgcolor: '#f3e8ff', color: '#7e22ce' }}>
                                <AccountTreeIcon aria-hidden="true" />
                            </Avatar>
                            <Box>
                                <Typography variant="h6" fontWeight="bold">
                                    {workflows.length}
                                </Typography>
                                <Typography variant="body2" color="text.secondary">
                                    Luồng duyệt cấu hình
                                </Typography>
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={6} sm={3}>
                    <Card elevation={0} sx={{ borderRadius: 2, border: '1px solid #e2e8f0' }}>
                        <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 2 }}>
                            <Avatar sx={{ bgcolor: '#dbeafe', color: '#1d4ed8' }}>
                                <ShieldIcon aria-hidden="true" />
                            </Avatar>
                            <Box>
                                <Typography variant="h6" fontWeight="bold">
                                    {roles.length}
                                </Typography>
                                <Typography variant="body2" color="text.secondary">
                                    Vai trò hệ thống
                                </Typography>
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={6} sm={3}>
                    <Card elevation={0} sx={{ borderRadius: 2, border: '1px solid #e2e8f0' }}>
                        <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 2 }}>
                            <Avatar sx={{ bgcolor: '#fef3c7', color: '#b45309' }}>
                                <PeopleIcon aria-hidden="true" />
                            </Avatar>
                            <Box>
                                <Typography variant="h6" fontWeight="bold">
                                    {users.length}
                                </Typography>
                                <Typography variant="body2" color="text.secondary">
                                    Nhân sự hệ thống
                                </Typography>
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            {/* Khung nội dung chính với 6 Tabs Modular */}
            <Paper elevation={0} sx={{ borderRadius: 3, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
                {loading && <LinearProgress />}
                <Tabs
                    value={currentTab}
                    onChange={(_e, val) => setCurrentTab(val)}
                    variant="scrollable"
                    scrollButtons="auto"
                    sx={{
                        px: 3,
                        pt: 1,
                        borderBottom: 1,
                        borderColor: 'divider',
                        backgroundColor: '#fff',
                    }}
                >
                    <Tab
                        icon={<TuneIcon aria-hidden="true" />}
                        iconPosition="start"
                        label="1. Loại Đề Nghị & Biểu Mẫu"
                        sx={{ fontWeight: '600' }}
                    />
                    <Tab
                        icon={<BusinessIcon aria-hidden="true" />}
                        iconPosition="start"
                        label="2. Phòng Ban & Phân Bổ Nghiệp Vụ"
                        sx={{ fontWeight: '600' }}
                    />
                    <Tab
                        icon={<AccountTreeIcon aria-hidden="true" />}
                        iconPosition="start"
                        label="3. Cấu hình Luồng Duyệt (Workflows)"
                        sx={{ fontWeight: '600' }}
                    />
                    <Tab
                        icon={<Inventory2OutlinedIcon aria-hidden="true" />}
                        iconPosition="start"
                        label="4. Danh Mục Văn Phòng Phẩm"
                        sx={{ fontWeight: '600' }}
                    />
                    <Tab
                        icon={<ShieldIcon aria-hidden="true" />}
                        iconPosition="start"
                        label="5. Vai trò & Nhóm quyền"
                        sx={{ fontWeight: '600' }}
                    />
                    <Tab
                        icon={<ManageAccountsIcon aria-hidden="true" />}
                        iconPosition="start"
                        label="6. Phân quyền Nhân sự"
                        sx={{ fontWeight: '600' }}
                    />
                    <Tab
                        icon={<ListAltIcon aria-hidden="true" />}
                        iconPosition="start"
                        label="7. Ma trận Quyền chức năng"
                        sx={{ fontWeight: '600' }}
                    />
                    <Tab
                        icon={<HistoryEduIcon aria-hidden="true" />}
                        iconPosition="start"
                        label="8. Nhật ký Kiểm toán"
                        sx={{ fontWeight: '600' }}
                    />
                </Tabs>

                {currentTab === 0 && (
                    <RequestTypesTab
                        requestTypes={requestTypes}
                        workflows={workflows}
                        departmentsList={departmentsList}
                        onCreateRequestType={() => {
                            setSelectedRequestType(null);
                            setInitialDepartmentForModal('');
                            setRequestTypeModalOpen(true);
                        }}
                        onEditRequestType={(rt) => {
                            setSelectedRequestType(rt);
                            setInitialDepartmentForModal('');
                            setRequestTypeModalOpen(true);
                        }}
                        onConfigureWorkflow={(wf) => {
                            setSelectedWorkflow(wf);
                            setWorkflowModalOpen(true);
                        }}
                        onDeleteRequestType={(rt) => {
                            setRequestTypeToDelete(rt);
                            setDeleteRequestTypeConfirmOpen(true);
                        }}
                        onQuickChangeDepartment={handleQuickChangeDepartment}
                    />
                )}

                {currentTab === 1 && (
                    <DepartmentsTab
                        departments={departmentsData}
                        requestTypes={requestTypes}
                        users={users}
                        onCreateDepartment={handleCreateDepartment}
                        onUpdateDepartment={handleUpdateDepartment}
                        onDeleteDepartment={handleDeleteDepartment}
                        onTransferRequestTypes={handleTransferRequestTypes}
                        onCreateRequestTypeForDepartment={(deptName) => {
                            setSelectedRequestType(null);
                            setInitialDepartmentForModal(deptName);
                            setRequestTypeModalOpen(true);
                        }}
                        onEditRequestType={(rt) => {
                            setSelectedRequestType(rt);
                            setInitialDepartmentForModal('');
                            setRequestTypeModalOpen(true);
                        }}
                    />
                )}

                {currentTab === 2 && (
                    <WorkflowsTab
                        workflows={workflows}
                        departmentsList={departmentsList}
                        onConfigureWorkflow={(wf) => {
                            setSelectedWorkflow(wf);
                            setWorkflowModalOpen(true);
                        }}
                        onResetWorkflow={handleResetWorkflow}
                    />
                )}

                {currentTab === 3 && (
                    <StationeryItemsTab
                        onNotify={(message, severity = 'success') =>
                            setToast({
                                open: true,
                                message,
                                severity,
                            })
                        }
                    />
                )}

                {currentTab === 4 && (
                    <RolesTab
                        roles={roles}
                        onEditRole={(role) => {
                            setSelectedRole(role);
                            setRoleModalOpen(true);
                        }}
                        onDeleteRole={(role) => {
                            setRoleToDelete(role);
                            setDeleteConfirmOpen(true);
                        }}
                    />
                )}

                {currentTab === 5 && (
                    <UsersRbacTab
                        users={users}
                        departmentsList={departmentsList}
                        onAssignPermissions={(u) => {
                            setSelectedUser(u);
                            setUserModalOpen(true);
                        }}
                    />
                )}

                {currentTab === 6 && <PermissionMatrixTab permissionsGrouped={permissionsGrouped} />}

                {currentTab === 7 && <AuditLogsTab />}
            </Paper>

            {/* Modal tạo & sửa Loại đề nghị + Form builder */}
            <RequestTypeModal
                open={requestTypeModalOpen}
                onClose={() => setRequestTypeModalOpen(false)}
                requestType={selectedRequestType}
                workflow={workflows.find((w: any) => w.request_type_id === Number(selectedRequestType?.id))}
                departments={departmentsList}
                initialDepartment={initialDepartmentForModal}
                roles={roles}
                users={users}
                onSave={handleSaveRequestType}
            />

            {/* Modal chỉnh sửa Vai trò */}
            <RoleModal
                open={roleModalOpen}
                onClose={() => setRoleModalOpen(false)}
                role={selectedRole}
                permissionsGrouped={permissionsGrouped}
                onSave={handleSaveRole}
            />

            {/* Modal phân quyền Nhân sự */}
            <UserPermissionModal
                open={userModalOpen}
                onClose={() => setUserModalOpen(false)}
                user={selectedUser}
                rolesList={roles}
                permissionsAll={permissionsAll}
                permissionsGrouped={permissionsGrouped}
                onSave={handleSaveUserPermissions}
            />

            {/* Modal cấu hình Luồng Phê Duyệt */}
            <WorkflowConfigModal
                open={workflowModalOpen}
                onClose={() => setWorkflowModalOpen(false)}
                workflow={selectedWorkflow}
                roles={roles}
                users={users}
                onSave={handleSaveWorkflow}
                onResetDefault={handleResetWorkflow}
            />

            {/* Dialog xác nhận xóa loại đề nghị */}
            <Dialog open={deleteRequestTypeConfirmOpen} onClose={() => setDeleteRequestTypeConfirmOpen(false)}>
                <DialogTitle>Xác nhận xóa loại đề nghị?</DialogTitle>
                <DialogContent>
                    <Typography>
                        Bạn có chắc chắn muốn xóa loại đề nghị <strong>{requestTypeToDelete?.name}</strong> (#
                        {requestTypeToDelete?.id})?
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                        Lưu ý: Chỉ có thể xóa nếu chưa có phiếu đề xuất nào phát sinh từ loại đề nghị này.
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeleteRequestTypeConfirmOpen(false)} color="inherit">
                        Hủy bỏ
                    </Button>
                    <Button onClick={handleConfirmDeleteRequestType} color="error" variant="contained">
                        Xóa loại đề nghị
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Dialog xác nhận xóa vai trò */}
            <Dialog open={deleteConfirmOpen} onClose={() => setDeleteConfirmOpen(false)}>
                <DialogTitle>Xác nhận xóa vai trò?</DialogTitle>
                <DialogContent>
                    <Typography>
                        Bạn có chắc chắn muốn xóa vai trò <strong>{roleToDelete?.name}</strong> ({roleToDelete?.code})?
                        Nhân sự đang được gán vai trò này sẽ bị thu hồi quyền tương ứng.
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeleteConfirmOpen(false)} color="inherit">
                        Hủy bỏ
                    </Button>
                    <Button onClick={handleConfirmDeleteRole} color="error" variant="contained">
                        Xóa vai trò
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Thông báo Snackbar */}
            <Snackbar
                open={toast.open}
                autoHideDuration={4000}
                onClose={() => setToast((prev) => ({ ...prev, open: false }))}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <Alert
                    onClose={() => setToast((prev) => ({ ...prev, open: false }))}
                    severity={toast.severity}
                    sx={{ width: '100%', boxShadow: 3 }}
                >
                    {toast.message}
                </Alert>
            </Snackbar>
        </Box>
    );
}

export default Settings;
