import React, { useEffect, useState } from 'react';
import {
  Table, Card, Button, Space, Tag, Modal, Form, Input, Select,
  Row, Col, Statistic, DatePicker, notification
} from 'antd';
import {
  CheckCircleOutlined, ExclamationCircleOutlined,
  HistoryOutlined, PlusOutlined, DeleteOutlined,
  EditOutlined, PlayCircleOutlined, PauseCircleOutlined
} from '@ant-design/icons';
import { useSelector, useDispatch } from 'react-redux';
import dayjs from 'dayjs';
import { alarm } from '../../services/api';
import { acknowledgeAlarm, updateAlarms } from '../../store';
import { getSeverityColor } from '../../utils/formatValue';

const { RangePicker } = DatePicker;
const { Option } = Select;
const { TextArea } = Input;

const AlarmPage = () => {
  const dispatch = useDispatch();
  const { alarms, alarmCounts, user } = useSelector(state => state.scada);
  const [loading, setLoading] = useState(false);
  const [ackModal, setAckModal] = useState(false);
  const [selectedAlarm, setSelectedAlarm] = useState(null);
  const [ruleModal, setRuleModal] = useState(false);
  const [rules, setRules] = useState([]);
  const [historyModal, setHistoryModal] = useState(false);
  const [alarmHistory, setAlarmHistory] = useState([]);
  const [form] = Form.useForm();
  const [ruleForm] = Form.useForm();
  const [editingRule, setEditingRule] = useState(null);

  useEffect(() => {
    loadAlarms();
    loadRules();
  }, []);

  const loadAlarms = async () => {
    try {
      setLoading(true);
      const res = await alarm.getActiveAlarms();
      dispatch(updateAlarms(res.data));
    } catch (e) {
      console.error('Load alarms error:', e);
    } finally {
      setLoading(false);
    }
  };

  const loadRules = async () => {
    try {
      const res = await alarm.getRules();
      setRules(res.data.data || []);
    } catch (e) {
      console.error('Load rules error:', e);
    }
  };

  const handleAcknowledge = (alarm) => {
    setSelectedAlarm(alarm);
    setAckModal(true);
    form.resetFields();
  };

  const submitAcknowledge = async (values) => {
    try {
      await alarm.acknowledgeAlarm(selectedAlarm.id, user.name, values.note);
      dispatch(acknowledgeAlarm(selectedAlarm.id));
      notification.success({ message: '告警已确认' });
      setAckModal(false);
      loadAlarms();
    } catch (e) {
      notification.error({ message: '确认失败', description: e.message });
    }
  };

  const showHistory = async (alarmId) => {
    try {
      const res = await alarm.getAlarmHistory(alarmId);
      setAlarmHistory(res.data.data || []);
      setHistoryModal(true);
    } catch (e) {
      notification.error({ message: '获取历史失败', description: e.message });
    }
  };

  const handleAddRule = () => {
    setEditingRule(null);
    ruleForm.resetFields();
    setRuleModal(true);
  };

  const handleEditRule = (rule) => {
    setEditingRule(rule);
    ruleForm.setFieldsValue(rule);
    setRuleModal(true);
  };

  const handleToggleRule = async (rule) => {
    try {
      await alarm.toggleRule(rule.id);
      notification.success({ message: `规则已${rule.enabled ? '禁用' : '启用'}` });
      loadRules();
    } catch (e) {
      notification.error({ message: '操作失败' });
    }
  };

  const handleDeleteRule = async (rule) => {
    Modal.confirm({
      title: '确认删除',
      content: `确定要删除规则"${rule.name}"吗？`,
      onOk: async () => {
        try {
          await alarm.deleteRule(rule.id);
          notification.success({ message: '规则已删除' });
          loadRules();
        } catch (e) {
          notification.error({ message: '删除失败' });
        }
      }
    });
  };

  const submitRule = async (values) => {
    try {
      if (editingRule) {
        await alarm.updateRule(editingRule.id, values);
        notification.success({ message: '规则已更新' });
      } else {
        await alarm.createRule(values);
        notification.success({ message: '规则已创建' });
      }
      setRuleModal(false);
      loadRules();
    } catch (e) {
      notification.error({ message: '保存失败', description: e.message });
    }
  };

  const alarmColumns = [
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status) => (
        <Tag color={status === 'active' ? 'red' : status === 'acknowledged' ? 'orange' : 'default'}>
          {status === 'active' ? '活动' : status === 'acknowledged' ? '已确认' : '已清除'}
        </Tag>
      )
    },
    {
      title: '级别',
      dataIndex: 'severity',
      key: 'severity',
      width: 100,
      render: (severity) => (
        <Tag color={getSeverityColor(severity)}>
          {severity === 'low' ? '低' : severity === 'medium' ? '中' : severity === 'high' ? '高' : '严重'}
        </Tag>
      )
    },
    {
      title: '规则名称',
      dataIndex: 'rule_name',
      key: 'rule_name',
    },
    {
      title: '设备',
      dataIndex: 'device_id',
      key: 'device_id',
      width: 120,
    },
    {
      title: '标签',
      dataIndex: 'tag',
      key: 'tag',
    },
    {
      title: '当前值',
      dataIndex: 'value',
      key: 'value',
      width: 100,
      render: (val, record) => `${val?.toFixed(2)} (阈值: ${record.threshold})`
    },
    {
      title: '消息',
      dataIndex: 'message',
      key: 'message',
    },
    {
      title: '触发时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 180,
      render: (time) => dayjs(time).format('YYYY-MM-DD HH:mm:ss')
    },
    {
      title: '操作',
      key: 'action',
      width: 150,
      render: (_, record) => (
        <Space>
          {record.status === 'active' && (
            <Button
              type="primary"
              size="small"
              icon={<CheckCircleOutlined />}
              onClick={() => handleAcknowledge(record)}
            >
              确认
            </Button>
          )}
          <Button
            size="small"
            icon={<HistoryOutlined />}
            onClick={() => showHistory(record.id)}
          >
            历史
          </Button>
        </Space>
      )
    }
  ];

  const ruleColumns = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '级别',
      dataIndex: 'severity',
      key: 'severity',
      width: 100,
      render: (severity) => (
        <Tag color={getSeverityColor(severity)}>
          {severity === 'low' ? '低' : severity === 'medium' ? '中' : severity === 'high' ? '高' : '严重'}
        </Tag>
      )
    },
    {
      title: '表达式',
      dataIndex: 'expression',
      key: 'expression',
    },
    {
      title: '状态',
      dataIndex: 'enabled',
      key: 'enabled',
      width: 100,
      render: (enabled) => (
        <Tag color={enabled ? 'green' : 'default'}>
          {enabled ? '启用' : '禁用'}
        </Tag>
      )
    },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_, record) => (
        <Space>
          <Button
            size="small"
            icon={record.enabled ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
            onClick={() => handleToggleRule(record)}
          >
            {record.enabled ? '禁用' : '启用'}
          </Button>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEditRule(record)}
          >
            编辑
          </Button>
          <Button
            size="small"
            danger
            icon={<DeleteOutlined />}
            onClick={() => handleDeleteRule(record)}
          >
            删除
          </Button>
        </Space>
      )
    }
  ];

  return (
    <div>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} md={6}>
          <Card className="card-dark">
            <Statistic
              title="活动告警"
              value={alarmCounts.active || 0}
              valueStyle={{ color: '#ff4d4f' }}
              prefix={<ExclamationCircleOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="card-dark">
            <Statistic
              title="已确认告警"
              value={alarmCounts.acknowledged || 0}
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="card-dark">
            <Statistic
              title="严重告警"
              value={alarmCounts.critical || 0}
              valueStyle={{ color: '#9c27b0' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="card-dark">
            <Statistic
              title="高级告警"
              value={alarmCounts.high || 0}
              valueStyle={{ color: '#ff4d4f' }}
            />
          </Card>
        </Col>

        <Col span={24}>
          <Card
            className="card-dark"
            title="当前告警"
            extra={
              <Button onClick={loadAlarms} loading={loading}>
                刷新
              </Button>
            }
          >
            <Table
              columns={alarmColumns}
              dataSource={alarms}
              rowKey="id"
              loading={loading}
              pagination={{ pageSize: 10 }}
            />
          </Card>
        </Col>

        <Col span={24}>
          <Card
            className="card-dark"
            title="告警规则"
            extra={
              <Button type="primary" icon={<PlusOutlined />} onClick={handleAddRule}>
                添加规则
              </Button>
            }
          >
            <Table
              columns={ruleColumns}
              dataSource={rules}
              rowKey="id"
              pagination={{ pageSize: 10 }}
            />
          </Card>
        </Col>
      </Row>

      <Modal
        title="确认告警"
        open={ackModal}
        onCancel={() => setAckModal(false)}
        footer={null}
      >
        {selectedAlarm && (
          <div>
            <p><strong>规则:</strong> {selectedAlarm.rule_name}</p>
            <p><strong>当前值:</strong> {selectedAlarm.value} (阈值: {selectedAlarm.threshold})</p>
            <p><strong>消息:</strong> {selectedAlarm.message}</p>
            <Form form={form} layout="vertical" onFinish={submitAcknowledge} style={{ marginTop: '16px' }}>
              <Form.Item name="note" label="确认备注" rules={[{ required: true, message: '请输入备注' }]}>
                <TextArea rows={3} placeholder="请输入确认备注..." />
              </Form.Item>
              <Form.Item>
                <Button type="primary" htmlType="submit" block>
                  确认告警
                </Button>
              </Form.Item>
            </Form>
          </div>
        )}
      </Modal>

      <Modal
        title={editingRule ? '编辑规则' : '添加规则'}
        open={ruleModal}
        onCancel={() => setRuleModal(false)}
        footer={null}
        width={600}
      >
        <Form form={ruleForm} layout="vertical" onFinish={submitRule}>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="name" label="规则名称" rules={[{ required: true }]}>
                <Input placeholder="请输入规则名称" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="description" label="描述">
                <TextArea rows={2} placeholder="规则描述" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="tag" label="标签1" rules={[{ required: true }]}>
                <Select placeholder="选择标签">
                  <Option value="reactor1.temperature">反应釜温度</Option>
                  <Option value="reactor1.pressure">反应釜压力</Option>
                  <Option value="reactor1.level">反应釜液位</Option>
                  <Option value="heat_exchanger.outlet_temp">换热器出口温度</Option>
                  <Option value="pump.power">泵功率</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="operator" label="操作符" rules={[{ required: true }]}>
                <Select>
                  <Option value=">">大于 (>)</Option>
                  <Option value=">=">大于等于 (>=)</Option>
                  <Option value="<">小于 (<)</Option>
                  <Option value="<=">小于等于 (<=)</Option>
                  <Option value="==">等于 (==)</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="threshold" label="阈值" rules={[{ required: true }]}>
                <Input type="number" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="severity" label="告警级别" rules={[{ required: true }]}>
                <Select>
                  <Option value="low">低</Option>
                  <Option value="medium">中</Option>
                  <Option value="high">高</Option>
                  <Option value="critical">严重</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="logic_op" label="逻辑运算">
                <Select allowClear placeholder="可选: 多条件组合">
                  <Option value="AND">AND</Option>
                  <Option value="OR">OR</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="tag2" label="标签2">
                <Select allowClear placeholder="可选: 第二个标签">
                  <Option value="reactor1.temperature">反应釜温度</Option>
                  <Option value="reactor1.pressure">反应釜压力</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="operator2" label="操作符2">
                <Select allowClear>
                  <Option value=">">大于 (>)</Option>
                  <Option value="<">小于 (<)</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="threshold2" label="阈值2">
                <Input type="number" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="expression" label="表达式" rules={[{ required: true }]}>
                <Input placeholder="例如: reactor1.temperature > 150 AND reactor1.pressure > 2" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item>
            <Button type="primary" htmlType="submit" block>
              保存规则
            </Button>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="告警历史记录"
        open={historyModal}
        onCancel={() => setHistoryModal(false)}
        footer={null}
        width={700}
      >
        <Table
          dataSource={alarmHistory}
          rowKey="id"
          size="small"
          pagination={false}
          columns={[
            { title: '时间', dataIndex: 'created_at', render: t => dayjs(t).format('YYYY-MM-DD HH:mm:ss') },
            { title: '操作', dataIndex: 'action' },
            { title: '用户', dataIndex: 'user' },
            { title: '备注', dataIndex: 'note' },
            {
              title: '状态变化',
              render: (_, record) => record.old_status ? `${record.old_status} → ${record.new_status}` : record.new_status
            }
          ]}
        />
      </Modal>
    </div>
  );
};

export default AlarmPage;
