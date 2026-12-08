/**
 * Tiện ích kiểm tra phân quyền RBAC phía Client
 */

/**
 * Kiểm tra xem người dùng có quyền cụ thể hay không
 * @param {Object} userInfo - Thông tin user từ Redux (state.user.userInfo)
 * @param {string} permissionCode - Mã quyền cần kiểm tra (ví dụ: 'request:delete')
 * @returns {boolean}
 */
export const hasPermission = (userInfo, permissionCode) => {
    if (!userInfo) return false;

    // Nếu người dùng có vai trò ADMIN thì có toàn quyền
    if (Array.isArray(userInfo.roles) && userInfo.roles.includes('ADMIN')) {
        return true;
    }

    if (!Array.isArray(userInfo.permissions)) {
        return false;
    }

    return userInfo.permissions.includes(permissionCode);
};

/**
 * Kiểm tra xem người dùng có vai trò cụ thể hay không
 * @param {Object} userInfo
 * @param {string} roleCode - Mã vai trò (ví dụ: 'ADMIN', 'BGD', 'LEADER')
 * @returns {boolean}
 */
export const hasRole = (userInfo, roleCode) => {
    if (!userInfo || !Array.isArray(userInfo.roles)) return false;
    return userInfo.roles.includes(roleCode);
};

/**
 * Kiểm tra xem người dùng có ít nhất một trong các quyền trong danh sách hay không
 * @param {Object} userInfo
 * @param {string[]} permissions
 * @returns {boolean}
 */
export const hasAnyPermission = (userInfo, permissions = []) => {
    if (!userInfo) return false;
    if (Array.isArray(userInfo.roles) && userInfo.roles.includes('ADMIN')) return true;
    if (!Array.isArray(userInfo.permissions)) return false;

    return permissions.some((perm) => userInfo.permissions.includes(perm));
};

/**
 * Kiểm tra xem người dùng có đủ tất cả các quyền trong danh sách hay không
 * @param {Object} userInfo
 * @param {string[]} permissions
 * @returns {boolean}
 */
export const hasAllPermissions = (userInfo, permissions = []) => {
    if (!userInfo) return false;
    if (Array.isArray(userInfo.roles) && userInfo.roles.includes('ADMIN')) return true;
    if (!Array.isArray(userInfo.permissions)) return false;

    return permissions.every((perm) => userInfo.permissions.includes(perm));
};
