import React, { useEffect, useState } from 'react';
import { Row, Col, Card, Statistic, Button, Space, Tag, Modal } from 'antd';
import { PlayCircleOutlined, PauseCircleOutlined, WarningOutlined, CameraOutlined } from '@ant-design/icons';
import { useSelector, useDispatch } from 'react-redux';
import SCADA3DScene from '../../components/scada/SCADA3DScene';
import DeviceCard from '../../components/dashboard/DeviceCard';
import RealtimeTrend from '../../components/dashboard/RealtimeTrend';
import { gateway, digitalTwin } from '../../services/api';
import { notification } from 'antd';
import { updateLineStatus } from '../../store';
import { getStatusText } from '../../utils/formatValue';

const Dashboard = () => {
  const dispatch = useDispatch();
  const { lineStatus, alarmCounts, deviceData } = useSelector(state => state.scada);
  const [snapshotModal, setSnapshotModal] = useState(false);
  const [currentSnapshot, setCurrentSnapshot] = useState(null);

  const handleStartLine = async () => {
    try {
      await gateway.controlLine('start');
      notification.success({ message: '产线已启动' });
    } catch (e) {
      notification.error({ message: '启动失败', description: e.message });
    }
  };

  const handleStopLine = async () => {
    try {
      await gateway.controlLine('stop');
      notification.success({ message: '产线已停止' });
    } catch (e) {
      notification.error({ message: '停止失败', description: e.message });
    }
  };

  const handleEmergencyStop = async () => {
    Modal.confirm({
      title: '确认急停',
      content: '确定要触发紧急停止吗？这将立即停止所有设备运行。',
      okText: '确认急停',
      okType: 'danger',
      onOk: async () => {
        try {
          await gateway.controlLine('emergency_stop');
          notification.warning({ message: '紧急停止已触发' });
        } catch (e) {
          notification.error({ message: '操作失败', description: e.message });
        }
      }
    });
  };

  const handleGenerateSnapshot = async () => {
    try {
      const res = await digitalTwin.generateSnapshot();
      if (res.data.success) {
        setCurrentSnapshot(res.data);
        setSnapshotModal(true);
        notification.success({ message: '3D 快照生成成功' });
      }
    } catch (e) {
      notification.error({ message: '快照生成失败', description: e.message });
    }
  };

  const reactorTags = [
    { tag: 'reactor1.temperature', label: '温度', unit: '°C' },
    { tag: 'reactor1.pressure', label: '压力', unit: 'MPa' },
    { tag: 'reactor1.level', label: '液位', unit: '%' },
    { tag: 'reactor1.stirrer_speed', label: '转速', unit: 'RPM' },
  ];

  const valveTags = [
    { tag: 'valve.inlet', label: '进料阀', unit: '%' },
    { tag: 'valve.outlet', label: '出料阀', unit: '%' },
  ];

  const pumpTags = [
    { tag: 'pump.flow_rate', label: '流量', unit: 'm³/h' },
    { tag: 'pump.power', label: '功率', unit: 'kW' },
  ];

  const heTags = [
    { tag: 'heat_exchanger.inlet_temp', label: '入口温度', unit: '°C' },
    { tag: 'heat_exchanger.outlet_temp', label: '出口温度', unit: '°C' },
  ];

  return (
    <div>
      <Row gutter={[16, 16]}>
        <Col span={24}>
          <Card className="card-dark" size="small" title={
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
              <span>🏭 化工产线数字孪生</span>
              <Space>
                <Button icon={<CameraOutlined />} onClick={handleGenerateSnapshot}>
                  生成 3D 快照
                </Button>
                {lineStatus.running && !lineStatus.emergency_stop ? (
                  <Button icon={<PauseCircleOutlined />} onClick={handleStopLine}>
                    停止产线
                  </Button>
                ) : (
                  <Button type="primary" icon={<PlayCircleOutlined />} onClick={handleStartLine} disabled={lineStatus.emergency_stop}>
                    启动产线
                  </Button>
                )}
                <Button danger icon={<WarningOutlined />} onClick={handleEmergencyStop}>
                  紧急停止
                </Button>
              </Space>
            </div>
          }>
            <div style={{ height: '400px' }}>
              <SCADA3DScene height="400px" />
            </div>
          </Card>
        </Col>

        <Col span={24}>
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} md={6}>
              <Card className="card-dark">
                <Statistic
                  title="产线状态"
                  value={getStatusText(lineStatus)}
                  valueStyle={{ color: lineStatus.emergency_stop ? '#ff0000' : lineStatus.running ? '#52c41a' : '#8c8c8c' }}
                  prefix={<span className={lineStatus.emergency_stop ? 'status-emergency status-indicator' : lineStatus.running ? 'status-running status-indicator' : 'status-stopped status-indicator'}></span>}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} md={6}>
              <Card className="card-dark">
                <Statistic
                  title="活动告警"
                  value={alarmCounts.active}
                  valueStyle={{ color: '#ff4d4f' }}
                  prefix={<WarningOutlined />}
                />
                <div style={{ marginTop: '8px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <Tag color="#9c27b0">严重: {alarmCounts.critical}</Tag>
                  <Tag color="#ff4d4f">高级: {alarmCounts.high}</Tag>
                </div>
              </Card>
            </Col>
            <Col xs={24} sm={12} md={6}>
              <Card className="card-dark">
                <Statistic
                  title="反应釜温度"
                  value={deviceData['reactor1.temperature']?.value?.toFixed(1) || '-'}
                  suffix="°C"
                  valueStyle={{ color: '#1890ff' }}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} md={6}>
              <Card className="card-dark">
                <Statistic
                  title="反应釜压力"
                  value={deviceData['reactor1.pressure']?.value?.toFixed(2) || '-'}
                  suffix="MPa"
                  valueStyle={{ color: '#722ed1' }}
                />
              </Card>
            </Col>
          </Row>
        </Col>

        <Col span={24}>
          <div className="dashboard-grid">
            <DeviceCard title="反应釜" tags={reactorTags} icon="⚗️" />
            <DeviceCard title="阀门" tags={valveTags} icon="🔧" />
            <DeviceCard title="泵" tags={pumpTags} icon="⚙️" />
            <DeviceCard title="换热器" tags={heTags} icon="❄️" />
          </div>
        </Col>

        <Col span={24}>
          <Row gutter={[16, 16]}>
            <Col xs={24} md={12}>
              <Card className="card-dark" size="small" title="温度实时趋势">
                <RealtimeTrend tag="reactor1.temperature" label="温度" unit="°C" color="#ff4d4f" />
              </Card>
            </Col>
            <Col xs={24} md={12}>
              <Card className="card-dark" size="small" title="压力实时趋势">
                <RealtimeTrend tag="reactor1.pressure" label="压力" unit="MPa" color="#722ed1" />
              </Card>
            </Col>
          </Row>
        </Col>
      </Row>

      <Modal
        title="3D 数字孪生快照"
        open={snapshotModal}
        onCancel={() => setSnapshotModal(false)}
        footer={null}
        width={1000}
      >
        {currentSnapshot && (
          <div>
            <img
              src={`/api/digital-twin/api/v1/digital-twin/snapshot/${currentSnapshot.snapshotId}/image`}
              alt="3D Snapshot"
              style={{ width: '100%', borderRadius: '8px' }}
            />
            <div style={{ marginTop: '16px' }}>
              <p><strong>快照 ID:</strong> {currentSnapshot.snapshotId}</p>
              <p><strong>生成时间:</strong> {new Date(currentSnapshot.timestamp).toLocaleString()}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Dashboard;
