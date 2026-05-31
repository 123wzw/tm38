import json
import time
import hashlib
from typing import Dict, Any, List, Optional
from dataclasses import dataclass, field, asdict
from datetime import datetime
from threading import Lock


@dataclass
class AuditRecord:
    id: str
    timestamp: str
    user: str
    role: str
    action: str
    target_device: str
    target_tag: str
    old_value: Any
    new_value: Any
    source: str
    ip_address: str = ""
    approved_by: str = ""
    result: str = "success"
    detail: str = ""


@dataclass
class PendingOperation:
    id: str
    timestamp: str
    user: str
    role: str
    action: str
    target_device: str
    target_tag: str
    proposed_value: Any
    source: str
    status: str = "pending"
    approver: str = ""
    approved_at: str = ""
    reject_reason: str = ""


class AuditService:
    HIGH_RISK_TAGS = {
        "valve.inlet", "valve.outlet",
        "line.running", "line.emergency_stop",
    }
    
    HIGH_RISK_ACTIONS = {
        "emergency_stop", "start_line", "stop_line",
        "valve_full_open", "valve_full_close",
    }
    
    ROLE_PERMISSIONS = {
        "admin": {"read", "write", "control", "emergency"},
        "operator": {"read", "write", "control"},
        "viewer": {"read"},
    }

    def __init__(self):
        self._audit_log: List[AuditRecord] = []
        self._pending_ops: Dict[str, PendingOperation] = {}
        self._lock = Lock()
        self._counter = 0

    def _gen_id(self) -> str:
        self._counter += 1
        ts = int(time.time() * 1000)
        raw = f"{ts}-{self._counter}"
        return hashlib.md5(raw.encode()).hexdigest()[:16]

    def check_permission(self, user_role: str, action: str) -> bool:
        perms = self.ROLE_PERMISSIONS.get(user_role, set())
        if action in ("write", "valve_control"):
            return "write" in perms or "control" in perms
        if action == "emergency":
            return "emergency" in perms
        if action == "control":
            return "control" in perms
        if action == "read":
            return "read" in perms
        return False

    def is_high_risk(self, tag: str, action: str, value: Any = None) -> bool:
        if tag in self.HIGH_RISK_TAGS:
            return True
        if action in self.HIGH_RISK_ACTIONS:
            return True
        if tag.startswith("valve.") and value is not None:
            if isinstance(value, (int, float)):
                if value >= 95 or value <= 5:
                    return True
        return False

    def record_operation(
        self,
        user: str,
        role: str,
        action: str,
        target_device: str,
        target_tag: str,
        old_value: Any,
        new_value: Any,
        source: str = "web",
        ip_address: str = "",
        result: str = "success",
        detail: str = "",
    ) -> AuditRecord:
        with self._lock:
            record = AuditRecord(
                id=self._gen_id(),
                timestamp=datetime.now().isoformat(),
                user=user,
                role=role,
                action=action,
                target_device=target_device,
                target_tag=target_tag,
                old_value=old_value,
                new_value=new_value,
                source=source,
                ip_address=ip_address,
                result=result,
                detail=detail,
            )
            self._audit_log.append(record)
            return record

    def submit_pending(
        self,
        user: str,
        role: str,
        action: str,
        target_device: str,
        target_tag: str,
        proposed_value: Any,
        source: str = "3d_scene",
    ) -> PendingOperation:
        with self._lock:
            op = PendingOperation(
                id=self._gen_id(),
                timestamp=datetime.now().isoformat(),
                user=user,
                role=role,
                action=action,
                target_device=target_device,
                target_tag=target_tag,
                proposed_value=proposed_value,
                source=source,
            )
            self._pending_ops[op.id] = op
            return op

    def approve_pending(self, op_id: str, approver: str) -> Optional[PendingOperation]:
        with self._lock:
            op = self._pending_ops.get(op_id)
            if op and op.status == "pending":
                op.status = "approved"
                op.approver = approver
                op.approved_at = datetime.now().isoformat()
                return op
            return None

    def reject_pending(self, op_id: str, approver: str, reason: str = "") -> Optional[PendingOperation]:
        with self._lock:
            op = self._pending_ops.get(op_id)
            if op and op.status == "pending":
                op.status = "rejected"
                op.approver = approver
                op.reject_reason = reason
                return op
            return None

    def get_pending_operations(self) -> List[Dict]:
        with self._lock:
            return [
                asdict(op) for op in self._pending_ops.values()
                if op.status == "pending"
            ]

    def get_audit_log(
        self,
        limit: int = 100,
        user: str = "",
        action: str = "",
        target_tag: str = "",
    ) -> List[Dict]:
        with self._lock:
            logs = list(reversed(self._audit_log))
            if user:
                logs = [l for l in logs if l.user == user]
            if action:
                logs = [l for l in logs if l.action == action]
            if target_tag:
                logs = [l for l in logs if l.target_tag == target_tag]
            return [asdict(l) for l in logs[:limit]]


audit_service = AuditService()
