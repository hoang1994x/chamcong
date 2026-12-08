import React, { useState, useMemo, useDeferredValue } from 'react';
import {
    Box,
    Typography,
    Paper,
    Button,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Chip,
    TextField,
    InputAdornment,
    Avatar,
    MenuItem,
    Select,
    FormControl,
    InputLabel,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import SecurityIcon from '@mui/icons-material/Security';

interface UsersRbacTabProps {
    users: any[];
    departmentsList: string[];
    onAssignPermissions: (user: any) => void;
}

const UsersRbacTab: React.FC<UsersRbacTabProps> = ({
    users,
    departmentsList,
    onAssignPermissions,
}) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedDeptFilter, setSelectedDeptFilter] = useState('ALL');
    const deferredSearch = useDeferredValue(searchTerm);

    const filteredUsers = useMemo(() => {
        const term = deferredSearch.toLowerCase().trim();
        return users.filter((u) => {
            const matchesDept = selectedDeptFilter === 'ALL' || u.department === selectedDeptFilter;
            const matchesSearch =
                !term ||
                (u.name && u.name.toLowerCase().includes(term)) ||
                (u.email && u.email.toLowerCase().includes(term)) ||
                (u.employee_code && u.employee_code.toLowerCase().includes(term));
            return matchesDept && matchesSearch;
        });
    }, [users, deferredSearch, selectedDeptFilter]);

    return (
        <Box sx={{ p: { xs: 1.5, sm: 2.5, md: 3 } }}>
            <Box sx={{ display: 'flex', gap: 1.5, mb: 3, flexWrap: 'wrap', alignItems: 'center' }}>
                <TextField
                    size="small"
                    placeholder="Tìm theo tên, email hoặc mã nhân viên..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    InputProps={{
                        startAdornment: (
                            <InputAdornment position="start">
                                <SearchIcon fontSize="small" aria-hidden="true" />
                            </InputAdornment>
                        ),
                    }}
                    sx={{ minWidth: { xs: '100%', sm: 280, md: 320 }, flex: { xs: '1 1 100%', sm: '0 1 auto' }, bgcolor: '#fff' }}
                />

                <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 190 }, flex: { xs: '1 1 100%', sm: '0 1 auto' }, bgcolor: '#fff' }}>
                    <InputLabel>Lọc theo phòng ban</InputLabel>
                    <Select
                        value={selectedDeptFilter}
                        label="Lọc theo phòng ban"
                        onChange={(e) => setSelectedDeptFilter(e.target.value)}
                    >
                        <MenuItem value="ALL">Tất cả phòng ban</MenuItem>
                        {departmentsList.map((dept) => (
                            <MenuItem key={dept} value={dept}>
                                {dept}
                            </MenuItem>
                        ))}
                    </Select>
                </FormControl>

                <Typography variant="body2" color="text.secondary" sx={{ ml: 'auto' }}>
                    Hiển thị <strong>{filteredUsers.length}</strong> nhân sự
                </Typography>
            </Box>

            <TableContainer
                component={Paper}
                elevation={0}
                sx={{ border: '1px solid #e2e8f0', borderRadius: 2 }}
            >
                <Table>
                    <TableHead sx={{ backgroundColor: '#f8fafc' }}>
                        <TableRow>
                            <TableCell sx={{ fontWeight: 'bold' }}>Nhân sự</TableCell>
                            <TableCell sx={{ fontWeight: 'bold' }}>Mã NV</TableCell>
                            <TableCell sx={{ fontWeight: 'bold' }}>Phòng ban & Chức danh</TableCell>
                            <TableCell sx={{ fontWeight: 'bold' }}>Vai trò đảm nhiệm</TableCell>
                            <TableCell sx={{ fontWeight: 'bold' }}>Quyền bổ sung</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', textAlign: 'right' }}>Thao tác</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {filteredUsers.map((u) => (
                            <TableRow key={u.id} hover>
                                <TableCell>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                        <Avatar
                                            src={u.avatar}
                                            alt={u.name}
                                            sx={{ width: 36, height: 36, bgcolor: '#e2e8f0' }}
                                        >
                                            {u.name?.charAt(0)}
                                        </Avatar>
                                        <Box>
                                            <Typography variant="body2" fontWeight="600">
                                                {u.name}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary">
                                                {u.email}
                                            </Typography>
                                        </Box>
                                    </Box>
                                </TableCell>
                                <TableCell sx={{ fontFamily: 'monospace' }}>{u.employee_code || '-'}</TableCell>
                                <TableCell>
                                    <Typography variant="body2">{u.department || 'Chưa gán'}</Typography>
                                    <Typography variant="caption" color="text.secondary">
                                        {u.position || 'Nhân viên'}
                                    </Typography>
                                </TableCell>
                                <TableCell>
                                    <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                                        {u.roles?.length > 0 ? (
                                            u.roles.map((r: any) => (
                                                <Chip
                                                    key={r.id}
                                                    label={r.name}
                                                    size="small"
                                                    color="primary"
                                                    variant="outlined"
                                                    sx={{ fontWeight: '500' }}
                                                />
                                            ))
                                        ) : (
                                            <Typography variant="caption" color="text.secondary">
                                                Mặc định (STAFF)
                                            </Typography>
                                        )}
                                    </Box>
                                </TableCell>
                                <TableCell>
                                    {u.userPermissions?.length > 0 ? (
                                        <Chip
                                            label={`${u.userPermissions.length} quyền riêng`}
                                            size="small"
                                            color="secondary"
                                            variant="filled"
                                        />
                                    ) : (
                                        <Typography variant="caption" color="text.secondary">
                                            Theo vai trò
                                        </Typography>
                                    )}
                                </TableCell>
                                <TableCell sx={{ textAlign: 'right' }}>
                                    <Button
                                        variant="outlined"
                                        size="small"
                                        startIcon={<SecurityIcon aria-hidden="true" />}
                                        onClick={() => onAssignPermissions(u)}
                                        sx={{ textTransform: 'none', borderRadius: 2 }}
                                    >
                                        Phân quyền
                                    </Button>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
        </Box>
    );
};

export default UsersRbacTab;
