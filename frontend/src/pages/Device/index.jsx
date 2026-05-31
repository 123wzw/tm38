import React, { useState, useEffect } from 'react';
import {
  Card, Row, Col, Button, Space, Modal, Descriptions, Tag, Table,
  Statistic, Empty, Spin, Image
} from 'antd';
import {
  DashboardOutlined, FundOutlined, ApiOutlined,
  ThunderboltOutlined, ToolOutlined,
  EyeOutlined, HistoryOutlined
} from '@ant-design/icons';
import { useSelector } from 'react-redux';
import { gateway, digitalTwin } from '../../services/api';
import { getValueStatus, formatValue } from '../../utils/formatValue';

const devices = [
  {
    id: 'reactor-001', name: '反应釜 R-001', type: 'reactor', icon: <DashboardOutlined />,
    description: '1号化学反应釜，最大容积5000L，不锈钢材质',
    tags: ['reactor1.temperature', 'reactor1.pressure', 'reactor1.level', 'reactor1.stirrer_speed', 'reactor1.status'],
    specs: { '容积': '5000L', '材质': '316L不锈钢', '设计温度': '300°C', '设计压力': '4.0MPa', '搅拌功率': '15kW' }
  },
  {
    id: 'valve-001', name: '进料阀门 V-001', type: 'valve', icon: <ApiOutlined />,
    description: '反应釜进料电动调节阀，DN100',
    tags: ['valve.inlet'],
    specs: { '类型': '电动调节阀', '口径': 'DN100', '材质': '316L', '压力等级': 'PN40' }
  },
  {
    id: 'valve-002', name: '出料阀门 V-002', type: 'valve', icon: <ApiOutlined />,
    description: '反应釜出料电动调节阀，DN80',
    tags: ['valve.outlet'],
    specs: { '类型': '电动调节阀', '口径': 'DN80', '材质': '316L', '压力等级': 'PN40' }
  },
  {
    id: 'pump-001', name: '输送泵 P-001', type: 'pump', icon: <FundOutlined />,
    description: '离心泵，流量30m³/h，扬程50m',
    tags: ['pump.flow_rate', 'pump.power'],
    specs: { '类型': '离心泵', '额定流量': '30m³/h', '额定扬程': '50m', '额定功率': '11kW' }
  },
  {
    id: 'he-001', name: '换热器 E-001', type: 'he', icon: <ThunderboltOutlined />,
    description: '列管式换热器，换热面积80m²',
    tags: ['heat_exchanger.inlet_temp', 'heat_exchanger.outlet_temp'],
    specs: { '类型': '列管式', '换热面积': '80m²', '材质': '316L', '设计压力': '2.5MPa' }
  },
  {
    id: 'line-001', name: '产线 L-001', type: 'line', icon: <ToolOutlined />,
    description: '化工产线总控',
    tags: ['line.running', 'line.emergency_stop'],
    specs: { '产线编号': 'L-001', '设计产能': '100t/d', '投运日期': '2024-01-01', '运行状态': '在线' }
  }
];

