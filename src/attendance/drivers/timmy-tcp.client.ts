import { Socket, createConnection } from 'node:net';

const TIMMY_EPOCH_MS = Date.UTC(2000, 0, 1, 0, 0, 0);
const DEFAULT_MAGIC = 0x1979;

export interface TimmyTcpUser {
  enrollNumber: number;
  name: string;
  privilege: number;
  enabled: number;
}

export interface TimmyTcpLogRecord {
  enrollNumber: string;
  recordedAtRaw: string;
  inout: number;
  verifyMode: number;
}

function checksum16(buf: Buffer, len: number): number {
  let sum = 0;
  for (let i = 0; i < len; i++) {
    sum = (sum + buf[i]) & 0xffff;
  }
  return sum;
}

function buildCommand(
  machineNumber: number,
  cmd: number,
  param1 = 0,
  param2 = 0,
): Buffer {
  const buf = Buffer.alloc(16);
  buf.writeUInt16LE(0xaa55, 0);
  buf.writeUInt16LE(machineNumber, 2);
  buf.writeUInt16LE(DEFAULT_MAGIC, 4);
  buf.writeUInt16LE(cmd, 6);
  buf.writeUInt32LE(param1 >>> 0, 8);
  buf.writeUInt16LE(param2, 12);
  buf.writeUInt16LE(checksum16(buf, 14), 14);
  return buf;
}

function buildStreamRequest(machineNumber: number, count: number): Buffer {
  const buf = Buffer.alloc(10);
  buf.writeUInt16LE(0xa55a, 0);
  buf.writeUInt16LE(machineNumber, 2);
  buf.writeUInt32LE(count >>> 0, 4);
  buf.writeUInt16LE(checksum16(buf, 8), 8);
  return buf;
}

/**
 * Pure Node.js TCP client for Timmy / FP_CLOCK attendance devices (port 5005).
 * Works cross-platform on Linux and Windows without FP_CLOCK.ocx.
 */
export class TimmyTcpClient {
  private sock: Socket | null = null;
  private buffer: Buffer = Buffer.alloc(0);
  private waiters: Array<{
    need: number;
    resolve: (buf: Buffer) => void;
    reject: (err: Error) => void;
  }> = [];
  private closedByClient = false;

  constructor(
    private readonly host: string,
    private readonly port = 5005,
    private readonly machineNumber = 1,
    private readonly timeoutMs = 30000,
  ) {}

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const sock = createConnection({ host: this.host, port: this.port });
      this.sock = sock;
      sock.setNoDelay(true);
      sock.setTimeout(this.timeoutMs);

      const onInitialError = (err: Error) => reject(err);
      sock.once('error', onInitialError);

      sock.once('connect', () => {
        sock.removeListener('error', onInitialError);
        sock.on('error', (err) => this.rejectAll(err));
        resolve();
      });

      sock.on('timeout', () => {
        const err = new Error(
          `Timmy TCP timeout after ${this.timeoutMs}ms (${this.host}:${this.port})`,
        );
        this.rejectAll(err);
        sock.destroy(err);
      });

      sock.on('data', (chunk: Buffer) => {
        this.buffer = Buffer.concat([this.buffer, chunk]);
        this.flushWaiters();
      });

