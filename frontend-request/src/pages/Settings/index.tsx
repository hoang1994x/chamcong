import React, { useState, useEffect, useMemo } from 'react';
import { useDispatch } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
    Shield,
    ListChecks,
    Plus,
    UserCog,
    GitBranch,
    SlidersHorizontal,
    History,
    Building2,
    Package,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from '@/components/ui/dialog';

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
            toast.error('Không thể tải dữ liệu phân quyền. Vui lòng kiểm tra kết nối mạng!');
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
        toast.success(`Đã tạo phòng ban "${payload.name}" thành công!`);
        await refreshAllData();
    };

    const handleUpdateDepartment = async (
        oldName: string,
        payload: { newName?: string; description?: string; team_leader?: number | null },
    ) => {
        await updateDepartmentService(oldName, payload);
        toast.success(`Đã cập nhật phòng ban "${payload.newName || oldName}" thành công!`);
        await refreshAllData();
    };

    const handleDeleteDepartment = async (name: string, fallbackDepartment?: string) => {
        await deleteDepartmentService(name, fallbackDepartment);
        toast.success(`Đã xóa phòng ban "${name}" thành công!`);
        await refreshAllData();
    };

    const handleTransferRequestTypes = async (payload: {
        requestTypeIds: number[];
        targetDepartment: string;
        syncWorkflowDepartment: boolean;
    }) => {
        const res = await transferRequestTypesDepartmentService(payload);
        toast.success(
            res?.message ||
                `Đã chuyển ${payload.requestTypeIds.length} nghiệp vụ đề nghị sang phòng ban "${payload.targetDepartment}"!`,
        );
        await refreshAllData();
    };

    const handleQuickChangeDepartment = async (requestTypeId: number, targetDepartment: string) => {
        try {
            await transferRequestTypesDepartmentService({
                requestTypeIds: [requestTypeId],
                targetDepartment,
                syncWorkflowDepartment: true,
            });
            toast.success(`Đã chuyển đề nghị #${requestTypeId} sang phòng ban "${targetDepartment}" thành công!`);
            await refreshAllData();
        } catch (err: any) {
            toast.error(err.response?.data?.message || err.message || 'Lỗi khi chuyển phòng ban');
        }
    };

    // --- Xử lý RequestType ---
    const handleSaveRequestType = async (payload: any) => {
        if (selectedRequestType?.id) {
            await updateRequestTypeService(selectedRequestType.id, payload);
            toast.success(`Đã cập nhật loại đề nghị "${payload.name}" thành công!`);
        } else {
            await createRequestTypeService(payload);
            toast.success(`Đã tạo mới loại đề nghị "${payload.name}" thành công!`);
        }
        await refreshAllData();
        dispatch(fetchDepartments() as any);
    };

    const handleConfirmDeleteRequestType = async () => {
        if (!requestTypeToDelete) return;
        try {
            await deleteRequestTypeService(requestTypeToDelete.id);
            toast.success(`Đã xóa loại đề nghị "${requestTypeToDelete.name}" thành công!`);
            setDeleteRequestTypeConfirmOpen(false);
            setRequestTypeToDelete(null);
            await refreshAllData();
            dispatch(fetchDepartments() as any);
        } catch (err: any) {
            toast.error(err.response?.data?.message || err.message || 'Lỗi khi xóa loại đề nghị');
        }
    };

    // --- Xử lý Role ---
    const handleSaveRole = async (roleData: any) => {
        if (roleData.id) {
            await updateRole(roleData.id, roleData);
            toast.success(`Đã cập nhật vai trò "${roleData.name}" thành công!`);
        } else {
            await createRole(roleData);
            toast.success(`Đã tạo mới vai trò "${roleData.name}" thành công!`);
        }
        await fetchRbacAndUsers();
    };

    const handleConfirmDeleteRole = async () => {
        if (!roleToDelete) return;
        try {
            await deleteRole(roleToDelete.id);
            toast.success(`Đã xóa vai trò "${roleToDelete.name}" thành công!`);
            setDeleteConfirmOpen(false);
            setRoleToDelete(null);
            await fetchRbacAndUsers();
        } catch (err: any) {
            toast.error(err.response?.data?.error || err.message || 'Lỗi khi xóa vai trò');
        }
    };

    // --- Xử lý User Permissions ---
    const handleSaveUserPermissions = async (userId: any, roleIds: any, permissions: any) => {
        await Promise.all([
            assignRolesToUser(userId, roleIds),
            assignPermissionsToUser(userId, permissions),
        ]);
        toast.success('Đã lưu cấu hình phân quyền cho nhân viên thành công!');
        await fetchRbacAndUsers();
    };

    // --- Xử lý Workflow ---
    const handleSaveWorkflow = async (requestTypeId: any, data: any) => {
        await updateWorkflowService(requestTypeId, data);
        toast.success('Đã cập nhật quy trình phê duyệt thành công!');
        await refreshAllData();
    };

    const handleResetWorkflow = async (requestTypeId: any) => {
        await resetWorkflowToDefaultService(requestTypeId);
        toast.success('Đã khôi phục quy trình phê duyệt về mặc định!');
        await refreshAllData();
    };

    const handleNotify = (message: string, severity: 'success' | 'error' | 'info' | 'warning' = 'success') => {
        if (severity === 'error') toast.error(message);
        else if (severity === 'warning') toast.warning(message);
        else if (severity === 'info') toast.info(message);
        else toast.success(message);
    };

    const loading = loadingRbac || isLoadingTypes || isLoadingWorkflows;

    return (
        <div className="mx-auto min-h-screen max-w-[1400px] bg-slate-50 p-3 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                    Cài đặt hệ thống
                </h1>
                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                            setSelectedRole(null);
                            setRoleModalOpen(true);
                        }}
                    >
                        <Plus className="size-4" aria-hidden="true" />
                        Tạo vai trò
                    </Button>
                </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
                {loading && (
                    <div className="h-1 w-full overflow-hidden bg-primary/20">
                        <div className="h-full w-1/2 animate-pulse bg-primary" />
                    </div>
                )}

                <Tabs
                    value={String(currentTab)}
                    onValueChange={(val) => setCurrentTab(Number(val))}
                    className="gap-0"
                >
                    <div className="overflow-x-auto border-b border-border bg-card px-3">
                        <TabsList
                            variant="line"
                            className="inline-flex h-11 w-max min-w-full flex-nowrap items-center justify-start gap-1 bg-transparent p-0"
                        >
                            <TabsTrigger
                                value="0"
                                className="h-11 flex-none gap-1.5 whitespace-nowrap px-3 text-sm font-semibold after:bottom-0 data-[state=active]:text-primary data-[state=active]:after:bg-primary"
                            >
                                <SlidersHorizontal className="size-4" aria-hidden="true" />
                                Loại đề nghị
                            </TabsTrigger>
                            <TabsTrigger
                                value="1"
                                className="h-11 flex-none gap-1.5 whitespace-nowrap px-3 text-sm font-semibold after:bottom-0 data-[state=active]:text-primary data-[state=active]:after:bg-primary"
                            >
                                <Building2 className="size-4" aria-hidden="true" />
                                Phòng ban
                            </TabsTrigger>
                            <TabsTrigger
                                value="2"
                                className="h-11 flex-none gap-1.5 whitespace-nowrap px-3 text-sm font-semibold after:bottom-0 data-[state=active]:text-primary data-[state=active]:after:bg-primary"
                            >
                                <GitBranch className="size-4" aria-hidden="true" />
                                Luồng duyệt
                            </TabsTrigger>
                            <TabsTrigger
                                value="3"
                                className="h-11 flex-none gap-1.5 whitespace-nowrap px-3 text-sm font-semibold after:bottom-0 data-[state=active]:text-primary data-[state=active]:after:bg-primary"
                            >
                                <Package className="size-4" aria-hidden="true" />
                                Văn phòng phẩm
                            </TabsTrigger>
                            <TabsTrigger
                                value="4"
                                className="h-11 flex-none gap-1.5 whitespace-nowrap px-3 text-sm font-semibold after:bottom-0 data-[state=active]:text-primary data-[state=active]:after:bg-primary"
                            >
                                <Shield className="size-4" aria-hidden="true" />
                                Vai trò
                            </TabsTrigger>
                            <TabsTrigger
                                value="5"
                                className="h-11 flex-none gap-1.5 whitespace-nowrap px-3 text-sm font-semibold after:bottom-0 data-[state=active]:text-primary data-[state=active]:after:bg-primary"
                            >
                                <UserCog className="size-4" aria-hidden="true" />
                                Phân quyền
                            </TabsTrigger>
                            <TabsTrigger
                                value="6"
                                className="h-11 flex-none gap-1.5 whitespace-nowrap px-3 text-sm font-semibold after:bottom-0 data-[state=active]:text-primary data-[state=active]:after:bg-primary"
                            >
                                <ListChecks className="size-4" aria-hidden="true" />
                                Ma trận quyền
                            </TabsTrigger>
                            <TabsTrigger
                                value="7"
                                className="h-11 flex-none gap-1.5 whitespace-nowrap px-3 text-sm font-semibold after:bottom-0 data-[state=active]:text-primary data-[state=active]:after:bg-primary"
                            >
                                <History className="size-4" aria-hidden="true" />
                                Nhật ký
                            </TabsTrigger>
                        </TabsList>
                    </div>

                    <TabsContent value="0" className="mt-0">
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
                    </TabsContent>

                    <TabsContent value="1" className="mt-0">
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
                    </TabsContent>

                    <TabsContent value="2" className="mt-0">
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
                    </TabsContent>

                    <TabsContent value="3" className="mt-0">
                        {currentTab === 3 && <StationeryItemsTab onNotify={handleNotify} />}
                    </TabsContent>

                    <TabsContent value="4" className="mt-0">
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
                    </TabsContent>

                    <TabsContent value="5" className="mt-0">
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
                    </TabsContent>

                    <TabsContent value="6" className="mt-0">
                        {currentTab === 6 && <PermissionMatrixTab permissionsGrouped={permissionsGrouped} />}
                    </TabsContent>

                    <TabsContent value="7" className="mt-0">
                        {currentTab === 7 && <AuditLogsTab />}
                    </TabsContent>
                </Tabs>
            </div>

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
            <Dialog open={deleteRequestTypeConfirmOpen} onOpenChange={setDeleteRequestTypeConfirmOpen}>
                <DialogContent className="sm:max-w-[460px]">
                    <DialogHeader>
                        <DialogTitle>Xác nhận xóa loại đề nghị?</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-2 text-sm">
                        <p className="text-foreground">
                            Bạn có chắc chắn muốn xóa loại đề nghị <strong>{requestTypeToDelete?.name}</strong> (#
                            {requestTypeToDelete?.id})?
                        </p>
                        <p className="text-muted-foreground">
                            Lưu ý: Chỉ có thể xóa nếu chưa có phiếu đề xuất nào phát sinh từ loại đề nghị này.
                        </p>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeleteRequestTypeConfirmOpen(false)}>
                            Hủy bỏ
                        </Button>
                        <Button variant="destructive" onClick={handleConfirmDeleteRequestType}>
                            Xóa loại đề nghị
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Dialog xác nhận xóa vai trò */}
            <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
                <DialogContent className="sm:max-w-[460px]">
                    <DialogHeader>
                        <DialogTitle>Xác nhận xóa vai trò?</DialogTitle>
                    </DialogHeader>
                    <div className="text-sm text-foreground">
                        Bạn có chắc chắn muốn xóa vai trò <strong>{roleToDelete?.name}</strong> ({roleToDelete?.code})?
                        Nhân sự đang được gán vai trò này sẽ bị thu hồi quyền tương ứng.
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeleteConfirmOpen(false)}>
                            Hủy bỏ
                        </Button>
                        <Button variant="destructive" onClick={handleConfirmDeleteRole}>
                            Xóa vai trò
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

export default Settings;
