import React, { useState, useEffect, useRef } from 'react';
import {
  Card, Row, Col, Button, Space, Form, InputNumber, Descriptions,
  Tag, Statistic, Table, Spin, notification, Divider, Tooltip, Progress
} from 'antd';
import {
  ExperimentOutlined, RocketOutlined, AimOutlined,
  ThunderboltOutlined, CheckCircleOutlined, ClockCircleOutlined
} from '@ant-design/icons';
import { useSelector } from 'react-redux';
import { mpc, gateway } from '../../services/api';
import * as echarts from 'echarts';

const MPCPage = () => {
  const { deviceData, user } = useSelector(state => state.scada);
  const [loading, setLoading] = useState(false);
  const [modelInfo, setModelInfo] = useState(null);
  const [result, setResult] = useState(null);
  const [pendingOps, setPendingOps] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [autoOptimize, setAutoOptimize] = useState(false);
  const [autoInterval, setAutoInterval] = useState(null);
  
  const stateChartRef = useRef(null);
  const controlChartRef = useRef(null);
  const stateChartInstance = useRef(null);
  const controlChartInstance = useRef(null);

  useEffect(() => {
    loadModelInfo();
    loadPendingOps();
    loadAuditLog();

    stateChartInstance.current = echarts.init(stateChartRef.current, 'dark');
    controlChartInstance.current = echarts.init(controlChartRef.current, 'dark');

    const handleResize = () => {
      stateChartInstance.current?.resize();
      controlChartInstance.current?.resize();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      stateChartInstance.current?.dispose();
      controlChartInstance.current?.dispose();
      if (autoInterval) clearInterval(autoInterval);
    };
  }, []);

  const loadModelInfo = async () => {
    try {
      const res = await mpc.getModelInfo();
      setModelInfo(res.data?.data);
    } catch (e) {
      console.error('Load model info error:', e);
    }
  };

  const loadPendingOps = async () => {
    try {
      const res = await mpc.getPendingOps();
      setPendingOps(res.data?.data || []);
    } catch (e) {}
  };

  const loadAuditLog = async () => {
    try {
      const res = await mpc.getAuditLog({ limit: 20 });
      setAuditLogs(res.data?.data || []);
    } catch (e) {}
  };

  const runOptimization = async (customRef) => {
    setLoading(true);
    try {
      const temp = deviceData['reactor1.temperature']?.value || 120;
      const pres = deviceData['reactor1.pressure']?.value || 1.5;
      const level = deviceData['reactor1.level']?.value || 75;
      const valveIn = deviceData['valve.inlet']?.value || 80;
      const valveOut = deviceData['valve.outlet']?.value || 60;

      const requestData = {
        temperature: temp,
        pressure: pres,
        level: level,
        valve_inlet: valveIn,
        valve_outlet: valveOut,
        heat_power: 50,
      };

      if (customRef) {
        requestData.ref_temperature = customRef.ref_temperature;
        requestData.ref_pressure = customRef.ref_pressure;
        requestData.ref_level = customRef.ref_level;
      }

      const res = await mpc.optimize(requestData);
      const data = res.data?.data;

      if (data?.status === 'optimal') {
        setResult(data);
        renderCharts(data, { temperature: temp, pressure: pres, level: level });
        notification.success({
          message: 'MPC 优化完成',
          description: `求解耗时: ${data.solve_time_ms}ms, 代价函数: ${data.cost?.toFixed(4)}`,
        });
      } else {
        notification.error({ message: '优化求解失败', description: data?.status });
      }
    } catch (e) {
      notification.error({ message: '优化请求失败', description: e.message });
    } finally {
      setLoading(false);
    }
  };

  const applyFirstControl = async () => {
    if (!result?.optimal_controls?.[0]) return;
    const first = result.optimal_controls[0];

    const controls = [
      { tag: 'valve.inlet', value: first.valve_inlet, label: '进料阀门' },
      { tag: 'valve.outlet', value: first.valve_outlet, label: '出料阀门' },
    ];

    for (const ctrl of controls) {
      try {
        const res = await mpc.writeControl({
          tag: ctrl.tag,
          value: ctrl.value,
          user: user.name || 'admin',
          role: user.role || 'admin',
          source: 'mpc_optimize',
          reason: `MPC优化控制: step=1, cost=${result.cost?.toFixed(4)}`,
        });

        if (res.data?.requires_approval) {
          notification.warning({
            message: `${ctrl.label}需要审批`,
            description: `操作ID: ${res.data.operation_id}`,
          });
        } else {
          await gateway.writeValue(ctrl.tag, ctrl.value);
          notification.success({
            message: `${ctrl.label}已应用`,
            description: `设定值: ${ctrl.value.toFixed(1)}%`,
          });
        }
      } catch (e) {
        notification.error({ message: `${ctrl.label}应用失败` });
      }
    }
    loadAuditLog();
  };

  const renderCharts = (data, currentState) => {
    if (!stateChartInstance.current || !controlChartInstance.current) return;

    const steps = data.predicted_states.map(s => `T+${s.time_offset}s`);
    steps.unshift('当前');

    const tempData = [currentState.temperature, ...data.predicted_states.map(s => s.temperature)];
    const presData = [currentState.pressure, ...data.predicted_states.map(s => s.pressure)];
    const levelData = [currentState.level, ...data.predicted_states.map(s => s.level)];

    const refTemp = modelInfo?.reference_setpoints?.temperature || 150;
    const refPres = modelInfo?.reference_setpoints?.pressure || 1.8;
    const refLevel = modelInfo?.reference_setpoints?.level || 75;

    stateChartInstance.current.setOption({
      backgroundColor: 'transparent',
      title: { text: '状态预测轨迹', left: 'center', textStyle: { color: '#ccc', fontSize: 14 } },
      tooltip: { trigger: 'axis' },
      legend: { data: ['温度', '压力', '液位', '温度设定', '压力设定', '液位设定'], top: 30, textStyle: { color: '#999' } },
      grid: { left: 60, right: 60, top: 80, bottom: 40 },
      xAxis: { type: 'category', data: steps, axisLabel: { color: '#888' } },
      yAxis: [
        { type: 'value', name: '温度(°C)', nameTextStyle: { color: '#999' }, axisLabel: { color: '#888' }, splitLine: { lineStyle: { color: '#333' } } },
        { type: 'value', name: '压力(MPa)/液位(%)', nameTextStyle: { color: '#999' }, axisLabel: { color: '#888' }, splitLine: { show: false } },
      ],
      series: [
        { name: '温度', type: 'line', data: tempData, smooth: true, lineStyle: { width: 3 }, itemStyle: { color: '#ff4d4f' } },
        { name: '压力', type: 'line', yAxisIndex: 1, data: presData, smooth: true, lineStyle: { width: 3 }, itemStyle: { color: '#1890ff' } },
        { name: '液位', type: 'line', yAxisIndex: 1, data: levelData, smooth: true, lineStyle: { width: 3 }, itemStyle: { color: '#52c41a' } },
        { name: '温度设定', type: 'line', data: Array(steps.length).fill(refTemp), lineStyle: { type: 'dashed', color: '#ff4d4f', opacity: 0.5 }, symbol: 'none' },
        { name: '压力设定', type: 'line', yAxisIndex: 1, data: Array(steps.length).fill(refPres), lineStyle: { type: 'dashed', color: '#1890ff', opacity: 0.5 }, symbol: 'none' },
        { name: '液位设定', type: 'line', yAxisIndex: 1, data: Array(steps.length).fill(refLevel), lineStyle: { type: 'dashed', color: '#52c41a', opacity: 0.5 }, symbol: 'none' },
      ],
    });

    const controlSteps = data.optimal_controls.map(s => `T+${s.time_offset}s`);
    controlChartInstance.current.setOption({
      backgroundColor: 'transparent',
      title: { text: '控制量变化', left: 'center', textStyle: { color: '#ccc', fontSize: 14 } },
      tooltip: { trigger: 'axis' },
      legend: { data: ['进料阀门(%)', '出料阀门(%)', '加热功率(%)'], top: 30, textStyle: { color: '#999' } },
      grid: { left: 60, right: 30, top: 80, bottom: 40 },
      xAxis: { type: 'category', data: controlSteps, axisLabel: { color: '#888' } },
      yAxis: { type: 'value', name: '百分比(%)', min: 0, max: 100, nameTextStyle: { color: '#999' }, axisLabel: { color: '#888' }, splitLine: { lineStyle: { color: '#333' } } },
      series: [
        { name: '进料阀门(%)', type: 'line', data: data.optimal_controls.map(s => s.valve_inlet), smooth: true, lineStyle: { width: 3 }, itemStyle: { color: '#faad14' }, areaStyle: { opacity: 0.1 } },
        { name: '出料阀门(%)', type: 'line', data: data.optimal_controls.map(s => s.valve_outlet), smooth: true, lineStyle: { width: 3 }, itemStyle: { color: '#722ed1' }, areaStyle: { opacity: 0.1 } },
        { name: '加热功率(%)', type: 'line', data: data.optimal_controls.map(s => s.heat_power), smooth: true, lineStyle: { width: 3 }, itemStyle: { color: '#eb2f96' }, areaStyle: { opacity: 0.1 } },
      ],
    });
  };

  const toggleAutoOptimize = () => {
    if (autoOptimize) {
      clearInterval(autoInterval);
      setAutoInterval(null);
      setAutoOptimize(false);
      notification.info({ message: '已停止自动优化' });
    } else {
      const id = setInterval(() => runOptimization(), 10000);
      setAutoInterval(id);
      setAutoOptimize(true);
      runOptimization();
      notification.info({ message: '已启动自动优化 (10秒间隔)' });
    }
  };

  const auditColumns = [
    { title: '时间', dataIndex: 'timestamp', width: 160, render: v => v ? new Date(v).toLocaleString() : '-' },
    { title: '用户', dataIndex: 'user', width: 80 },
    { title: '操作', dataIndex: 'action', width: 120, render: v => <Tag>{v}</Tag> },
    { title: '目标', dataIndex: 'target_tag', width: 130 },
    { title: '设定值', dataIndex: 'new_value', width: 80, render: v => v != null ? String(v) : '-' },
    { title: '结果', dataIndex: 'result', width: 80, render: v => v === 'success' ? <Tag color="green">成功</Tag> : v === 'approved' ? <Tag color="blue">已批准</Tag> : v === 'rejected' ? <Tag color="red">已拒绝</Tag> : <Tag>{v}</Tag> },
    { title: '来源', dataIndex: 'source', width: 90 },
  ];

  return (
    <div>
      <Row gutter={[16, 16]}>
        <Col span={24}>
          <Card
            className="card-dark"
            title={<span><ExperimentOutlined /> MPC 模型预测控制</span>}
            extra={
              <Space>
                <Button onClick={loadModelInfo} size="small">刷新模型</Button>
                <Button
                  type="primary"
                  icon={<RocketOutlined />}
                  onClick={() => runOptimization()}
                  loading={loading}
                >
                  运行优化
                </Button>
                <Button
                  icon={<ThunderboltOutlined />}
                  onClick={toggleAutoOptimize}
                  type={autoOptimize ? 'primary' : 'default'}
                  danger={autoOptimize}
                >
                  {autoOptimize ? '停止自动' : '自动优化'}
                </Button>
                {result && (
                  <Button icon={<CheckCircleOutlined />} onClick={applyFirstControl} type="primary" ghost>
                    应用第一步
                  </Button>
                )}
              </Space>
            }
          >
            <Row gutter={[16, 16]}>
              <Col xs={24} sm={12} md={6}>
                <Card className="card-dark" size="small">
                  <Statistic
                    title="当前温度"
                    value={deviceData['reactor1.temperature']?.value || '--'}
                    suffix="°C"
                    valueStyle={{ color: '#ff4d4f' }}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Card className="card-dark" size="small">
                  <Statistic
                    title="当前压力"
                    value={deviceData['reactor1.pressure']?.value || '--'}
                    suffix="MPa"
                    valueStyle={{ color: '#1890ff' }}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Card className="card-dark" size="small">
                  <Statistic
                    title="当前液位"
                    value={deviceData['reactor1.level']?.value || '--'}
                    suffix="%"
                    valueStyle={{ color: '#52c41a' }}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Card className="card-dark" size="small">
                  <Statistic
                    title="求解状态"
                    value={result ? (result.status === 'optimal' ? '最优解' : result.status) : '未求解'}
                    valueStyle={{ color: result?.status === 'optimal' ? '#52c41a' : '#8c8c8c' }}
                    prefix={result?.status === 'optimal' ? <CheckCircleOutlined /> : <ClockCircleOutlined />}
                  />
                  {result && <div style={{ fontSize: 12, color: '#888' }}>耗时: {result.solve_time_ms}ms</div>}
                </Card>
              </Col>
            </Row>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card className="card-dark" title="状态预测轨迹">
            <div ref={stateChartRef} style={{ width: '100%', height: 400 }} />
            {loading && <div style={{ textAlign: 'center', padding: 20 }}><Spin tip="求解中..." /></div>}
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card className="card-dark" title="控制量变化">
            <div ref={controlChartRef} style={{ width: '100%', height: 400 }} />
            {loading && <div style={{ textAlign: 'center', padding: 20 }}><Spin tip="求解中..." /></div>}
          </Card>
        </Col>

        {result?.optimal_controls && (
          <Col span={24}>
            <Card className="card-dark" title="优化结果详情">
              <Row gutter={[16, 16]}>
                <Col xs={24} md={12}>
                  <Table
                    size="small"
                    pagination={false}
                    dataSource={result.predicted_states}
                    rowKey="step"
                    title={() => <span style={{ color: '#ccc' }}>预测状态</span>}
                    columns={[
                      { title: '步长', dataIndex: 'step', width: 60 },
                      { title: '温度(°C)', dataIndex: 'temperature', render: v => v?.toFixed(2) },
                      { title: '压力(MPa)', dataIndex: 'pressure', render: v => v?.toFixed(3) },
                      { title: '液位(%)', dataIndex: 'level', render: v => v?.toFixed(2) },
                    ]}
                  />
                </Col>
                <Col xs={24} md={12}>
                  <Table
                    size="small"
                    pagination={false}
                    dataSource={result.optimal_controls}
                    rowKey="step"
                    title={() => <span style={{ color: '#ccc' }}>最优控制量</span>}
                    columns={[
                      { title: '步长', dataIndex: 'step', width: 60 },
                      { title: '进料阀(%)', dataIndex: 'valve_inlet', render: v => v?.toFixed(1) },
                      { title: '出料阀(%)', dataIndex: 'valve_outlet', render: v => v?.toFixed(1) },
                      { title: '加热功率(%)', dataIndex: 'heat_power', render: v => v?.toFixed(1) },
                    ]}
                  />
                </Col>
              </Row>
            </Card>
          </Col>
        )}

        <Col span={24}>
          <Card
            className="card-dark"
            title={<span><AimOutlined /> 操作审计日志</span>}
            extra={<Button size="small" onClick={loadAuditLog}>刷新</Button>}
          >
            <Table
              size="small"
              pagination={{ pageSize: 10 }}
              dataSource={auditLogs}
              rowKey="id"
              columns={auditColumns}
            />
          </Card>
        </Col>

        {pendingOps.length > 0 && (
          <Col span={24}>
            <Card className="card-dark" title={<span style={{ color: '#faad14' }}>待审批操作</span>}>
              <Table
                size="small"
                pagination={false}
                dataSource={pendingOps}
                rowKey="id"
                columns={[
                  { title: 'ID', dataIndex: 'id', width: 120 },
                  { title: '用户', dataIndex: 'user', width: 80 },
                  { title: '操作', dataIndex: 'action', width: 80 },
                  { title: '目标', dataIndex: 'target_tag', width: 120 },
                  { title: '设定值', dataIndex: 'proposed_value', width: 80 },
                  { title: '来源', dataIndex: 'source', width: 100 },
                  {
                    title: '操作', width: 160,
                    render: (_, record) => (
                      <Space>
                        <Button
                          size="small"
                          type="primary"
                          onClick={async () => {
                            try {
                              await mpc.approveControl({ operation_id: record.id, approver: user.name || 'admin' });
                              await gateway.writeValue(record.target_tag, record.proposed_value);
                              notification.success({ message: '已批准并执行' });
                              loadPendingOps();
                              loadAuditLog();
                            } catch (e) {
                              notification.error({ message: '审批失败' });
                            }
                          }}
                        >
                          批准
                        </Button>
                        <Button
                          size="small"
                          danger
                          onClick={async () => {
                            try {
                              await mpc.rejectControl({ operation_id: record.id, approver: user.name || 'admin', reason: '手动拒绝' });
                              notification.info({ message: '已拒绝' });
                              loadPendingOps();
                            } catch (e) {}
                          }}
                        >
                          拒绝
                        </Button>
                      </Space>
                    ),
                  },
                ]}
              />
            </Card>
          </Col>
        )}
      </Row>
    </div>
  );
};

export default MPCPage;
