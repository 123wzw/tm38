import React, { useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu, Badge, Avatar, Dropdown, Space } from 'antd';
import {
  DashboardOutlined,
  AlertOutlined,
  LineChartOutlined,
  ControlOutlined,
  AppstoreOutlined,
  UserOutlined,
  SettingOutlined,
  LogoutOutlined,
  WifiOutlined,
  WifiOffOutlined,
  ExperimentOutlined
} from '@ant-design/icons';
import { useSelector, useDispatch } from 'react-redux';
import Dashboard from './pages/Dashboard';
import AlarmPage from './pages/Alarm';
import TrendPage from './pages/Trend';
import ControlPage from './pages/Control';
import DevicePage from './pages/Device';
import MPCPage from './pages/MPC';
import { connectAll } from './services/websocket';
import { gateway } from './services/api';
import { updateLineStatus, updateAlarms } from './store';

const { Header, Sider, Content } = Layout;

const App = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const { wsConnected, alarmCounts, lineStatus, user } = useSelector(state => state.scada);

  useEffect(() => {
    connectAll();

    const loadInitialData = async () => {
      try {
        const [statusRes, alarmsRes] = await Promise.all([
          gateway.getLineStatus(),
          gateway.getValues()
        ]);
        dispatch(updateLineStatus(statusRes.data));
      } catch (e) {
        console.error('Load initial data error:', e);
      }
    };

    loadInitialData();

    return () => {};
  }, [dispatch]);

  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await gateway.getLineStatus();
        dispatch(updateLineStatus(res.data));
      } catch (e) {}
    }, 5000);

    return () => clearInterval(interval);
  }, [dispatch]);

  const menuItems = [
    {
      key: '/',
      icon: <DashboardOutlined />,
      label: '总览仪表盘',
    },
    {
      key: '/alarms',
      icon: <Badge count={alarmCounts.active} size="small"><AlertOutlined /></Badge>,
      label: '告警管理',
    },
    {
      key: '/trend',
      icon: <LineChartOutlined />,
      label: '趋势分析',
    },
    {
      key: '/control',
      icon: <ControlOutlined />,
      label: '产线控制',
    },
    {
      key: '/devices',
      icon: <AppstoreOutlined />,
      label: '设备管理',
    },
    {
      key: '/mpc',
      icon: <ExperimentOutlined />,
      label: 'MPC 预测控制',
    },
  ];

  const userMenuItems = [
    {
      key: '1',
      icon: <UserOutlined />,
      label: '个人中心',
    },
    {
      key: '2',
      icon: <SettingOutlined />,
      label: '系统设置',
    },
    {
      type: 'divider',
    },
    {
      key: '3',
      icon: <LogoutOutlined />,
      label: '退出登录',
    },
  ];

  const handleMenuClick = ({ key }) => {
    navigate(key);
  };

  return (
    <Layout className="app-container">
      <Sider className="sider" width={240} theme="dark">
        <div style={{ padding: '20px', height: '64px', display: 'flex', alignItems: 'center' }}>
          <div className="logo">
            <span style={{ fontSize: '24px' }}>🏭</span>
            <span>SCADA 系统</span>
          </div>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={handleMenuClick}
          style={{ borderRight: 0 }}
        />
      </Sider>
      <Layout>
        <Header className="header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <Space>
              {wsConnected ? (
                <span style={{ color: '#52c41a', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <WifiOutlined /> 实时连接
                </span>
              ) : (
                <span style={{ color: '#ff4d4f', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <WifiOffOutlined /> 断开连接
                </span>
              )}
            </Space>
            <Space style={{ marginLeft: '16px' }}>
              <span className={lineStatus.emergency_stop ? 'status-emergency status-indicator' : lineStatus.running ? 'status-running status-indicator' : 'status-stopped status-indicator'}></span>
              <span style={{ color: '#fff' }}>产线状态: {lineStatus.status_text}</span>
            </Space>
          </div>
          <Space>
            <Badge count={alarmCounts.critical} offset={[0, 2]} size="small" color="#9c27b0">
              <Badge count={alarmCounts.high} offset={[10, 2]} size="small" color="#ff4d4f">
                <AlertOutlined style={{ fontSize: '20px', color: '#fff', cursor: 'pointer' }} onClick={() => navigate('/alarms')} />
              </Badge>
            </Badge>
            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
              <Space style={{ cursor: 'pointer', color: '#fff' }}>
                <Avatar size="small" icon={<UserOutlined />} />
                <span>{user.name}</span>
              </Space>
            </Dropdown>
          </Space>
        </Header>
        <Content className="content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/alarms" element={<AlarmPage />} />
            <Route path="/trend" element={<TrendPage />} />
            <Route path="/control" element={<ControlPage />} />
            <Route path="/devices" element={<DevicePage />} />
            <Route path="/mpc" element={<MPCPage />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
};

export default App;
