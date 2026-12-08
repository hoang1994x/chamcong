import { TextField, IconButton, InputAdornment } from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import { changeValue } from '../../../redux/slice/searchSlice';
import { filterRequests } from '../../../redux/slice/requestSlice';
import SearchIcon from '@mui/icons-material/Search';
import CloseIcon from '@mui/icons-material/Close';

function Search() {
    const dispatch = useDispatch();
    const value = useSelector((state: any) => state.search.value);

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const newValue = event.target.value;
        dispatch(changeValue(newValue));
        dispatch(filterRequests(newValue));
    };

    const handleClear = () => {
        dispatch(changeValue(''));
        dispatch(filterRequests(''));
    };

    return (
        <TextField
            variant="outlined"
            size="small"
            placeholder="Tìm đề xuất theo tên, người tạo, mô tả..."
            sx={{
                width: '100%',
                maxWidth: { sm: '240px', md: '360px' },
                mr: { sm: 0.5, md: 1.5 },
                '& .MuiOutlinedInput-root': {
                    borderRadius: '10px',
                    backgroundColor: '#F8FAFC',
                    transition: 'all 0.2s ease',
                    '& fieldset': {
                        borderColor: '#E2E8F0',
                    },
                    '&:hover': {
                        backgroundColor: '#F1F5F9',
                        '& fieldset': {
                            borderColor: '#CBD5E1',
                        },
                    },
                    '&.Mui-focused': {
                        backgroundColor: '#FFFFFF',
                        boxShadow: '0 0 0 3px rgba(37, 99, 235, 0.12)',
                        '& fieldset': {
                            borderColor: '#2563EB',
                            borderWidth: '1.5px',
                        },
                    },
                },
            }}
            value={value}
            onChange={handleChange}
            autoComplete="off"
            inputProps={{
                autoComplete: 'off',
                autoCorrect: 'off',
                autoCapitalize: 'off',
                spellCheck: 'false',
                'aria-label': 'Tìm kiếm đề xuất',
            }}
            InputProps={{
                startAdornment: (
                    <InputAdornment position="start">
                        <SearchIcon sx={{ color: '#64748B', fontSize: 20 }} aria-hidden="true" />
                    </InputAdornment>
                ),
                endAdornment: value ? (
                    <InputAdornment position="end">
                        <IconButton
                            size="small"
                            onClick={handleClear}
                            aria-label="Xóa từ khóa tìm kiếm"
                            sx={{ p: 0.3, color: '#94A3B8', '&:hover': { color: '#475569' } }}
                        >
                            <CloseIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                    </InputAdornment>
                ) : null,
                sx: {
                    fontSize: '1.35rem',
                    fontWeight: 500,
                    color: '#0F172A',
                },
            }}
        />
    );
}

export default Search;
