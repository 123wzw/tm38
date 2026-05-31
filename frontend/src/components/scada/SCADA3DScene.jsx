import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Environment, Grid, Html } from '@react-three/drei';
import * as THREE from 'three';
import { useSelector, useDispatch } from 'react-redux';
import { getValueStatus } from '../../utils/formatValue';
import { mpc, gateway } from '../../services/api';
import { notification, Slider, Button, Space, Popconfirm, message } from 'antd';

const COLORS = {
  normal: '#4CAF50',
  warning: '#FF9800',
  error: '#F44336',
  critical: '#9C27B0',
  idle: '#607D8B',
  emergency: '#FF0000',
  metal: '#78909C',
  darkMetal: '#455A64',
  selected: '#00BCD4',
};

const Reactor = ({ position, temperature, pressure, status }) => {
  const groupRef = useRef();
  const agitatorRef = useRef();
  const bodyRef = useRef();

  const tempStatus = getValueStatus('reactor1.temperature', temperature);
  const pressureStatus = getValueStatus('reactor1.pressure', pressure);
  const overallStatus = tempStatus === 'critical' || pressureStatus === 'critical' ? 'critical' :
                      tempStatus === 'error' || pressureStatus === 'error' ? 'error' :
                      tempStatus === 'warning' || pressureStatus === 'warning' ? 'warning' :
                      status === 3 ? 'emergency' :
                      status === 1 ? 'normal' : 'idle';

  const color = COLORS[overallStatus] || COLORS.normal;

  useFrame(() => {
    if (agitatorRef.current && status === 1) {
      agitatorRef.current.rotation.y += 0.05;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      <mesh ref={bodyRef} position={[0, 2.5, 0]} castShadow>
        <cylinderGeometry args={[2, 2.2, 5, 32]} />
        <meshStandardMaterial
          color={color}
          metalness={0.7}
          roughness={0.3}
          emissive={overallStatus !== 'normal' && overallStatus !== 'idle' ? color : '#000000'}
          emissiveIntensity={overallStatus !== 'normal' && overallStatus !== 'idle' ? 0.3 : 0}
        />
      </mesh>
      <mesh position={[0, 5.25, 0]}>
        <cylinderGeometry args={[0.5, 2, 0.5, 32]} />
        <meshStandardMaterial color={COLORS.metal} metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh ref={agitatorRef} position={[0, 2.5, 0]}>
        <cylinderGeometry args={[0.1, 0.1, 4, 16]} />
        <meshStandardMaterial color={COLORS.darkMetal} metalness={0.8} />
      </mesh>
      {status === 1 && (
        <group>
          <mesh position={[0.5, 2.5, 0]} rotation={[0, 0, Math.PI / 2]}>
            <boxGeometry args={[1, 0.1, 0.1]} />
            <meshStandardMaterial color={COLORS.darkMetal} />
          </mesh>
          <mesh position={[-0.5, 2.5, 0]} rotation={[0, 0, Math.PI / 2]}>
            <boxGeometry args={[1, 0.1, 0.1]} />
            <meshStandardMaterial color={COLORS.darkMetal} />
          </mesh>
        </group>
      )}
    </group>
  );
};

const Pipe = ({ start, end, radius = 0.3, status = 'normal' }) => {
  const startVec = new THREE.Vector3(...start);
  const endVec = new THREE.Vector3(...end);
  const direction = endVec.clone().sub(startVec).normalize();
  const length = startVec.distanceTo(endVec);
  const orientation = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direction
  );
  const position = startVec.clone().add(endVec).multiplyScalar(0.5);

  const color = status === 'running' ? COLORS.normal : COLORS.metal;

  return (
    <mesh position={position} quaternion={orientation}>
      <cylinderGeometry args={[radius, radius, length, 16]} />
      <meshStandardMaterial
        color={color}
        metalness={0.6}
        roughness={0.4}
        emissive={status === 'running' ? COLORS.normal : '#000000'}
        emissiveIntensity={status === 'running' ? 0.1 : 0}
      />
    </mesh>
  );
};

const InteractiveValve = ({ position, open = 80, tag, label, deviceId, userRole = 'admin', userName = 'admin' }) => {
  const groupRef = useRef();
  const handleRef = useRef();
  const [hovered, setHovered] = useState(false);
  const [selected, setSelected] = useState(false);
  const [localValue, setLocalValue] = useState(open);
  const [controlling, setControlling] = useState(false);

  useEffect(() => {
    setLocalValue(open);
  }, [open]);

  useFrame(() => {
    if (handleRef.current) {
      const targetAngle = (localValue / 100) * Math.PI * 2;
      handleRef.current.rotation.z += (targetAngle - handleRef.current.rotation.z) * 0.1;
    }
  });

  const handleClick = useCallback((e) => {
    e.stopPropagation();
    setSelected(!selected);
  }, [selected]);

  const handlePointerOver = useCallback((e) => {
    e.stopPropagation();
    setHovered(true);
    document.body.style.cursor = 'pointer';
  }, []);

  const handlePointerOut = useCallback((e) => {
    e.stopPropagation();
    setHovered(false);
    document.body.style.cursor = 'auto';
  }, []);

  const applyValveChange = async (newValue) => {
    setControlling(true);
    try {
      const res = await mpc.writeControl({
        tag,
        value: newValue,
        user: userName,
        role: userRole,
        source: '3d_scene',
        reason: `${label}开度调节: ${open}% → ${newValue}%`,
      });

      if (res.data?.requires_approval) {
        notification.warning({
          message: '操作需要审批',
          description: `设定${label}开度 ${newValue}% 需要管理员审批。操作ID: ${res.data.operation_id}`,
          duration: 8,
        });
      } else {
        await gateway.writeValue(tag, newValue);
        notification.success({
          message: `${label}已调整`,
          description: `开度: ${open}% → ${newValue}%`,
        });
      }
      setLocalValue(newValue);
    } catch (e) {
      notification.error({ message: '控制失败', description: e.message });
    } finally {
      setControlling(false);
    }
  };

  const status = localValue > 90 ? 'error' : localValue > 70 ? 'normal' : 'warning';
  const color = hovered || selected ? COLORS.selected : COLORS[status];

  return (
    <group
      ref={groupRef}
      position={position}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      <mesh>
        <sphereGeometry args={[0.5, 16, 16]} />
        <meshStandardMaterial
          color={color}
          metalness={0.7}
          roughness={0.3}
          emissive={hovered || selected ? COLORS.selected : (status !== 'normal' ? COLORS[status] : '#000000')}
          emissiveIntensity={hovered || selected ? 0.5 : (status !== 'normal' ? 0.2 : 0)}
        />
      </mesh>

      <group ref={handleRef}>
        <mesh position={[0.6, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.06, 0.06, 1.2, 8]} />
          <meshStandardMaterial color={hovered ? '#FFD700' : COLORS.darkMetal} metalness={0.8} />
        </mesh>
        <mesh position={[-0.6, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.06, 0.06, 1.2, 8]} />
          <meshStandardMaterial color={hovered ? '#FFD700' : COLORS.darkMetal} metalness={0.8} />
        </mesh>
        <mesh position={[0, 0, 0.7]} rotation={[0, 0, 0]}>
          <boxGeometry args={[0.15, 0.15, 0.5]} />
          <meshStandardMaterial color={hovered ? '#FFD700' : '#B0BEC5'} metalness={0.9} />
        </mesh>
      </group>

      {hovered && !selected && (
        <Html center position={[0, 1.2, 0]} distanceFactor={8}>
          <div style={{
            background: 'rgba(0,0,0,0.85)',
            color: '#fff',
            padding: '4px 10px',
            borderRadius: 4,
            fontSize: 12,
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
          }}>
            {label}: {localValue.toFixed(1)}% | 点击控制
          </div>
        </Html>
      )}

      {selected && (
        <Html center position={[0, 2, 0]} distanceFactor={8}>
          <div style={{
            background: 'rgba(0,20,40,0.95)',
            border: '1px solid #00BCD4',
            borderRadius: 8,
            padding: 12,
            width: 220,
            pointerEvents: 'auto',
          }}>
            <div style={{ color: '#00BCD4', fontWeight: 'bold', marginBottom: 8, fontSize: 13 }}>
              🔧 {label} 控制
            </div>
            <div style={{ color: '#ccc', marginBottom: 4, fontSize: 12 }}>
              当前开度: <span style={{ color: '#fff', fontWeight: 'bold' }}>{localValue.toFixed(1)}%</span>
            </div>
            <Slider
              min={0}
              max={100}
              step={1}
              value={localValue}
              onChange={(v) => setLocalValue(v)}
              marks={{ 0: '0%', 50: '50%', 100: '100%' }}
              tooltip={{ formatter: v => `${v}%` }}
              styles={{
                track: { background: '#00BCD4' },
                handle: { borderColor: '#00BCD4' },
              }}
            />
            <Space style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}>
              <Popconfirm
                title={`确认设定${label}开度为 ${localValue.toFixed(1)}%？`}
                onConfirm={() => applyValveChange(localValue)}
                okText="确认"
                cancelText="取消"
              >
                <Button type="primary" size="small" loading={controlling}>
                  应用
                </Button>
              </Popconfirm>
              <Button size="small" onClick={() => { setSelected(false); setLocalValue(open); }}>
                取消
              </Button>
            </Space>
          </div>
        </Html>
      )}
    </group>
  );
};

