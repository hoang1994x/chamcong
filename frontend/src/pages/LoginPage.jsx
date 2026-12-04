import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import Toast from '../components/Toast';
import useToast from '../hooks/useToast';
import {
  extractAndSaveTokensFromUrl,
  getAccessToken,
  markCookieSession,
  saveAuthTokens,
  getSessionError,
  isLocallyLoggedOut,
} from '../utils/authStorage';
import {
  API_HOST,
  getMe,
  invalidateMeCache,
  restoreBrowserSession,
} from '../api';
import { useAuth } from '../context/AuthContext';

const HRM_API_URL = import.meta.env.VITE_HRM_ROOT_URL || 'https://hrmserver.dkpharma.io.vn';

function performRedirect(targetUrl, token = null) {
  const destination = new URL(targetUrl, window.location.origin);
  if (destination.origin !== window.location.origin) {
    window.location.href = '/';
    return;
  }
  if (token && targetUrl.includes('/api/v1/mcp/oauth/callback')) {
    const sep = targetUrl.includes('?') ? '&' : '?';
    window.location.href = `${targetUrl}${sep}token=${encodeURIComponent(token)}`;
    return;
  }
  window.location.href = targetUrl;
}

export default function LoginPage() {
  const { login } = useAuth();
  const { toasts, showToast } = useToast();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [logoFailed, setLogoFailed] = useState(false);
  const submitting = useRef(false);

  // Tự động đăng nhập nếu có token trên URL hoặc cookie phiên dùng chung (*.dkpharma.io.vn)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('logout') === 'unconfirmed') {
      setErrorMessage('Đã xóa thông tin đăng nhập trên trình duyệt. Chưa xác nhận được việc kết thúc phiên tại máy chủ.');
      return;
    }

    extractAndSaveTokensFromUrl();

    if (isLocallyLoggedOut()) {
      const hrm = params.get('hrm');
      if (hrm === 'pending') {
        setErrorMessage('Đã kết thúc phiên. Việc thu hồi phiên HRM riêng của ứng dụng đang được thử lại.');
      } else if (hrm === 'unknown') {
        setErrorMessage('Đã kết thúc phiên. Chưa xác nhận được trạng thái thu hồi phiên HRM.');
      }
      return;
    }

    if (getSessionError()) {
      setErrorMessage('Các phiên đăng nhập đang mâu thuẫn. Vui lòng đăng nhập lại để xác nhận đúng tài khoản.');
    }

    const token = getAccessToken();
    if (token) {
      invalidateMeCache();
      const redirectTo = params.get('redirect') || '/';
      setIsLoading(true);
      getMe()
        .then((profile) => {
          if (profile) login(profile, getAccessToken());
          performRedirect(redirectTo, getAccessToken());
        })
        .catch(() => {
          setErrorMessage('Chưa xác minh được phiên đăng nhập. Vui lòng đăng nhập lại.');
        })
        .finally(() => setIsLoading(false));
      return;
    }

    if (!getSessionError()) {
      setIsLoading(true);
      restoreBrowserSession()
        .then((newToken) => {
          setIsLoading(false);
          if (newToken) {
            invalidateMeCache();
            const redirectTo = params.get('redirect') || '/';
            performRedirect(redirectTo, newToken);
          }
        })
        .catch(() => {
          setIsLoading(false);
        });
    }
  }, [login]);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (submitting.current) return;
    setErrorMessage('');

    if (!username.trim() || !password.trim()) {
      showToast('Vui lòng nhập đầy đủ Username và Password.', 'error');
      return;
    }

    try {
      submitting.current = true;
      setIsLoading(true);

      const response = await fetch(`${API_HOST}/api/v1/auth/login`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Auth-Operation': crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
        },
        body: JSON.stringify({ username: username.trim(), password }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        const msg = Array.isArray(data?.message) ? data.message.join(', ') : data?.message;
        throw new Error(msg || 'Sai tên đăng nhập hoặc mật khẩu.');
      }

      const data = await response.json();
      const accessToken = data.accessToken || data.access_token || data.token;

      if (!accessToken) {
        throw new Error('Không nhận được mã xác thực từ máy chủ.');
      }

      saveAuthTokens(accessToken, null, data.hrmId);
      markCookieSession(data.hrmId);
      invalidateMeCache();

      if (data.user) {
        login(data.user, accessToken);
      }

      showToast('Đăng nhập thành công!', 'success');

      const params = new URLSearchParams(window.location.search);
      const redirectTo = params.get('redirect') || '/';
      performRedirect(redirectTo, accessToken);
    } catch (error) {
      const msg = error?.message || 'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.';
      setErrorMessage(msg);
      showToast(msg, 'error');
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  };

  return (
    <div className="login-wrapper">
      <Toast toasts={toasts} />
      <div className="login-card">
        <div className="login-logo-container">
          {!logoFailed ? (
            <img
              src="/dkpharmalogo.png"
              alt="DKPharma Logo"
              className="login-logo"
              onError={() => setLogoFailed(true)}
            />
          ) : (
            <BrandLogo />
          )}
        </div>

        <h2 className="login-title">ĐĂNG NHẬP HỆ THỐNG</h2>
        <p className="login-subtitle">Hệ thống Chấm công Nội bộ DKPharma</p>

        {errorMessage && (
          <div className="login-alert-error" role="alert">
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={onSubmit} className="login-form">
          <div className="form-item">
            <label className="form-label" htmlFor="username">
              Username
            </label>
            <input
              id="username"
              type="text"
              placeholder="Username"
              className="form-control"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoFocus
              disabled={isLoading}
              required
            />
          </div>

          <div className="form-item">
            <label className="form-label" htmlFor="password">
              Password
            </label>
            <div className="relative-input-wrap">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                className="form-control"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                disabled={isLoading}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="password-toggle-btn"
                tabIndex={-1}
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="login-submit-btn"
            disabled={isLoading || !username || !password}
          >
            {isLoading && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
            <span>Đăng Nhập</span>
          </button>
        </form>

        <div className="login-footer-links">
          <p className="login-footer-text">
            Bạn chưa có tài khoản?{' '}
            <a href={`${HRM_API_URL}/register`} className="login-link">
              Đăng ký
            </a>
          </p>
          <a href={`${HRM_API_URL}/forgot-password`} className="login-link">
            Lấy lại mật khẩu...
          </a>
        </div>

        <p className="login-policy">
          Đăng nhập đồng nghĩa với việc bạn đồng ý với điều khoản và{' '}
          <Link to="/privacy-policy" className="login-link">
            Chính sách quyền riêng tư
          </Link>{' '}
          của DK Pharma.
        </p>
      </div>

      <style>{`
        .login-wrapper {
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

        .login-wrapper .login-card {
          width: 100%;
          max-width: 420px;
          padding: 36px 32px 28px;
          background: #ffffff;
          border-radius: 12px;
          box-shadow: 0 4px 20px -2px rgba(0, 0, 0, 0.08), 0 2px 6px -1px rgba(0, 0, 0, 0.04);
          border: 1px solid #e2e8f0;
          animation: loginFadeIn 0.3s ease-out;
        }

        @keyframes loginFadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .login-logo-container {
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 16px;
        }

        .login-logo {
          height: 48px;
          width: auto;
          object-fit: contain;
        }

        .login-title {
          text-align: center;
          font-size: 17px;
          font-weight: 700;
          color: #0f172a;
          letter-spacing: 0.3px;
          margin: 0 0 4px 0;
        }

        .login-subtitle {
          text-align: center;
          font-size: 12.5px;
          color: #64748b;
          margin: 0 0 22px 0;
        }

        .login-alert-error {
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

        .login-form {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .form-item {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .login-wrapper .form-label {
          font-size: 13px;
          font-weight: 600;
          color: #1e293b;
        }

        .login-wrapper .form-control {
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

        .login-wrapper .form-control:focus {
          border-color: #2563eb;
          box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
        }

        .login-wrapper .form-control:disabled {
          background-color: #f8fafc;
          opacity: 0.7;
          cursor: not-allowed;
        }

        .relative-input-wrap {
          position: relative;
          display: flex;
          align-items: center;
          width: 100%;
        }

        .relative-input-wrap .form-control {
          padding-right: 40px;
        }

        .password-toggle-btn {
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

        .password-toggle-btn:hover {
          color: #475569;
        }

        .login-submit-btn {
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

        .login-submit-btn:hover:not(:disabled) {
          background-color: #1e293b;
        }

        .login-submit-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .animate-spin {
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        .login-footer-links {
          text-align: center;
          margin-top: 18px;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .login-footer-text {
          font-size: 13px;
          color: #64748b;
          margin: 0;
        }

        .login-link {
          color: #2563eb;
          text-decoration: none;
          font-size: 13px;
          font-weight: 500;
        }

        .login-link:hover {
          text-decoration: underline;
        }

        .login-policy {
          text-align: center;
          font-size: 11.5px;
          color: #94a3b8;
          margin-top: 16px;
          line-height: 1.4;
        }

        @media (max-width: 480px) {
          .login-wrapper .login-card {
            padding: 28px 20px 20px;
          }
        }
      `}</style>
    </div>
  );
}