const DevicePage = () => {
  const { deviceData } = useSelector(state => state.scada);
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [detailModal, setDetailModal] = useState(false);
  const [snapshots, setSnapshots] = useState([]);
  const [snapshotsLoading, setSnapshotsLoading] = useState(false);
  const [deviceList, setDeviceList] = useState(devices);

  useEffect(() => {
    loadSnapshots();
  }, []);

  const loadSnapshots = async () => {
    try {
      setSnapshotsLoading(true);
      const res = await digitalTwin.listSnapshots(10);
      setSnapshots(res.data || []);
    } catch (e) {
      console.error('Load snapshots error:', e);
    } finally {
      setSnapshotsLoading(false);
    }
  };

  const getDeviceStatus = (device) => {
    const tagStatuses = device.tags.map(tag => {
      const data = deviceData[tag];
      if (!data) return 'unknown';
      return getValueStatus(tag, data.value);
    });
    if (tagStatuses.includes('critical')) return 'critical';
    if (tagStatuses.includes('error')) return 'error';
    if (tagStatuses.includes('warning')) return 'warning';
    if (tagStatuses.every(s => s === 'normal')) return 'normal';
    return 'unknown';
  };

  const getStatusColor = (status) => {
    const colors = {
      normal: 'green',
      warning: 'orange',
      error: 'red',
      critical: 'purple',
      unknown: 'default'
    };
    return colors[status] || 'default';
  };

  const getStatusText = (status) => {
    const texts = {
      normal: '正常',
      warning: '警告',
      error: '异常',
      critical: '严重',
      unknown: '未知'
    };
    return texts[status] || '未知';
  };

  const handleViewDetail = (device) => {
    setSelectedDevice(device);
    setDetailModal(true);
  };

  const columns = [
    { title: '标签名', dataIndex: 'tag', key: 'tag' },
    { title: '描述', dataIndex: 'description', key: 'description' },
    {
      title: '当前值', dataIndex: 'value', key: 'value',
      render: (_, record) => {
        const data = deviceData[record.tag];
        if (!data) return <span style={{ color: '#888' }}>--</span>;
        const status = getValueStatus(record.tag, data.value);
        return (
          <span className={`value-display status-${status}`}>
            {formatValue(data.value)} {record.unit}
          </span>
        );
      }
    },
    {
      title: '状态', dataIndex: 'status', key: 'status',
      render: (_, record) => {
        const data = deviceData[record.tag];
        if (!data) return <Tag>未知</Tag>;
        const status = getValueStatus(record.tag, data.value);
        return <Tag color={getStatusColor(status)}>{getStatusText(status)}</Tag>;
      }
    }
  ];

  return (
    <div>
      <Row gutter={[16, 16]}>
        <Col span={24}>
          <Card className="card-dark" title="设备概览">
            <Row gutter={[16, 16]}>
              {deviceList.map(device => {
                const status = getDeviceStatus(device);
                return (
                  <Col xs={24} sm={12} md={8} lg={6} key={device.id}>
                    <Card
                      className="card-dark device-card"
                      hoverable
                      onClick={() => handleViewDetail(device)}
                      actions={[
                        <Button type="link" icon={<EyeOutlined />} onClick={(e) => { e.stopPropagation(); handleViewDetail(device); }}>
                          详情
                        </Button>
                      ]}
                    >
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '32px', marginBottom: '12px', color: getStatusColor(status) === 'green' ? '#52c41a' : getStatusColor(status) === 'orange' ? '#faad14' : '#ff4d4f' }}>
                          {device.icon}
                        </div>
                        <div style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '8px' }}>
                          {device.name}
                        </div>
                        <Tag color={getStatusColor(status)} style={{ marginBottom: '8px' }}>
                          {getStatusText(status)}
                        </Tag>
                        <div style={{ fontSize: '12px', color: '#888' }}>
                          {device.description}
                        </div>
                      </div>
                    </Card>
                  </Col>
                );
              })}
            </Row>
          </Card>
        </Col>

        <Col span={24}>
          <Card
            className="card-dark"
            title={
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <HistoryOutlined />
                <span>数字孪生快照</span>
            </div>
            }
            extra={
              <Space>
                <Button onClick={loadSnapshots}>刷新</Button>
                <Button type="primary" onClick={async () => {
                  try { await digitalTwin.generateSnapshot(); setTimeout(loadSnapshots, 2000); } catch(e) { console.error(e); }}}
                >
                  生成新快照
                </Button>
              </Space>
            }
          >
            <Spin spinning={snapshotsLoading}>
              {snapshots.length === 0 ? (
                <Empty description="暂无快照" />
              ) : (
                <Row gutter={[16, 16]}>
                  {snapshots.map((snapshot, idx) => (
                    <Col xs={24} sm={12} md={8} lg={6} key={snapshot._id || idx}>
                      <Card className="card-dark" hoverable>
                        <Image
                          width="100%"
                          src={digitalTwin.getSnapshotImage(snapshot._id)}
                          fallback="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='300'%3E%3Crect fill='%231e1e2e' width='400' height='300'/%3E%3Ctext x='200' y='150' text-anchor='middle' fill='%23888' font-size='16'%3E3D Snapshot%3C/text%3E%3C/svg%3E"
                        />
                        <div style={{ marginTop: '8px', fontSize: '12px', color: '#888' }}>
                          {new Date(snapshot.createdAt || snapshot.timestamp).toLocaleString()}
                        </div>
                        {snapshot.description && (
                          <div style={{ marginTop: '4px', fontSize: '12px' }}>
                            {snapshot.description}
                          </div>
                        )}
                      </Card>
                    </Col>
                  ))}
                </Row>
              )}
            </Spin>
          </Card>
        </Col>
      </Row>

      <Modal
        title={selectedDevice?.name}
        open={detailModal}
        width={800}
        onCancel={() => setDetailModal(false)}
        footer={null}
      >
        {selectedDevice && (
          <div>
            <Descriptions
              title="设备信息"
              bordered
              size="small"
              column={2}
            >
              <Descriptions.Item label="设备编号">{selectedDevice.id}</Descriptions.Item>
              <Descriptions.Item label="设备类型">{selectedDevice.name.split(' ')[0]}</Descriptions.Item>
              {Object.entries(selectedDevice.specs).map(([key, value]) => (
                <Descriptions.Item key={key} label={key}>{value}</Descriptions.Item>
              ))}
            </Descriptions>

            <Card
              className="card-dark"
              title="实时数据"
              style={{ marginTop: '16px' }}
              size="small"
            >
              <Table
              size="small"
              pagination={false}
              dataSource={selectedDevice.tags.map(tag => {
                const nodeMap = {
                  'reactor1.temperature': { description: '反应釜温度', unit: '°C' },
                  'reactor1.pressure': { description: '反应釜压力', unit: 'MPa' },
                  'reactor1.level': { description: '反应釜液位', unit: '%' },
                  'reactor1.stirrer_speed': { description: '搅拌转速', unit: 'RPM' },
                  'reactor1.status': { description: '设备状态', unit: '' },
                  'valve.inlet': { description: '进料阀门开度', unit: '%' },
                  'valve.outlet': { description: '出料阀门开度', unit: '%' },
                  'pump.flow_rate': { description: '泵流量', unit: 'm³/h' },
                  'pump.power': { description: '泵功率', unit: 'kW' },
                  'heat_exchanger.inlet_temp': { description: '换热器入口温度', unit: '°C' },
                  'heat_exchanger.outlet_temp': { description: '换热器出口温度', unit: '°C' },
                  'line.running': { description: '产线运行状态', unit: '' },
                  'line.emergency_stop': { description: '产线急停状态', unit: '' },
                };
                const info = nodeMap[tag] || { description: tag, unit: '' };
                return { tag, ...info };
              })}
              columns={columns}
            />
            </Card>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default DevicePage;
