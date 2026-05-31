import React, { useState, useEffect } from 'react';
import {
  Card, Row, Col, Button, Space, Modal, Slider, Switch,
  Statistic, Descriptions, Tag, notification, Progress,
  Table, Form, InputNumber
} from 'antd';
import {
  PlayCircleOutlined, PauseCircleOutlined, WarningOutlined,
  ReloadOutlined, SettingOutlined, ThunderboltOutlined,
  SafetyCertificateOutlined
} from '@ant-design/icons';
import { useSelector, useDispatch } from 'react-redux';
import { gateway } from '../../services/api';
import { updateLineStatus } from '../../store';
import { getValueStatus, getValueClass, formatValue } from '../../utils/formatValue';

const ControlPage = () => {
  const dispatch = useDispatch();
  const { lineStatus, deviceData } = useSelector(state => state.scada);
  const [loading, setLoading] = useState(false);
  const [valveModal, setValveModal] = useState(false);
  const [editingValve, setEditingValve] = useState(null);
  const [valveForm] = Form.useForm();

  useEffect(() => {
    loadLineStatus();
  }, []);

  const loadLineStatus = async () => {
    try {
      const res = await gateway.getLineStatus();
      dispatch(updateLineStatus(res.data));
    } catch (e) {
      console.error('Load line status error:', e);
    }
  };

  const handleStartLine = async () => {
    Modal.confirm({
      title: '启动产线',
      content: '确定要启动产线吗？请确保所有设备已准备就绪。',
      onOk: async () => {
        try {
          setLoading(true);
          await gateway.controlLine('start');
          notification.success({ message: '产线启动指令已发送' });
          setTimeout(loadLineStatus, 1000);
        } catch (e) {
          notification.error({ message: '启动失败', description: e.message });
        } finally {
          setLoading(false);
        }
      }
    });
  };

  const handleStopLine = async () => {
    Modal.confirm({
      title: '停止产线',
      content: '确定要停止产线吗？这将停止所有正在运行的设备。',
      onOk: async () => {
        try {
          setLoading(true);
          await gateway.controlLine('stop');
          notification.success({ message: '产线停止指令已发送' });
          setTimeout(loadLineStatus, 1000);
        } catch (e) {
          notification.error({ message: '停止失败', description: e.message });
        } finally {
          setLoading(false);
        }
      }
    });
  };

  const handleEmergencyStop = async () => {
    Modal.confirm({
      title: '紧急停止',
      content: '⚠️ 警告：紧急停止将立即切断所有设备动力！请谨慎操作。',
      okText: '确认急停',
      okType: 'danger',
      onOk: async () => {
        try {
          await gateway.controlLine('emergency_stop');
          notification.warning({ message: '紧急停止已触发！', duration: 5 });
          loadLineStatus();
        } catch (e) {
          notification.error({ message: '操作失败' });
        }
      }
    });
  };

  const handleResetEmergency = async () => {
    Modal.confirm({
      title: '复位急停',
      content: '确定要复位紧急停止状态吗？请确保故障已排除。',
      onOk: async () => {
        try {
          await gateway.controlLine('reset_emergency');
          notification.success({ message: '紧急停止已复位' });
          loadLineStatus();
        } catch (e) {
          notification.error({ message: '操作失败' });
        }
      }
    });
  };

  const handleEditValve = (valveType) => {
    const tag = valveType === 'inlet' ? 'valve.inlet' : 'valve.outlet';
    const currentValue = deviceData[tag]?.value || 0;
    setEditingValve({ type: valveType, tag, currentValue });
    valveForm.setFieldsValue({ opening: currentValue });
    setValveModal(true);
  };

  const submitValveControl = async (values) => {
    try {
      await gateway.writeValue(editingValve.tag, values.opening);
      notification.success({ message: '阀门开度已调整' });
      setValveModal(false);
    } catch (e) {
      notification.error({ message: '调整失败', description: e.message });
    }
  };

  const getStatusColor = () => {
    if (lineStatus.emergency_stop) return '#ff0000';
    if (lineStatus.running) return '#52c41a';
    return '#8c8c8c';
  };

  const deviceControls = [
    {
      name: '进料阀门',
      tag: 'valve.inlet',
      icon: '🔧',
      type: 'valve',
      valveType: 'inlet'
    },
    {
      name: '出料阀门',
      tag: 'valve.outlet',
      icon: '🔧',
      type: 'valve',
      valveType: 'outlet'
    },
  ];

  const renderGauge = (tag, label, min, max, unit) => {
    const data = deviceData[tag];
    const value = data?.value || 0;
    const status = getValueStatus(tag, value);
    const percent = ((value - min) / (max - min)) * 100;

    return (
      <Card className="card-dark" size="small" title={label}>
        <div style={{ textAlign: 'center', padding: '16px 0' }}>
          <Progress
            type="dashboard"
            percent={Math.min(100, Math.max(0, percent))}
            strokeColor={{
              '0%': '#52c41a',
              '70%': '#faad14',
              '100%': '#ff4d4f'
            }}
            format={() => (
              <span className={getValueClass(status)}>
                {formatValue(value)} {unit}
              </span>
            )}
          />
          <div style={{ marginTop: '8px', display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#888' }}>
            <span>{min}</span>
            <span>{max}</span>
          </div>
        </div>
      </Card>
    );
  };

  return (
    <div>
      <Row gutter={[16, 16]}>
        <Col span={24}>
          <Card
            className="card-dark"
            title={
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <ThunderboltOutlined style={{ fontSize: '20px', color: getStatusColor() }} />
                <span>产线总控</span>
                <span className={lineStatus.emergency_stop ? 'status-emergency status-indicator' : lineStatus.running ? 'status-running status-indicator' : 'status-stopped status-indicator'}></span>
                <span style={{ color: getStatusColor() }}>{lineStatus.status_text}</span>
              </div>
            }
            extra={
              <Space>
                <Button icon={<ReloadOutlined />} onClick={loadLineStatus}>
                  刷新状态
                </Button>
                {lineStatus.emergency_stop ? (
                  <Button
                    type="primary"
                    icon={<SafetyCertificateOutlined />}
                    onClick={handleResetEmergency}
                  >
                    复位急停
                  </Button>
                ) : lineStatus.running ? (
                  <Button
                    icon={<PauseCircleOutlined />}
                    onClick={handleStopLine}
                    loading={loading}
                  >
                    停止产线
                  </Button>
                ) : (
                  <Button
                    type="primary"
                    icon={<PlayCircleOutlined />}
                    onClick={handleStartLine}
                    loading={loading}
                  >
                    启动产线
                  </Button>
                )}
                <Button
                  danger
                  icon={<WarningOutlined />}
                  onClick={handleEmergencyStop}
                  disabled={lineStatus.emergency_stop}
                >
                  紧急停止
                </Button>
              </Space>
            }
          >
            <Row gutter={[16, 16]}>
              <Col xs={24} sm={12} md={6}>
                <Card className="card-dark">
                  <Statistic
                    title="运行状态"
                    value={lineStatus.status_text}
                    valueStyle={{ color: getStatusColor() }}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Card className="card-dark">
                  <Statistic
                    title="反应釜状态"
                    value={['停机', '运行中', '警告', '急停'][lineStatus.reactor_status] || '未知'}
                    valueStyle={{ color: lineStatus.reactor_status === 1 ? '#52c41a' : lineStatus.reactor_status === 2 ? '#faad14' : lineStatus.reactor_status === 3 ? '#ff0000' : '#8c8c8c' }}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Card className="card-dark">
                  <Statistic
                    title="产线运行"
                    value={lineStatus.running ? '是' : '否'}
                    valueStyle={{ color: lineStatus.running ? '#52c41a' : '#8c8c8c' }}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Card className="card-dark">
                  <Statistic
                    title="急停状态"
                    value={lineStatus.emergency_stop ? '触发' : '正常'}
                    valueStyle={{ color: lineStatus.emergency_stop ? '#ff0000' : '#52c41a' }}
                  />
                </Card>
              </Col>
            </Row>
          </Card>
        </Col>

        <Col span={24}>
          <Card className="card-dark" title="设备控制面板">
            <Row gutter={[16, 16]}>
              {deviceControls.map(device => {
                const data = deviceData[device.tag];
                const value = data?.value;
                const status = getValueStatus(device.tag, value);

                return (
                  <Col xs={24} sm={12} md={6} key={device.tag}>
                    <Card
                      className="card-dark device-card"
                      size="small"
                      title={
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span>{device.icon}</span>
                          <span>{device.name}</span>
                          <Tag color={status === 'normal' ? 'green' : status === 'warning' ? 'orange' : 'red'}>
                            {status === 'normal' ? '正常' : status === 'warning' ? '警告' : '异常'}
                          </Tag>
                        </div>
                      }
                      extra={
                        <Button
                          size="small"
                          icon={<SettingOutlined />}
                          onClick={() => handleEditValve(device.valveType)}
                        >
                          调节
                        </Button>
                      }
                    >
                      <div style={{ textAlign: 'center' }}>
                        <div className={getValueClass(status)}>
                          {formatValue(value)} %
                        </div>
                        <div style={{ marginTop: '8px' }}>
                          <Progress
                            percent={value || 0}
                            strokeColor={status === 'normal' ? '#52c41a' : status === 'warning' ? '#faad14' : '#ff4d4f'}
                            showInfo={false}
                          />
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
          <Card className="card-dark" title="参数仪表">
            <Row gutter={[16, 16]}>
              <Col xs={24} sm={12} md={6}>
                {renderGauge('reactor1.temperature', '反应釜温度', 0, 200, '°C')}
              </Col>
              <Col xs={24} sm={12} md={6}>
                {renderGauge('reactor1.pressure', '反应釜压力', 0, 3, 'MPa')}
              </Col>
              <Col xs={24} sm={12} md={6}>
                {renderGauge('reactor1.level', '反应釜液位', 0, 100, '%')}
              </Col>
              <Col xs={24} sm={12} md={6}>
                {renderGauge('pump.flow_rate', '泵流量', 0, 30, 'm³/h')}
              </Col>
            </Row>
          </Card>
        </Col>

        <Col span={24}>
          <Card className="card-dark" title="操作日志">
            <Table
              size="small"
              pagination={false}
              columns={[
                { title: '时间', dataIndex: 'time', render: () => new Date().toLocaleString() },
                { title: '操作', dataIndex: 'action' },
                { title: '操作人员', dataIndex: 'user', render: () => '管理员' },
                { title: '结果', dataIndex: 'result', render: () => <Tag color="green">成功</Tag> }
              ]}
              dataSource={[
                { action: '查询产线状态', time: '刚刚' },
                { action: '调整进料阀开度: 80%', time: '5分钟前' },
                { action: '启动产线', time: '1小时前' },
              ]}
            />
          </Card>
        </Col>
      </Row>

      <Modal
        title={`调节${editingValve?.type === 'inlet' ? '进料' : '出料'}阀门`}
        open={valveModal}
        onCancel={() => setValveModal(false)}
        footer={null}
      >
        <Form form={valveForm} layout="vertical" onFinish={submitValveControl}>
          <Form.Item name="opening" label="阀门开度 (%)" rules={[{ required: true }]}>
            <div style={{ padding: '0 16px' }}>
              <Slider
                min={0}
                max={100}
                step={1}
                marks={{ 0: '0%', 25: '25%', 50: '50%', 75: '75%', 100: '100%' }}
              />
              <div style={{ textAlign: 'center', marginTop: '16px' }}>
                <Form.Item noStyle name="opening">
                  <InputNumber
                    min={0}
                    max={100}
                    formatter={value => `${value}%`}
                    parser={value => value.replace('%', '')}
                    style={{ width: 120 }}
                  />
                </Form.Item>
              </div>
            </div>
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" block>
              确认调整
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default ControlPage;
