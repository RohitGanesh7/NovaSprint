import axios from 'axios';
import toast from 'react-hot-toast';

/**
 * API + static file base (bug screenshots use resolveBackendAssetUrl → this + "/uploads/...").
 * Set in deployment: create frontend/.env.production with:
 *   REACT_APP_API_URL=https://your-api-domain.com
 * (no trailing slash). If unset, local dev defaults below.
 */
export const API_URL = (process.env.REACT_APP_API_URL || 'http://127.0.0.1:8000').replace(
  /\/+$/,
  ''
);

/** Absolute URL for stored paths like "/uploads/bugs/file.png" (avoids // and wrong host on :3000). */
export function resolveBackendAssetUrl(path) {
  if (path == null || path === '') return '';
  const t = String(path).trim();
  if (/^https?:\/\//i.test(t)) return t;
  const base = String(API_URL || '').replace(/\/+$/, '');
  const rel = t.startsWith('/') ? t : `/${t}`;
  return `${base}${rel}`;
}

const api = axios.create({
  baseURL: API_URL,
});

console.log("🔍 Axios Base URL in use:", api.defaults.baseURL);

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// api.js - Update error interceptor

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const reqUrl = String(error.config?.url ?? '');
    const isLoginAttempt = reqUrl.includes('/auth/login');

    if (error.response?.status === 401 && !isLoginAttempt) {
      const detail = error.response?.data?.detail;
      const isSessionKicked =
        typeof detail === 'string' &&
        (detail.includes('Session expired or logged out') || detail.includes('another device'));

      if (isSessionKicked) {
        window.dispatchEvent(new CustomEvent('session-kicked'));
        return Promise.reject(error);
      }

      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }

    // Trial or subscription over, or no free seat
    if (error.response?.status === 402 && typeof error.response.data?.detail === 'string') {
      toast.error(error.response.data.detail, { id: 'billing', duration: 8000 });
    }

    // 🆕 Handle account lock (403)
    if (error.response?.status === 403) {
      const detail = error.response?.data?.detail;
      if (detail?.locked_until) {
        // Account is locked
        alert(`Account locked. ${detail.message}`);
      }
    }
    return Promise.reject(error);
  }
);

export const billingAPI = {
  signupInfo: () => api.get('/signup/info'),
  signup: (data) => api.post('/signup', data),
  confirmSignup: (data) => api.post('/signup/confirm', data),
  status: () => api.get('/billing/status'),
  subscribe: (seats, plan) => api.post('/billing/subscribe', { seats, plan }),
  cancel: () => api.post('/billing/cancel'),
  refresh: () => api.post('/billing/refresh'),
  owner: () => api.get('/super-admin/billing'),
  saveOwner: (data) => api.put('/super-admin/billing', data),
  extendTrial: (id) => api.post(`/super-admin/billing/${id}/extend-trial`),
  makeFree: (id) => api.post(`/super-admin/billing/${id}/make-free`),
};

export const errorText = (error) => {
  const detail = error.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (detail?.message) return [detail.message, ...(detail.errors || [])].join(' ');
  if (error.response?.status === 429) return 'Too many tries. Please wait and try again.';
  return 'Something went wrong. Please try again.';
};

// Authentication
export const authAPI = {
  login: (email, password) => {
    const formData = new FormData();
    formData.append('username', email);
    formData.append('password', password);
    return api.post('/auth/login', formData);
  },
  createTenantUser: (data) => api.post('/auth/users/create', data),
  getClients: () => api.get('/auth/clients'),

  getMe: () => api.get('/auth/me'),
  getUsers: () => api.get('/auth/users'),
  update: (id, data) => api.put(`/auth/users/${id}`, data),
  delete: (id) => api.delete(`/auth/users/${id}`),
  logout: () => api.post('/auth/logout'),
  updateProfile: (data) => api.put('/auth/profile', data),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (token, password) => api.post('/auth/reset-password', { token, password }),
};

