import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import BrandLogo from '../components/BrandLogo';
import useToast from '../hooks/useToast';
import {
  extractAndSaveTokensFromUrl,
  getAccessToken,
  getSessionError,
  isLocallyLoggedOut,
  markCookieSession,
  saveAuthTokens,
} from '../utils/authStorage';
import {
  API_HOST,
  getMe,
  invalidateMeCache,
  restoreBrowserSession,
} from '../api';
import type { User } from '../types';
import { useAuth } from '../context/AuthContext';

const HRM_API_URL: string =
  import.meta.env.VITE_HRM_ROOT_URL || 'https://hrmserver.dkpharma.io.vn';

interface LoginApiResponse {
  accessToken?: string;
  access_token?: string;
  token?: string;
  hrmId?: string | number | null;
  user?: User;
  message?: string | string[];
}

function performRedirect(targetUrl: string, token: string | null = null): void {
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
  const { showToast } = useToast();

  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [logoFailed, setLogoFailed] = useState<boolean>(false);
  const submitting = useRef<boolean>(false);

  // Tự động đăng nhập nếu có token trên URL hoặc cookie phiên dùng chung (*.dkpharma.io.vn)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('logout') === 'unconfirmed') {
      setErrorMessage(
        'Đã xóa thông tin đăng nhập trên trình duyệt. Chưa xác nhận được việc kết thúc phiên tại máy chủ.',
      );
      return;
    }

    extractAndSaveTokensFromUrl();

    if (isLocallyLoggedOut()) {
      const hrm = params.get('hrm');
      if (hrm === 'pending') {
        setErrorMessage(
          'Đã kết thúc phiên. Việc thu hồi phiên HRM riêng của ứng dụng đang được thử lại.',
        );
      } else if (hrm === 'unknown') {
        setErrorMessage(
          'Đã kết thúc phiên. Chưa xác nhận được trạng thái thu hồi phiên HRM.',
        );
      }
      return;
    }

    if (getSessionError()) {
      setErrorMessage(
        'Các phiên đăng nhập đang mâu thuẫn. Vui lòng đăng nhập lại để xác nhận đúng tài khoản.',
      );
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
          setErrorMessage(
            'Chưa xác minh được phiên đăng nhập. Vui lòng đăng nhập lại.',
          );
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

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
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

      const operationId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : String(Date.now());

      const response = await fetch(`${API_HOST}/api/v1/auth/login`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Auth-Operation': operationId,
        },
        body: JSON.stringify({ username: username.trim(), password }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as LoginApiResponse | null;
        const msg = Array.isArray(data?.message)
          ? data.message.join(', ')
          : data?.message;
        throw new Error(msg || 'Sai tên đăng nhập hoặc mật khẩu.');
      }

      const data = (await response.json()) as LoginApiResponse;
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
    } catch (error: unknown) {
      const fallback = 'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.';
      const msg = error instanceof Error ? error.message || fallback : fallback;
      setErrorMessage(msg);
      showToast(msg, 'error');
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-background p-4">
      <Card className="w-full max-w-[420px] gap-5 border-border py-7 shadow-md animate-in fade-in-0 slide-in-from-bottom-2 duration-300 sm:py-8">
        <CardHeader className="justify-items-center gap-1 px-5 text-center sm:px-8">
          <div className="mb-3 flex items-center justify-center">
            {!logoFailed ? (
              <img
                src="/dkpharmalogo.png"
                alt="DKPharma Logo"
                className="h-12 w-auto object-contain"
                onError={() => setLogoFailed(true)}
              />
            ) : (
              <BrandLogo />
            )}
          </div>
          <CardTitle className="text-[17px] font-bold tracking-wide text-foreground">
            ĐĂNG NHẬP HỆ THỐNG
          </CardTitle>
          <CardDescription className="text-[12.5px] text-muted-foreground">
            Hệ thống Chấm công Nội bộ DKPharma
          </CardDescription>
        </CardHeader>

        <CardContent className="px-5 sm:px-8">
          {errorMessage && (
            <Alert
              variant="destructive"
              className="mb-4 border-destructive/30 bg-danger-soft text-destructive"
            >
              <AlertCircle className="size-4" aria-hidden="true" />
              <AlertDescription className="text-[13px] leading-snug text-destructive">
                {errorMessage}
              </AlertDescription>
            </Alert>
          )}

          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="username" className="text-[13px] font-semibold text-foreground">
                Username
              </Label>
              <Input
                id="username"
                type="text"
                placeholder="Username"
                className="h-10"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoFocus
                disabled={isLoading}
                required
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="password" className="text-[13px] font-semibold text-foreground">
                Password
              </Label>
              <div className="relative flex items-center">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Password"
                  className="h-10 pr-10"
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
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground hover:bg-transparent hover:text-foreground"
                  tabIndex={-1}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </Button>
              </div>
            </div>

            <Button
              type="submit"
              size="lg"
              className="mt-1.5 w-full font-semibold"
              disabled={isLoading || !username || !password}
            >
              {isLoading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              <span>Đăng Nhập</span>
            </Button>
          </form>
        </CardContent>

        <CardFooter className="flex-col items-center gap-4 px-5 text-center sm:px-8">
          <div className="flex flex-col items-center gap-1 text-[13px]">
            <p className="text-muted-foreground">
              Bạn chưa có tài khoản?{' '}
              <a
                href={`${HRM_API_URL}/register`}
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Đăng ký
              </a>
            </p>
            <a
              href={`${HRM_API_URL}/forgot-password`}
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Lấy lại mật khẩu...
            </a>
          </div>

          <p className="text-[11.5px] leading-relaxed text-muted-foreground">
            Đăng nhập đồng nghĩa với việc bạn đồng ý với điều khoản và{' '}
            <Link
              to="/privacy-policy"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Chính sách quyền riêng tư
            </Link>{' '}
            của DK Pharma.
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
