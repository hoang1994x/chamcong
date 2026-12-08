import axios from './auth-axios';
import Cookies from 'js-cookie';
import { cookieOptions } from './authSession';

async function logoutService(payload) {
    try {
        const response = await axios.delete('/auth/logout', {
            data: payload,
        });
        return response;
    } catch (error) {
        console.warn('Logout error:', error);
        return null;
    } finally {
        Cookies.remove('accessToken', cookieOptions);
        Cookies.remove('refreshToken', cookieOptions);
        Cookies.remove('id', cookieOptions);
    }
}

export { logoutService };
