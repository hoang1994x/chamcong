import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useDispatch } from 'react-redux';
import Cookies from 'js-cookie';
import { setUserInfo } from '../../redux/slice/userSlice';
import { loginService, checkTokenService } from '../../services/authService';
import { cookieOptions } from '../../services/authSession';

const HRM_BASE_URL = (process.env.REACT_APP_HRM_LOGIN_URL || 'https://hrm.dkpharma.io.vn')
    .replace(/\/login\/?$/i, '')
    .replace(/\/+$/, '');

export default function LoginPage() {
    const dispatch = useDispatch();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');

    // Tự động nhận diện token SSO từ URL (?token=...) hoặc Cookie phiên dùng chung từ Chấm công (dk_access_token)
    useEffect(() => {
        const urlParams = new URLSearchParams(window.location.search);
        const ssoToken = urlParams.get('token') || urlParams.get('accessToken') || urlParams.get('sso_token');
        let active = true;

        setIsLoading(true);
        checkTokenService(ssoToken || undefined)
            .then((data) => {
                if (!active) return;
                const resolvedToken = data?.accessToken || data?.token || ssoToken;
                if (data?.userInfo && resolvedToken) {
                    dispatch(setUserInfo(data.userInfo));
                    Cookies.set('accessToken', resolvedToken, cookieOptions);
                    if (data?.refreshToken) {
                        Cookies.set('refreshToken', data.refreshToken, cookieOptions);
                    }
                    if (data.userInfo?.id) {
                        Cookies.set('id', data.userInfo.id, cookieOptions);
                    }
                    if (ssoToken) {
                        window.history.replaceState({}, document.title, window.location.pathname);
                    }
                    window.location.href = '/';
                } else {
                    setIsLoading(false);
                }
            })
            .catch(() => {
                if (!active) return;
                if (ssoToken) {
                    setErrorMessage('Token SSO từ HRM không hợp lệ hoặc đã hết hạn.');
                }
                setIsLoading(false);
            });

        return () => {
            active = false;
        };
    }, [dispatch]);

    const onSubmit = async (e) => {
        e.preventDefault();
        setErrorMessage('');

        if (!username.trim() || !password) {
            setErrorMessage('Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu.');
            return;
        }

        setIsLoading(true);
        try {
            const data = await loginService(username.trim(), password);
            if (data?.userInfo) {
                dispatch(setUserInfo(data.userInfo));
            }
            window.location.href = '/';
        } catch (error) {
            const message =
                error?.response?.data?.message ||
                error?.response?.data?.error ||
                error?.message ||
                'Sai tên đăng nhập hoặc mật khẩu.';
            setErrorMessage(typeof message === 'string' ? message : JSON.stringify(message));
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[9999] grid place-items-center overflow-y-auto bg-background p-4">
            <Card className="w-full max-w-[420px] gap-4 rounded-xl p-5 shadow-md sm:p-8">
                <header className="grid justify-items-center gap-1 text-center">
                    <img src="/logo-2024.png" alt="DKPharma Logo" className="mb-3 h-12 w-auto object-contain" />
                    <h2 className="text-lg font-bold text-foreground">ĐĂNG NHẬP HỆ THỐNG</h2>
                    <p className="text-sm text-muted-foreground">Hệ thống Đề xuất &amp; Phê duyệt Nội bộ DKPharma</p>
                </header>

                {errorMessage && (
                    <Alert variant="destructive">
                        <AlertDescription>{errorMessage}</AlertDescription>
                    </Alert>
                )}

                <form onSubmit={onSubmit} className="grid gap-4">
                    <div className="grid gap-1.5">
                        <Label htmlFor="req-username">Username</Label>
                        <Input
                            id="req-username"
                            name="username"
                            type="text"
                            placeholder="Username / Mã NV / Email"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            autoComplete="username"
                            autoFocus
                            disabled={isLoading}
                            required
                        />
                    </div>

                    <div className="grid gap-1.5">
                        <Label htmlFor="req-password">Password</Label>
                        <div className="relative">
                            <Input
                                id="req-password"
                                name="password"
                                type={showPassword ? 'text' : 'password'}
                                placeholder="Password"
                                className="pr-11"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                autoComplete="current-password"
                                disabled={isLoading}
                                required
                            />
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => setShowPassword((visible) => !visible)}
                                className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground"
                                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                                aria-pressed={showPassword}
                            >
                                {showPassword ? <EyeOff /> : <Eye />}
                            </Button>
                        </div>
                    </div>

                    <Button type="submit" disabled={isLoading || !username.trim() || !password}>
                        {isLoading && <Loader2 className="animate-spin" aria-hidden="true" />}
                        <span>Đăng Nhập</span>
                    </Button>
                </form>

                <div className="grid gap-1 text-center text-sm text-muted-foreground">
                    <p>
                        Bạn chưa có tài khoản?{' '}
                        <a href={`${HRM_BASE_URL}/register`} className="font-medium text-primary hover:underline">
                            Đăng ký
                        </a>
                    </p>
                    <a href={`${HRM_BASE_URL}/forgot-password`} className="font-medium text-primary hover:underline">
                        Lấy lại mật khẩu...
                    </a>
                </div>

                <p className="text-center text-xs text-muted-foreground">
                    Đăng nhập đồng nghĩa với việc bạn đồng ý với điều khoản và chính sách nội bộ của DK Pharma.
                </p>
            </Card>
        </div>
    );
}
