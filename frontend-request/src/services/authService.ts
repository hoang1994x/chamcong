import axios from './auth-axios';
import Cookies from 'js-cookie';
import { cookieOptions } from './authSession';

export async function loginService(username, password) {
    const response = await axios.post(
        '/auth/login',
        {
            username,
            email: username,
            password,
            client: 'request',
        },
        { withCredentials: true },
    );

    const data = response.data;
    const token = data.token || data.accessToken;
    const refreshToken = data.refreshToken;
    const userInfo = data.userInfo;

    if (token) {
        Cookies.set('accessToken', token, cookieOptions);
    }
    if (refreshToken) {
        Cookies.set('refreshToken', refreshToken, cookieOptions);
    }
    if (userInfo?.id) {
        Cookies.set('id', userInfo.id, cookieOptions);
    }

    return data;
}

export async function checkTokenService(token?: string) {
    const response = await axios.get('/auth/checktoken', {
        params: token ? { token } : undefined,
        withCredentials: true,
        _retry: true,
    } as any);
    return response.data;
}
