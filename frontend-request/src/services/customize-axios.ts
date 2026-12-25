import axios from 'axios';
import { addAuthenticationInterceptors } from './authSession';

const baseURL = (process.env.REACT_APP_BACKEND_URL || 'http://localhost:3005') + '/api/v1';

const instance = axios.create({
    baseURL,
    timeout: 120000,
    withCredentials: true,
    headers: { 'X-Custom-Header': 'foobar' },
});

addAuthenticationInterceptors(instance);

export default instance;
