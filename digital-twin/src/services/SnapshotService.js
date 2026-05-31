const THREE = require('three');
const { Snapshot } = require('../models/ModelData');
const SceneGenerator = require('./SceneGenerator');
const { createCanvas } = require('canvas');

class SnapshotService {
  constructor() {
    this.sceneGenerator = new SceneGenerator();
    this.width = parseInt(process.env.SNAPSHOT_WIDTH || 1280);
    this.height = parseInt(process.env.SNAPSHOT_HEIGHT || 720);
    this.camera = new THREE.PerspectiveCamera(60, this.width / this.height, 0.1, 1000);
    this.camera.position.set(15, 12, 20);
    this.camera.lookAt(0, 3, 0);

    this.renderer = null;
    this.gl = null;
  }

  async init() {
    this.canvas = createCanvas(this.width, this.height);
    this.gl = this.canvas.getContext('2d');

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false
    });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
  }

  async generateSnapshot(deviceData, alarms) {
    try {
      this.sceneGenerator.updateDeviceStates(deviceData);
      this.sceneGenerator.animate(Date.now());

      this.renderer.render(this.sceneGenerator.scene, this.camera);

      const imageBuffer = this.canvas.toBuffer('image/png');

      const snapshotId = `snap_${Date.now()}`;

      const snapshot = new Snapshot({
        snapshotId,
        sceneState: this.sceneGenerator.getSceneState(),
        deviceStates: this.sceneGenerator.deviceStates,
        alarms: alarms || [],
        imageData: imageBuffer,
        width: this.width,
        height: this.height,
        metadata: {
          format: 'png',
          generatedAt: new Date().toISOString()
        }
      });

      await snapshot.save();

      return {
        snapshotId,
        imageBuffer,
        sceneState: snapshot.sceneState,
        timestamp: snapshot.timestamp
      };
    } catch (error) {
      console.error('Snapshot generation error:', error);
      throw error;
    }
  }

  async getSnapshot(snapshotId) {
    return await Snapshot.findOne({ snapshotId });
  }

  async listSnapshots(limit = 20) {
    return await Snapshot.find()
      .sort({ timestamp: -1 })
      .limit(limit)
      .select('-imageData')
      .exec();
  }

  getCurrentScene() {
    return {
      sceneState: this.sceneGenerator.getSceneState(),
      deviceStates: this.sceneGenerator.deviceStates
    };
  }

  updateScene(deviceData) {
    this.sceneGenerator.updateDeviceStates(deviceData);
    return this.getCurrentScene();
  }
}

module.exports = new SnapshotService();
