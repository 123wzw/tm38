const express = require('express');
const cors = require('cors');
const { InfluxDB, flux } = require('@influxdata/influxdb-client');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const influxDB = new InfluxDB({
  url: process.env.INFLUXDB_URL,
  token: process.env.INFLUXDB_TOKEN,
});

const queryApi = influxDB.getQueryApi(process.env.INFLUXDB_ORG);
const bucket = process.env.INFLUXDB_BUCKET;

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'historian' });
});

app.get('/api/v1/history/query', async (req, res) => {
  try {
    const {
      tag,
      start = '-1h',
      stop = 'now()',
      window = '1m',
      aggregate = 'mean',
      device_id,
    } = req.query;

    let filterParts = [];
    if (tag) {
      filterParts.push(`r.tag == "${tag}"`);
    }
    if (device_id) {
      filterParts.push(`r.device_id == "${device_id}"`);
    }

    const filterStr = filterParts.length > 0
      ? `|> filter(fn: (r) => ${filterParts.join(' and ')})`
      : '';

    const fluxQuery = flux`
      from(bucket: ${bucket})
        |> range(start: ${start}, stop: ${stop})
        |> filter(fn: (r) => r._measurement == "http")
        ${filterStr}
        |> aggregateWindow(every: ${window}, fn: ${aggregate}, createEmpty: false)
        |> yield(name: "${aggregate}")
    `;

    const results = [];
    for await (const row of queryApi.iterateRows(fluxQuery)) {
      const { values, tableMeta } = row;
      const o = tableMeta.toObject(values);
      results.push({
        time: o._time,
        value: parseFloat(o._value),
        tag: o.tag,
        device_id: o.device_id,
        unit: o.unit,
      });
    }

    res.json({
      success: true,
      data: results,
      count: results.length,
    });
  } catch (error) {
    console.error('Query error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/v1/history/tags', async (req, res) => {
  try {
    const { device_id } = req.query;
    const deviceFilter = device_id ? `and r.device_id == "${device_id}"` : '';

    const fluxQuery = flux`
      import "influxdata/influxdb/schema"
      schema.tagValues(
        bucket: ${bucket},
        tag: "tag",
        predicate: (r) => true ${deviceFilter},
        start: -30d
      )
    `;

    const tags = [];
    for await (const row of queryApi.iterateRows(fluxQuery)) {
      tags.push(row.values[0]);
    }

    res.json({ success: true, tags });
  } catch (error) {
    console.error('Get tags error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/v1/history/devices', async (req, res) => {
  try {
    const fluxQuery = flux`
      import "influxdata/influxdb/schema"
      schema.tagValues(
        bucket: ${bucket},
        tag: "device_id",
        predicate: (r) => true,
        start: -30d
      )
    `;

    const devices = [];
    for await (const row of queryApi.iterateRows(fluxQuery)) {
      devices.push(row.values[0]);
    }

    res.json({ success: true, devices });
  } catch (error) {
    console.error('Get devices error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/v1/history/latest', async (req, res) => {
  try {
    const { tag, device_id } = req.query;

    let filterParts = [];
    if (tag) {
      filterParts.push(`r.tag == "${tag}"`);
    }
    if (device_id) {
      filterParts.push(`r.device_id == "${device_id}"`);
    }

    const filterStr = filterParts.length > 0
      ? `|> filter(fn: (r) => ${filterParts.join(' and ')})`
      : '';

    const fluxQuery = flux`
      from(bucket: ${bucket})
        |> range(start: -5m)
        |> filter(fn: (r) => r._measurement == "http")
        ${filterStr}
        |> last()
    `;

    const results = {};
    for await (const row of queryApi.iterateRows(fluxQuery)) {
      const { values, tableMeta } = row;
      const o = tableMeta.toObject(values);
      results[o.tag] = {
        value: parseFloat(o._value),
        time: o._time,
        unit: o.unit,
        device_id: o.device_id,
      };
    }

    res.json({ success: true, data: Object.values(results) });
  } catch (error) {
    console.error('Get latest error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/v1/history/export', async (req, res) => {
  try {
    const { tag, start = '-24h', stop = 'now()', format = 'json' } = req.query;

    const fluxQuery = flux`
      from(bucket: ${bucket})
        |> range(start: ${start}, stop: ${stop})
        |> filter(fn: (r) => r._measurement == "http" and r.tag == ${tag})
        |> keep(columns: ["_time", "_value", "tag", "unit"])
    `;

    const results = [];
    for await (const row of queryApi.iterateRows(fluxQuery)) {
      const { values, tableMeta } = row;
      const o = tableMeta.toObject(values);
      results.push({
        time: o._time,
        value: parseFloat(o._value),
        tag: o.tag,
        unit: o.unit,
      });
    }

    if (format === 'csv') {
      res.header('Content-Type', 'text/csv');
      res.header('Content-Disposition', `attachment; filename="${tag}_history.csv"`);
      const csv = 'time,value,tag,unit\n' + results.map(r => `${r.time},${r.value},${r.tag},${r.unit}`).join('\n');
      res.send(csv);
    } else {
      res.json({ success: true, data: results });
    }
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

const PORT = process.env.HISTORIAN_PORT || 8002;
app.listen(PORT, () => {
  console.log(`Historian service running on port ${PORT}`);
});
