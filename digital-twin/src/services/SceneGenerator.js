const THREE = require('three');

const COLORS = {
  normal: 0x4CAF50,
  warning: 0xFF9800,
  error: 0xF44336,
  critical: 0x9C27B0,
  idle: 0x607D8B,
  emergency: 0xFF0000
};

const STATUS_MAP = {
  0: 'idle',
  1: 'running',
  2: 'warning',
  3: 'emergency'
};

class SceneGenerator {
  constructor() {
    this.scene = new THREE.Scene();
    this.objects = {};
    this.deviceStates = {};
    this.init();
  }

  init() {
    this.scene.background = new THREE.Color(0x1a1a2e);
    this.scene.fog = new THREE.Fog(0x1a1a2e, 20, 100);

    this.addLights();
    this.createFloor();
    this.createProductionLine();
  }

  addLights() {
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    this.scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(10, 20, 10);
    directionalLight.castShadow = true;
    this.scene.add(directionalLight);

    const pointLight1 = new THREE.PointLight(0x4fc3f7, 0.5, 50);
    pointLight1.position.set(-10, 10, 0);
    this.scene.add(pointLight1);
  }

  createFloor() {
    const floorGeometry = new THREE.PlaneGeometry(40, 30);
    const floorMaterial = new THREE.MeshStandardMaterial({
      color: 0x2d2d44,
      roughness: 0.8,
      metalness: 0.2
    });
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const gridHelper = new THREE.GridHelper(40, 40, 0x444466, 0x333355);
    this.scene.add(gridHelper);
  }

  createProductionLine() {
    this.createReactor(-5, 0, 0);
    this.createPipes();
    this.createValves();
    this.createPump();
    this.createHeatExchanger();
    this.createSensors();
  }

