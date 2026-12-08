import axios from './auth-axios';
import Cookies from 'js-cookie';

async function getUserService() {
    try {
        const id = Cookies.get('id');
        const response = await axios.get(`/users/${id}`);
        return response;
    } catch (error) {
        console.error('Error fetching user data:', error);
        throw error; // Rethrow the error to handle it in the calling function
    }
}

async function getAllUsersService() {
    try {
        const response = await axios.get('/users');
        if (response.status === 200) {
            const payload = response.data;
            return Array.isArray(payload) ? payload : payload?.result || payload?.data || [];
        } else {
            throw new Error('Không thể lấy danh sách người dùng');
        }
    } catch (error: any) {
        if (error.response) {
            throw new Error(error.response.data.message || 'Lỗi từ server');
        } else if (error.request) {
            throw new Error('Không thể kết nối đến server');
        } else {
            throw new Error(error.message || 'Đã xảy ra lỗi khi lấy danh sách người dùng');
        }
    }
}

async function changePasswordService(data) {
    try {
        const id = Cookies.get('id');
        const response = await axios.put(`/users/${id}/password`, data);
        if (response.status === 200) {
            return response.data;
        } else {
            throw new Error('Không thể thay đổi mật khẩu');
        }
    } catch (error) {
        if (error.response) {
            throw new Error(error.response.data.error || 'Lỗi từ server');
        } else if (error.request) {
            throw new Error('Không thể kết nối đến server');
        } else {
            throw new Error(error.message || 'Đã xảy ra lỗi khi thay đổi mật khẩu');
        }
    }
}

async function getMe() {
    try {
        const response = await axios.get(`/users/me`);
        return response;
    } catch (error) {
        console.error('Error fetching user data:', error);
        throw error; // Rethrow the error to handle it in the calling function
    }
}

async function updateAvatarService(payload) {
    try {
        // Kiểm tra payload
        if (!payload || !payload.get('avatar')) {
            throw new Error('Không tìm thấy file ảnh');
        }
        const id = Cookies.get('id');

        const response = await axios.put(`/users/${id}/avatar`, payload, {
            headers: {
                // Sửa Headers thành headers
                'Content-Type': 'multipart/form-data',
            },
        });

        // Kiểm tra response
        if (response.status === 200) {
            return response;
        } else {
            throw new Error('Cập nhật avatar thất bại');
        }
    } catch (error) {
        // Xử lý các loại lỗi cụ thể
        if (error.response) {
            // Lỗi từ server
            throw new Error(error.response.data.message || 'Lỗi từ server');
        } else if (error.request) {
            // Lỗi không nhận được response
            throw new Error('Không thể kết nối đến server');
        } else {
            // Lỗi khi set up request
            throw new Error(error.message || 'Đã xảy ra lỗi khi tải ảnh lên');
        }
    }
}

async function updateUserService(payload: any) {
    if (!payload || !payload.id) {
        throw new Error('Thông tin người dùng không hợp lệ');
    }
    const response = await axios.put('/user/update', payload);
    return response.data;
}

export { getAllUsersService, changePasswordService, getUserService, updateAvatarService, getMe, updateUserService };
