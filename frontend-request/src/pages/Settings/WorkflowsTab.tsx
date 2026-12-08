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
import EditIcon from '@mui/icons-material/Edit';
import SearchIcon from '@mui/icons-material/Search';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import { getApproverTypeShortLabel } from '../../constants/workflow.constants';

interface WorkflowsTabProps {
    workflows: any[];
    departmentsList: string[];
    onConfigureWorkflow: (wf: any) => void;
    onResetWorkflow: (requestTypeId: number) => void;
}

const WorkflowsTab: React.FC<WorkflowsTabProps> = ({
    workflows,
    departmentsList,
    onConfigureWorkflow,
    onResetWorkflow,
}) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedDeptFilter, setSelectedDeptFilter] = useState('ALL');
    const deferredSearch = useDeferredValue(searchTerm);

    const filteredWorkflows = useMemo(() => {
        const term = deferredSearch.toLowerCase().trim();
        return workflows.filter((w) => {
            const matchesDept = selectedDeptFilter === 'ALL' || w.department_name === selectedDeptFilter;
            const matchesSearch =
                !term ||
                (w.request_type_name && w.request_type_name.toLowerCase().includes(term)) ||
                (w.request_type_code && w.request_type_code.toLowerCase().includes(term));
            return matchesDept && matchesSearch;
        });
    }, [workflows, deferredSearch, selectedDeptFilter]);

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
                        placeholder="Tìm loại đề nghị theo tên hoặc mã..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon fontSize="small" aria-hidden="true" />
                                </InputAdornment>
                            ),
                        }}
                        sx={{ minWidth: { xs: '100%', sm: 260, md: 300 }, flex: { xs: '1 1 100%', sm: '0 1 auto' }, bgcolor: '#fff' }}
                    />

                    <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 180 }, flex: { xs: '1 1 100%', sm: '0 1 auto' }, bgcolor: '#fff' }}>
                        <InputLabel>Lọc theo bộ phận</InputLabel>
                        <Select
                            value={selectedDeptFilter}
                            label="Lọc theo bộ phận"
                            onChange={(e) => setSelectedDeptFilter(e.target.value)}
                        >
                            <MenuItem value="ALL">Tất cả bộ phận</MenuItem>
                            {departmentsList.map((dept) => (
                                <MenuItem key={dept} value={dept}>
                                    {dept}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                </Box>

                <Typography variant="body2" color="text.secondary">
                    Tổng số <strong>{filteredWorkflows.length}</strong> luồng đề nghị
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
                            <TableCell sx={{ fontWeight: 'bold', width: 80 }}>Mã</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', width: 220 }}>Loại Đề Nghị</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', width: 130 }}>Bộ phận</TableCell>
                            <TableCell sx={{ fontWeight: 'bold' }}>Quy Trình & Các Cấp Phê Duyệt</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', width: 140 }}>Thời Hạn</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', width: 170, textAlign: 'center' }}>
                                Thao Tác
                            </TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {filteredWorkflows.map((wf) => {
                            const stepsList = Array.isArray(wf.steps) ? wf.steps : [];
                            return (
                                <TableRow key={wf.request_type_id} hover>
                                    <TableCell sx={{ fontWeight: '600', color: '#64748b' }}>
                                        #{wf.request_type_id}
                                    </TableCell>
                                    <TableCell>
                                        <Typography fontWeight="600" sx={{ color: '#0f172a' }}>
                                            {wf.request_type_name}
                                        </Typography>
                                        <Typography
                                            variant="caption"
                                            sx={{ color: '#64748b', fontFamily: 'monospace' }}
                                        >
                                            {wf.request_type_code || `TYPE_${wf.request_type_id}`}
                                        </Typography>
                                    </TableCell>
                                    <TableCell>
                                        <Chip
                                            label={wf.department_name || 'Chung'}
                                            size="small"
                                            variant="outlined"
                                            sx={{ fontWeight: 600, fontSize: '0.75rem' }}
                                        />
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
                                            {wf.deadline_hours || 24}h
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            {wf.approval_type === 'parallel' ? 'Đồng thời' : 'Tuần tự'}
                                        </Typography>
                                    </TableCell>
                                    <TableCell sx={{ textAlign: 'center' }}>
                                        <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center' }}>
                                            <Button
                                                variant="contained"
                                                size="small"
                                                startIcon={<EditIcon aria-hidden="true" />}
                                                onClick={() => onConfigureWorkflow(wf)}
                                                sx={{
                                                    textTransform: 'none',
                                                    fontSize: '0.75rem',
                                                    fontWeight: 600,
                                                    borderRadius: 1.5,
                                                    backgroundColor: '#0284c7',
                                                    '&:hover': { backgroundColor: '#0369a1' },
                                                }}
                                            >
                                                Cài đặt
                                            </Button>
                                            <Tooltip title="Khôi phục về quy trình mặc định chuẩn">
                                                <IconButton
                                                    size="small"
                                                    color="warning"
                                                    aria-label={`Khôi phục luồng duyệt mặc định cho ${wf.request_type_name}`}
                                                    onClick={() => onResetWorkflow(wf.request_type_id)}
                                                >
                                                    <RestartAltIcon fontSize="small" />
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

export default WorkflowsTab;
