const express = require('express');
const axios = require('axios');
const snapshotService = require('../services/SnapshotService');
const { ModelData } = require('../models/ModelData');

const router = express.Router();

router.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'digital-twin' });
});

router.post('/snapshot', async (req, res) => {
  try {
    const opcApiUrl = process.env.OPC_GATEWAY_API || 'http://localhost:8001/api/v1';
    const alarmApiUrl = process.env.ALARM_SERVICE_API || 'http://localhost:8003/api/v1';

    const [deviceResponse, alarmResponse] = await Promise.all([
      axios.get(`${opcApiUrl}/values`).catch(() => ({ data: [] })),
      axios.get(`${alarmApiUrl}/alarms/active`).catch(() => ({ data: { data: [] } }))
    ]);

    const deviceData = deviceResponse.data || [];
    const alarms = alarmResponse.data?.data || [];

    const result = await snapshotService.generateSnapshot(deviceData, alarms);

    res.json({
      success: true,
      snapshotId: result.snapshotId,
      timestamp: result.timestamp,
      sceneState: result.sceneState,
      imageUrl: `/api/v1/digital-twin/snapshot/${result.snapshotId}/image`
    });
  } catch (error) {
    console.error('Generate snapshot error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/snapshot/:id', async (req, res) => {
  try {
    const snapshot = await snapshotService.getSnapshot(req.params.id);
    if (!snapshot) {
      return res.status(404).json({ success: false, error: 'Snapshot not found' });
    }

    const { imageData, ...snapshotData } = snapshot.toObject();
    res.json({ success: true, data: snapshotData });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/snapshot/:id/image', async (req, res) => {
  try {
    const snapshot = await snapshotService.getSnapshot(req.params.id);
    if (!snapshot || !snapshot.imageData) {
      return res.status(404).json({ success: false, error: 'Snapshot image not found' });
    }

    res.set('Content-Type', 'image/png');
    res.set('Cache-Control', 'public, max-age=3600');
    res.send(snapshot.imageData);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/snapshots', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    const snapshots = await snapshotService.listSnapshots(limit);
    res.json({ success: true, data: snapshots });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/scene/current', (req, res) => {
  try {
    const scene = snapshotService.getCurrentScene();
    res.json({ success: true, data: scene });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/scene/update', (req, res) => {
  try {
    const { deviceData } = req.body;
    if (!Array.isArray(deviceData)) {
      return res.status(400).json({ success: false, error: 'deviceData must be an array' });
    }
    const scene = snapshotService.updateScene(deviceData);
    res.json({ success: true, data: scene });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/models', async (req, res) => {
  try {
    const models = await ModelData.find({ isActive: true });
    res.json({ success: true, data: models });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/models', async (req, res) => {
  try {
    const modelData = new ModelData(req.body);
    await modelData.save();
    res.status(201).json({ success: true, data: modelData });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/models/:id', async (req, res) => {
  try {
    const model = await ModelData.findOne({ modelId: req.params.id });
    if (!model) {
      return res.status(404).json({ success: false, error: 'Model not found' });
    }
    res.json({ success: true, data: model });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
