import axios from 'axios'

const client = axios.create({
  baseURL: '/api/v1',
  headers: { 'Content-Type': 'application/json' },
})

// Attach JWT on every request
client.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('access_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Normalise errors; redirect to /login on 401
client.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      sessionStorage.removeItem('access_token')
      sessionStorage.removeItem('user')
      window.location.href = '/login'
    }
    const message =
      error.response?.data?.detail ||
      (Array.isArray(error.response?.data?.detail)
        ? error.response.data.detail.map((e) => e.msg).join(', ')
        : null) ||
      'Something went wrong. Please try again.'
    return Promise.reject(new Error(typeof message === 'string' ? message : JSON.stringify(message)))
  }
)

export default client

// ── Auth ────────────────────────────────────────────────────────────────────
export const api = {
  auth: {
    login:    (data) => client.post('/auth/login', data),
    register: (data) => client.post('/auth/register', data),
  },
  users: {
    list:       (params) => client.get('/users', { params }),
    activate:   (id)     => client.patch(`/users/${id}/activate`),
    deactivate: (id)     => client.patch(`/users/${id}/deactivate`),
  },
  categories: {
    list:   ()       => client.get('/categories'),
    create: (data)   => client.post('/categories', data),
    update: (id, data) => client.put(`/categories/${id}`, data),
    delete: (id)     => client.delete(`/categories/${id}`),
  },
  expenses: {
    list:   (params) => client.get('/expenses', { params }),
    listAdmin: (params) => client.get('/expenses/admin', { params }),
    get:    (id)     => client.get(`/expenses/${id}`),
    create: (data)   => client.post('/expenses', data),
    update: (id, data) => client.put(`/expenses/${id}`, data),
    delete: (id)     => client.delete(`/expenses/${id}`),
  },
  budgets: {
    list:   (params) => client.get('/budgets', { params }),
    upsert: (data)   => client.put('/budgets', data),
  },
  dashboard: {
    member: (params) => client.get('/dashboard/member', { params }),
    admin:  (params) => client.get('/dashboard/admin', { params }),
  },
  reports: {
    csv: (params) => client.get('/reports/export-csv', { params, responseType: 'blob' }),
    pdf: (params) => client.get('/reports/export-pdf', { params, responseType: 'blob' }),
  },
}
