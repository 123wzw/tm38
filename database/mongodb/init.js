// MongoDB 初始化脚本

const db = db.getSiblingDB('scada_digital_twin');

// 创建集合
db.createCollection('models');
db.createCollection('snapshots');

// 创建索引
db.models.createIndex({ device_id: 1 });
db.models.createIndex({ name: 1 });
db.snapshots.createIndex({ createdAt: -1 });
db.snapshots.createIndex({ alarm_id: 1 });
db.snapshots.createIndex({ type: 1 });

// 插入默认3D模型元数据
const models = [
  {
    device_id: 'reactor-001',
    name: '反应釜 R-001',
    type: 'reactor',
    format: 'glb',
    file_path: '/models/reactor.glb',
    vertex_count: 12580,
    face_count: 24320,
    scale: [1, 1, 1],
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    meta: {
      manufacturer: 'ABC Equipment Co.',
      model_no: 'REACT-5000-SS',
      install_date: new Date('2024-01-01'),
      last_maintenance: new Date('2024-06-01')
    },
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    device_id: 'valve-001',
    name: '进料阀门 V-001',
    type: 'valve',
    format: 'glb',
    file_path: '/models/valve.glb',
    vertex_count: 3420,
    face_count: 6560,
    scale: [1, 1, 1],
    position: [-3, 1.5, 0],
    rotation: [0, 0, 0],
    meta: {
      manufacturer: 'XYZ Valve Co.',
      model_no: 'VLV-100-E',
      install_date: new Date('2024-01-01')
    },
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    device_id: 'valve-002',
    name: '出料阀门 V-002',
    type: 'valve',
    format: 'glb',
    file_path: '/models/valve.glb',
    vertex_count: 3420,
    face_count: 6560,
    scale: [1, 1, 1],
    position: [3, -1.5, 0],
    rotation: [0, 0, 0],
    meta: {
      manufacturer: 'XYZ Valve Co.',
      model_no: 'VLV-080-E',
      install_date: new Date('2024-01-01')
    },
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    device_id: 'pump-001',
    name: '输送泵 P-001',
    type: 'pump',
    format: 'glb',
    file_path: '/models/pump.glb',
    vertex_count: 8650,
    face_count: 16840,
    scale: [1, 1, 1],
    position: [5, 0, 0],
    rotation: [0, 0, 0],
    meta: {
      manufacturer: 'PUMP Industries',
      model_no: 'PUMP-CEN-30',
      install_date: new Date('2024-01-01')
    },
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    device_id: 'he-001',
    name: '换热器 E-001',
    type: 'heat_exchanger',
    format: 'glb',
    file_path: '/models/heat_exchanger.glb',
    vertex_count: 15230,
    face_count: 29860,
    scale: [1, 1, 1],
    position: [-5, 0, 0],
    rotation: [0, 0, 0],
    meta: {
      manufacturer: 'Thermal Tech Co.',
      model_no: 'HE-SHE-80',
      install_date: new Date('2024-01-01')
    },
    createdAt: new Date(),
    updatedAt: new Date()
  }
];

db.models.insertMany(models);

print('MongoDB 初始化完成');
print(`已插入 ${models.length} 个3D模型元数据`);
