import numpy as np
import casadi as ca
from typing import Dict, Any, List, Optional, Tuple
from dataclasses import dataclass, field
from .config import settings


@dataclass
class ReactorModel:
    T_ref: float = 150.0
    P_ref: float = 1.8
    L_ref: float = 75.0
    
    k_heat: float = 0.8
    k_cool: float = 0.3
    k_press: float = 0.5
    k_level_in: float = 0.6
    k_level_out: float = 0.4
    k_stir: float = 0.1
    
    Q_max: float = 100.0
    valve_in_max: float = 100.0
    valve_out_max: float = 100.0
    stir_max: float = 500.0
    
    alpha_T: float = 0.95
    alpha_P: float = 0.90
    alpha_L: float = 0.92


@dataclass
class MPCResult:
    success: bool
    optimal_controls: List[Dict[str, float]]
    predicted_states: List[Dict[str, float]]
    cost: float
    solve_time_ms: float
    iterations: int
    status: str


class MPCController:
    def __init__(self):
        self.model = ReactorModel()
        self.N = settings.prediction_horizon
        self.dt = settings.sampling_time
        self.opti = None
        self.nx = 3
        self.nu = 3
        self.last_solution = None
        self._build_optimizer()
    
    def _build_optimizer(self):
        self.opti = ca.Opti()
        
        self.x = self.opti.variable(self.nx, self.N + 1)
        self.u = self.opti.variable(self.nu, self.N)
        self.x0 = self.opti.parameter(self.nx)
        self.x_ref = self.opti.parameter(self.nx)
        
        Q_cost = ca.diag(ca.DM([10.0, 8.0, 5.0]))
        R_cost = ca.diag(ca.DM([1.0, 0.8, 0.5]))
        R_delta = ca.diag(ca.DM([0.5, 0.4, 0.3]))
        
        cost = 0
        for k in range(self.N):
            x_err = self.x[:, k] - self.x_ref
            cost += ca.mtimes(x_err.T, ca.mtimes(Q_cost, x_err))
            
            u_cost = self.u[:, k]
            cost += ca.mtimes(u_cost.T, ca.mtimes(R_cost, u_cost))
            
            if k > 0:
                du = self.u[:, k] - self.u[:, k - 1]
                cost += ca.mtimes(du.T, ca.mtimes(R_delta, du))
        
        x_err_final = self.x[:, self.N] - self.x_ref
        cost += 5.0 * ca.mtimes(x_err_final.T, ca.mtimes(Q_cost, x_err_final))
        
        self.opti.minimize(cost)
        
        for k in range(self.N):
            x_next = self._discrete_dynamics(self.x[:, k], self.u[:, k])
            self.opti.subject_to(self.x[:, k + 1] == x_next)
        
        self.opti.subject_to(self.x[:, 0] == self.x0)
        
        T_lo, T_hi = 50.0, 250.0
        P_lo, P_hi = 0.1, 4.0
        L_lo, L_hi = 5.0, 98.0
        
        for k in range(self.N + 1):
            self.opti.subject_to(self.x[0, k] >= T_lo)
            self.opti.subject_to(self.x[0, k] <= T_hi)
            self.opti.subject_to(self.x[1, k] >= P_lo)
            self.opti.subject_to(self.x[1, k] <= P_hi)
            self.opti.subject_to(self.x[2, k] >= L_lo)
            self.opti.subject_to(self.x[2, k] <= L_hi)
        
        for k in range(self.N):
            self.opti.subject_to(self.u[0, k] >= 0)
            self.opti.subject_to(self.u[0, k] <= 100)
            self.opti.subject_to(self.u[1, k] >= 0)
            self.opti.subject_to(self.u[1, k] <= 100)
            self.opti.subject_to(self.u[2, k] >= 0)
            self.opti.subject_to(self.u[2, k] <= 100)
        
        p_opts = {"expand": True}
        s_opts = {
            "max_iter": 200,
            "tol": 1e-4,
            "acceptable_tol": 1e-3,
            "print_level": 0,
            "linear_solver": "mumps",
        }
        self.opti.solver("ipopt", p_opts, s_opts)
    
    def _discrete_dynamics(self, x, u):
        T = x[0]
        P = x[1]
        L = x[2]
        
        valve_in = u[0]
        valve_out = u[1]
        heat_power = u[2]
        
        m = self.model
        
        T_dot = (m.k_heat * heat_power / m.Q_max
                 - m.k_cool * (T - 25.0)
                 - m.k_stir * P * 0.01)
        
        P_dot = (m.k_press * (L / m.L_ref)
                 * (1.0 + 0.002 * (T - m.T_ref))
                 - 0.1 * (P - 1.0))
        
        L_dot = (m.k_level_in * valve_in / m.valve_in_max
                 - m.k_level_out * valve_out / m.valve_out_max)
        
        T_next = m.alpha_T * T + (1 - m.alpha_T) * (T + self.dt * T_dot)
        P_next = m.alpha_P * P + (1 - m.alpha_P) * (P + self.dt * P_dot)
        L_next = m.alpha_L * L + (1 - m.alpha_L) * (L + self.dt * L_dot)
        
        return ca.vertcat(T_next, P_next, L_next)
    
    def solve(
        self,
        current_state: Dict[str, float],
        reference: Optional[Dict[str, float]] = None,
        current_controls: Optional[Dict[str, float]] = None,
    ) -> MPCResult:
        import time as _time
        t0 = _time.time()
        
        x0_val = np.array([
            current_state.get("temperature", 120.0),
            current_state.get("pressure", 1.5),
            current_state.get("level", 75.0),
        ])
        
        if reference is None:
            reference = {
                "temperature": self.model.T_ref,
                "pressure": self.model.P_ref,
                "level": self.model.L_ref,
            }
        
        x_ref_val = np.array([
            reference.get("temperature", self.model.T_ref),
            reference.get("pressure", self.model.P_ref),
            reference.get("level", self.model.L_ref),
        ])
        
        self.opti.set_value(self.x0, x0_val)
        self.opti.set_value(self.x_ref, x_ref_val)
        
        if self.last_solution is not None:
            try:
                for k in range(self.N - 1):
                    self.opti.set_initial(self.u[:, k], self.last_solution["u"][:, k + 1])
                self.opti.set_initial(self.u[:, self.N - 1], self.last_solution["u"][:, self.N - 1])
                for k in range(self.N):
                    self.opti.set_initial(self.x[:, k + 1], self.last_solution["x"][:, k + 2]
                                          if k < self.N - 1
                                          else self.last_solution["x"][:, self.N])
            except Exception:
                pass
        else:
            for k in range(self.N):
                u_init = np.array([
                    current_controls.get("valve_inlet", 80.0) if current_controls else 80.0,
                    current_controls.get("valve_outlet", 60.0) if current_controls else 60.0,
                    current_controls.get("heat_power", 50.0) if current_controls else 50.0,
                ])
                self.opti.set_initial(self.u[:, k], u_init)
        
        try:
            sol = self.opti.solve()
            
            x_sol = sol.value(self.x)
            u_sol = sol.value(self.u)
            
            self.last_solution = {"x": x_sol, "u": u_sol}
            
            optimal_controls = []
            predicted_states = []
            
            for k in range(self.N):
                optimal_controls.append({
                    "step": k + 1,
                    "time_offset": (k + 1) * self.dt,
                    "valve_inlet": float(u_sol[0, k]),
                    "valve_outlet": float(u_sol[1, k]),
                    "heat_power": float(u_sol[2, k]),
                })
                predicted_states.append({
                    "step": k + 1,
                    "time_offset": (k + 1) * self.dt,
                    "temperature": float(x_sol[0, k + 1]),
                    "pressure": float(x_sol[1, k + 1]),
                    "level": float(x_sol[2, k + 1]),
                })
            
            cost_val = float(sol.value(self.opti.f))
            solve_time = (_time.time() - t0) * 1000
            
            return MPCResult(
                success=True,
                optimal_controls=optimal_controls,
                predicted_states=predicted_states,
                cost=cost_val,
                solve_time_ms=round(solve_time, 2),
                iterations=0,
                status="optimal",
            )
        
        except RuntimeError as e:
            solve_time = (_time.time() - t0) * 1000
            return MPCResult(
                success=False,
                optimal_controls=[],
                predicted_states=[],
                cost=float("inf"),
                solve_time_ms=round(solve_time, 2),
                iterations=0,
                status=f"solver_error: {str(e)[:200]}",
            )
    
    def get_model_info(self) -> Dict[str, Any]:
        m = self.model
        return {
            "state_variables": ["temperature", "pressure", "level"],
            "control_variables": ["valve_inlet", "valve_outlet", "heat_power"],
            "prediction_horizon": self.N,
            "sampling_time": self.dt,
            "state_bounds": {
                "temperature": [50.0, 250.0],
                "pressure": [0.1, 4.0],
                "level": [5.0, 98.0],
            },
            "control_bounds": {
                "valve_inlet": [0, 100],
                "valve_outlet": [0, 100],
                "heat_power": [0, 100],
            },
            "reference_setpoints": {
                "temperature": m.T_ref,
                "pressure": m.P_ref,
                "level": m.L_ref,
            },
            "model_params": {
                "k_heat": m.k_heat,
                "k_cool": m.k_cool,
                "k_press": m.k_press,
                "k_level_in": m.k_level_in,
                "k_level_out": m.k_level_out,
            },
        }


mpc_controller = MPCController()
