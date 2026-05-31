-- 初始化数据脚本

-- 插入设备数据
INSERT INTO devices (id, name, type, description, location, specs) VALUES
('reactor-001', '反应釜 R-001', 'reactor', '1号化学反应釜，最大容积5000L，不锈钢材质', '车间A-01', '{"volume": "5000L", "material": "316L不锈钢", "design_temp": "300°C", "design_pressure": "4.0MPa", "stirrer_power": "15kW"}'::jsonb),
('valve-001', '进料阀门 V-001', 'valve', '反应釜进料电动调节阀，DN100', '车间A-01', '{"type": "电动调节阀", "size": "DN100", "material": "316L", "pressure_rating": "PN40"}'::jsonb),
('valve-002', '出料阀门 V-002', 'valve', '反应釜出料电动调节阀，DN80', '车间A-01', '{"type": "电动调节阀", "size": "DN80", "material": "316L", "pressure_rating": "PN40"}'::jsonb),
('pump-001', '输送泵 P-001', 'pump', '离心泵，流量30m³/h，扬程50m', '车间A-02', '{"type": "离心泵", "rated_flow": "30m³/h", "rated_head": "50m", "rated_power": "11kW"}'::jsonb),
('he-001', '换热器 E-001', 'heat_exchanger', '列管式换热器，换热面积80m²', '车间A-02', '{"type": "列管式", "area": "80m²", "material": "316L", "design_pressure": "2.5MPa"}'::jsonb),
('line-001', '产线 L-001', 'production_line', '化工产线总控', '车间A', '{"line_no": "L-001", "design_capacity": "100t/d", "commission_date": "2024-01-01", "status": "online"}'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- 插入标签点数据
INSERT INTO tags (tag_name, device_id, description, data_type, unit, opc_node_id, read_only) VALUES
('reactor1.temperature', 'reactor-001', '反应釜温度', 'float', '°C', 'ns=2;s=Reactor1.Temperature', TRUE),
('reactor1.pressure', 'reactor-001', '反应釜压力', 'float', 'MPa', 'ns=2;s=Reactor1.Pressure', TRUE),
('reactor1.level', 'reactor-001', '反应釜液位', 'float', '%', 'ns=2;s=Reactor1.Level', TRUE),
('reactor1.stirrer_speed', 'reactor-001', '搅拌转速', 'int', 'RPM', 'ns=2;s=Reactor1.StirrerSpeed', TRUE),
('reactor1.status', 'reactor-001', '设备状态', 'int', '', 'ns=2;s=Reactor1.Status', TRUE),
('valve.inlet', 'valve-001', '进料阀门开度', 'float', '%', 'ns=2;s=Valve.Inlet', FALSE),
('valve.outlet', 'valve-002', '出料阀门开度', 'float', '%', 'ns=2;s=Valve.Outlet', FALSE),
('pump.flow_rate', 'pump-001', '泵流量', 'float', 'm³/h', 'ns=2;s=Pump.FlowRate', TRUE),
('pump.power', 'pump-001', '泵功率', 'float', 'kW', 'ns=2;s=Pump.Power', TRUE),
('heat_exchanger.inlet_temp', 'he-001', '换热器入口温度', 'float', '°C', 'ns=2;s=HeatExchanger.InletTemp', TRUE),
('heat_exchanger.outlet_temp', 'he-001', '换热器出口温度', 'float', '°C', 'ns=2;s=HeatExchanger.OutletTemp', TRUE),
('line.running', 'line-001', '产线运行状态', 'bool', '', 'ns=2;s=Line.Running', TRUE),
('line.emergency_stop', 'line-001', '产线急停状态', 'bool', '', 'ns=2;s=Line.EmergencyStop', TRUE)
ON CONFLICT (tag_name) DO NOTHING;

-- 插入告警规则数据
INSERT INTO alarm_rules (name, description, severity, enabled, tag, operator, threshold, tag2, operator2, threshold2, logic_op, message_template, duration_ms, trend_type, trend_window_ms, trend_min_points, debounce_ms, flap_count, flap_window_ms) VALUES
('反应釜高温告警', '当反应釜温度超过150°C时触发', 'high', TRUE, 'reactor1.temperature', '>', 150, NULL, NULL, NULL, NULL, '反应釜温度过高，当前值: {value}°C', 0, '', 0, 3, 0, 0, 0),
('反应釜高压告警', '当反应釜压力超过2MPa时触发', 'high', TRUE, 'reactor1.pressure', '>', 2, NULL, NULL, NULL, NULL, '反应釜压力过高，当前值: {value}MPa', 0, '', 0, 3, 0, 0, 0),
('反应釜高温高压联动告警', '当温度>150°C且压力>2MPa时触发严重告警', 'critical', TRUE, 'reactor1.temperature', '>', 150, 'reactor1.pressure', '>', 2, 'AND', '反应釜温度{value}°C且压力{value2}MPa，严重超标！', 3000, '', 0, 3, 0, 5, 60000),
('液位过高告警', '当反应釜液位超过90%时触发', 'medium', TRUE, 'reactor1.level', '>', 90, NULL, NULL, NULL, NULL, '反应釜液位过高，当前值: {value}%', 5000, '', 0, 3, 10000, 0, 0),
('液位过低告警', '当反应釜液位低于10%时触发', 'medium', TRUE, 'reactor1.level', '<', 10, NULL, NULL, NULL, NULL, '反应釜液位过低，当前值: {value}%', 5000, '', 0, 3, 10000, 0, 0),
('泵功率异常告警', '当泵功率超过10kW时触发', 'warning', TRUE, 'pump.power', '>', 10, NULL, NULL, NULL, NULL, '泵功率过高，当前值: {value}kW', 0, '', 0, 3, 0, 0, 0),
('换热器出口温度过高', '当换热器出口温度超过120°C时触发', 'warning', TRUE, 'heat_exchanger.outlet_temp', '>', 120, NULL, NULL, NULL, NULL, '换热器出口温度过高，当前值: {value}°C', 0, '', 0, 3, 0, 0, 0),
('温度持续上升告警', '当反应釜温度在过去5分钟内持续上升时触发', 'high', TRUE, 'reactor1.temperature', '>', 80, NULL, NULL, NULL, NULL, '反应釜温度在过去5分钟内持续上升，当前值: {value}°C', 0, 'rising', 300000, 10, 30000, 3, 300000)
ON CONFLICT DO NOTHING;

-- 插入默认用户 (密码: admin123, 实际使用应该bcrypt哈希)
INSERT INTO users (username, password_hash, full_name, role) VALUES
('admin', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewYGyJQj5H9JW4Ci', '系统管理员', 'admin'),
('operator', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewYGyJQj5H9JW4Ci', '操作员', 'operator')
ON CONFLICT (username) DO NOTHING;
