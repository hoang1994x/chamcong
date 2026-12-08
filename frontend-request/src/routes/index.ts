import React from 'react';
import ErrorLayout from '../Layouts/ErrorLayout';
import HeaderOnlyLayout from '../Layouts/HeaderOnlyLayout';

const Profile = React.lazy(() => import('../pages/Profile'));
const Error = React.lazy(() => import('../pages/Error'));
const Request = React.lazy(() => import('../pages/Request'));
const Items = React.lazy(() => import('../pages/Items'));
const Login = React.lazy(() => import('../pages/Login'));
const Settings = React.lazy(() => import('../pages/Settings'));

const publicRoutes = [
    // 1. Các trang chức năng riêng biệt
    {
        path: '/login',
        component: Login,
        layout: null,
    },
    {
        path: '/profile',
        component: Profile,
        layout: HeaderOnlyLayout,
    },
    {
        path: '/settings',
        component: Settings,
    },
    {
        path: '/items',
        component: Items,
    },

    // 2. Trang chủ danh sách đề nghị
    {
        path: '/',
        component: Request,
    },

    // 3. ROUTE ĐỘNG DÀNH CHO TẤT CẢ CÁC LOẠI ĐỀ NGHỊ (Dynamic Request Route)
    // Tự động nhận diện mọi loại đề nghị trong Database mà không cần khai báo tĩnh
    {
        path: '/:slug',
        component: Request,
    },

    // 4. Bắt lỗi không tìm thấy trang
    {
        path: '*',
        component: Error,
        layout: ErrorLayout,
    },
];

export { publicRoutes };