export const superAdminAPI = {
  overview: () => api.get('/super-admin/overview'),
  listClients: () => api.get('/super-admin/clients'),
  createClient: (data) => api.post('/super-admin/clients', data),
  updateClient: (id, data) => api.patch(`/super-admin/clients/${id}`, data),
  deleteClient: (id) => api.delete(`/super-admin/clients/${id}`),
  tenantProjects: (tenantId) => api.get(`/super-admin/clients/${tenantId}/projects`),
};

// Projects
export const projectsAPI = {

  // getAll: () => api.get('/projects'),
  getAll: (params = {}) => api.get('/projects/', { params }),

  getOne: (id) => api.get(`/projects/${id}`),
  create: (data) => api.post('/projects/', data),
  uploadSetupFiles: (id, formData) =>
    api.post(`/projects/${id}/setup-files`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  update: (id, data) => api.put(`/projects/${id}`, data),
  delete: (id) => api.delete(`/projects/${id}`),
  getReport: (id) => api.get(`/projects/${id}/report`),
  getMembers: (id) => api.get(`/projects/${id}/members`),
};

export const teamsAPI = {
  getAll: () => api.get('/teams/'),
  getOne: (id) => api.get(`/teams/${id}`),
  create: (data) => api.post('/teams/', data),
  update: (id, data) => api.put(`/teams/${id}`, data),
  delete: (id) => api.delete(`/teams/${id}`),
};



export const clientAPI = {
  // Dashboard Overview
  getDashboard: () => api.get("/client/dashboard"),

  // Projects linked to client
  getProjects: () => api.get("/client/projects"),

  // Sprints for a client (optional project filter)
  getSprints: (projectId) =>
    api.get(`/client/sprints${projectId ? `?project_id=${projectId}` : ""}`),
  // Feedback management
  getFeedbacks: () => api.get("/client/feedback"),
  createFeedback: (data) => api.post("/client/feedback", data),
  getAll: () => api.get("/client/all-feedbacks"), // Admin / PO only

};



// Tasks API - Updated for new workflow
export const tasksAPI = {
  getAll: (params = {}) => {
    // Convert params object to query string
    const queryParams = new URLSearchParams();
    Object.keys(params).forEach(key => {
      if (params[key] !== null && params[key] !== undefined) {
        queryParams.append(key, params[key]);
      }
    });
    return api.get(`/tasks?${queryParams.toString()}`);
  },
  getOne: (id) => api.get(`/tasks/${id}`),
  getMyTasks: () => api.get('/tasks/my-tasks'),
  create: (data) => api.post('/tasks', data),
  update: (id, data) => api.put(`/tasks/${id}`, data),
  delete: (id) => api.delete(`/tasks/${id}`),
  getComments: (id) => api.get(`/tasks/${id}/comments`),
  addComment: (id, data) => api.post(`/tasks/${id}/comments`, data),
  deleteComment: (id, commentId) => api.delete(`/tasks/${id}/comments/${commentId}`),
  assign: (taskId, userId) => api.put(`/tasks/${taskId}/assign/${userId}`),
  getByUserStory: (storyId, sprintId = null) => {
    const params = sprintId ? `?sprint_id=${sprintId}` : '';
    return api.get(`/tasks/by-user-story/${storyId}${params}`);
  },
};

// // Sprints
// export const sprintsAPI = {
//   getAll: (params) => api.get('/sprints', { params }),
//   getOne: (id) => api.get(`/sprints/${id}`),
//   create: (data) => api.post('/sprints', data),
//   updateBugInSprint: (sprintId, bugId, data) => 
//     api.patch(`/sprints/${sprintId}/bugs/${bugId}/board-status`, data),
//   update: (id, data) => api.put(`/sprints/${id}`, data),
//   delete: (id) => api.delete(`/sprints/${id}`),
//   getTasks: (id) => api.get(`/sprints/${id}/tasks`),
//   getBugs: (id) => api.get(`/sprints/${id}/bugs`),
//   getStats: (id) => api.get(`/sprints/${id}/stats`),
//   start: (id) => api.post(`/sprints/${id}/start`),
//   complete: (id) => api.post(`/sprints/${id}/complete`),

// };

// // Sprints
// export const sprintsAPI = {
//   getAll: (params) => api.get('/sprints', { params }),
//   getOne: (id) => api.get(`/sprints/${id}`),
//   create: (data) => api.post('/sprints', data),
//   updateBugInSprint: (sprintId, bugId, data) =>
//     api.patch(`/sprints/${sprintId}/bugs/${bugId}/board-status`, data),
//   update: (id, data) => api.put(`/sprints/${id}`, data),
//   delete: (id) => api.delete(`/sprints/${id}`),
//   getTasks: (id, params = {}) => api.get(`/sprints/${id}/tasks`, { params }),
//   getBugs: (id, params = {}) => api.get(`/sprints/${id}/bugs`, { params }),
//   getStats: (id) => api.get(`/sprints/${id}/stats`),
//   start: (id) => api.post(`/sprints/${id}/start`),
//   complete: (id) => api.post(`/sprints/${id}/complete`),
// };

// Sprints
export const aiSettingsAPI = {
  get: () => api.get('/ai-settings'),
  save: (data) => api.put('/ai-settings', data),
  test: (data) => api.post('/ai-settings/test', data),
  company: () => api.get('/ai-settings/company'),
  saveCompany: (data) => api.put('/ai-settings/company', data),
  testCompany: (data) => api.post('/ai-settings/company/test', data),
  removeCompany: () => api.delete('/ai-settings/company'),
};

export const repositoriesAPI = {
  list: () => api.get('/repositories'),
  save: (projectId, data) => api.put(`/repositories/${projectId}`, data),
  remove: (projectId) => api.delete(`/repositories/${projectId}`),
};

export const importAPI = {
  tickets: (projectId, file, save) => {
    const form = new FormData();
    form.append('project_id', projectId);
    form.append('save', save);
    form.append('file', file);
    return api.post('/import/tickets', form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120_000 });
  },
};

