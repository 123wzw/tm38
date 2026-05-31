import { store } from '../store';
import { updateDeviceData, updateAlarms, setWsConnected } from '../store';

let gatewayWs = null;
let alarmWs = null;
let reconnectTimers = {};

const gatewayWsUrl = () => {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws/gateway`;
};

const alarmWsUrl = () => {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws/alarm/api/v1/ws`;
};

export function connectGatewayWebSocket() {
  try {
    gatewayWs = new WebSocket(gatewayWsUrl());

    gatewayWs.onopen = () => {
      console.log('Gateway WebSocket connected');
      store.dispatch(setWsConnected(true));
      sendGatewayMessage({ type: 'ping' });
    };

    gatewayWs.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'initial_data' || message.type === 'data_update') {
          store.dispatch(updateDeviceData(message.data));
        } else if (message.type === 'pong') {
        }
      } catch (e) {
        console.error('Gateway WS message parse error:', e);
      }
    };

    gatewayWs.onerror = (error) => {
      console.error('Gateway WebSocket error:', error);
      store.dispatch(setWsConnected(false));
    };

    gatewayWs.onclose = () => {
      console.log('Gateway WebSocket closed, reconnecting in 3s...');
      store.dispatch(setWsConnected(false));
      clearTimeout(reconnectTimers.gateway);
      reconnectTimers.gateway = setTimeout(connectGatewayWebSocket, 3000);
    };
  } catch (e) {
    console.error('Failed to connect Gateway WS:', e);
  }
}

export function connectAlarmWebSocket() {
  try {
    alarmWs = new WebSocket(alarmWsUrl());

    alarmWs.onopen = () => {
      console.log('Alarm WebSocket connected');
    };

    alarmWs.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'alarms_update') {
          store.dispatch(updateAlarms(message.data));
        }
      } catch (e) {
        console.error('Alarm WS message parse error:', e);
      }
    };

    alarmWs.onerror = (error) => {
      console.error('Alarm WebSocket error:', error);
    };

    alarmWs.onclose = () => {
      console.log('Alarm WebSocket closed, reconnecting in 3s...');
      clearTimeout(reconnectTimers.alarm);
      reconnectTimers.alarm = setTimeout(connectAlarmWebSocket, 3000);
    };
  } catch (e) {
    console.error('Failed to connect Alarm WS:', e);
  }
}

export function sendGatewayMessage(message) {
  if (gatewayWs && gatewayWs.readyState === WebSocket.OPEN) {
    gatewayWs.send(JSON.stringify(message));
  }
}

export function sendWriteValue(tag, value) {
  sendGatewayMessage({ type: 'write', tag, value });
}

export function disconnectAll() {
  if (gatewayWs) {
    gatewayWs.close();
  }
  if (alarmWs) {
    alarmWs.close();
  }
  Object.values(reconnectTimers).forEach(timer => clearTimeout(timer));
}

export function connectAll() {
  connectGatewayWebSocket();
  connectAlarmWebSocket();
}
