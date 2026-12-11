import React from 'react';
import ReactDOM from 'react-dom/client';
import './tailwind.css';
import App from './App';
import reportWebVitals from './reportWebVitals';
import { Provider } from 'react-redux';
import store from './redux/store';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './config/queryClient';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/sonner';

const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(
    <Provider store={store}>
        <QueryClientProvider client={queryClient}>
            <React.StrictMode>
                <TooltipProvider delayDuration={200}>
                    <App />
                </TooltipProvider>
                <Toaster position="top-right" richColors closeButton />
            </React.StrictMode>
        </QueryClientProvider>
    </Provider>,
);

reportWebVitals();
