import React from 'react';
import ReactDOM from 'react-dom/client';
import './tailwind.css';
import App from './App';
import reportWebVitals from './reportWebVitals';
import GlobalStyle from './component/GlobalStyle';
import { ThemeProvider } from '@mui/material/styles';
import { CssBaseline } from '@mui/material';
import theme from './theme';
import { Provider } from 'react-redux';
import store from './redux/store';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './config/queryClient';
import { Toaster } from '@/components/ui/sonner';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
    <Provider store={store}>
        <QueryClientProvider client={queryClient}>
            <React.StrictMode>
                <ThemeProvider theme={theme}>
                    <CssBaseline />
                    <GlobalStyle>
                        <App />
                        <Toaster />
                    </GlobalStyle>
                </ThemeProvider>
            </React.StrictMode>
        </QueryClientProvider>
    </Provider>,
);

reportWebVitals();
