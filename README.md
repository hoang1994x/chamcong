# Attendance Direct Sync Service

NestJS service to connect directly to an attendance machine, receive new attendance records into MySQL, and expose a REST API for HRM systems.

## Confirmed device

From your screenshot, the current device is configured as:

- Brand: Ronald Jack
- Model: 2000 Pro
- Platform: JZ4725 TFT
- Protocol type: ZK
- Connection: TCP/IP
- IP: 192.168.100.201
- Port: 4370
- Firmware: Ver 6.60

This matches the ZKTeco-compatible TCP protocol used by the included driver.

## Main features

- Reconcile attendance data with a daily full sync at 23:00.
- Run one full reconciliation sync every day at 23:00.
- Write deduplicated records into the existing `mitacosql.CheckInOut` table.
- Expose REST endpoints for HRM to query attendance data.
- Keep realtime disabled for this device because its firmware did not emit realtime events during testing.
- Keep manual full history download disabled by default because it can make the device busy.

## Environment

```env
PORT=3000
ATTENDANCE_DRIVER=zkteco
ATTENDANCE_STORAGE=mysql
ATTENDANCE_DEVICE_NAME=May MCC00001
ATTENDANCE_DEVICE_IP=192.168.100.201
ATTENDANCE_DEVICE_PORT=4370
ATTENDANCE_DEVICE_TIMEOUT=60000
ATTENDANCE_DEVICE_IN_PORT=5200
ATTENDANCE_REALTIME_SYNC_ENABLED=false
ATTENDANCE_REALTIME_RECONNECT_MS=15000
ATTENDANCE_DAILY_FULL_SYNC_ENABLED=true
ATTENDANCE_DAILY_FULL_SYNC_TIME=23:00
ATTENDANCE_AUTO_SYNC_ENABLED=false
ATTENDANCE_AUTO_SYNC_INTERVAL_MS=300000
ATTENDANCE_AUTO_SYNC_RUN_ON_START=false
ATTENDANCE_FULL_SYNC_ENABLED=false
ATTENDANCE_STORAGE_FILE=./data/attendance-records.json
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=123456
MYSQL_DATABASE=mitacosql
```

## Run

```bash
npm install
npm run start:dev
```

## API

### Health

`GET /health`

### Check device

`GET /api/v1/devices/status`

Checks the configured Ronald Jack machine through ZK/TCP-IP.

### Realtime sync

`GET /api/v1/devices/realtime-sync/status`

Returns realtime listener status, latest event time, inserted count, skipped count, and reconnect status.

`POST /api/v1/devices/realtime-sync/reconnect`

Reconnects the realtime listener to the device.

### Daily full sync

`GET /api/v1/devices/daily-full-sync/status`

Returns whether the daily full sync is enabled, the configured time, the next run time, and the last result.

The daily job runs at `ATTENDANCE_DAILY_FULL_SYNC_TIME=23:00`. Before full sync, it temporarily disconnects the realtime listener. After full sync finishes, it reconnects realtime automatically.

### Manual full sync from device

`POST /api/v1/devices/sync`

This downloads all logs from the machine and is disabled by default through `ATTENDANCE_FULL_SYNC_ENABLED=false`. Enable it only outside working hours for emergency reconciliation, because full log download can make the device busy while employees are punching.

### Old interval auto sync

`GET /api/v1/devices/auto-sync/status`

This scheduler is kept for legacy/off-hour reconciliation only and is disabled by default through `ATTENDANCE_AUTO_SYNC_ENABLED=false`.

### Daily Excel export

`GET /api/v1/attendance-records/export/daily?date=2026-07-24`

Downloads an `.xlsx` file for the selected day. The file includes all employees from `NHANVIEN`; employees without punches still appear with blank in/out time. Employees with punches show first punch as `Gio vao`, last punch as `Gio ra`, total punch count, and all punch times for the day.
### Query attendance records for HRM

`GET /api/v1/attendance-records?employeeCode=1001&from=2026-07-01T00:00:00.000Z&to=2026-07-31T23:59:59.999Z&limit=100&offset=0`

Response includes stored records and paging metadata.

## Notes for production

- Do not run full log sync every 5 minutes during working hours. It reads the whole device history and can make the machine busy.
- Realtime sync is disabled for this device because testing showed the machine records punches but does not emit realtime events to this listener.
- Daily full sync at 23:00 is for reconciliation after network/server downtime.
- `node-zklib` is patched after `npm install` so the attendance download timeout follows `ATTENDANCE_DEVICE_TIMEOUT` instead of a hardcoded 10 seconds.
- The service adds a unique index on `CheckInOut (MaChamCong, GioCham, KieuCham, MaSoMay)` so repeated syncs do not duplicate data.
- Use device ADMS push mode if you need guaranteed server-side delivery while the API is down.


