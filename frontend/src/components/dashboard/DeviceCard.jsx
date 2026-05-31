import React from 'react';
import { Card, Row, Col, Statistic } from 'antd';
import { useSelector } from 'react-redux';
import { formatValue, getValueStatus, getValueClass } from '../../utils/formatValue';

const DeviceCard = ({ title, tags, icon }) => {
  const { deviceData } = useSelector(state => state.scada);

  return (
    <Card className="card-dark device-card" size="small" title={
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span style={{ fontSize: '18px' }}>{icon}</span>
        <span>{title}</span>
      </div>
    }>
      <Row gutter={[8, 8]}>
        {tags.map(tagInfo => {
          const data = deviceData[tagInfo.tag];
          const value = data?.value;
          const status = getValueStatus(tagInfo.tag, value);
          const valueClass = getValueClass(status);

          return (
            <Col span={12} key={tagInfo.tag}>
              <div style={{ marginBottom: '4px', fontSize: '12px', color: '#8c8c8c' }}>
                {tagInfo.label}
              </div>
              <div className={valueClass}>
                {formatValue(value)}
                <span style={{ fontSize: '12px', marginLeft: '4px', color: '#8c8c8c' }}>
                  {tagInfo.unit}
                </span>
              </div>
            </Col>
          );
        })}
      </Row>
    </Card>
  );
};

export default DeviceCard;
