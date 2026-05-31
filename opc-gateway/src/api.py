from fastapi import APIRouter, HTTPException, BackgroundTasks
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import List, Optional, Any
from .opc_client import opc_client
from .node_mapping import get_all_nodes, get_node_by_tag, OPCNode

router = APIRouter(prefix="/api/v1", tags=["opc"])


class WriteRequest(BaseModel):
    tag: str
    value: Any


class WriteMultipleRequest(BaseModel):
    writes: List[WriteRequest]


class ControlLineRequest(BaseModel):
    action: str


@router.get("/health")
async def health_check():
    return {
        "status": "ok",
        "connected": opc_client.connected,
        "simulation_mode": opc_client.simulation_data is not None
    }


@router.get("/nodes")
async def get_nodes():
    nodes = get_all_nodes()
    return [node.model_dump() for node in nodes]


@router.get("/nodes/{tag}")
async def get_node(tag: str):
    node = get_node_by_tag(tag)
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")
    return node.model_dump()


@router.get("/values")
async def read_all_values():
    values = await opc_client.read_all_values()
    return values


@router.get("/values/{tag}")
async def read_value(tag: str):
    value = await opc_client.read_value(tag)
    if value is None:
        raise HTTPException(status_code=404, detail="Tag not found or error reading")
    return value


@router.post("/values")
async def write_value(request: WriteRequest):
    success = await opc_client.write_value(request.tag, request.value)
    if not success:
        raise HTTPException(status_code=400, detail="Failed to write value")
    return {"success": True, "tag": request.tag, "value": request.value}


@router.post("/values/batch")
async def write_multiple_values(request: WriteMultipleRequest):
    results = []
    for write in request.writes:
        success = await opc_client.write_value(write.tag, write.value)
        results.append({
            "tag": write.tag,
            "value": write.value,
            "success": success
        })
    return {"results": results}


@router.get("/devices")
async def get_devices():
    devices = {}
    for node in get_all_nodes():
        if node.device_id not in devices:
            devices[node.device_id] = {
                "device_id": node.device_id,
                "tags": []
            }
        devices[node.device_id]["tags"].append(node.model_dump())

    return list(devices.values())


@router.get("/devices/{device_id}")
async def get_device(device_id: str):
    device_nodes = [node.model_dump() for node in get_all_nodes() if node.device_id == device_id]
    if not device_nodes:
        raise HTTPException(status_code=404, detail="Device not found")

    values = await opc_client.read_all_values()
    device_values = [v for v in values if v["device_id"] == device_id]

    return {
        "device_id": device_id,
        "nodes": device_nodes,
        "current_values": device_values
    }


@router.post("/control/line")
async def control_line(request: ControlLineRequest):
    if request.action == "start":
        await opc_client.write_value("line.running", True)
        await opc_client.write_value("line.emergency_stop", False)
        return {"success": True, "message": "Line started"}
    elif request.action == "stop":
        await opc_client.write_value("line.running", False)
        return {"success": True, "message": "Line stopped"}
    elif request.action == "emergency_stop":
        await opc_client.write_value("line.emergency_stop", True)
        await opc_client.write_value("line.running", False)
        return {"success": True, "message": "Emergency stop activated"}
    elif request.action == "reset_emergency":
        await opc_client.write_value("line.emergency_stop", False)
        return {"success": True, "message": "Emergency stop reset"}
    else:
        raise HTTPException(status_code=400, detail="Invalid action")


@router.get("/control/line/status")
async def get_line_status():
    running = await opc_client.read_value("line.running")
    emergency_stop = await opc_client.read_value("line.emergency_stop")
    reactor_status = await opc_client.read_value("reactor1.status")

    status_text = "Unknown"
    if emergency_stop and emergency_stop.get("value"):
        status_text = "Emergency Stop"
    elif running and running.get("value"):
        status_text = "Running"
    else:
        status_text = "Stopped"

    return {
        "running": running.get("value") if running else False,
        "emergency_stop": emergency_stop.get("value") if emergency_stop else False,
        "reactor_status": reactor_status.get("value") if reactor_status else 0,
        "status_text": status_text
    }


@router.get("/stats/connection")
async def get_connection_stats():
    return opc_client.get_connection_stats()


@router.get("/history/{tag}")
async def get_tag_history(tag: str, window_ms: Optional[int] = None):
    history = opc_client.get_value_history(tag, window_ms)
    return {
        "tag": tag,
        "count": len(history),
        "data": history
    }
