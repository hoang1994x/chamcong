import React from 'react';
import {
    Box,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Chip,
    IconButton,
    Tooltip,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';

interface RolesTabProps {
    roles: any[];
    onEditRole: (role: any) => void;
    onDeleteRole: (role: any) => void;
}

const RolesTab: React.FC<RolesTabProps> = ({ roles, onEditRole, onDeleteRole }) => {
    return (
        <Box sx={{ p: 3 }}>
            <TableContainer
                component={Paper}
                elevation={0}
                sx={{ border: '1px solid #e2e8f0', borderRadius: 2 }}
            >
                <Table>
                    <TableHead sx={{ backgroundColor: '#f8fafc' }}>
                        <TableRow>
                            <TableCell sx={{ fontWeight: 'bold' }}>Tên vai trò</TableCell>
                            <TableCell sx={{ fontWeight: 'bold' }}>Mã vai trò</TableCell>
                            <TableCell sx={{ fontWeight: 'bold' }}>Mô tả nhiệm vụ</TableCell>
                            <TableCell sx={{ fontWeight: 'bold' }}>Loại vai trò</TableCell>
                            <TableCell sx={{ fontWeight: 'bold' }}>Số quyền gán</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', textAlign: 'right' }}>Thao tác</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {roles.map((role) => (
                            <TableRow key={role.id} hover>
                                <TableCell sx={{ fontWeight: '600', color: '#1e293b' }}>
                                    {role.name}
                                </TableCell>
                                <TableCell>
                                    <Chip
                                        label={role.code}
                                        size="small"
                                        sx={{
                                            fontFamily: 'monospace',
                                            fontWeight: 'bold',
                                            backgroundColor: '#f1f5f9',
                                        }}
                                    />
                                </TableCell>
                                <TableCell sx={{ color: '#475569' }}>{role.description || '-'}</TableCell>
                                <TableCell>
                                    <Chip
                                        label={role.is_system ? 'Mặc định hệ thống' : 'Tùy chỉnh'}
                                        color={role.is_system ? 'primary' : 'default'}
                                        size="small"
                                        variant={role.is_system ? 'filled' : 'outlined'}
                                    />
                                </TableCell>
                                <TableCell>
                                    <Chip
                                        label={`${role.permissions?.length || 0} quyền`}
                                        size="small"
                                        sx={{ bgcolor: '#ecfdf5', color: '#047857', fontWeight: 'bold' }}
                                    />
                                </TableCell>
                                <TableCell sx={{ textAlign: 'right' }}>
                                    <Tooltip title="Chỉnh sửa vai trò">
                                        <IconButton
                                            color="primary"
                                            aria-label={`Chỉnh sửa vai trò ${role.name}`}
                                            onClick={() => onEditRole(role)}
                                        >
                                            <EditIcon fontSize="small" />
                                        </IconButton>
                                    </Tooltip>
                                    {!role.is_system && (
                                        <Tooltip title="Xóa vai trò">
                                            <IconButton
                                                color="error"
                                                aria-label={`Xóa vai trò ${role.name}`}
                                                onClick={() => onDeleteRole(role)}
                                            >
                                                <DeleteIcon fontSize="small" />
                                            </IconButton>
                                        </Tooltip>
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
        </Box>
    );
};

export default RolesTab;