  createReactor(x, y, z) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const bodyGeometry = new THREE.CylinderGeometry(2, 2.2, 5, 32);
    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: 0x78909C,
      roughness: 0.3,
      metalness: 0.7
    });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    body.position.y = 2.5;
    body.castShadow = true;
    group.add(body);

    const topGeometry = new THREE.CylinderGeometry(0.5, 2, 0.5, 32);
    const top = new THREE.Mesh(topGeometry, bodyMaterial);
    top.position.y = 5.25;
    group.add(top);

    const agitatorGeometry = new THREE.CylinderGeometry(0.1, 0.1, 4, 16);
    const agitatorMaterial = new THREE.MeshStandardMaterial({
      color: 0x455A64,
      metalness: 0.8
    });
    const agitator = new THREE.Mesh(agitatorGeometry, agitatorMaterial);
    agitator.position.y = 2.5;
    group.add(agitator);

    this.objects.reactor = group;
    this.deviceStates['reactor-001'] = {
      mesh: body,
      status: 1,
      temperature: 120,
      pressure: 1.5
    };
    this.scene.add(group);
  }

  createPipes() {
    const pipeMaterial = new THREE.MeshStandardMaterial({
      color: 0x607D8B,
      roughness: 0.4,
      metalness: 0.6
    });

    const pipe1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 8, 16),
      pipeMaterial
    );
    pipe1.rotation.z = Math.PI / 2;
    pipe1.position.set(-1, 3, 0);
    this.scene.add(pipe1);

    const pipe2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 4, 16),
      pipeMaterial
    );
    pipe2.rotation.x = Math.PI / 2;
    pipe2.position.set(3, 3, 0);
    this.scene.add(pipe2);

    this.objects.pipes = [pipe1, pipe2];
  }

  createValves() {
    const valveMaterial = new THREE.MeshStandardMaterial({
      color: 0x37474F,
      metalness: 0.7,
      roughness: 0.3
    });

    const valve1 = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 16, 16),
      valveMaterial
    );
    valve1.position.set(-3, 3, 0);
    this.scene.add(valve1);

    const valve2 = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 16, 16),
      valveMaterial
    );
    valve2.position.set(5, 3, 0);
    this.scene.add(valve2);

    this.objects.valve_inlet = valve1;
    this.objects.valve_outlet = valve2;

    this.deviceStates['valve-001'] = { mesh: valve1, open: 80 };
    this.deviceStates['valve-002'] = { mesh: valve2, open: 60 };
  }

  createPump() {
    const group = new THREE.Group();
    group.position.set(8, 2, 0);

    const pumpBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 1, 1.5, 32),
      new THREE.MeshStandardMaterial({
        color: 0x546E7A,
        metalness: 0.6,
        roughness: 0.4
      })
    );
    group.add(pumpBody);

    const motor = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.8, 1.2),
      new THREE.MeshStandardMaterial({
        color: 0x455A64,
        metalness: 0.7
      })
    );
    motor.position.y = 1;
    group.add(motor);

    this.objects.pump = group;
    this.deviceStates['pump-001'] = { mesh: group, power: 45, flowRate: 12.5 };
    this.scene.add(group);
  }

  createHeatExchanger() {
    const group = new THREE.Group();
    group.position.set(12, 2, 0);

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(3, 3, 2),
      new THREE.MeshStandardMaterial({
        color: 0x90A4AE,
        metalness: 0.5,
        roughness: 0.4
      })
    );
    group.add(body);

    const tubeCount = 8;
    const tubeMaterial = new THREE.MeshStandardMaterial({
      color: 0x78909C,
      metalness: 0.8
    });

    for (let i = 0; i < tubeCount; i++) {
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 2.8, 12),
        tubeMaterial
      );
      tube.rotation.z = Math.PI / 2;
      tube.position.set(0, 0, -0.8 + (i * 0.2));
      group.add(tube);
    }

    this.objects.heatExchanger = group;
    this.deviceStates['he-001'] = { mesh: body, inletTemp: 90, outletTemp: 45 };
    this.scene.add(group);
  }

  createSensors() {
    const sensorMaterial = new THREE.MeshStandardMaterial({
      color: 0x4CAF50,
      emissive: 0x2E7D32,
      emissiveIntensity: 0.3
    });

    const tempSensor = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 16, 16),
      sensorMaterial
    );
    tempSensor.position.set(-5, 5, 1.5);
    this.scene.add(tempSensor);

    const pressureSensor = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 16, 16),
      sensorMaterial
    );
    pressureSensor.position.set(-5, 4, 1.5);
    this.scene.add(pressureSensor);

    this.objects.tempSensor = tempSensor;
    this.objects.pressureSensor = pressureSensor;
  }

  updateDeviceStates(data) {
    const data.forEach(item => {
      const { tag, value } = item;

      if (tag === 'reactor1.temperature') {
        this.deviceStates['reactor-001'].temperature = value;
        const status = this.getStatusFromValue('reactor1.temperature', value);
        this.updateMeshColor(this.deviceStates['reactor-001'].mesh, status);
      } else if (tag === 'reactor1.pressure') {
        this.deviceStates['reactor-001'].pressure = value;
      } else if (tag === 'valve.inlet') {
        this.deviceStates['valve-001'].open = value;
        const status = value > 90 ? 'error' : 'normal';
        this.updateMeshColor(this.deviceStates['valve-001'].mesh, status);
      } else if (tag === 'valve.outlet') {
        this.deviceStates['valve-002'].open = value;
      } else if (tag === 'pump.power') {
        this.deviceStates['pump-001'].power = value;
        const status = value > 80 ? 'warning' : 'normal';
        this.updateMeshColor(this.objects.pump.children[0], status);
      } else if (tag === 'heat_exchanger.outlet_temp') {
        this.deviceStates['he-001'].outletTemp = value;
        const status = value > 60 ? 'warning' : 'normal';
        this.updateMeshColor(this.deviceStates['he-001'].mesh, status);
      } else if (tag === 'reactor1.status') {
        const statusText = STATUS_MAP[value] || 'idle';
        if (this.deviceStates['reactor-001']) {
          this.updateMeshColor(this.deviceStates['reactor-001'].mesh, statusText);
        }
      } else if (tag === 'line.emergency_stop' && value) {
          this.updateMeshColor(this.deviceStates['reactor-001'].mesh, 'emergency');
      }
    });
  }

  getStatusFromValue(tag, value) {
    if (tag === 'reactor1.temperature') {
      if (value > 160) return 'critical';
      if (value > 150) return 'error';
      if (value > 140) return 'warning';
      return 'normal';
    }
    if (tag === 'reactor1.pressure') {
      if (value > 2.5) return 'critical';
      if (value > 2) return 'error';
      if (value > 1.8) return 'warning';
      return 'normal';
    }
    return 'normal';
  }

  updateMeshColor(mesh, status) {
    if (!mesh || !mesh.material) return;
    const color = COLORS[status] || COLORS.normal;
    mesh.material.color.setHex(color);
    if (status === 'error' || status === 'critical' || status === 'emergency') {
      mesh.material.emissive = new THREE.Color(color);
      mesh.material.emissiveIntensity = 0.3;
    } else {
      mesh.material.emissive = new THREE.Color(0x000000);
      mesh.material.emissiveIntensity = 0;
    }
  }

  getSceneState() {
    const state = {};
    for (const [deviceId, deviceState] of Object.entries(this.deviceStates)) {
      state[deviceId] = {
        status: deviceState.status,
        temperature: deviceState.temperature,
        pressure: deviceState.pressure,
        open: deviceState.open,
        power: deviceState.power
      };
    }
    return state;
  }

  animate(time) {
    if (this.objects.reactor) {
      const agitator = this.objects.reactor.children.find(c => c.geometry?.type === 'CylinderGeometry' && c.geometry.parameters.radiusTop === 0.1);
      if (agitator) {
        agitator.rotation.y = time * 0.002;
      }
    }
    if (this.objects.pump) {
      this.objects.pump.rotation.y = Math.sin(time * 0.001) * 0.1;
    }
  }
}

module.exports = SceneGenerator;
