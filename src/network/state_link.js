// Um lado do canal de posições com um par: sem fila, sem repetição e sem posição velha.
import { decodePacket, encodeFlights, encodePlayers, PACKET } from './state_codec.js';

export const STATE_CHANNEL_ID = 100;
export const STATE_IDS = 'state_ids';
// Folga sob os 50 ms do envio: a posição do próprio jogador sai no quadro dela.
const FLUSH_MS = 45;
const URGENT_KEYS = ['aiming', 'charging', 'beaming', 'crouching', 'umbrellaOpen', 'warpId'];
// Silêncio longo libera o número antigo: entrada de novo ou relógio reiniciado não travam ninguém.
const SEQ_RESET_MS = 1000;
const LOSS_WINDOW_MS = 5000;
// O índice cabe em um byte, e o 0 é de quem envia.
const MAX_INDEX = 255;

export function openStateChannel(peerConnection) {
  const channel = peerConnection.createDataChannel('positions',
    { negotiated: true, id: STATE_CHANNEL_ID, ordered: false, maxRetransmits: 0 });
  channel.binaryType = 'arraybuffer';
  return channel;
}

const isNewer = (seq, last) => {
  const ahead = (seq - last) & 0xffff;
  return ahead !== 0 && ahead < 0x8000;
};

export class StateLink {
  constructor({ channel, isHost, remoteId, sendEvent, onState, onFlight, now = () => performance.now() }) {
    Object.assign(this, { channel, isHost, remoteId, sendEvent, onState, onFlight, now });
    this.players = new Map();
    this.flights = new Map();
    this.seq = 0;
    this.indexes = new Map();
    this.ids = new Map();
    this.seen = new Map();
    this.loss = [];
    this.flushedAt = -Infinity;
    channel.bufferedAmountLowThreshold = 0;
    channel.onbufferedamountlow = () => this.flush();
    channel.onmessage = ({ data }) => this.receive(data);
  }

  // Só a posição mais nova de cada jogador espera a vez.
  queue(msg, own) {
    if (own) {
      this.urgent ||= URGENT_KEYS.some((key) => this.last && msg[key] !== this.last[key]);
      this.last = msg;
    }
    this.players.set(msg.id, { msg: { ...msg, t: msg.t ?? Math.round(this.now()) }, own });
  }

  queueFlight(flight) {
    this.flights.set(flight.id, flight);
  }

  // Uma mensagem a cada envio, com o que se juntou; mudança de postura não espera.
  tick() {
    if (this.urgent || this.now() - this.flushedAt >= FLUSH_MS) this.flush();
  }

  flush() {
    const { channel } = this;
    // Com dado ainda por enviar, o que há aqui espera e é trocado pelo mais novo.
    if (channel.readyState !== 'open' || channel.bufferedAmount > 0) return;
    if (!this.players.size && !this.flights.size) return;
    const records = [...this.players.values()].map((entry) => this._record(entry)).filter(Boolean);
    if (records.length) this._send(encodePlayers(records));
    if (this.flights.size) this._send(encodeFlights([...this.flights.values()]));
    this.players.clear();
    this.flights.clear();
    this.urgent = false;
    this.flushedAt = this.now();
  }

  _send(packet) {
    try {
      this.channel.send(packet);
    } catch (_) { /* o canal fechou entre a conferência e o envio */ }
  }

  _record({ msg, own }) {
    const index = own ? 0 : this._indexOf(msg.id);
    if (index === null) return null;
    const record = { index, msg };
    // O número nasce na saída: o que foi trocado na espera não conta como perda.
    if (own) record.msg = { ...msg, seq: (this.seq = (this.seq + 1) & 0xffff) };
    return record;
  }

  // Com os 255 índices em uso, o do jogador calado há mais tempo passa ao novo, com aviso.
  // Devolve null quando o aviso não saiu: o índice só vale depois que o par pode conhecê-lo.
  _indexOf(id) {
    let index = this.indexes.get(id);
    if (index === undefined) {
      const full = this.indexes.size >= MAX_INDEX;
      const [oldId, oldIndex] = full ? this.indexes.entries().next().value : [null, this.indexes.size + 1];
      if (this.sendEvent({ type: STATE_IDS, index: oldIndex, id }) === false) return null;
      if (full) this.indexes.delete(oldId);
      index = oldIndex;
    }
    // Volta ao fim da fila: a ordem do Map é a de uso.
    this.indexes.delete(id);
    this.indexes.set(id, index);
    return index;
  }

  learnId({ index, id }) {
    if (!this.isHost && Number.isInteger(index) && index > 0 && index < 256 && typeof id === 'string') {
      this.ids.set(index, id.slice(0, 64));
    }
  }

  receive(data) {
    const packet = decodePacket(data);
    if (!packet) return;
    if (packet.type === PACKET.PLAYERS) packet.records.forEach((record) => this._receivePlayer(record));
    else if (!this.isHost) packet.records.forEach((flight) => this.onFlight(flight));
  }

  _receivePlayer({ index, msg }) {
    // O convidado só fala por si.
    if (this.isHost && index !== 0) return;
    const id = index === 0 ? this.remoteId : this.ids.get(index);
    if (id === undefined) return;
    const now = this.now();
    const last = this.seen.get(id);
    if (last && now - last.at < SEQ_RESET_MS && !isNewer(msg.seq, last.seq)) return;
    if (index === 0) this._countLoss(last ? (msg.seq - last.seq) & 0xffff : 1, now);
    this.seen.set(id, { seq: msg.seq, at: now });
    this.onState({ ...msg, id });
  }

  _countLoss(step, now) {
    if (step < 100) this.loss.push({ step, at: now });
    while (this.loss.length && now - this.loss[0].at > LOSS_WINDOW_MS) this.loss.shift();
  }

  lossPercent() {
    const expected = this.loss.reduce((sum, entry) => sum + entry.step, 0);
    return expected ? Math.round(100 * (1 - this.loss.length / expected)) : 0;
  }
}
