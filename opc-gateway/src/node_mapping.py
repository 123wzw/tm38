from typing import Dict, Any, List
from pydantic import BaseModel


class OPCNode(BaseModel):
    node_id: str
    tag_name: str
    description: str
    data_type: str
    unit: str = ""
    read_only: bool = False
    device_id: str


NODE_MAPPINGS: Dict[str, OPCNode] = {}


def initialize_node_mappings():
    nodes = [
        OPCNode(
            node_id="ns=2;s=Reactor1.Temperature",
            tag_name="reactor1.temperature",
            description="反应釜1温度",
            data_type="float",
            unit="°C",
            device_id="reactor-001"
        ),
        OPCNode(
            node_id="ns=2;s=Reactor1.Pressure",
            tag_name="reactor1.pressure",
            description="反应釜1压力",
            data_type="float",
            unit="MPa",
            device_id="reactor-001"
        ),
        OPCNode(
            node_id="ns=2;s=Reactor1.Level",
            tag_name="reactor1.level",
            description="反应釜1液位",
            data_type="float",
            unit="%",
            device_id="reactor-001"
        ),
        OPCNode(
            node_id="ns=2;s=Reactor1.StirrerSpeed",
            tag_name="reactor1.stirrer_speed",
            description="反应釜1搅拌转速",
            data_type="int",
            unit="RPM",
            device_id="reactor-001"
        ),
        OPCNode(
            node_id="ns=2;s=Reactor1.Status",
            tag_name="reactor1.status",
            description="反应釜1状态",
            data_type="int",
            device_id="reactor-001"
        ),
        OPCNode(
            node_id="ns=2;s=Valve.Inlet",
            tag_name="valve.inlet",
            description="进料阀门开度",
            data_type="float",
            unit="%",
            device_id="valve-001"
        ),
        OPCNode(
            node_id="ns=2;s=Valve.Outlet",
            tag_name="valve.outlet",
            description="出料阀门开度",
            data_type="float",
            unit="%",
            device_id="valve-002"
        ),
        OPCNode(
            node_id="ns=2;s=Pump.FlowRate",
            tag_name="pump.flow_rate",
            description="泵流量",
            data_type="float",
            unit="m³/h",
            device_id="pump-001"
        ),
        OPCNode(
            node_id="ns=2;s=Pump.Power",
            tag_name="pump.power",
            description="泵功率",
            data_type="float",
            unit="kW",
            device_id="pump-001"
        ),
        OPCNode(
            node_id="ns=2;s=HeatExchanger.InletTemp",
            tag_name="heat_exchanger.inlet_temp",
            description="换热器入口温度",
            data_type="float",
            unit="°C",
            device_id="he-001"
        ),
        OPCNode(
            node_id="ns=2;s=HeatExchanger.OutletTemp",
            tag_name="heat_exchanger.outlet_temp",
            description="换热器出口温度",
            data_type="float",
            unit="°C",
            device_id="he-001"
        ),
        OPCNode(
            node_id="ns=2;s=Line.Running",
            tag_name="line.running",
            description="产线运行状态",
            data_type="bool",
            device_id="line-001"
        ),
        OPCNode(
            node_id="ns=2;s=Line.EmergencyStop",
            tag_name="line.emergency_stop",
            description="产线急停状态",
            data_type="bool",
            device_id="line-001"
        ),
    ]

    for node in nodes:
        NODE_MAPPINGS[node.tag_name] = node
        NODE_MAPPINGS[node.node_id] = node


def get_all_nodes() -> List[OPCNode]:
    return [node for node in NODE_MAPPINGS.values() if node.tag_name]


def get_node_by_tag(tag: str) -> OPCNode:
    return NODE_MAPPINGS.get(tag)


def get_node_by_node_id(node_id: str) -> OPCNode:
    return NODE_MAPPINGS.get(node_id)