export const supportAPI = {
  send: (data) => api.post('/enquiry', data),
};

export const planningAPI = {
  get: (projectId) => api.get('/planning', { params: projectId ? { project_id: projectId } : {} }),
};

export const ticketsAPI = {
  setDue: (key, dueDate) => api.put(`/tickets/${encodeURIComponent(key)}/due`, { due_date: dueDate || null }),
  assignees: (key) => api.get(`/tickets/${encodeURIComponent(key)}/assignees`),
  assign: (key, userId) => api.put(`/tickets/${encodeURIComponent(key)}/assignee`, { user_id: userId }),
  startAgent: (key, feedback = '') => api.post(`/tickets/${encodeURIComponent(key)}/agent`, { feedback }),
  stopAgent: (key) => api.post(`/tickets/${encodeURIComponent(key)}/agent/stop`),
  runTriage: (key) => api.post(`/tickets/${encodeURIComponent(key)}/triage`),
  acceptTriage: (key) => api.post(`/tickets/${encodeURIComponent(key)}/triage/accept`),
  dismissTriage: (key) => api.post(`/tickets/${encodeURIComponent(key)}/triage/dismiss`),
  get: (key) => api.get(`/tickets/${encodeURIComponent(key)}`),
  search: (q) => api.get('/tickets/search', { params: { q } }),
  setLabels: (key, labels) => api.put(`/tickets/${encodeURIComponent(key)}/labels`, { labels }),
  addLink: (key, linkType, targetKey) =>
    api.post(`/tickets/${encodeURIComponent(key)}/links`, { link_type: linkType, target_key: targetKey }),
  removeLink: (key, linkId) => api.delete(`/tickets/${encodeURIComponent(key)}/links/${linkId}`),
};

