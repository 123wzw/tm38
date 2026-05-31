import React, { useEffect, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { useSelector } from 'react-redux';

const RealtimeTrend = ({ tag, label, unit, color = '#1890ff' }) => {
  const { deviceData } = useSelector(state => state.scada);
  const [data, setData] = useState([]);

  useEffect(() => {
    const value = deviceData[tag]?.value;
    if (value !== undefined) {
      const now = new Date();
      setData(prev => {
        const newData = [...prev, { time: now, value }];
        if (newData.length > 60) {
          return newData.slice(-60);
        }
        return newData;
      });
    }
  }, [deviceData, tag]);

  const option = {
    backgroundColor: 'transparent',
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '10%',
      containLabel: true
    },
    xAxis: {
      type: 'time',
      axisLine: { lineStyle: { color: '#444' } },
      axisLabel: { color: '#888', fontSize: 10 }
    },
    yAxis: {
      type: 'value',
      axisLine: { lineStyle: { color: '#444' } },
      axisLabel: { color: '#888', fontSize: 10 },
      splitLine: { lineStyle: { color: '#333' } }
    },
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(0,0,0,0.8)',
      borderColor: '#555',
      textStyle: { color: '#fff' },
      formatter: (params) => {
        const p = params[0];
        return `${new Date(p.value[0]).toLocaleTimeString()}<br/>${label}: ${p.value[1].toFixed(2)} ${unit}`;
      }
    },
    series: [{
      name: label,
      type: 'line',
      smooth: true,
      symbol: 'none',
      sampling: 'lttb',
      itemStyle: { color },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: color + '40' },
            { offset: 1, color: color + '00' }
          ]
        }
      },
      data: data.map(d => [d.time, d.value])
    }]
  };

  return <ReactECharts option={option} style={{ height: '100%', minHeight: '150px' }} />;
};

export default RealtimeTrend;
