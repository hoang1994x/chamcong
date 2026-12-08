import React from 'react';
import { Box, Typography, Paper, Chip, Stack, Grid } from '@mui/material';

interface PermissionMatrixTabProps {
    permissionsGrouped: Record<string, any[]>;
}

const PermissionMatrixTab: React.FC<PermissionMatrixTabProps> = ({ permissionsGrouped }) => {
    return (
        <Box sx={{ p: 3 }}>
            <Grid container spacing={3}>
                {Object.entries(permissionsGrouped).map(([moduleName, perms]) => (
                    <Grid item xs={12} md={6} key={moduleName}>
                        <Paper
                            elevation={0}
                            sx={{
                                p: 2.5,
                                border: '1px solid #e2e8f0',
                                borderRadius: 2,
                                height: '100%',
                            }}
                        >
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
                                <Chip
                                    label={moduleName}
                                    color="primary"
                                    size="small"
                                    sx={{ fontWeight: 'bold' }}
                                />
                                <Typography variant="subtitle1" fontWeight="bold">
                                    Phân hệ {moduleName}
                                </Typography>
                            </Box>
                            <Stack spacing={1}>
                                {(perms as any[]).map((p: any) => (
                                    <Box
                                        key={p.code}
                                        sx={{
                                            p: 1.5,
                                            borderRadius: 1.5,
                                            backgroundColor: '#f8fafc',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                        }}
                                    >
                                        <Box>
                                            <Typography variant="body2" fontWeight="600">
                                                {p.name}
                                            </Typography>
                                            <Typography
                                                variant="caption"
                                                color="text.secondary"
                                                sx={{ display: 'block' }}
                                            >
                                                {p.description}
                                            </Typography>
                                        </Box>
                                        <Chip
                                            label={p.code}
                                            size="small"
                                            sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}
                                        />
                                    </Box>
                                ))}
                            </Stack>
                        </Paper>
                    </Grid>
                ))}
            </Grid>
        </Box>
    );
};

export default PermissionMatrixTab;