export const sprintsAPI = {
  getVersion: (id) => api.get(`/sprints/${id}/version`),
  getAgents: (id) => api.get(`/sprints/${id}/agents`),
  getAgentReady: (id) => api.get(`/sprints/${id}/agent-ready`),
  getAll: (params) => api.get('/sprints', { params }),
  getOne: (id) => api.get(`/sprints/${id}`),
  create: (data) => api.post('/sprints', data),
  updateBugInSprint: (sprintId, bugId, data) =>
    api.patch(`/sprints/${sprintId}/bugs/${bugId}/board-status`, data),
  update: (id, data) => api.put(`/sprints/${id}`, data),
  delete: (id) => api.delete(`/sprints/${id}`),
  getTasks: (id, params = {}) => api.get(`/sprints/${id}/tasks`, { params }),
  getBugs: (id, params = {}) => api.get(`/sprints/${id}/bugs`, { params }),
  getStats: (id) => api.get(`/sprints/${id}/stats`),
  start: (id) => api.post(`/sprints/${id}/start`),
  complete: (id) => api.post(`/sprints/${id}/complete`),

  // 🆕 NEW: Remove task/bug from sprint
  removeTask: (sprintId, taskId) => api.delete(`/sprints/${sprintId}/tasks/${taskId}`),
  removeBug: (sprintId, bugId) => api.delete(`/sprints/${sprintId}/bugs/${bugId}`),
};
// ===================== BUGS API =====================
export const bugsAPI = {
  getAll: (role, params = {}) => {
    return api.get('/bugs/', {
      params: {
        role,
        ...params
      }
    });
  },

  // 🆕 NEW: Get dashboard stats
  getDashboardStats: () => {
    return api.get('/bugs/dashboard/stats');
  },
  // Inside bugsAPI object
  getComments: (bugId) => {
    return api.get(`/bugs/${bugId}/comments`);
  },
  update: (id, data) => {
    return api.put(`/bugs/${id}/status`, data);
  },

  start: (id) => {
    return api.post(`/bugs/${id}/start`);
  },

  updateBugInSprint: (sprintId, bugId, data) =>
    api.patch(`/sprints/${sprintId}/bugs/${bugId}/board-status`, data),

  updateComment: (id, data) => {
    return api.patch(`/bugs/${id}/dev-comment`, data);
  },

  downloadBugReport: (projectId, config) => {
    return api.get(`/bugs/reports/download/${projectId}`, config);
  },

  create: (formData) => {
    return api.post('/bugs', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },

  uploadSheet: (formData) => {
    return api.post('/bugs/upload-sheet', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },

  delete: (id) => {
    return api.delete(`/bugs/${id}`);
  },

  getAvailableProjectBugs: (projectId, page = 1) =>
    api.get(`/bugs/${projectId}/available-bugs?page=${page}&limit=10`),

  edit: (id, formData) => {
    return api.put(`/bugs/${id}`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
};

export const reportsAPI = {
  getBugSummary: () => api.get("/bugs/reports"),
  downloadBugReport: (projectId, config = {}) =>
    api.get(`/bugs/reports/download/${projectId}`, config),
};


// ========== NEW API ENDPOINTS BELOW ========== //

// Sub-tasks - NEW
// export const subtasksAPI = {
//   create: (parentTaskId, data) => api.post(`/subtasks?parent_task_id=${parentTaskId}`, data),
//   getByTask: (taskId) => api.get(`/subtasks/task/${taskId}`),
//   update: (id, data) => api.put(`/subtasks/${id}`, data),
//   delete: (id) => api.delete(`/subtasks/${id}`)
// };
export const subtasksAPI = {
  getMy: () => api.get('/subtasks/my'),
  getByTask: (taskId) => api.get(`/subtasks/task/${taskId}`),
  create: (data) => api.post('/subtasks/', data),
  update: (id, data) => api.put(`/subtasks/${id}`, data),
  delete: (id) => api.delete(`/subtasks/${id}`),
};

// Activity Log - NEW
export const activityAPI = {
  getByTask: (taskId) => api.get(`/activity/task/${taskId}`),
  getByUser: (userId, limit = 50) => api.get(`/activity/user/${userId}?limit=${limit}`)
};

// Dashboard - NEW
export const dashboardAPI = {
  getStats: () => api.get('/dashboard/stats')
};

// export const featuresAPI = {
//   getAll: (params) => api.get('/features', { params }),
//   create: (data) => api.post('/features', data),
//   update: (id, data) => api.put(`/features/${id}`, data),
//   delete: (id) => api.delete(`/features/${id}`)
// };


export const featuresAPI = {
  getAll: (params) => api.get('/features', { params }),
  create: (data) => api.post('/features', data),
  update: (id, data) => api.put(`/features/${id}`, data),
  delete: (id) => api.delete(`/features/${id}`)
};

// export const epicsAPI = {
//   getAll: (params) => api.get('/epics', { params }),
//   create: (data) => api.post('/epics', data),
//   update: (id, data) => api.put(`/epics/${id}`, data),
//   delete: (id) => api.delete(`/epics/${id}`)
// };

export const epicsAPI = {
  getAll: (params) => api.get('/epics', { params }),
  create: (data) => api.post('/epics', data),
  update: (id, data) => api.put(`/epics/${id}`, data),
  delete: (id) => api.delete(`/epics/${id}`)
};

export const storiesAPI = {
  create: (data) => api.post('/user-stories/', data),
  getAll: (params) => api.get('/user-stories/', { params }),
  getOne: (id) => api.get(`/user-stories/${id}`),
  update: (id, data) => api.put(`/user-stories/${id}`, data),
  approve: (id) => api.post(`/user-stories/${id}/approve`),
  reject: (id, reason) => api.post(`/user-stories/${id}/reject`, reason)
};
// ✅ ADD this new API export
export const backlogsAPI = {
  getAll: (params) => api.get('/product-backlog/', { params }),
  create: (data) => api.post('/product-backlog/', data),
  approve: (id) => api.post(`/product-backlog/${id}/approve`),
  reject: (id, data) => api.post(`/product-backlog/${id}/reject`, data),
  update: (id, data) => api.put(`/product-backlog/${id}`, data),
  delete: (id) => api.delete(`/product-backlog/${id}`)
};


// Sprint Backlog API - Updated for new workflow
export const sprintBacklogAPI = {
  // Get sprint backlog items (user stories in sprint)
  getSprintBacklog: (sprintId, skip = 0, limit = 10) =>
    api.get(`/sprint-backlog/sprint/${sprintId}?skip=${skip}&limit=${limit}`),


  // Add user story to sprint
  addStoryToSprint: (sprintId, storyId) =>
    api.post(`/sprint-backlog/sprint/${sprintId}/add-story/${storyId}`),

  // Remove user story from sprint
  removeStoryFromSprint: (sprintId, storyId) =>
    api.delete(`/sprint-backlog/sprint/${sprintId}/remove-story/${storyId}`),

  // Get available stories for a project (not in any sprint)
  getAvailableStories: (skip = 0, limit = 10) =>
    api.get(`/sprint-backlog/available-stories?skip=${skip}&limit=${limit}`),


  // Update sprint backlog item status
  updateStatus: (itemId, status) =>
    api.put(`/sprint-backlog/item/${itemId}/status`, { status }),

  addBugToSprint: (sprintId, bugId, data) =>
    api.post(`/sprint-backlog/sprint/${sprintId}/add-bug/${bugId}`, data),

  removeBugFromSprint: (sprintId, bugId) =>
    api.delete(`/sprint-backlog/sprint/${sprintId}/remove-bug/${bugId}`),


  getAvailableBugFixes: (projectId) =>
    api.get(`/sprint-backlog/available-bug-fixes?project_id=${projectId}`),
  getSprintBugFixes: (sprintId, skip = 0, limit = 10) =>
    api.get(`/sprint-backlog/sprint/${sprintId}/bug-fixes?skip=${skip}&limit=${limit}`),
  // Get tasks for a specific story not in any sprint
  getAvailableTasksForStory: (storyId, skip = 0, limit = 10) =>
    api.get(`/sprint-backlog/story/${storyId}/available-tasks?skip=${skip}&limit=${limit}`),

  // Add task to sprint
  addTaskToSprint: (sprintId, taskId) =>
    api.post(`/sprint-backlog/sprint/${sprintId}/add-task/${taskId}`),

  // Remove task from sprint
  removeTaskFromSprint: (sprintId, taskId) =>
    api.delete(`/sprint-backlog/sprint/${sprintId}/remove-task/${taskId}`),

  // Get all tasks in sprint
  getSprintTasks: (sprintId, skip = 0, limit = 10) =>
    api.get(`/sprint-backlog/sprint/${sprintId}/tasks?skip=${skip}&limit=${limit}`),

};

// Add this section to your existing api.js file

// ===================== NOTIFICATIONS API =====================
export const notificationsAPI = {
  // Get all notifications for current user
  getAll: (params = {}) => {
    return api.get('/notifications', { params });
  },

  // Get notification statistics
  getStats: () => {
    return api.get('/notifications/stats');
  },

  // Get unread notification count
  getUnreadCount: () => {
    return api.get('/notifications/unread-count');
  },

  // Mark a single notification as read
  markAsRead: (notificationId) => {
    return api.patch(`/notifications/${notificationId}/read`);
  },

  // Mark all notifications as read
  markAllAsRead: () => {
    return api.patch('/notifications/read-all');
  },

  // Delete a notification
  delete: (notificationId) => {
    return api.delete(`/notifications/${notificationId}`);
  },
  // Clear all notifications
  clearAll: () => {
    return api.delete('/notifications/clear-all');
  },
  // WebSocket connection URL
  getWebSocketUrl: (token) => {
    // Same server as the API unless REACT_APP_WS_URL says otherwise.
    const base = process.env.REACT_APP_WS_URL
      || new URL(API_URL, window.location.origin).href.replace(/^http/, 'ws').replace(/\/+$/, '');
    return `${base}/notifications/ws?token=${encodeURIComponent(token)}`;
  },
};

// WebSocket Manager for Notifications
class NotificationWebSocket {
  constructor() {
    this.ws = null;
    this.listeners = new Set();
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 3000;
  }

  connect(token, onMessage, onError) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      console.log('WebSocket already connected');
      return;
    }

    const wsUrl = notificationsAPI.getWebSocketUrl(token);

    try {
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        console.log('✅ Notification WebSocket connected');
        this.reconnectAttempts = 0;
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          console.log('📨 Notification received:', data);

          if (data.type === 'connection') {
            console.log('Connection confirmed');
            return;
          }

          // Call all registered listeners
          this.listeners.forEach(listener => {
            try {
              listener(data);
            } catch (err) {
              console.error('Error in notification listener:', err);
            }
          });

          // Call the main onMessage callback
          if (onMessage) {
            onMessage(data);
          }
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };

      this.ws.onerror = (error) => {
        console.error('❌ WebSocket error:', error);
        if (onError) {
          onError(error);
        }
      };

      this.ws.onclose = () => {
        console.log('🔌 WebSocket disconnected');
        this.attemptReconnect(token, onMessage, onError);
      };
    } catch (error) {
      console.error('Failed to create WebSocket:', error);
      if (onError) {
        onError(error);
      }
    }
  }

  attemptReconnect(token, onMessage, onError) {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      console.log(`Attempting to reconnect... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);

      setTimeout(() => {
        this.connect(token, onMessage, onError);
      }, this.reconnectDelay);
    } else {
      console.error('Max reconnection attempts reached');
    }
  }

  addListener(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.listeners.clear();
    this.reconnectAttempts = 0;
  }

  isConnected() {
    return this.ws && this.ws.readyState === WebSocket.OPEN;
  }
}

// Export singleton instance
export const notificationWS = new NotificationWebSocket();

// AI Analysis — uses the ai_agent pipeline on the backend
export const aiAPI = {
  /** Upload a PDF BRD and run the full ai_agent pipeline. */
  analyze: (projectId, formData) =>
    api.post(`/ai/analyze/${projectId}`, formData, { timeout: 600_000 }),

  /** Commit approved epics / features / user stories to the DB. */
  create: (projectId, payload) =>
    api.post(`/ai/create/${projectId}`, payload, { timeout: 60_000 }),
};

export default api;






export const chatAPI = {
  overview: () => api.get('/chat/overview'),
  messages: (channelId, before) => api.get(`/chat/channels/${channelId}/messages`, { params: before ? { before } : {} }),
  thread: (messageId) => api.get(`/chat/messages/${messageId}/thread`),
  send: (channelId, content, parentId) => api.post(`/chat/channels/${channelId}/messages`, { content, parent_id: parentId || null }),
  remove: (messageId) => api.delete(`/chat/messages/${messageId}`),
  react: (messageId, emoji) => api.post(`/chat/messages/${messageId}/reactions`, { emoji }),
  createChannel: (data) => api.post('/chat/channels', data),
  openDirect: (userId) => api.post('/chat/direct', { user_id: userId }),
};
