import { createTheme, alpha } from '@mui/material/styles';

// Enterprise Design System Theme generated via ui-ux-pro-max
const PRIMARY_MAIN = '#2563EB';
const PRIMARY_DARK = '#1D4ED8';
const PRIMARY_LIGHT = '#60A5FA';
const SLATE_900 = '#0F172A';
const SLATE_700 = '#334155';
const SLATE_500 = '#64748B';
const SLATE_200 = '#E2E8F0';
const SLATE_50 = '#F8FAFC';

const theme = createTheme({
    palette: {
        mode: 'light',
        primary: {
            main: PRIMARY_MAIN,
            dark: PRIMARY_DARK,
            light: PRIMARY_LIGHT,
            contrastText: '#FFFFFF',
        },
        secondary: {
            main: '#4F46E5',
            dark: '#4338CA',
            light: '#818CF8',
            contrastText: '#FFFFFF',
        },
        success: {
            main: '#16A34A',
            light: '#DCFCE7',
            dark: '#15803D',
        },
        warning: {
            main: '#D97706',
            light: '#FEF3C7',
            dark: '#B45309',
        },
        error: {
            main: '#DC2626',
            light: '#FEE2E2',
            dark: '#B91C1C',
        },
        info: {
            main: '#0284C7',
            light: '#E0F2FE',
            dark: '#0369A1',
        },
        text: {
            primary: SLATE_900,
            secondary: SLATE_500,
        },
        background: {
            default: SLATE_50,
            paper: '#FFFFFF',
        },
        divider: SLATE_200,
    },
    typography: {
        // GlobalStyle.scss sets html { font-size: 62.5% } (10px base)
        htmlFontSize: 10,
        fontFamily: "'Plus Jakarta Sans', 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        h4: {
            fontWeight: 700,
            letterSpacing: '-0.02em',
        },
        h5: {
            fontWeight: 700,
            letterSpacing: '-0.015em',
        },
        h6: {
            fontWeight: 700,
            letterSpacing: '-0.01em',
        },
        subtitle1: {
            fontWeight: 600,
        },
        subtitle2: {
            fontWeight: 600,
        },
        button: {
            textTransform: 'none',
            fontWeight: 600,
        },
    },
    shape: {
        borderRadius: 10,
    },
    components: {
        MuiButton: {
            defaultProps: {
                disableElevation: true,
            },
            styleOverrides: {
                root: {
                    borderRadius: 8,
                    textTransform: 'none',
                    fontWeight: 600,
                    transition: 'all 0.18s ease-in-out',
                },
                containedPrimary: {
                    background: `linear-gradient(135deg, ${PRIMARY_MAIN} 0%, ${PRIMARY_DARK} 100%)`,
                    boxShadow: `0 2px 8px ${alpha(PRIMARY_MAIN, 0.25)}`,
                    '&:hover': {
                        background: `linear-gradient(135deg, ${PRIMARY_DARK} 0%, #1E40AF 100%)`,
                        boxShadow: `0 4px 12px ${alpha(PRIMARY_MAIN, 0.35)}`,
                    },
                },
            },
        },
        MuiPaper: {
            styleOverrides: {
                root: {
                    backgroundImage: 'none',
                },
                rounded: {
                    borderRadius: 12,
                },
                elevation1: {
                    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06), 0 1px 2px rgba(15, 23, 42, 0.04)',
                },
            },
        },
        MuiCard: {
            styleOverrides: {
                root: {
                    borderRadius: 12,
                    border: `1px solid ${SLATE_200}`,
                    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
                    transition: 'box-shadow 0.2s ease, transform 0.2s ease',
                },
            },
        },
        MuiTableHead: {
            styleOverrides: {
                root: {
                    backgroundColor: '#F8FAFC',
                    '& .MuiTableCell-head': {
                        fontWeight: 700,
                        color: SLATE_700,
                        borderBottom: `1px solid ${SLATE_200}`,
                    },
                },
            },
        },
        MuiTableCell: {
            styleOverrides: {
                root: {
                    borderColor: '#F1F5F9',
                },
            },
        },
        MuiChip: {
            styleOverrides: {
                root: {
                    fontWeight: 600,
                    borderRadius: 6,
                },
            },
        },
        MuiOutlinedInput: {
            styleOverrides: {
                root: {
                    borderRadius: 8,
                    '&:hover .MuiOutlinedInput-notchedOutline': {
                        borderColor: PRIMARY_LIGHT,
                    },
                },
            },
        },
        MuiDialog: {
            styleOverrides: {
                paper: {
                    borderRadius: 16,
                    boxShadow: '0 20px 45px rgba(15, 23, 42, 0.18)',
                },
            },
        },
        MuiTab: {
            styleOverrides: {
                root: {
                    textTransform: 'none',
                    fontWeight: 600,
                },
            },
        },
    },
});

export default theme;
