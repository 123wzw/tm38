import asyncio
import random
import time
from typing import Dict, Any, List, Optional
from collections import deque
from asyncua import Client, Node, ua
from asyncua.common.subscription import SubHandler
from .config import settings
from .node_mapping import get_all_nodes, get_node_by_tag, get_node_by_node_id, OPCNode


class DataChangeHandler(SubHandler):
    def __init__(self, opc_client):
        self.opc_client = opc_client
        self.last_values = {}

    def datachange_notification(self, node, val, data):
        try:
            node_id = node.nodeid.to_string()
            node_mapping = get_node_by_node_id(node_id)
            if node_mapping:
                tag = node_mapping.tag_name
                if self.last_values.get(tag) != val:
                    self.last_values[tag] = val
                    self.opc_client._update_value(tag, val)
        except Exception as e:
            print(f"Data change notification error: {e}")


class OPCUAClient:
    def __init__(self):
        self.client: Optional[Client] = None
        self.connected = False
        self.simulation_data: Dict[str, Any] = {}
        self.data_callbacks = []
        self._cached_nodes: Dict[str, Node] = {}
        self._node_id_to_tag: Dict[str, str] = {}
        self._current_values: Dict[str, Any] = {}
        self._subscription = None
        self._sub_handler = None
        self._last_broadcast = 0
        self._broadcast_interval = 1.0
        self._lock = asyncio.Lock()
        self._read_batch_size = 100
        self._value_history: Dict[str, deque] = {}
        self._history_max_len = 300

    async def connect(self):
        if settings.simulation_mode:
            self._init_simulation_data()
            self.connected = True
            asyncio.create_task(self._simulation_update_loop())
            asyncio.create_task(self._broadcast_loop())
            print("OPC Gateway running in SIMULATION mode")
            return

        try:
            async with self._lock:
                if self.client and self.connected:
                    print("OPC UA Client already connected, reusing existing session")
                    return

                self.client = Client(url=settings.opc_server_url, timeout=30)
                self.client.set_user(settings.opc_username)
                self.client.set_password(settings.opc_password)
                await self.client.connect()
                
                await self._init_node_cache()
                await self._setup_subscription()
                
                self.connected = True
                asyncio.create_task(self._periodic_read_loop())
                asyncio.create_task(self._broadcast_loop())
                asyncio.create_task(self._connection_keepalive())
                
                print(f"Connected to OPC UA Server: {settings.opc_server_url}")
                print(f"Cached {len(self._cached_nodes)} OPC UA nodes for reuse")
        except Exception as e:
            print(f"Failed to connect to OPC UA Server: {e}")
            print("Falling back to SIMULATION mode")
            settings.simulation_mode = True
            self._init_simulation_data()
            self.connected = True
            asyncio.create_task(self._simulation_update_loop())
            asyncio.create_task(self._broadcast_loop())

    async def _init_node_cache(self):
        self._cached_nodes.clear()
        self._node_id_to_tag.clear()
        
        for node_info in get_all_nodes():
            try:
                node = self.client.get_node(node_info.node_id)
                self._cached_nodes[node_info.tag_name] = node
                self._node_id_to_tag[node_info.node_id] = node_info.tag_name
                self._value_history[node_info.tag_name] = deque(maxlen=self._history_max_len)
            except Exception as e:
                print(f"Failed to cache node {node_info.tag_name}: {e}")

    async def _setup_subscription(self):
        try:
            self._sub_handler = DataChangeHandler(self)
            self._subscription = await self.client.create_subscription(
                500,
                self._sub_handler
            )
            
            nodes_to_subscribe = []
            for node_info in get_all_nodes():
                if not node_info.read_only:
                    continue
                if node_info.tag_name in self._cached_nodes:
                    nodes_to_subscribe.append(self._cached_nodes[node_info.tag_name])
            
            if nodes_to_subscribe:
                await self._subscription.subscribe_data_change(nodes_to_subscribe)
                print(f"Subscribed to {len(nodes_to_subscribe)} nodes for data changes")
        except Exception as e:
            print(f"Failed to setup subscription, falling back to polling: {e}")
            self._subscription = None

    async def _connection_keepalive(self):
        while True:
            try:
                if self.connected and self.client and not settings.simulation_mode:
                    await self.client.check_connection()
            except Exception as e:
                print(f"Connection lost, attempting reconnect: {e}")
                self.connected = False
                asyncio.create_task(self._reconnect())
                break
            await asyncio.sleep(10)

    async def _reconnect(self):
        max_retries = 5
        retry_delay = 5
        
        for attempt in range(max_retries):
            try:
                print(f"Reconnect attempt {attempt + 1}/{max_retries}")
                await self.connect()
                if self.connected:
                    print("Reconnected successfully")
                    return
            except Exception as e:
                print(f"Reconnect attempt {attempt + 1} failed: {e}")
            await asyncio.sleep(retry_delay)
        
        print("Max reconnection attempts reached, falling back to simulation")
        settings.simulation_mode = True
        self._init_simulation_data()
        self.connected = True

    async def disconnect(self):
        async with self._lock:
            if self._subscription:
                try:
                    await self._subscription.delete()
                except:
                    pass
                self._subscription = None
            
            if self.client and not settings.simulation_mode:
                try:
                    await self.client.disconnect()
                except:
                    pass
                self.client = None
            
            self._cached_nodes.clear()
            self.connected = False

    def _init_simulation_data(self):
        for node in get_all_nodes():
            if node.tag_name not in self.simulation_data:
                if node.data_type == "float":
                    self.simulation_data[node.tag_name] = self._get_initial_float_value(node.tag_name)
                elif node.data_type == "int":
                    self.simulation_data[node.tag_name] = random.randint(0, 100)
                elif node.data_type == "bool":
                    self.simulation_data[node.tag_name] = True
            
            if node.tag_name not in self._value_history:
                self._value_history[node.tag_name] = deque(maxlen=self._history_max_len)
            
            val = self.simulation_data.get(node.tag_name)
            if val is not None:
                self._current_values[node.tag_name] = val
                self._value_history[node.tag_name].append((time.time() * 1000, val))

    def _get_initial_float_value(self, tag: str) -> float:
        initial_values = {
            "reactor1.temperature": 120.0,
            "reactor1.pressure": 1.5,
            "reactor1.level": 75.0,
            "reactor1.stirrer_speed": 300,
            "valve.inlet": 80.0,
            "valve.outlet": 60.0,
            "pump.flow_rate": 12.5,
            "pump.power": 45.0,
            "heat_exchanger.inlet_temp": 90.0,
            "heat_exchanger.outlet_temp": 45.0,
        }
        return initial_values.get(tag, random.uniform(0, 100))

    def _update_value(self, tag: str, value: Any):
        self._current_values[tag] = value
        timestamp = time.time() * 1000
        if tag in self._value_history:
            self._value_history[tag].append((timestamp, value))
        else:
            self._value_history[tag] = deque([(timestamp, value)], maxlen=self._history_max_len)

    async def _simulation_update_loop(self):
        while True:
            try:
                line_running = self.simulation_data.get("line.running", True)
                emergency_stop = self.simulation_data.get("line.emergency_stop", False)

                for tag in self.simulation_data:
                    if tag in ["line.running", "line.emergency_stop", "reactor1.status"]:
                        continue

                    current = self.simulation_data[tag]
                    if isinstance(current, float) and line_running and not emergency_stop:
                        change = random.uniform(-2, 2)
                        new_val = current + change

                        if tag == "reactor1.temperature":
                            new_val = max(80, min(180, new_val))
                        elif tag == "reactor1.pressure":
                            new_val = max(0.5, min(3.0, new_val))
                        elif tag == "reactor1.level":
                            new_val = max(20, min(95, new_val))
                        elif "temp" in tag:
                            new_val = max(20, min(200, new_val))
                        elif tag.endswith("_speed"):
                            new_val = max(100, min(500, new_val))
                        elif "valve" in tag:
                            new_val = max(0, min(100, new_val))

                        new_val = round(new_val, 2)
                        self.simulation_data[tag] = new_val
                        self._update_value(tag, new_val)

                if line_running and not emergency_stop:
                    self.simulation_data["reactor1.status"] = 1
                    self._update_value("reactor1.status", 1)
                elif emergency_stop:
                    self.simulation_data["reactor1.status"] = 3
                    self._update_value("reactor1.status", 3)
                else:
                    self.simulation_data["reactor1.status"] = 0
                    self._update_value("reactor1.status", 0)

            except Exception as e:
                print(f"Simulation update error: {e}")

            await asyncio.sleep(1.0)

    async def _periodic_read_loop(self):
        if settings.simulation_mode:
            return
            
        while self.connected:
            try:
                await self._batch_read_all_nodes()
            except Exception as e:
                print(f"Periodic read error: {e}")
            await asyncio.sleep(1.0)

    async def _batch_read_all_nodes(self):
        if not self._cached_nodes:
            return

        tags = list(self._cached_nodes.keys())
        timestamp = time.time() * 1000

        for i in range(0, len(tags), self._read_batch_size):
            batch_tags = tags[i:i + self._read_batch_size]
            nodes_to_read = [self._cached_nodes[tag] for tag in batch_tags if tag in self._cached_nodes]
            
            if not nodes_to_read:
                continue

            try:
                values = await self.client.read_values(nodes_to_read)
                
                for tag, value in zip(batch_tags, values):
                    if isinstance(value, ua.StatusCode):
                        continue
                    
                    old_val = self._current_values.get(tag)
                    if old_val != value:
                        self._current_values[tag] = value
                        if tag in self._value_history:
                            self._value_history[tag].append((timestamp, value))
                        else:
                            self._value_history[tag] = deque([(timestamp, value)], maxlen=self._history_max_len)
                            
            except Exception as e:
                print(f"Batch read error: {e}")

    async def _broadcast_loop(self):
        while True:
            try:
                now = time.time()
                if now - self._last_broadcast >= self._broadcast_interval:
                    data = self._get_all_current_values()
                    await self._notify_callbacks(data)
                    self._last_broadcast = now
            except Exception as e:
                print(f"Broadcast loop error: {e}")
            await asyncio.sleep(0.1)

    async def _notify_callbacks(self, data):
        if not self.data_callbacks:
            return
            
        for callback in list(self.data_callbacks):
            try:
                await callback(data)
            except Exception as e:
                print(f"Callback error: {e}")
                self.data_callbacks.remove(callback)

    def _get_all_current_values(self) -> List[Dict[str, Any]]:
        result = []
        timestamp = time.time() * 1000

        for node in get_all_nodes():
            value = self._current_values.get(node.tag_name)
            if value is not None:
                result.append({
                    "tag": node.tag_name,
                    "value": value,
                    "unit": node.unit,
                    "timestamp": timestamp,
                    "device_id": node.device_id,
                    "description": node.description,
                    "data_type": node.data_type
                })

        return result

    def get_value_history(self, tag: str, window_ms: int = None) -> List[tuple]:
        history = self._value_history.get(tag, deque())
        if window_ms is None:
            return list(history)
        
        now = time.time() * 1000
        threshold = now - window_ms
        return [(ts, val) for ts, val in history if ts >= threshold]

    async def read_value(self, tag: str) -> Optional[Dict[str, Any]]:
        if not self.connected:
            return None

        node = get_node_by_tag(tag)
        if not node:
            return None

        if settings.simulation_mode:
            value = self._current_values.get(tag)
            return {
                "tag": tag,
                "value": value,
                "unit": node.unit,
                "timestamp": time.time() * 1000,
                "device_id": node.device_id,
                "description": node.description,
                "data_type": node.data_type
            }

        if tag in self._current_values:
            value = self._current_values[tag]
            return {
                "tag": tag,
                "value": value,
                "unit": node.unit,
                "timestamp": time.time() * 1000,
                "device_id": node.device_id,
                "description": node.description,
                "data_type": node.data_type
            }

        try:
            if tag in self._cached_nodes:
                opc_node = self._cached_nodes[tag]
            else:
                opc_node = self.client.get_node(node.node_id)
                self._cached_nodes[tag] = opc_node
                
            value = await opc_node.read_value()
            self._update_value(tag, value)
            return {
                "tag": tag,
                "value": value,
                "unit": node.unit,
                "timestamp": time.time() * 1000,
                "device_id": node.device_id,
                "description": node.description,
                "data_type": node.data_type
            }
        except Exception as e:
            print(f"Error reading {tag}: {e}")
            return None

    async def read_all_values(self) -> List[Dict[str, Any]]:
        return self._get_all_current_values()

    async def write_value(self, tag: str, value: Any) -> bool:
        if not self.connected:
            return False

        node = get_node_by_tag(tag)
        if not node or node.read_only:
            return False

        if settings.simulation_mode:
            if tag in self.simulation_data:
                self.simulation_data[tag] = value
                self._update_value(tag, value)
                return True
            return False

        try:
            if tag in self._cached_nodes:
                opc_node = self._cached_nodes[tag]
            else:
                opc_node = self.client.get_node(node.node_id)
                self._cached_nodes[tag] = opc_node
                
            variant = None
            if node.data_type == "float":
                variant = ua.Variant(float(value), ua.VariantType.Float)
            elif node.data_type == "int":
                variant = ua.Variant(int(value), ua.VariantType.Int32)
            elif node.data_type == "bool":
                variant = ua.Variant(bool(value), ua.VariantType.Boolean)
            else:
                variant = ua.Variant(value)

            await opc_node.write_value(variant)
            self._update_value(tag, value)
            return True
        except Exception as e:
            print(f"Error writing {tag}: {e}")
            return False

    def register_callback(self, callback):
        if callback not in self.data_callbacks:
            self.data_callbacks.append(callback)

    def unregister_callback(self, callback):
        if callback in self.data_callbacks:
            self.data_callbacks.remove(callback)

    def get_connection_stats(self) -> Dict[str, Any]:
        return {
            "connected": self.connected,
            "simulation_mode": settings.simulation_mode,
            "cached_nodes": len(self._cached_nodes),
            "active_callbacks": len(self.data_callbacks),
            "has_subscription": self._subscription is not None,
            "history_size": {tag: len(h) for tag, h in self._value_history.items()}
        }


opc_client = OPCUAClient()
