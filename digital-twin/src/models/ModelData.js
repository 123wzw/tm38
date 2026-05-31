const mongoose = require('mongoose');

const modelDataSchema = new mongoose.Schema({
  modelId: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  description: String,
  glbUrl: String,
  glbData: Buffer,
  fileSize: Number,
  metadata: {
    type: Map,
    of: mongoose.Schema.Types.Mixed
  },
  version: { type: String, default: '1.0' },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const snapshotSchema = new mongoose.Schema({
  snapshotId: { type: String, required: true, unique: true },
  timestamp: { type: Date, default: Date.now },
  sceneState: {
    type: Map,
    of: mongoose.Schema.Types.Mixed
  },
  deviceStates: {
    type: Map,
    of: mongoose.Schema.Types.Mixed
  },
  alarms: Array,
  imageUrl: String,
  imageData: Buffer,
  width: Number,
  height: Number,
  metadata: Object
});

const ModelData = mongoose.model('ModelData', modelDataSchema);
const Snapshot = mongoose.model('Snapshot', snapshotSchema);

module.exports = { ModelData, Snapshot };
