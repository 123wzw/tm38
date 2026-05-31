from fastapi import APIRouter, HTTPException, Header, Query
from pydantic import BaseModel
from typing import List, Optional, Any, Dict
from .mpc_controller import mpc_controller
from .audit_service import audit_service


router = APIRouter(prefix="/api/v1", tags=["mpc"])


class MPCRequest(BaseModel):
    temperature: float
    pressure: float
    level: float
    ref_temperature: Optional[float] = None
    ref_pressure: Optional[float] = None
    ref_level: Optional[float] = None
    valve_inlet: Optional[float] = None
    valve_outlet: Optional[float] = None
    heat_power: Optional[float] = None


class ControlRequest(BaseModel):
    tag: str
    value: Any
    user: str = "anonymous"
    role: str = "viewer"
    source: str = "web"
    reason: str = ""


class ApproveRequest(BaseModel):
    operation_id: str
    approver: str
    reason: str = ""


class RejectRequest(BaseModel):
    operation_id: str
    approver: str
    reason: str = ""


@router.get("/health")
async def health_check():
    return {"status": "ok", "service": "mpc"}


@router.get("/model/info")
async def get_model_info():
    return {"success": True, "data": mpc_controller.get_model_info()}


@router.post("/optimize")
async def run_mpc_optimization(request: MPCRequest):
    current_state = {
        "temperature": request.temperature,
        "pressure": request.pressure,
        "level": request.level,
    }
    reference = {}
    if request.ref_temperature is not None:
        reference["temperature"] = request.ref_temperature
    if request.ref_pressure is not None:
        reference["pressure"] = request.ref_pressure
    if request.ref_level is not None:
        reference["level"] = request.ref_level
    
    current_controls = {}
    if request.valve_inlet is not None:
        current_controls["valve_inlet"] = request.valve_inlet
    if request.valve_outlet is not None:
        current_controls["valve_outlet"] = request.valve_outlet
    if request.heat_power is not None:
        current_controls["heat_power"] = request.heat_power
    
    result = mpc_controller.solve(
        current_state=current_state,
        reference=reference if reference else None,
        current_controls=current_controls if current_controls else None,
    )
    
    return {
        "success": result.success,
        "data": {
            "optimal_controls": result.optimal_controls,
            "predicted_states": result.predicted_states,
            "cost": result.cost,
            "solve_time_ms": result.solve_time_ms,
            "status": result.status,
        },
    }


@router.post("/control/write")
async def write_control(request: ControlRequest):
    if not audit_service.check_permission(request.role, "write"):
        audit_service.record_operation(
            user=request.user, role=request.role, action="write_denied",
            target_device="", target_tag=request.tag,
            old_value=None, new_value=request.value,
            source=request.source, result="permission_denied",
            detail=f"Role '{request.role}' does not have write permission",
        )
        raise HTTPException(status_code=403, detail="Permission denied")
    
    is_high_risk = audit_service.is_high_risk(request.tag, "write", request.value)
    
    if is_high_risk and request.role not in ("admin",):
        pending = audit_service.submit_pending(
            user=request.user, role=request.role, action="write",
            target_device="", target_tag=request.tag,
            proposed_value=request.value, source=request.source,
        )
        return {
            "success": False,
            "requires_approval": True,
            "operation_id": pending.id,
            "message": f"High-risk operation on {request.tag} requires admin approval",
        }
    
    audit_service.record_operation(
        user=request.user, role=request.role, action="write",
        target_device="", target_tag=request.tag,
        old_value=None, new_value=request.value,
        source=request.source, result="success",
        detail=request.reason,
    )
    
    return {
        "success": True,
        "requires_approval": False,
        "message": f"Control write to {request.tag} = {request.value} recorded",
    }


@router.post("/control/approve")
async def approve_control(request: ApproveRequest):
    op = audit_service.approve_pending(request.operation_id, request.approver)
    if not op:
        raise HTTPException(status_code=404, detail="Pending operation not found")
    
    audit_service.record_operation(
        user=op.user, role=op.role, action="write_approved",
        target_device=op.target_device, target_tag=op.target_tag,
        old_value=None, new_value=op.proposed_value,
        source=op.source, result="approved",
        detail=f"Approved by {request.approver}",
    )
    
    return {
        "success": True,
        "operation_id": op.id,
        "tag": op.target_tag,
        "value": op.proposed_value,
        "approved_by": request.approver,
    }


@router.post("/control/reject")
async def reject_control(request: RejectRequest):
    op = audit_service.reject_pending(request.operation_id, request.approver, request.reason)
    if not op:
        raise HTTPException(status_code=404, detail="Pending operation not found")
    
    audit_service.record_operation(
        user=op.user, role=op.role, action="write_rejected",
        target_device=op.target_device, target_tag=op.target_tag,
        old_value=None, new_value=op.proposed_value,
        source=op.source, result="rejected",
        detail=f"Rejected by {request.approver}: {request.reason}",
    )
    
    return {
        "success": True,
        "operation_id": op.id,
        "status": "rejected",
        "reason": request.reason,
    }


@router.get("/control/pending")
async def get_pending_operations():
    return {"success": True, "data": audit_service.get_pending_operations()}


@router.get("/audit/log")
async def get_audit_log(
    limit: int = Query(default=100, ge=1, le=1000),
    user: str = "",
    action: str = "",
    target_tag: str = "",
):
    logs = audit_service.get_audit_log(
        limit=limit, user=user, action=action, target_tag=target_tag,
    )
    return {"success": True, "data": logs, "total": len(logs)}


@router.get("/permissions/check")
async def check_permissions(role: str, action: str):
    has_perm = audit_service.check_permission(role, action)
    return {"role": role, "action": action, "allowed": has_perm}
