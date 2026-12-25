import axios from 'axios';
import Cookies from 'js-cookie';
import { domain } from './domain';

const cookieOptions: Cookies.CookieAttributes = domain
    ? {
          domain,
          secure: typeof window !== 'undefined' && window.location.protocol === 'https:',
          sameSite: 'lax',
          path: '/',
      }
    : {
          secure: typeof window !== 'undefined' && window.location.protocol === 'https:',
          sameSite: 'lax',
          path: '/',
      };

let refreshPromise = null;
let isRedirectingToLogin = false;

function getRequestAccessToken(config) {
    const authorization = config.headers?.get
        ? config.headers.get('Authorization')
        : config.headers?.Authorization;

    return authorization?.replace(/^Bearer\s+/i, '');
}

async function refreshAccessToken(failedAccessToken?: string) {
    const currentAccessToken = Cookies.get('accessToken');

    if (currentAccessToken && currentAccessToken !== failedAccessToken) {
        return currentAccessToken;
    }

    if (!refreshPromise) {
        const refreshToken = Cookies.get('refreshToken');

        if (!refreshToken) {
            return Promise.reject(new Error('Không tìm thấy refresh token'));
        }

        const authBaseUrl =
            process.env.REACT_APP_AUTH_URL ||
            (process.env.REACT_APP_BACKEND_URL ? process.env.REACT_APP_BACKEND_URL + '/api/v1' : '/api/v1');

        const refreshClient = axios.create({
            baseURL: authBaseUrl,
            timeout: 12000,
        });

        refreshPromise = refreshClient
            .post('/auth/refresh-token', { refreshToken })
            .then((response) => {
                const newAccessToken = response.data?.accessToken || response.data?.token;

                if (!newAccessToken) {
                    throw new Error('Refresh token không trả về access token');
                }

                Cookies.set('accessToken', newAccessToken, cookieOptions);
                return newAccessToken;
            })
            .finally(() => {
                refreshPromise = null;
            });
    }

    return refreshPromise;
}

async function restoreFromSharedCookie() {
    const authBaseUrl =
        process.env.REACT_APP_AUTH_URL ||
        (process.env.REACT_APP_BACKEND_URL ? process.env.REACT_APP_BACKEND_URL + '/api/v1' : '/api/v1');

    const response = await axios.get(`${authBaseUrl}/auth/checktoken`, {
        withCredentials: true,
        timeout: 10000,
    });
    const data = response.data;
    const newAccessToken = data?.accessToken || data?.token;
    if (!newAccessToken) {
        throw new Error('Không tìm thấy phiên cookie dùng chung');
    }
    Cookies.set('accessToken', newAccessToken, cookieOptions);
    if (data?.refreshToken) {
        Cookies.set('refreshToken', data.refreshToken, cookieOptions);
    }
    if (data?.userInfo?.id) {
        Cookies.set('id', data.userInfo.id, cookieOptions);
    }
    return newAccessToken;
}

function restoreAccessToken() {
    const accessToken = Cookies.get('accessToken');

    if (accessToken) {
        return Promise.resolve(accessToken);
    }

    return restoreFromSharedCookie().catch(() => refreshAccessToken());
}

function clearSessionAndRedirect() {
    Cookies.remove('accessToken', cookieOptions);
    Cookies.remove('refreshToken', cookieOptions);
    Cookies.remove('id', cookieOptions);

    if (!isRedirectingToLogin) {
        isRedirectingToLogin = true;
        if (window.location.pathname !== '/login') {
            window.location.href = '/login';
        }
    }
}

function addAuthenticationInterceptors(instance) {
    instance.interceptors.request.use((config) => {
        const token = Cookies.get('accessToken');

        if (token) {
            config.headers = config.headers || {};
            config.headers.Authorization = `Bearer ${token}`;
        }

        return config;
    });

    instance.interceptors.response.use(
        (response) => response,
        async (error) => {
            const originalRequest = error.config;

            if (error.response?.status === 401 && !originalRequest._retry) {
                originalRequest._retry = true;
                const requestToken = getRequestAccessToken(originalRequest);

                try {
                    const newAccessToken = await refreshAccessToken(requestToken);
                    originalRequest.headers = originalRequest.headers || {};
                    originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
                    return instance(originalRequest);
                } catch (refreshError) {
                    clearSessionAndRedirect();
                    return Promise.reject(refreshError);
                }
            }

            return Promise.reject(error);
        },
    );
}

export {
    cookieOptions,
    addAuthenticationInterceptors,
    restoreAccessToken,
    clearSessionAndRedirect,
    refreshAccessToken,
};
