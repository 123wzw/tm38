import React, { useState, useEffect } from 'react';
import {
  Card, Row, Col, Select, DatePicker, Button, Space,
  Tabs, Table, Tag, notification, Form
} from 'antd';
import { DownloadOutlined, ReloadOutlined, PlayCircleOutlined } from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import dayjs from 'dayjs';
import { historian } from '../../services/api';

const { RangePicker } = DatePicker;
const { Option } = Select;

const TrendPage = () => {
  const [selectedTags, setSelectedTags] = useState(['reactor1.temperature', 'reactor1.pressure']);
  const [timeRange, setTimeRange] = useState([dayjs().subtract(1, 'hour'), dayjs()]);
  const [aggregate, setAggregate] = useState('mean');
  const [window, setWindow] = useState('1m');
  const [trendData, setTrendData] = useState([]);
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isReplaying, setIsReplaying] = useState(false);

  const tagOptions = [
    { value: 'reactor1.temperature', label: '反应釜温度 (°C)', color: '#ff4d4f' },
    { value: 'reactor1.pressure', label: '反应釜压力 (MPa)', color: '#722ed1' },
    { value: 'reactor1.level', label: '反应釜液位 (%)', color: '#1890ff' },
    { value: 'reactor1.stirrer_speed', label: '搅拌转速 (RPM)', color: '#13c2c2' },
    { value: 'valve.inlet', label: '进料阀开度 (%)', color: '#52c41a' },
    { value: 'valve.outlet', label: '出料阀开度 (%)', color: '#fa8c16' },
    { value: 'pump.flow_rate', label: '泵流量 (m³/h)', color: '#2f54eb' },
    { value: 'pump.power', label: '泵功率 (kW)', color: '#eb2f96' },
    { value: 'heat_exchanger.inlet_temp', label: '换热器入口温度 (°C)', color: '#faad14' },
    { value: 'heat_exchanger.outlet_temp', label: '换热器出口温度 (°C)', color: '#f5222d' },
  ];

  useEffect(() => {
    loadTags();
    queryHistory();
  }, []);

  const loadTags = async () => {
    try {
      const res = await historian.getTags();
      setTags(res.data.tags || []);
    } catch (e) {
      console.error('Load tags error:', e);
    }
  };

  const queryHistory = async () => {
    if (selectedTags.length === 0) return;

    try {
      setLoading(true);
      const allData = [];

      for (const tag of selectedTags) {
        const res = await historian.queryHistory({
          tag,
          start: timeRange[0].toISOString(),
          stop: timeRange[1].toISOString(),
          window,
          aggregate,
        });
        if (res.data.success && res.data.data) {
          const tagInfo = tagOptions.find(t => t.value === tag);
          res.data.data.forEach(item => {
            allData.push({
              ...item,
              tagName: tagInfo?.label || tag,
              color: tagInfo?.color || '#1890ff'
            });
          });
        }
      }

      setTrendData(allData);
    } catch (e) {
      notification.error({ message: '查询失败', description: e.message });
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      for (const tag of selectedTags) {
        window.open(`/api/historian/api/v1/history/export?tag=${tag}&start=${timeRange[0].toISOString()}&stop=${timeRange[1].toISOString()}&format=csv`, '_blank');
      }
      notification.success({ message: '导出已开始' });
    } catch (e) {
      notification.error({ message: '导出失败' });
    }
  };

  const handlePlayback = () => {
    setIsReplaying(true);
    notification.info({ message: '历史数据回放已开始' });
    setTimeout(() => setIsReplaying(false), 5000);
  };

  const getChartOption = () => {
    const seriesMap = {};
    const tagColors = {};

    trendData.forEach(item => {
      if (!seriesMap[item.tag]) {
        seriesMap[item.tag] = [];
        tagColors[item.tag] = item.color;
      }
      seriesMap[item.tag].push([new Date(item.time).getTime(), item.value]);
    });

    const series = Object.entries(seriesMap).map(([tag, data]) => {
      const tagInfo = tagOptions.find(t => t.value === tag);
      return {
        name: tagInfo?.label || tag,
        type: 'line',
        smooth: true,
        showSymbol: false,
        itemStyle: { color: tagColors[tag] },
        data: data.sort((a, b) => a[0] - b[0])
      };
    });

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(0,0,0,0.8)',
        borderColor: '#555',
        textStyle: { color: '#fff' },
      },
      legend: {
        data: series.map(s => s.name),
        textStyle: { color: '#ccc' },
        top: 10
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        top: 60,
        containLabel: true
      },
      xAxis: {
        type: 'time',
        axisLine: { lineStyle: { color: '#444' } },
        axisLabel: { color: '#888' }
      },
      yAxis: {
        type: 'value',
        axisLine: { lineStyle: { color: '#444' } },
        axisLabel: { color: '#888' },
        splitLine: { lineStyle: { color: '#333' } }
      },
      dataZoom: [
        { type: 'inside', start: 0, end: 100 },
        { type: 'slider', start: 0, end: 100, height: 20, bottom: 10 }
      ],
      series
    };
  };

  const dataSummary = () => {
    const stats = {};
    selectedTags.forEach(tag => {
      const tagData = trendData.filter(d => d.tag === tag);
      if (tagData.length > 0) {
        const values = tagData.map(d => d.value);
        stats[tag] = {
          tag,
          label: tagOptions.find(t => t.value === tag)?.label || tag,
          count: values.length,
          min: Math.min(...values),
          max: Math.max(...values),
          avg: values.reduce((a, b) => a + b, 0) / values.length,
          color: tagOptions.find(t => t.value === tag)?.color
        };
      }
    });
    return Object.values(stats);
  };

  return (
    <div>
      <Row gutter={[16, 16]}>
        <Col span={24}>
          <Card className="card-dark" title="趋势分析查询">
            <Form layout="inline">
              <Form.Item label="选择标签">
                <Select
                  mode="multiple"
                  style={{ minWidth: 300 }}
                  value={selectedTags}
                  onChange={setSelectedTags}
                  placeholder="选择要查询的标签"
                >
                  {tagOptions.map(tag => (
                    <Option key={tag.value} value={tag.value}>
                      <Tag color={tag.color}>{tag.label}</Tag>
                    </Option>
                  ))}
                </Select>
              </Form.Item>
              <Form.Item label="时间范围">
                <RangePicker
                  showTime
                  value={timeRange}
                  onChange={setTimeRange}
                  style={{ width: 350 }}
                />
              </Form.Item>
              <Form.Item label="聚合方式">
                <Select value={aggregate} onChange={setAggregate} style={{ width: 120 }}>
                  <Option value="mean">平均值</Option>
                  <Option value="max">最大值</Option>
                  <Option value="min">最小值</Option>
                  <Option value="sum">求和</Option>
                </Select>
              </Form.Item>
              <Form.Item label="时间窗口">
                <Select value={window} onChange={setWindow} style={{ width: 120 }}>
                  <Option value="1s">1秒</Option>
                  <Option value="10s">10秒</Option>
                  <Option value="1m">1分钟</Option>
                  <Option value="5m">5分钟</Option>
                  <Option value="15m">15分钟</Option>
                  <Option value="1h">1小时</Option>
                </Select>
              </Form.Item>
              <Form.Item>
                <Space>
                  <Button type="primary" icon={<ReloadOutlined />} onClick={queryHistory} loading={loading}>
                    查询
                  </Button>
                  <Button icon={<PlayCircleOutlined />} onClick={handlePlayback} disabled={isReplaying}>
                    {isReplaying ? '回放中...' : '历史回放'}
                  </Button>
                  <Button icon={<DownloadOutlined />} onClick={handleExport}>
                    导出 CSV
                  </Button>
                </Space>
              </Form.Item>
            </Form>
          </Card>
        </Col>

        <Col span={24}>
          <Card className="card-dark" title="趋势图表">
            <div style={{ height: '450px' }}>
              <ReactECharts
                option={getChartOption()}
                style={{ height: '100%' }}
                notMerge
              />
            </div>
          </Card>
        </Col>

        <Col span={24}>
          <Card className="card-dark" title="数据统计">
            <Table
              dataSource={dataSummary()}
              rowKey="tag"
              pagination={false}
              columns={[
                {
                  title: '标签',
                  dataIndex: 'label',
                  render: (text, record) => (
                    <Tag color={record.color}>{text}</Tag>
                  )
                },
                { title: '数据点数', dataIndex: 'count' },
                {
                  title: '最小值',
                  dataIndex: 'min',
                  render: v => v?.toFixed(2)
                },
                {
                  title: '最大值',
                  dataIndex: 'max',
                  render: v => v?.toFixed(2)
                },
                {
                  title: '平均值',
                  dataIndex: 'avg',
                  render: v => v?.toFixed(2)
                }
              ]}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default TrendPage;
