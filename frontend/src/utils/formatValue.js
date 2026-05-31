export const getValueStatus = (tag, value) => {
  if (value === null || value === undefined) return 'normal';

  if (tag === 'reactor1.temperature') {
    if (value > 160) return 'critical';
    if (value > 150) return 'error';
    if (value > 140) return 'warning';
  } else if (tag === 'reactor1.pressure') {
    if (value > 2.5) return 'critical';
    if (value > 2) return 'error';
    if (value > 1.8) return 'warning';
  } else if (tag === 'reactor1.level') {
    if (value > 90 || value < 20) return 'warning';
  } else if (tag === 'heat_exchanger.outlet_temp') {
    if (value > 60) return 'warning';
  } else if (tag === 'pump.power') {
    if (value > 80) return 'warning';
  }

  return 'normal';
};

export const getValueClass = (status) => {
  const classes = {
    normal: 'value-display',
    warning: 'value-display value-warning',
    error: 'value-display value-error',
    critical: 'value-display value-critical',
  };
  return classes[status] || 'value-display';
};

export const formatValue = (value, decimals = 2) => {
  if (value === null || value === undefined) return '-';
  if (typeof value === 'boolean') return value ? '开启' : '关闭';
  if (typeof value === 'number') return value.toFixed(decimals);
  return String(value);
};

export const getStatusClass = (status) => {
  const classes = {
    running: 'status-indicator status-running',
    stopped: 'status-indicator status-stopped',
    warning: 'status-indicator status-warning',
    error: 'status-indicator status-error',
    emergency: 'status-indicator status-emergency',
  };
  return classes[status] || 'status-indicator status-stopped';
};

export const getSeverityColor = (severity) => {
  const colors = {
    low: '#52c41a',
    medium: '#faad14',
    high: '#ff4d4f',
    critical: '#9c27b0',
  };
  return colors[severity] || '#8c8c8c';
};

export const getStatusText = (lineStatus) => {
  if (lineStatus?.emergency_stop) return 'Emergency Stop';
  if (lineStatus?.running) return 'Running';
  return 'Stopped';
};
