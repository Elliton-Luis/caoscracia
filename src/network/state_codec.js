// Formato binário do canal de posições. Todo dado recebido é conferido: pacote torto devolve null.

export const STATE_VERSION = 1;
export const PACKET = { PLAYERS: 1, FLIGHTS: 2 };
const MAX_RECORDS = 32;
const MAX_EXTRA_BYTES = 4096;
const CM = 100;
const DIRECTION_SCALE = 32767;
const TURN = Math.PI * 2;
const FLAGS = ['crouching', 'umbrellaOpen', 'aiming', 'charging', 'beaming'];
const HAS_WARP = 32;
const HAS_RULE = 64;
const HAS_EXTRA = 128;
const EXTRAS = ['hurricaneTime', 'hunterPose', 'companyPose'];
const WARP_PATTERN = /^warp-(\d{1,9})-(\d{1,5})$/;
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

const clamp16 = (value) => Math.max(-32768, Math.min(32767, Math.round(value) || 0));
const round2 = (key, value) => (typeof value === 'number' ? Math.round(value * 100) / 100 : value);

function writer() {
  const bytes = [];
  const push = (value, size) => {
    for (let i = size - 1; i >= 0; i--) bytes.push(Math.floor(value / 256 ** i) % 256);
  };
  return {
    u8: (v) => push(v & 0xff, 1),
    u16: (v) => push(v & 0xffff, 2),
    i16: (v) => push(clamp16(v) & 0xffff, 2),
    u32: (v) => push(v >>> 0, 4),
    text: (value, lengthSize) => {
      const data = textEncoder.encode(value);
      push(data.length, lengthSize);
      for (const byte of data) bytes.push(byte);
    },
    done: () => new Uint8Array(bytes).buffer,
  };
}

// Ler além do fim lança RangeError, que os decodificadores transformam em null.
function reader(buffer) {
  const view = new DataView(buffer);
  let at = 0;
  const take = (size, read) => {
    const value = read(at);
    at += size;
    return value;
  };
  return {
    u8: () => take(1, (i) => view.getUint8(i)),
    u16: () => take(2, (i) => view.getUint16(i)),
    i16: () => take(2, (i) => view.getInt16(i)),
    u32: () => take(4, (i) => view.getUint32(i)),
    text: (length) => {
      if (at + length > view.byteLength) throw new RangeError('curto');
      return take(length, (i) => textDecoder.decode(new Uint8Array(buffer, i, length)));
    },
    ended: () => at === view.byteLength,
  };
}

function writeWarp(out, warpId) {
  const match = WARP_PATTERN.exec(warpId);
  if (match) {
    out.u8(0);
    out.u32(Number(match[1]));
    out.u16(Number(match[2]));
    return;
  }
  out.u8(1);
  out.text(String(warpId).slice(0, 64), 1);
}

const readWarp = (input) => (input.u8() === 0 ? `warp-${input.u32()}-${input.u16()}` : input.text(input.u8()));

function writePlayer(out, { index, msg }) {
  const extras = EXTRAS.filter((key) => msg[key] !== undefined);
  let flags = FLAGS.reduce((sum, key, bit) => sum | (msg[key] ? 1 << bit : 0), 0);
  if (msg.warpId != null) flags |= HAS_WARP;
  if (msg.ruleVoteId != null) flags |= HAS_RULE;
  if (extras.length) flags |= HAS_EXTRA;
  out.u8(index);
  out.u8(flags);
  out.u16(msg.seq ?? 0);
  out.u32(Math.round(msg.t ?? 0));
  for (const key of ['x', 'y', 'z', 'vx', 'vy', 'vz']) out.i16(msg[key] * CM);
  out.u16(Math.round(((((msg.yaw % TURN) + TURN) % TURN) / TURN) * 65536));
  out.i16((msg.pitch / Math.PI) * DIRECTION_SCALE);
  if (flags & HAS_RULE) out.u16(msg.ruleVoteId);
  if (flags & HAS_WARP) writeWarp(out, msg.warpId);
  if (flags & HAS_EXTRA) out.text(JSON.stringify(Object.fromEntries(extras.map((key) => [key, msg[key]])), round2), 2);
}

function readExtras(input, msg) {
  const length = input.u16();
  if (length > MAX_EXTRA_BYTES) throw new RangeError('longo');
  const data = JSON.parse(input.text(length));
  for (const key of EXTRAS) {
    if (data?.[key] !== undefined && data[key] !== null) msg[key] = data[key];
  }
}

function readPlayer(input) {
  const index = input.u8();
  const flags = input.u8();
  const msg = { type: 'state', seq: input.u16(), t: input.u32() };
  for (const key of ['x', 'y', 'z', 'vx', 'vy', 'vz']) msg[key] = input.i16() / CM;
  const yaw = (input.u16() / 65536) * TURN;
  msg.yaw = yaw > Math.PI ? yaw - TURN : yaw;
  msg.pitch = (input.i16() / DIRECTION_SCALE) * Math.PI;
  FLAGS.forEach((key, bit) => { msg[key] = Boolean(flags & (1 << bit)); });
  if (flags & HAS_RULE) msg.ruleVoteId = input.u16();
  if (flags & HAS_WARP) msg.warpId = readWarp(input);
  if (flags & HAS_EXTRA) readExtras(input, msg);
  return { index, msg };
}

function writeFlight(out, flight) {
  out.text(flight.id, 1);
  out.u16(flight.step ?? 0);
  for (const axis of ['x', 'y', 'z']) out.i16(flight.position[axis] * CM);
  for (const axis of ['x', 'y', 'z']) out.i16(flight.direction[axis] * DIRECTION_SCALE);
  out.u16(Math.round(flight.speed * CM));
  out.u8(flight.returning ? 1 : 0);
}

function readFlight(input) {
  const id = input.text(input.u8());
  const step = input.u16();
  const vector = (scale) => ({ x: input.i16() / scale, y: input.i16() / scale, z: input.i16() / scale });
  const position = vector(CM);
  const direction = vector(DIRECTION_SCALE);
  const speed = input.u16() / CM;
  return { id, step, position, direction, speed, returning: input.u8() === 1 };
}

function encode(type, list, write) {
  const out = writer();
  out.u8(STATE_VERSION);
  out.u8(type);
  out.u8(Math.min(list.length, MAX_RECORDS));
  for (const item of list.slice(0, MAX_RECORDS)) write(out, item);
  return out.done();
}

export const encodePlayers = (records) => encode(PACKET.PLAYERS, records, writePlayer);
export const encodeFlights = (flights) => encode(PACKET.FLIGHTS, flights, writeFlight);

// Devolve { type, records } ou null.
export function decodePacket(data) {
  const buffer = ArrayBuffer.isView(data)
    ? data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) : data;
  if (!(buffer instanceof ArrayBuffer)) return null;
  try {
    const input = reader(buffer);
    if (input.u8() !== STATE_VERSION) return null;
    const type = input.u8();
    const read = { [PACKET.PLAYERS]: readPlayer, [PACKET.FLIGHTS]: readFlight }[type];
    const count = input.u8();
    if (!read || count > MAX_RECORDS) return null;
    const records = Array.from({ length: count }, () => read(input));
    return input.ended() ? { type, records } : null;
  } catch (_) {
    return null;
  }
}