const Pump = ({ position, power = 45, flowRate = 12.5 }) => {
  const groupRef = useRef();
  const status = power > 80 ? 'warning' : 'normal';
  const color = COLORS[status];

  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 2) * 0.1;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      <mesh position={[0, 0.75, 0]}>
        <cylinderGeometry args={[0.8, 1, 1.5, 32]} />
        <meshStandardMaterial
          color={color}
          metalness={0.6}
          roughness={0.4}
          emissive={status === 'warning' ? color : '#000000'}
          emissiveIntensity={status === 'warning' ? 0.2 : 0}
        />
      </mesh>
      <mesh position={[0, 1.9, 0]}>
        <boxGeometry args={[1.2, 0.8, 1.2]} />
        <meshStandardMaterial color={COLORS.darkMetal} metalness={0.7} />
      </mesh>
    </group>
  );
};

const HeatExchanger = ({ position, inletTemp = 90, outletTemp = 45 }) => {
  const status = outletTemp > 60 ? 'warning' : 'normal';
  const color = COLORS[status];

  return (
    <group position={position}>
      <mesh position={[0, 1.5, 0]}>
        <boxGeometry args={[3, 3, 2]} />
        <meshStandardMaterial
          color={color}
          metalness={0.5}
          roughness={0.4}
          emissive={status === 'warning' ? color : '#000000'}
          emissiveIntensity={status === 'warning' ? 0.2 : 0}
        />
      </mesh>
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh
          key={i}
          position={[0, 1.5, -0.8 + i * 0.2]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.1, 0.1, 2.8, 12]} />
          <meshStandardMaterial color={COLORS.metal} metalness={0.8} />
        </mesh>
      ))}
    </group>
  );
};

