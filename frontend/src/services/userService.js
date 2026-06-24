import api from './api';

/**
 * User Service - handles user management API calls
 */
const userService = {
  /**
   * Get dashboard statistics
   * @returns {Promise}
   */
  getDashboardStats: async () => {
    const response = await api.get('/users/stats');
    return response.data;
  },

  /**
   * Get all users
   * @param {object} params - Query parameters (page, limit)
   * @returns {Promise}
   */
  getUsers: async (params = {}) => {
    const response = await api.get('/users', { params });
    return response.data;
  },

  /**
   * Get single user by ID
   * @param {string} id - User ID
   * @returns {Promise}
   */
  getUser: async (id) => {
    const response = await api.get(`/users/${id}`);
    return response.data;
  },

  /**
   * Create new user
   * @param {object} userData 
   * @returns {Promise}
   */
  createUser: async (userData) => {
    const response = await api.post('/users', userData);
    return response.data;
  },

  /**
   * Update user
   * @param {string} id - User ID
   * @param {object} userData 
   * @returns {Promise}
   */
  updateUser: async (id, userData) => {
    const response = await api.put(`/users/${id}`, userData);
    return response.data;
  },

  /**
   * Delete user
   * @param {string} id - User ID
   * @returns {Promise}
   */
  deleteUser: async (id) => {
    const response = await api.delete(`/users/${id}`);
    return response.data;
  },

  /**
   * Update user role
   * @param {string} id - User ID
   * @param {string} role - New role
   * @returns {Promise}
   */
  updateUserRole: async (id, role) => {
    const response = await api.put(`/users/${id}/role`, { role });
    return response.data;
  },

  /**
   * Toggle user status
   * @param {string} id - User ID
   * @returns {Promise}
   */
  toggleUserStatus: async (id) => {
    const response = await api.put(`/users/${id}/toggle-status`);
    return response.data;
  },

  resetUserPassword: async (id) => {
    const response = await api.post(`/users/${id}/reset-password`);
    return response.data;
  },

  forceLogoutUser: async (id) => {
    const response = await api.post(`/users/${id}/force-logout`);
    return response.data;
  },

  updateOwnPassword: async (payload) => {
    const response = await api.put('/users/profile/password', payload);
    return response.data;
  },

  toggleOwn2FA: async (enabled) => {
    const response = await api.put('/users/profile/2fa', { enabled });
    return response.data;
  },

  getOwnDevices: async () => {
    const response = await api.get('/users/profile/devices');
    return response.data;
  },

  getMyAccess: async () => {
    const response = await api.get('/users/profile/access');
    return response.data;
  },

  revokeOwnDevice: async (deviceId) => {
    const response = await api.delete(`/users/profile/devices/${encodeURIComponent(deviceId)}`);
    return response.data;
  },

  exportLogsCsv: async (params = {}) => {
    const response = await api.get('/logs', {
      params: {
        ...params,
        format: 'csv'
      },
      responseType: 'blob'
    });
    return response.data;
  },

  getSecurityAlerts: async (params = {}) => {
    const response = await api.get('/logs/alerts', { params });
    return response.data;
  },

  updateSecurityAlertStatus: async (id, payload) => {
    const response = await api.patch(`/logs/alerts/${id}/status`, payload);
    return response.data;
  }
};

export default userService;

