// Camada P2P sobre WebRTC DataChannel usando PeerJS.
// Mantém dois canais por conexão: "events" (confiável) e o de posições, aberto sobre a conexão "state".
// Independente de Three.js e preparado para suportar múltiplos clientes no futuro.

import Peer from 'peerjs';
import { NETWORK } from '../config.js';
import { CHANNELS, generateRoomCode, MSG, parseRoomCode } from './protocol.js';
import { openStateChannel, STATE_IDS, StateLink } from './state_link.js';

const JOIN_TIMEOUT_MS = 12000;
const ROOM_CODE_ATTEMPTS = 5;

// O id do voo é "arm:<dono>" ou "<dono>-<número>".
const flightOwner = (id) => (id.startsWith('arm:') ? id.slice(4) : id.slice(0, id.lastIndexOf('-')));

const withoutNulls = (object) => Object.fromEntries(Object.entries(object).filter(([, value]) => value !== null));

function compactShot(message, keepShooter) {
  const wire = withoutNulls({ ...message, pellets: message.pellets?.map(withoutNulls) });
  if (!keepShooter) delete wire.shooterId;
  return wire;
}

export class PeerNetwork {
  constructor() {
    this._pendingJoin = null;
    this.peer = null;
    this.isHost = false;
    this.roomCode = null;
    this.localPeerId = null;

    // Map<remotePeerId, { stateConn, eventsConn, ready }>
    this.connections = new Map();

    // Callbacks registrados pelo game.js
    this.onReady = null;
    this.onPeerConnected = null;
    this.onPeerDisconnected = null;
    this.onStateMessage = null;
    this.onEventMessage = null;
    this.onError = null;
  }

  createRoom(mode = 'democracy') {
    this.disconnect();
    this.isHost = true;
    return new Promise((resolve, reject) => this._openRoomPeer({ mode, attempt: 1, resolve, reject }));
  }

  // Todo evento confere o Peer atual: um Peer descartado por nova tentativa ou saída não age mais.
  _openRoomPeer({ mode, attempt, resolve, reject }) {
    const roomCode = generateRoomCode(NETWORK.CODE_LENGTH);
    const peer = new Peer(NETWORK.ROOM_PREFIX + roomCode, {
      config: { iceServers: NETWORK.ICE_SERVERS },
    });
    this.peer = peer;
    this.roomCode = roomCode;
    let settled = false;

    peer.on('open', (id) => {
      if (this.peer !== peer) return;
      this.localPeerId = id;
      if (!settled) {
        settled = true;
        resolve({ roomCode, peerId: id, mode });
      }
      if (this.onReady) this.onReady({ isHost: true, roomCode, peerId: id });
    });

    peer.on('connection', (conn) => {
      if (this.peer === peer) this._registerConnection(conn);
    });

    peer.on('error', (err) => {
      if (this.peer !== peer) return;
      if (!settled && err.type === 'unavailable-id' && attempt < ROOM_CODE_ATTEMPTS) {
        peer.destroy();
        this._openRoomPeer({ mode, attempt: attempt + 1, resolve, reject });
        return;
      }
      if (!settled) {
        settled = true;
        reject(err);
      }
      if (this.onError) this.onError(err);
    });
  }

  async joinRoom(rawCode) {
    const code = parseRoomCode(rawCode, NETWORK.CODE_LENGTH);
    this.disconnect();
    this.isHost = false;
    this.roomCode = code;

    return new Promise((resolve, reject) => {
      const peer = new Peer(undefined, {
        config: { iceServers: NETWORK.ICE_SERVERS },
      });
      this.peer = peer;

      this._trackPendingJoin({
        reject,
        succeed: (hostPeerId) => resolve({ roomCode: code, peerId: this.localPeerId, hostPeerId }),
      });

      peer.on('open', (id) => {
        if (this.peer !== peer || !this._pendingJoin) return;
        this.localPeerId = id;
        this._openHostChannels(NETWORK.ROOM_PREFIX + code);
      });

      peer.on('error', (err) => {
        if (this.peer === peer) this._reportError(err);
      });
    });
  }

  // Um prazo só para a entrada inteira, da abertura do Peer até os dois canais.
  _trackPendingJoin({ succeed, reject }) {
    const timeout = setTimeout(() => {
      this._pendingJoin?.fail(new Error('Tempo esgotado ao conectar na sala. Verifique o código ou a rede (NAT/TURN).'));
    }, JOIN_TIMEOUT_MS);
    const end = () => {
      clearTimeout(timeout);
      this._pendingJoin = null;
    };
    this._pendingJoin = {
      cancel: end,
      fail: (err) => {
        end();
        reject(err);
      },
      succeed: (hostPeerId) => {
        end();
        succeed(hostPeerId);
      },
    };
  }

  // O PeerJS retransmite até o canal "state": as posições vão num canal próprio, sobre a conexão dele.
  _openHostChannels(hostPeerId) {
    for (const [label, reliable] of [[CHANNELS.STATE, false], [CHANNELS.EVENTS, true]]) {
      this._registerConnection(this.peer.connect(hostPeerId, { label, reliable, serialization: 'json' }));
    }
  }

  // Durante a entrada, o erro segue só pela promessa; depois dela, só por onError.
  _reportError(err) {
    if (this._pendingJoin) this._pendingJoin.fail(err);
    else if (this.onError) this.onError(err);
  }