const Sensor = ({ position, value, tag, type }) => {
  const status = getValueStatus(tag, value);
  const color = COLORS[status];

  return (
    <mesh position={position}>
      <sphereGeometry args={[0.2, 16, 16]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={0.5}
      />
    </mesh>
  );
};

const SceneContent = () => {
  const { deviceData, lineStatus, user } = useSelector(state => state.scada);

  const temperature = deviceData['reactor1.temperature']?.value || 120;
  const pressure = deviceData['reactor1.pressure']?.value || 1.5;
  const valveInlet = deviceData['valve.inlet']?.value || 80;
  const valveOutlet = deviceData['valve.outlet']?.value || 60;
  const pumpPower = deviceData['pump.power']?.value || 45;
  const pumpFlow = deviceData['pump.flow_rate']?.value || 12.5;
  const heInletTemp = deviceData['heat_exchanger.inlet_temp']?.value || 90;
  const heOutletTemp = deviceData['heat_exchanger.outlet_temp']?.value || 45;
  const reactorStatus = deviceData['reactor1.status']?.value || 1;

  const pipeStatus = lineStatus.running && !lineStatus.emergency_stop ? 'running' : 'stopped';

  return (
    <>
      <ambientLight intensity={0.4} />
      <directionalLight position={[10, 20, 10]} intensity={0.8} castShadow />
      <pointLight position={[-10, 10, 0]} intensity={0.5} color="#4fc3f7" />

      <Grid
        args={[40, 40]}
        cellSize={1}
        cellThickness={0.5}
        cellColor="#444466"
        sectionSize={5}
        sectionThickness={1}
        sectionColor="#666688"
        fadeDistance={50}
        fadeStrength={1}
        followCamera={false}
        infiniteGrid
      />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[40, 30]} />
        <meshStandardMaterial color="#2d2d44" roughness={0.8} metalness={0.2} />
      </mesh>

      <Reactor
        position={[-5, 0, 0]}
        temperature={temperature}
        pressure={pressure}
        status={lineStatus.emergency_stop ? 3 : reactorStatus}
      />

      <Pipe start={[-3, 3, 0]} end={[5, 3, 0]} status={pipeStatus} />
      <Pipe start={[5, 3, 0]} end={[8, 2, 0]} radius={0.25} status={pipeStatus} />
      <Pipe start={[9.5, 2, 0]} end={[10.5, 2, 0]} radius={0.25} status={pipeStatus} />

      <InteractiveValve
        position={[-3, 3, 0]}
        open={valveInlet}
        tag="valve.inlet"
        label="进料阀门"
        deviceId="valve-001"
        userRole={user.role || 'admin'}
        userName={user.name || 'admin'}
      />
      <InteractiveValve
        position={[5, 3, 0]}
        open={valveOutlet}
        tag="valve.outlet"
        label="出料阀门"
        deviceId="valve-002"
        userRole={user.role || 'admin'}
        userName={user.name || 'admin'}
      />

      <Pump position={[8, 0, 0]} power={pumpPower} flowRate={pumpFlow} />

      <HeatExchanger
        position={[12, 0, 0]}
        inletTemp={heInletTemp}
        outletTemp={heOutletTemp}
      />

      <Sensor
        position={[-5, 5, 1.5]}
        value={temperature}
        tag="reactor1.temperature"
        type="temperature"
      />
      <Sensor
        position={[-5, 4, 1.5]}
        value={pressure}
        tag="reactor1.pressure"
        type="pressure"
      />
    </>
  );
};

const SCADA3DScene = ({ height = '100%' }) => {
  return (
    <div className="scada-canvas" style={{ height }}>
      <Canvas
        camera={{ position: [15, 12, 20], fov: 60 }}
        shadows
      >
        <color attach="background" args={['#0f0f1a']} />
        <fog attach="fog" args={['#0f0f1a', 20, 60]} />
        <SceneContent />
        <OrbitControls
          enableDamping
          dampingFactor={0.05}
          minDistance={5}
          maxDistance={50}
          maxPolarAngle={Math.PI / 2 - 0.1}
        />
      </Canvas>
    </div>
  );
};

export default SCADA3DScene;
