import React, { useState, useEffect } from 'react';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { CircularProgress } from '@mui/material';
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

    // Tự động nhận diện token SSO nếu được chuyển hướng từ HRM sang (?token=... hoặc ?accessToken=...)
    useEffect(() => {
        const urlParams = new URLSearchParams(window.location.search);
        const ssoToken = urlParams.get('token') || urlParams.get('accessToken') || urlParams.get('sso_token');

        if (ssoToken) {
            setIsLoading(true);
            checkTokenService(ssoToken)
                .then((data) => {
                    if (data?.userInfo) {
                        dispatch(setUserInfo(data.userInfo));
                        Cookies.set('accessToken', ssoToken, cookieOptions);
                        if (data.userInfo?.id) {
                            Cookies.set('id', data.userInfo.id, cookieOptions);
                        }
                        const cleanUrl = window.location.pathname;
                        window.history.replaceState({}, document.title, cleanUrl);
                        window.location.href = '/';
                    }
                })
                .catch(() => {
                    setErrorMessage('Token SSO từ HRM không hợp lệ hoặc đã hết hạn.');
                    setIsLoading(false);
                });
        }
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
        <div className="dk-login-wrapper">
            <div className="dk-login-card">
                <div className="dk-login-logo-container">
                    <img src="/logo-2024.png" alt="DKPharma Logo" className="dk-login-logo" />
                </div>

                <h2 className="dk-login-title">ĐĂNG NHẬP HỆ THỐNG</h2>
                <p className="dk-login-subtitle">Hệ thống Đề xuất &amp; Phê duyệt Nội bộ DKPharma</p>

                {errorMessage && (
                    <div className="dk-login-alert-error" role="alert">
                        <span>{errorMessage}</span>
                    </div>
                )}

                <form onSubmit={onSubmit} className="dk-login-form">
                    <div className="dk-form-item">
                        <label className="dk-form-label" htmlFor="req-username">
                            Username
                        </label>
                        <input
                            id="req-username"
                            name="username"
                            type="text"
                            placeholder="Username / Mã NV / Email"
                            className="dk-form-control"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            autoComplete="username"
                            autoFocus
                            disabled={isLoading}
                            required
                        />
                    </div>

                    <div className="dk-form-item">
                        <label className="dk-form-label" htmlFor="req-password">
                            Password
                        </label>
                        <div className="dk-relative-input-wrap">
                            <input
                                id="req-password"
                                name="password"
                                type={showPassword ? 'text' : 'password'}
                                placeholder="Password"
                                className="dk-form-control"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                autoComplete="current-password"
                                disabled={isLoading}
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((v) => !v)}
                                className="dk-password-toggle-btn"
                                tabIndex={-1}
                                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                            >
                                {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                            </button>
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="dk-login-submit-btn"
                        disabled={isLoading || !username.trim() || !password}
                    >
                        {isLoading && <CircularProgress size={16} color="inherit" />}
                        <span>Đăng Nhập</span>
                    </button>
                </form>

                <div className="dk-login-footer-links">
                    <p className="dk-login-footer-text">
                        Bạn chưa có tài khoản?{' '}
                        <a href={`${HRM_BASE_URL}/register`} className="dk-login-link">
                            Đăng ký
                        </a>
                    </p>
                    <a href={`${HRM_BASE_URL}/forgot-password`} className="dk-login-link">
                        Lấy lại mật khẩu...
                    </a>
                </div>

                <p className="dk-login-policy">
                    Đăng nhập đồng nghĩa với việc bạn đồng ý với điều khoản và chính sách nội bộ của DK Pharma.
                </p>
            </div>

            <style>{`
                .dk-login-wrapper {
                    position: fixed;
                    inset: 0;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    background: #f1f5f9;
                    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                    z-index: 9999;
                    padding: 16px;
                }

                .dk-login-card {
                    width: 100%;
                    max-width: 420px;
                    padding: 36px 32px 28px;
                    background: #ffffff;
                    border-radius: 12px;
                    box-shadow: 0 4px 20px -2px rgba(0, 0, 0, 0.08), 0 2px 6px -1px rgba(0, 0, 0, 0.04);
                    border: 1px solid #e2e8f0;
                    animation: dkLoginFadeIn 0.3s ease-out;
                }

                @keyframes dkLoginFadeIn {
                    from { opacity: 0; transform: translateY(8px); }
                    to { opacity: 1; transform: translateY(0); }
                }

                .dk-login-logo-container {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    margin-bottom: 16px;
                }

                .dk-login-logo {
                    height: 48px;
                    width: auto;
                    object-fit: contain;
                }

                .dk-login-title {
                    text-align: center;
                    font-size: 17px;
                    font-weight: 700;
                    color: #0f172a;
                    letter-spacing: 0.3px;
                    margin: 0 0 4px 0;
                }

                .dk-login-subtitle {
                    text-align: center;
                    font-size: 12.5px;
                    color: #64748b;
                    margin: 0 0 22px 0;
                }

                .dk-login-alert-error {
                    display: flex;
                    align-items: center;
                    padding: 10px 14px;
                    margin-bottom: 16px;
                    background-color: #fef2f2;
                    border: 1px solid #fecaca;
                    border-radius: 8px;
                    color: #dc2626;
                    font-size: 13px;
                    line-height: 1.4;
                }

                .dk-login-form {
                    display: flex;
                    flex-direction: column;
                    gap: 16px;
                }

                .dk-form-item {
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                }

                .dk-form-label {
                    font-size: 13px;
                    font-weight: 600;
                    color: #1e293b;
                }

                .dk-form-control {
                    width: 100%;
                    padding: 9px 12px;
                    font-size: 13.5px;
                    background-color: #ffffff;
                    border: 1px solid #cbd5e1;
                    border-radius: 6px;
                    color: #0f172a;
                    outline: none;
                    transition: border-color 0.15s ease, box-shadow 0.15s ease;
                    box-sizing: border-box;
                }

                .dk-form-control:focus {
                    border-color: #2563eb;
                    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
                }

                .dk-form-control:disabled {
                    background-color: #f8fafc;
                    opacity: 0.7;
                    cursor: not-allowed;
                }

                .dk-relative-input-wrap {
                    position: relative;
                    display: flex;
                    align-items: center;
                    width: 100%;
                }

                .dk-relative-input-wrap .dk-form-control {
                    padding-right: 40px;
                }

                .dk-password-toggle-btn {
                    position: absolute;
                    right: 10px;
                    top: 50%;
                    transform: translateY(-50%);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    background: none;
                    border: none;
                    color: #94a3b8;
                    cursor: pointer;
                    padding: 4px;
                    border-radius: 4px;
                    transition: color 0.15s ease;
                }

                .dk-password-toggle-btn:hover {
                    color: #475569;
                }

                .dk-login-submit-btn {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    width: 100%;
                    padding: 11px 16px;
                    margin-top: 6px;
                    background-color: #0f172a;
                    border: 1px solid #0f172a;
                    border-radius: 6px;
                    color: #ffffff;
                    font-size: 14px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: background-color 0.15s ease, opacity 0.15s ease;
                }

                .dk-login-submit-btn:hover:not(:disabled) {
                    background-color: #1e293b;
                }

                .dk-login-submit-btn:disabled {
                    opacity: 0.6;
                    cursor: not-allowed;
                }

                .dk-login-footer-links {
                    text-align: center;
                    margin-top: 18px;
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                }

                .dk-login-footer-text {
                    font-size: 13px;
                    color: #64748b;
                    margin: 0;
                }

                .dk-login-link {
                    color: #2563eb;
                    text-decoration: none;
                    font-size: 13px;
                    font-weight: 500;
                }

                .dk-login-link:hover {
                    text-decoration: underline;
                }

                .dk-login-policy {
                    text-align: center;
                    font-size: 11.5px;
                    color: #94a3b8;
                    margin-top: 16px;
                    line-height: 1.4;
                }

                @media (max-width: 480px) {
                    .dk-login-card {
                        padding: 28px 20px 20px;
                    }
                }
            `}</style>
        </div>
    );
}
