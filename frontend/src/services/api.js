import axios from 'axios';

const gatewayApi = axios.create({
  baseURL: '/api/gateway/api/v1',
  timeout: 10000,
});

const historianApi = axios.create({
  baseURL: '/api/historian/api/v1',
  timeout: 10000,
});

const alarmApi = axios.create({
  baseURL: '/api/alarm/api/v1',
  timeout: 10000,
});

const digitalTwinApi = axios.create({
  baseURL: '/api/digital-twin/api/v1/digital-twin',
  timeout: 30000,
});

const mpcApi = axios.create({
  baseURL: '/api/mpc/api/v1',
  timeout: 60000,
});

export const gateway = {
  getHealth: () => gatewayApi.get('/health'),
  getNodes: () => gatewayApi.get('/nodes'),
  getValues: () => gatewayApi.get('/values'),
  getValue: (tag) => gatewayApi.get(`/values/${tag}`),
  writeValue: (tag, value) => gatewayApi.post('/values', { tag, value }),
  getDevices: () => gatewayApi.get('/devices'),
  getDevice: (deviceId) => gatewayApi.get(`/devices/${deviceId}`),
  controlLine: (action) => gatewayApi.post('/control/line', { action }),
  getLineStatus: () => gatewayApi.get('/control/line/status'),
};

export const historian = {
  queryHistory: (params) => historianApi.get('/history/query', { params }),
  getTags: (deviceId) => historianApi.get('/history/tags', { params: { device_id: deviceId } }),
  getDevices: () => historianApi.get('/history/devices'),
  getLatest: (params) => historianApi.get('/history/latest', { params }),
  exportData: (params) => historianApi.get('/history/export', { params }),
};

export const alarm = {
  getAlarms: (params) => alarmApi.get('/alarms', { params }),
  getActiveAlarms: () => alarmApi.get('/alarms/active'),
  getAlarm: (id) => alarmApi.get(`/alarms/${id}`),
  acknowledgeAlarm: (id, user, note) => alarmApi.post(`/alarms/${id}/acknowledge`, { user, note }),
  getAlarmHistory: (id) => alarmApi.get(`/alarms/history/${id}`),
  getRules: () => alarmApi.get('/rules'),
  getRule: (id) => alarmApi.get(`/rules/${id}`),
  createRule: (data) => alarmApi.post('/rules', data),
  updateRule: (id, data) => alarmApi.put(`/rules/${id}`, data),
  deleteRule: (id) => alarmApi.delete(`/rules/${id}`),
  toggleRule: (id) => alarmApi.post(`/rules/${id}/toggle`),
};

export const digitalTwin = {
  generateSnapshot: () => digitalTwinApi.post('/snapshot'),
  getSnapshot: (id) => digitalTwinApi.get(`/snapshot/${id}`),
  getSnapshotImage: (id) => `/api/digital-twin/api/v1/digital-twin/snapshot/${id}/image`,
  listSnapshots: (limit) => digitalTwinApi.get('/snapshots', { params: { limit } }),
  getCurrentScene: () => digitalTwinApi.get('/scene/current'),
  updateScene: (deviceData) => digitalTwinApi.post('/scene/update', { deviceData }),
  getModels: () => digitalTwinApi.get('/models'),
  getModel: (id) => digitalTwinApi.get(`/models/${id}`),
};

export const mpc = {
  getHealth: () => mpcApi.get('/health'),
  getModelInfo: () => mpcApi.get('/model/info'),
  optimize: (data) => mpcApi.post('/optimize', data),
  writeControl: (data) => mpcApi.post('/control/write', data),
  approveControl: (data) => mpcApi.post('/control/approve', data),
  rejectControl: (data) => mpcApi.post('/control/reject', data),
  getPendingOps: () => mpcApi.get('/control/pending'),
  getAuditLog: (params) => mpcApi.get('/audit/log', { params }),
  checkPermission: (role, action) => mpcApi.get('/permissions/check', { params: { role, action } }),
};

export default {
  gateway,
  historian,
  alarm,
  digitalTwin,
  mpc,
};
