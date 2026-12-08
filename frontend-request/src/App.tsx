import React, { useEffect, useRef, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';
import { publicRoutes } from './routes';
import { DefaultLayout } from './Layouts';
import { useDispatch, useSelector } from 'react-redux';
import { fetchUser } from './redux/slice/userSlice';
import { io } from 'socket.io-client';
import { setNotifications } from './redux/slice/notificationSlice';
import Cookies from 'js-cookie';
import { restoreAccessToken } from './services/authSession';
import {
    playNotificationSound,
    showDesktopNotification,
} from './utils/notificationSound';

function App() {
    const dispatch = useDispatch();
    const socketRef = useRef<any>(null);
    const user = useSelector((state: any) => state.user?.userInfo || {});
    const unreadCount = useSelector((state: any) => state.notification?.unreadCount || 0);
    useEffect(() => {
        // 0. Bắt token SSO từ HRM truyền qua URL (?token=... hoặc ?accessToken=...)
        const urlParams = new URLSearchParams(window.location.search);
        const ssoToken = urlParams.get('token') || urlParams.get('accessToken') || urlParams.get('sso_token');

        if (ssoToken) {
            Cookies.set('accessToken', ssoToken, { path: '/' });
            // Xóa query parameter khỏi thanh địa chỉ trình duyệt để bảo mật
            const cleanUrl = window.location.pathname;
            window.history.replaceState({}, document.title, cleanUrl);
        }

        // Đang ở trang login mà không có SSO token thì không redirect
        if (window.location.pathname === '/login' && !ssoToken) {
            return;
        }

        const accessToken = ssoToken || Cookies.get('accessToken');
        let isActive = true;

        // 1. Kiểm tra đăng nhập
        if (!user.name) {
            if (!accessToken) {
                restoreAccessToken()
                    .then(() => {
                        if (isActive) {
                            dispatch(fetchUser() as any);
                        }
                    })
                    .catch(() => {
                        if (isActive && window.location.pathname !== '/login') {
                            window.location.replace('/login');
                        }
                    });

                return () => {
                    isActive = false;
                };
            } else {
                dispatch(fetchUser() as any);
                return;
            }
        }

        // 2. Logic Socket
        const backendUrl = process.env.REACT_APP_BACKEND_URL || 'http://localhost:3005';
        if (user.name && user.id && !socketRef.current) {
            socketRef.current = io(backendUrl, {
                auth: { token: accessToken },
                autoConnect: false,
            });

            socketRef.current.on('connect', () => {
                socketRef.current.emit('joinRoom', user.id);
            });

            socketRef.current.on('receiveNotification', (message) => {
                dispatch(setNotifications(message));
                playNotificationSound();
                const latest = Array.isArray(message) ? message[0] : message;
                if (latest && latest.message && document.hidden) {
                    showDesktopNotification(
                        'Thông báo mới - DK Request',
                        latest.message,
                        latest.endpoint,
                    );
                }
            });

            socketRef.current.on('connect_error', (err) => {
                console.warn('Socket connection error:', err.message);
            });

            socketRef.current.connect();
        }

        return () => {
            if (socketRef.current) {
                socketRef.current.disconnect();
                socketRef.current = null;
            }
        };
    }, [dispatch, user.name, user.id]);

    // 3. Title logic
    useEffect(() => {
        document.title = unreadCount > 0 ? `DK REQUEST(${unreadCount})` : 'DK REQUEST';
    }, [unreadCount]);

    return (
        <Router>
            <div className="App">
                <Routes>
                    {publicRoutes.map((route, index) => {
                        const Page = route.component;
                        const Layout =
                            route.layout === null
                                ? React.Fragment
                                : route.layout || DefaultLayout;
                        return (
                            <Route
                                key={index}
                                path={route.path}
                                element={
                                    <Layout>
                                        <Suspense
                                            fallback={
                                                <Box
                                                    sx={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        minHeight: '60vh',
                                                    }}
                                                >
                                                    <CircularProgress size={36} />
                                                </Box>
                                            }
                                        >
                                            <Page />
                                        </Suspense>
                                    </Layout>
                                }
                            />
                        );
                    })}
                </Routes>
            </div>
        </Router>
    );
}

export default App;