  _registerConnection(conn) {
    const remoteId = conn.peer;
    if (!this.connections.has(remoteId)) {
      this.connections.set(remoteId, {
        stateConn: null,
        eventsConn: null,
        ready: false,
      });
    }

    const entry = this.connections.get(remoteId);
    const isState = conn.label === CHANNELS.STATE;

    if (isState) {
      entry.stateConn = conn;
    } else {
      entry.eventsConn = conn;
    }

    // Uma tentativa anterior com o mesmo host não pode mexer na conexão atual.
    const isCurrent = () => this.connections.get(remoteId) === entry;

    const announce = () => {
      if (!isCurrent() || entry.ready || !this._isLinkOpen(entry)) return;
      entry.ready = true;
      this._pendingJoin?.succeed(remoteId);
      if (this.onPeerConnected) this.onPeerConnected(remoteId);
    };

    conn.on('open', () => {
      if (!isCurrent()) return;
      if (isState) this._attachStateLink(remoteId, entry, conn, announce);
      announce();
    });

    conn.on('data', (data) => {
      if (isState) {
        if (this.onStateMessage) this.onStateMessage(remoteId, data);
      } else if (data?.type === STATE_IDS) {
        this._learnStateId(entry, data);
      } else if (this.onEventMessage) {
        this.onEventMessage(remoteId, data);
      }
    });

    const handleClose = () => {
      if (!isCurrent()) return;
      const wasReady = entry.ready;
      this.connections.delete(remoteId);
      try { entry.stateConn?.close(); } catch (_) {}
      try { entry.eventsConn?.close(); } catch (_) {}
      if (wasReady && this.onPeerDisconnected) {
        this.onPeerDisconnected(remoteId);
      }
    };

    conn.on('close', handleClose);
    conn.on('error', (err) => {
      if (isCurrent()) this._reportError(err);
    });
  }

  _isLinkOpen(entry) {
    return Boolean(entry.stateConn?.open && entry.eventsConn?.open &&
      (!entry.link || entry.link.channel.readyState === 'open'));
  }

  // Sem RTCPeerConnection (conexões falsas), as posições seguem pela conexão "state".
  _attachStateLink(remoteId, entry, conn, announce) {
    if (entry.link || !conn.peerConnection?.createDataChannel) return;
    const channel = openStateChannel(conn.peerConnection);
    channel.onopen = announce;
    entry.link = new StateLink({
      channel,
      isHost: this.isHost,
      remoteId,
      sendEvent: (message) => this.sendEvent(remoteId, message),
      onState: (message) => this.onStateMessage?.(remoteId, message),
      onFlight: (flight) => this.onEventMessage?.(remoteId,
        { ...flight, type: MSG.WEAPON_EFFECT, kind: 'fight_flight', ownerId: flightOwner(flight.id) }),
    });
    entry.earlyIds?.forEach((data) => entry.link.learnId(data));
    entry.earlyIds = null;
  }

  // O aviso de quem é cada índice pode chegar antes do canal de posições: fica guardado.
  _learnStateId(entry, data) {
    if (entry.link) entry.link.learnId(data);
    else if (!this.isHost && (entry.earlyIds ??= []).length < 255) entry.earlyIds.push(data);
  }

  // Antes de o par estar pronto nada vai pelo canal: o aviso do índice ainda não teria por onde ir.
  _sendStateTo(entry, message) {
    if (entry.link) {
      if (!entry.ready) return;
      const own = !this.isHost || message.id === this.localPeerId;
      entry.link.queue(message, own);
      if (own) entry.link.tick();
    } else if (entry.stateConn?.open) {
      entry.stateConn.send(message);
    }
  }

  sendState(targetPeerId, message) {
    const entry = this.connections.get(targetPeerId);
    if (entry) this._sendStateTo(entry, message);
  }

  // Posições repassadas saem juntas, no máximo uma mensagem por convidado a cada 50 ms.
  flushStates() {
    for (const entry of this.connections.values()) entry.link?.tick();
  }

  // Correção do voo de um bumerangue: perde-se sem problema, a próxima traz o lugar certo.
  broadcastFlight(effect) {
    for (const entry of this.connections.values()) {
      if (entry.link) {
        if (!entry.ready) continue;
        entry.link.queueFlight(effect);
        entry.link.tick();
      } else if (entry.eventsConn?.open) {
        entry.eventsConn.send(effect);
      }
    }
  }

  lossPercent(peerId) {
    return this.connections.get(peerId)?.link?.lossPercent() ?? 0;
  }

  // Devolve false quando não há canal aberto para levar a mensagem.
  sendEvent(targetPeerId, message) {
    const entry = this.connections.get(targetPeerId);
    if (!entry?.eventsConn?.open) return false;
    entry.eventsConn.send(this._compact(message));
    return true;
  }

  broadcastState(message, excludePeerId = null) {
    for (const [peerId, entry] of this.connections.entries()) {
      if (peerId !== excludePeerId) this._sendStateTo(entry, message);
    }
  }

  broadcastEvent(message, excludePeerId = null) {
    const wire = this._compact(message);
    for (const [peerId, entry] of this.connections.entries()) {
      if (peerId !== excludePeerId && entry.eventsConn?.open) {
        entry.eventsConn.send(wire);
      }
    }
  }

  // O tiro sai sem campo nulo; o do convidado, sem o id que o host já conhece pela conexão.
  _compact(message) {
    return message?.type === MSG.SHOT ? compactShot(message, this.isHost) : message;
  }

  hasConnectedPeers() {
    for (const entry of this.connections.values()) {
      if (entry.ready) return true;
    }
    return false;
  }

  disconnect() {
    // A tentativa abandonada nunca termina: assim ela não age no lugar da nova.
    this._pendingJoin?.cancel();
    for (const entry of this.connections.values()) {
      try { entry.stateConn?.close(); } catch (_) {}
      try { entry.eventsConn?.close(); } catch (_) {}
    }
    this.connections.clear();
    if (this.peer) {
      try { this.peer.destroy(); } catch (_) {}
      this.peer = null;
    }
    this.roomCode = null;
    this.localPeerId = null;
  }
}
