const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const WebSocket = require('ws');
require('dotenv').config();

const snapshotRoutes = require('./routes/snapshot');
const snapshotService = require('./services/SnapshotService');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.use('/api/v1/digital-twin', snapshotRoutes);

app.get('/', (req, res) => {
  res.json({
    name: 'Digital Twin Service',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      snapshot: '/api/v1/digital-twin/snapshot',
      snapshots: '/api/v1/digital-twin/snapshots',
      scene: '/api/v1/digital-twin/scene/current',
      models: '/api/v1/digital-twin/models'
    }
  });
});

const PORT = process.env.DIGITAL_TWIN_PORT || 8004;

async function startServer() {
  try {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/scada';
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB');

    await snapshotService.init();
    console.log('Snapshot service initialized');

    const server = app.listen(PORT, () => {
      console.log(`Digital Twin service running on port ${PORT}`);
    });

    startDataSync();

  } catch (error) {
    console.error('Startup error:', error);
    process.exit(1);
  }
}

function startDataSync() {
  const wsUrl = process.env.OPC_GATEWAY_WS || 'ws://localhost:8765';

  setInterval(async () => {
    try {
      const axios = require('axios');
      const opcApiUrl = process.env.OPC_GATEWAY_API || 'http://localhost:8001/api/v1';
      const response = await axios.get(`${opcApiUrl}/values`);
      if (response.data && Array.isArray(response.data)) {
        snapshotService.updateScene(response.data);
      }
    } catch (error) {
    }
  }, 2000);

  setInterval(async () => {
    try {
      const axios = require('axios');
      const opcApiUrl = process.env.OPC_GATEWAY_API || 'http://localhost:8001/api/v1';
      const alarmApiUrl = process.env.ALARM_SERVICE_API || 'http://localhost:8003/api/v1';

      const [deviceResponse, alarmResponse] = await Promise.all([
        axios.get(`${opcApiUrl}/values`).catch(() => ({ data: [] })),
        axios.get(`${alarmApiUrl}/alarms/active`).catch(() => ({ data: { data: [] } }))
      ]);

      const deviceData = deviceResponse.data || [];
      const alarms = alarmResponse.data?.data || [];

      const hasCriticalAlarm = alarms.some(a => a.severity === 'critical' || a.severity === 'high');

      if (hasCriticalAlarm) {
        await snapshotService.generateSnapshot(deviceData, alarms);
        console.log('Auto-snapshot generated for critical alarm');
      }
    } catch (error) {
    }
  }, 30000);
}

startServer();
