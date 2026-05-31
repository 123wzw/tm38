import { configureStore, createSlice } from '@reduxjs/toolkit';

const initialState = {
  deviceData: {},
  alarms: [],
  alarmCounts: {
    active: 0,
    acknowledged: 0,
    critical: 0,
    high: 0
  },
  lineStatus: {
    running: false,
    emergency_stop: false,
    reactor_status: 0,
    status_text: 'Unknown'
  },
  wsConnected: false,
  selectedDevice: null,
  trendData: [],
  snapshots: [],
  user: {
    name: '管理员',
    role: 'admin'
  }
};

const scadaSlice = createSlice({
  name: 'scada',
  initialState,
  reducers: {
    updateDeviceData: (state, action) => {
      const data = action.payload;
      if (Array.isArray(data)) {
        data.forEach(item => {
          state.deviceData[item.tag] = item;
        });
      } else if (data.tag) {
        state.deviceData[data.tag] = data;
      }
    },
    updateAlarms: (state, action) => {
      state.alarms = action.payload.data || action.payload || [];
      state.alarmCounts = action.payload.counts || state.alarmCounts;
    },
    updateLineStatus: (state, action) => {
      state.lineStatus = action.payload;
    },
    setWsConnected: (state, action) => {
      state.wsConnected = action.payload;
    },
    setSelectedDevice: (state, action) => {
      state.selectedDevice = action.payload;
    },
    updateTrendData: (state, action) => {
      state.trendData = action.payload;
    },
    updateSnapshots: (state, action) => {
      state.snapshots = action.payload;
    },
    acknowledgeAlarm: (state, action) => {
      const alarmId = action.payload;
      const alarm = state.alarms.find(a => a.id === alarmId);
      if (alarm) {
        alarm.status = 'acknowledged';
      }
    },
    setUserRole: (state, action) => {
      state.user = { ...state.user, ...action.payload };
    }
  }
});

export const {
  updateDeviceData,
  updateAlarms,
  updateLineStatus,
  setWsConnected,
  setSelectedDevice,
  updateTrendData,
  updateSnapshots,
  acknowledgeAlarm,
  setUserRole
} = scadaSlice.actions;

export const store = configureStore({
  reducer: {
    scada: scadaSlice.reducer
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false
    })
});
