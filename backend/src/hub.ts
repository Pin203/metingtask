import type { WebSocket } from 'ws';

interface Member {
  id: string;
  name: string;
  socket: WebSocket;
  mic: boolean;
  cam: boolean;
  consent: boolean;
  hand: boolean;
}

interface Room {
  members: Map<string, Member>;
  host: string;
  channel: string;
  recording: boolean;
  locked: boolean;
}

export function createHub(
  uuid: () => string,
  admit: (socket: WebSocket, channel: string, id: string) => void,
  remove: (channel: string, id: string) => void,
) {
  const rooms = new Map<string, Room>();
  const send = (peer: Member, data: object) => peer.socket.send(JSON.stringify(data));
  const broadcast = (room: Room, data: object) => {
    for (const peer of room.members.values()) send(peer, data);
  };
  function roster(room: Room) {
    broadcast(room, {
      type: 'room', host: room.host, locked: room.locked, recording: room.recording,
      members: Array.from(room.members.values(), ({id,name,mic,cam,consent,hand}) =>
        ({id,name,mic,cam,consent,hand}))
    });
  }
  function reset(room: Room) {
    room.recording = false;
    for (const p of room.members.values()) p.consent = false;
  }
  return (socket: WebSocket) => {
    let room: Room | null = null, key = '';
    const me: Member = {name:'', hand:false, id:uuid(), socket, consent:false, mic:false, cam:false};
    function leave() {
      if (!room) return;
      room.members.delete(me.id);
      remove(room.channel,me.id);
      reset(room);
      if (!room.members.size) rooms.delete(key);
      else {
        if (room.host === me.id) room.host = room.members.keys().next().value!;
        roster(room);
      }
      room = null;
    }
    socket.on('close', leave);
    socket.on('error', () => socket.terminate());
    let since = Date.now(), count = 0;
    socket.on('message', raw => {
      if (Date.now() - since > 10000) { since = Date.now(); count = 0; }
      if (++count > 300) return socket.close(1008);
      let m;
      try { m = JSON.parse(String(raw)); } catch { return socket.close(1007); }
      if (!m || typeof m !== 'object') return;
      if (!room) {
        if (m.type !== 'join' || typeof m.key !== 'string' ||
            !/^[0-9a-f-]{36}$/.test(m.key) || typeof m.name !== 'string' ||
            !m.name.trim() || m.name.length > 48) return socket.close(1008);
        key = m.key;
        const current = rooms.get(key);
        if (current?.locked || current?.recording || (current?.members.size ?? 0) >= 50)
          return socket.close(4001, 'busy');
        if (!current && rooms.size >= 100) return socket.close(4001, 'busy');
        room = current || {members:new Map(), host:me.id, channel:uuid(), recording:false, locked:false};
        rooms.set(key,room);
        me.name = m.name.trim();
        me.mic = m.mic === true;
        me.cam = m.cam === true;
        room.members.set(me.id,me);
        reset(room);
        admit(socket,room.channel,me.id);
        return roster(room);
      }
      switch(m.type) {
        case 'chat':
          if (typeof m.text === 'string' && m.text.trim() && m.text.length <= 1500)
            broadcast(room,{type:'chat', name:me.name, text:m.text.trim()});
          break;
        case 'hand':
          me.hand=m.value===true;
          roster(room);
          break;
        case 'media':
          me.mic = m.mic === true;
          me.cam = m.cam === true;
          roster(room);
          break;
        case 'consent':
          me.consent = m.value === true;
          if (m.value !== true && room.recording) reset(room);
          roster(room);
          break;
        case 'lock':
          if (me.id !== room.host || typeof m.value !== 'boolean') return;
          room.locked = m.value;
          roster(room);
          break;
        case 'record':
          if (me.id !== room.host) return;
          if (m.value === true) {
            if (room.recording || ![...room.members.values()].every(p=>p.consent)) return;
            room.recording = true;
          } else reset(room);
          roster(room);
          break;
      }
    });
  };
}
