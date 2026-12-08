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
    IconButton,
    TextField,
    InputAdornment,
    Tooltip,
    MenuItem,
    Select,
    FormControl,
    InputLabel,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import SearchIcon from '@mui/icons-material/Search';
import AccountTreeIcon from '@mui/icons-material/AccountTree';
import { getApproverTypeShortLabel } from '../../constants/workflow.constants';
import { getEffectiveFormFields, getCustomExtraFields } from '../../constants/defaultFormSchemas.constants';

interface RequestTypesTabProps {
    requestTypes: any[];
    workflows: any[];
    departmentsList: string[];
    onCreateRequestType: () => void;
    onEditRequestType: (rt: any) => void;
    onConfigureWorkflow: (wf: any) => void;
    onDeleteRequestType: (rt: any) => void;
    onQuickChangeDepartment?: (requestTypeId: number, targetDepartment: string) => Promise<void>;
}

const RequestTypesTab: React.FC<RequestTypesTabProps> = ({
    requestTypes,
    workflows,
    departmentsList,
    onCreateRequestType,
    onEditRequestType,
    onConfigureWorkflow,
    onDeleteRequestType,
    onQuickChangeDepartment,
}) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedDeptFilter, setSelectedDeptFilter] = useState('ALL');
    const deferredSearch = useDeferredValue(searchTerm);

    const filteredRequestTypes = useMemo(() => {
        const term = deferredSearch.toLowerCase().trim();
        return requestTypes.filter((rt) => {
            const dept = rt.despartmentName || rt.departmentName || '';
            const matchesDept = selectedDeptFilter === 'ALL' || dept === selectedDeptFilter;
            const matchesSearch =
                !term ||
                (rt.name && rt.name.toLowerCase().includes(term)) ||
                (rt.path && rt.path.toLowerCase().includes(term)) ||
                (dept && dept.toLowerCase().includes(term));
            return matchesDept && matchesSearch;
        });
    }, [requestTypes, deferredSearch, selectedDeptFilter]);

    return (
        <Box sx={{ p: { xs: 1.5, sm: 2.5, md: 3 } }}>
            <Box
                sx={{
                    display: 'flex',
                    gap: 2,
                    mb: 2.5,
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                }}
            >
                <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', flex: 1 }}>
                    <TextField
                        size="small"
                        placeholder="Tìm loại đề nghị theo tên hoặc đường dẫn..."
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
                </Box>

                <Button
                    variant="contained"
                    startIcon={<AddIcon aria-hidden="true" />}
                    onClick={onCreateRequestType}
                    sx={{ textTransform: 'none', fontWeight: 600 }}
                >
                    Thêm Loại Đề Nghị
                </Button>
            </Box>

            <TableContainer
                component={Paper}
                elevation={0}
                sx={{ border: '1px solid #e2e8f0', borderRadius: 2 }}
            >
                <Table>
                    <TableHead sx={{ backgroundColor: '#f8fafc' }}>
                        <TableRow>
                            <TableCell sx={{ fontWeight: 'bold', width: 70 }}>ID</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', width: 240 }}>Loại Đề Nghị</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', width: 150 }}>Phòng Ban Tiếp Nhận</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', width: 140 }}>Biểu Mẫu Form</TableCell>
                            <TableCell sx={{ fontWeight: 'bold' }}>Quy Trình & Các Cấp Duyệt</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', width: 130 }}>Thời Hạn</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', width: 180, textAlign: 'center' }}>
                                Thao Tác
                            </TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {filteredRequestTypes.map((rt) => {
                            const wf = workflows.find((w) => w.request_type_id === Number(rt.id));
                            const stepsList = wf && Array.isArray(wf.steps) ? wf.steps : [];
                            const effectiveFields = getEffectiveFormFields(rt);
                            const customExtraFields = getCustomExtraFields(rt);
                            const totalFieldsCount = effectiveFields.length;

                            return (
                                <TableRow key={rt.id} hover>
                                    <TableCell sx={{ fontWeight: 'bold', color: '#64748b' }}>
                                        #{rt.id}
                                    </TableCell>
                                    <TableCell>
                                        <Typography fontWeight="600" sx={{ color: '#0f172a' }}>
                                            {rt.name}
                                        </Typography>
                                        <Typography
                                            variant="caption"
                                            sx={{ color: '#2563eb', fontFamily: 'monospace' }}
                                        >
                                            {rt.path || '-'}
                                        </Typography>
                                    </TableCell>
                                    <TableCell>
                                        {onQuickChangeDepartment ? (
                                            <Tooltip title="Bấm để chuyển nhanh đề nghị này sang phòng ban khác" arrow>
                                                <Select
                                                    size="small"
                                                    value={rt.despartmentName || rt.departmentName || 'Chung'}
                                                    onChange={(e) => {
                                                        const newDept = e.target.value;
                                                        const currentDept =
                                                            rt.despartmentName || rt.departmentName || 'Chung';
                                                        if (newDept && newDept !== currentDept) {
                                                            onQuickChangeDepartment(Number(rt.id), newDept);
                                                        }
                                                    }}
                                                    sx={{
                                                        fontSize: '0.8rem',
                                                        fontWeight: 700,
                                                        height: 30,
                                                        minWidth: 135,
                                                        bgcolor: '#F8FAFC',
                                                        borderRadius: 1.5,
                                                        '& .MuiSelect-select': {
                                                            py: 0.4,
                                                            px: 1.2,
                                                        },
                                                    }}
                                                >
                                                    {Array.from(
                                                        new Set([
                                                            ...departmentsList,
                                                            rt.despartmentName || rt.departmentName || 'Chung',
                                                        ]),
                                                    ).map((deptName) => (
                                                        <MenuItem
                                                            key={deptName}
                                                            value={deptName}
                                                            sx={{ fontSize: '0.85rem', fontWeight: 600 }}
                                                        >
                                                            {deptName}
                                                        </MenuItem>
                                                    ))}
                                                </Select>
                                            </Tooltip>
                                        ) : (
                                            <Chip
                                                label={rt.despartmentName || rt.departmentName || 'Chung'}
                                                size="small"
                                                variant="outlined"
                                                sx={{ fontWeight: 600, fontSize: '0.75rem' }}
                                            />
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        {totalFieldsCount > 0 ? (
                                            <Tooltip
                                                title={effectiveFields
                                                    .map((f) => `• ${f.label} (${f.name})`)
                                                    .join('\n')}
                                                arrow
                                            >
                                                <Chip
                                                    label={
                                                        customExtraFields.length > 0 &&
                                                        customExtraFields.length < totalFieldsCount
                                                            ? `${totalFieldsCount} trường (+${customExtraFields.length} mới)`
                                                            : `${totalFieldsCount} trường dữ liệu`
                                                    }
                                                    size="small"
                                                    color="primary"
                                                    variant={rt.form_schema ? 'filled' : 'outlined'}
                                                    sx={{ fontWeight: 600, fontSize: '0.75rem' }}
                                                />
                                            </Tooltip>
                                        ) : (
                                            <Chip
                                                label="Biểu mẫu chuẩn"
                                                size="small"
                                                variant="outlined"
                                                sx={{ color: '#64748b', fontSize: '0.75rem' }}
                                            />
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        {stepsList.length === 0 ? (
                                            <Chip label="Chưa thiết lập cấp duyệt" size="small" color="default" />
                                        ) : (
                                            <Box
                                                sx={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    flexWrap: 'wrap',
                                                    gap: 0.8,
                                                }}
                                            >
                                                {stepsList.map((step: any, sIdx: number) => (
                                                    <React.Fragment key={sIdx}>
                                                        <Chip
                                                            size="small"
                                                            label={`Cấp ${step.step}: ${
                                                                step.title ||
                                                                getApproverTypeShortLabel(step.approver_type)
                                                            }`}
                                                            sx={{
                                                                backgroundColor:
                                                                    sIdx === 0
                                                                        ? '#e0f2fe'
                                                                        : sIdx === stepsList.length - 1
                                                                        ? '#fef3c7'
                                                                        : '#f1f5f9',
                                                                color:
                                                                    sIdx === 0
                                                                        ? '#0369a1'
                                                                        : sIdx === stepsList.length - 1
                                                                        ? '#92400e'
                                                                        : '#334155',
                                                                fontWeight: 600,
                                                                fontSize: '0.75rem',
                                                                border: '1px solid rgba(0,0,0,0.06)',
                                                            }}
                                                        />
                                                        {sIdx < stepsList.length - 1 && (
                                                            <Typography
                                                                variant="caption"
                                                                aria-hidden="true"
                                                                sx={{ color: '#94a3b8', fontWeight: 'bold' }}
                                                            >
                                                                ➔
                                                            </Typography>
                                                        )}
                                                    </React.Fragment>
                                                ))}
                                            </Box>
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        <Typography variant="body2" fontWeight="600">
                                            {rt.approval_deadline_hours || 24}h
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            {rt.approval_type === 'parallel' ? 'Đồng thời' : 'Tuần tự'}
                                        </Typography>
                                    </TableCell>
                                    <TableCell sx={{ textAlign: 'center' }}>
                                        <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center' }}>
                                            <Button
                                                variant="contained"
                                                size="small"
                                                startIcon={<EditIcon aria-hidden="true" />}
                                                onClick={() => onEditRequestType(rt)}
                                                sx={{
                                                    textTransform: 'none',
                                                    fontSize: '0.75rem',
                                                    fontWeight: 600,
                                                    borderRadius: 1.5,
                                                    backgroundColor: '#0284c7',
                                                    '&:hover': { backgroundColor: '#0369a1' },
                                                }}
                                            >
                                                Sửa Form
                                            </Button>
                                            <Tooltip title="Cấu hình luồng duyệt chi tiết">
                                                <IconButton
                                                    size="small"
                                                    color="primary"
                                                    aria-label={`Cấu hình luồng duyệt cho ${rt.name}`}
                                                    onClick={() =>
                                                        onConfigureWorkflow(
                                                            wf || {
                                                                request_type_id: rt.id,
                                                                request_type_name: rt.name,
                                                                department_name:
                                                                    rt.despartmentName || rt.departmentName,
                                                                steps: [],
                                                            },
                                                        )
                                                    }
                                                >
                                                    <AccountTreeIcon fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                            <Tooltip title="Xóa loại đề nghị">
                                                <IconButton
                                                    size="small"
                                                    color="error"
                                                    aria-label={`Xóa loại đề nghị ${rt.name}`}
                                                    onClick={() => onDeleteRequestType(rt)}
                                                >
                                                    <DeleteIcon fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                        </Box>
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
            </TableContainer>
        </Box>
    );
};

export default RequestTypesTab;