      sock.on('close', () => {
        if (!this.closedByClient) {
          this.rejectAll(
            new Error(`Timmy TCP connection closed (${this.host}:${this.port})`),
          );
        }
      });
    });
  }

  close(): void {
    this.closedByClient = true;
    this.rejectAll(new Error('Timmy TCP client closed'));
    if (this.sock) {
      this.sock.end();
      this.sock.destroy();
      this.sock = null;
    }
  }

  private rejectAll(err: Error): void {
    while (this.waiters.length > 0) {
      const w = this.waiters.shift();
      w?.reject(err);
    }
  }

  private flushWaiters(): void {
    while (this.waiters.length > 0) {
      const w = this.waiters[0];
      if (this.buffer.length >= w.need) {
        this.waiters.shift();
        const out = this.buffer.subarray(0, w.need);
        this.buffer = this.buffer.subarray(w.need);
        w.resolve(out);
      } else {
        break;
      }
    }
  }

  private readExact(bytes: number): Promise<Buffer> {
    if (this.buffer.length >= bytes) {
      const out = this.buffer.subarray(0, bytes);
      this.buffer = this.buffer.subarray(bytes);
      return Promise.resolve(out);
    }
    return new Promise((resolve, reject) => {
      this.waiters.push({ need: bytes, resolve, reject });
    });
  }

  private async sendCommand(
    cmd: number,
    param1 = 0,
    param2 = 0,
  ): Promise<{ err: number; result: number; value: number }> {
    if (!this.sock) {
      throw new Error('Timmy TCP socket is not connected');
    }
    this.sock.write(buildCommand(this.machineNumber, cmd, param1, param2));

    const ack = await this.readExact(8);
    if (ack.readUInt16LE(0) !== 0xa55a) {
      throw new Error(`Invalid Timmy ACK header: ${ack.toString('hex')}`);
    }

    const hdr = await this.readExact(14);
    if (hdr.readUInt16LE(0) !== 0x55aa) {
      throw new Error(`Invalid Timmy response header: ${hdr.toString('hex')}`);
    }

    return {
      err: hdr.readUInt16LE(4),
      result: hdr.readUInt16LE(6),
      value: hdr.readUInt32LE(8),
    };
  }

  async open(): Promise<void> {
    const res = await this.sendCommand(0x0052, 0, 0);
    if (res.result !== 1) {
      throw new Error(`Failed to open comm port (error code: ${res.err})`);
    }
  }

  async getSerialNumber(): Promise<string> {
    const res = await this.sendCommand(0x0113, 0, 0);
    if (res.result !== 1) {
      throw new Error(`Failed to read serial number (error code: ${res.err})`);
    }
    const blk = await this.readExact(38);
    const raw = blk.subarray(4, 36);
    const zeroIdx = raw.indexOf(0);
    const clean = zeroIdx >= 0 ? raw.subarray(0, zeroIdx) : raw;
    return clean.toString('ascii').trim();
  }

  async fetchAllUsers(): Promise<TimmyTcpUser[]> {
    const info = await this.sendCommand(0x0112, 0, 0);
    if (info.result !== 1) {
      throw new Error(`Failed to read user IDs (error code: ${info.err})`);
    }

    const totalRaw = info.value;
    if (totalRaw === 0) {
      return [];
    }

    const seen = new Map<
      number,
      { enrollNumber: number; privilege: number; enabled: number }
    >();
    const batchSize = 50;

    for (let start = 1; start <= totalRaw; start += batchSize) {
      const want = Math.min(batchSize, totalRaw - start + 1);
      await this.sendCommand(0x0112, want, start);
      const blk = await this.readExact(4 + want * 8 + 2);
      for (let i = 0; i < want; i++) {
        const off = 4 + i * 8;
        const enrollNumber = blk.readUInt32LE(off);
        const privilege = blk[off + 6];
        const enabled = blk[off + 7];
        if (enrollNumber > 0 && !seen.has(enrollNumber)) {
          seen.set(enrollNumber, { enrollNumber, privilege, enabled });
        }
      }
    }

    const users: TimmyTcpUser[] = [];
    for (const u of seen.values()) {
      const hdr = await this.sendCommand(0x011a, u.enrollNumber, 0);
      let name = '';
      if (hdr.result === 1) {
        const blk = await this.readExact(24);
        const rawName = blk.subarray(4, 22);
        const zeroIdx = rawName.indexOf(0);
        const cleanName = zeroIdx >= 0 ? rawName.subarray(0, zeroIdx) : rawName;
        name = cleanName.toString('utf8').trim();
      }
      users.push({
        enrollNumber: u.enrollNumber,
        name,
        privilege: u.privilege,
        enabled: u.enabled,
      });
    }

    return users;
  }

  async fetchAttendanceLogs(): Promise<TimmyTcpLogRecord[]> {
    const info = await this.sendCommand(0x0106, 0, 0);
    if (info.result !== 1) {
      throw new Error(
        `Failed to read general log count (error code: ${info.err})`,
      );
    }

    const countBlk = await this.readExact(10);
    const total = info.value || countBlk.readUInt32LE(4);
    if (total === 0) {
      return [];
    }

    // param2 = 0 reads ALL general logs (independent of device unread pointer)
    let streamHdr = await this.sendCommand(0x0107, 0xffffffff, 0);
    if (streamHdr.result === 1) {
      const hdr2 = await this.readExact(14);
      if (hdr2.readUInt16LE(0) !== 0x55aa) {
        throw new Error(
          `Invalid Timmy stream start header: ${hdr2.toString('hex')}`,
        );
      }
      streamHdr = {
        err: hdr2.readUInt16LE(4),
        result: hdr2.readUInt16LE(6),
        value: hdr2.readUInt32LE(8),
      };
    }

    const expectedTotal = streamHdr.value > 0 ? streamHdr.value : total;
    const compact8Byte = streamHdr.result === 2;
    const recordSize = compact8Byte ? 8 : 12;
    const maxSubCount = compact8Byte ? 100 : 85;

    const records: TimmyTcpLogRecord[] = [];
    let remaining = expectedTotal;

    while (remaining > 0) {
      const batchCount = Math.min(100, remaining);
      this.sock?.write(buildStreamRequest(this.machineNumber, batchCount));

      let batchLeft = batchCount;
      while (batchLeft > 0) {
        const subCount = Math.min(maxSubCount, batchLeft);
        const payloadLen = 4 + subCount * recordSize;
        const frame = await this.readExact(payloadLen + 2);
        if (frame.readUInt16LE(0) !== 0xa55a) {
          throw new Error(
            `Invalid Timmy log frame magic: ${frame.subarray(0, 8).toString('hex')}`,
          );
        }

        const expectedCksum = checksum16(frame, payloadLen);
        const actualCksum = frame.readUInt16LE(payloadLen);
        if (expectedCksum !== actualCksum) {
          throw new Error(
            `Timmy log frame checksum mismatch: expected ${expectedCksum}, got ${actualCksum}`,
          );
        }

        for (let i = 0; i < subCount; i++) {
          const off = 4 + i * recordSize;
          const sec = frame.readUInt32LE(off);
          let enroll: number;
          let verifyMode: number;
          let inout: number;

          if (compact8Byte) {
            const packed = frame.readUInt32LE(off + 4);
            verifyMode = packed & 0x0f;
            enroll = (packed >>> 4) & 0x00ffffff;
            inout = (packed >>> 28) & 0x0f;
          } else {
            enroll = frame.readUInt32LE(off + 4);
            verifyMode = frame[off + 8];
            inout = frame[off + 9];
          }

          const d = new Date(TIMMY_EPOCH_MS + sec * 1000);
          const recordedAtRaw = d.toISOString().slice(0, 19).replace('T', ' ');

          records.push({
            enrollNumber: String(enroll),
            recordedAtRaw,
            inout,
            verifyMode,
          });
        }
        batchLeft -= subCount;
      }

      remaining -= batchCount;
    }

    const doneHdr = await this.readExact(14);
    if (doneHdr.readUInt16LE(0) !== 0x55aa) {
      throw new Error(
        `Invalid Timmy stream completion header: ${doneHdr.toString('hex')}`,
      );
    }

    return records;
  }
}
