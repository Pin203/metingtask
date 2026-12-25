'use strict';
function createHub(uuid) {
  const rooms = new Map();
  const send = (peer, data) => peer.socket.send(JSON.stringify(data));
  const broadcast = (room, data) => {
    for (const peer of room.members.values()) send(peer, data);
  };
  function roster(room) {
    broadcast(room, {
      type: 'room', host: room.host, recording: room.recording,
      members: Array.from(room.members.values(), ({id,name,mic,cam,consent}) =>
        ({id,name,mic,cam,consent}))
    });
  }
  function reset(room) {
    room.recording = false;
    for (const p of room.members.values()) p.consent = false;
  }
  return socket => {
    let room, key;
    const me = {id:uuid(), socket, consent:false, mic:false, cam:false};
    function leave() {
      if (!room) return;
      room.members.delete(me.id);
      reset(room);
      if (!room.members.size) rooms.delete(key);
      else {
        if (room.host === me.id) room.host = room.members.keys().next().value;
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
        if (current?.recording || current?.members.size >= 6)
          return socket.close(4001, 'busy');
        if (!current && rooms.size >= 100) return socket.close(4001, 'busy');
        room = current || {members:new Map(), host:me.id, recording:false};
        rooms.set(key,room);
        me.name = m.name.trim();
        me.mic = m.mic === true;
        me.cam = m.cam === true;
        room.members.set(me.id,me);
        reset(room);
        send(me,{type:'welcome', id:me.id});
        return roster(room);
      }
      switch(m.type) {
        case 'signal': {
          const dst = room.members.get(m.to);
          if (dst && dst !== me) send(dst,{type:'signal', from:me.id, data:m.data});
          break;
        }
        case 'chat':
          if (typeof m.text === 'string' && m.text.trim() && m.text.length <= 1500)
            broadcast(room,{type:'chat', name:me.name, text:m.text.trim()});
          break;
        case 'media':
          me.mic = m.mic === true;
          me.cam = m.cam === true;
          roster(room);
          break;
        case 'consent':
          me.consent = m.value === true;
          if (!me.consent && room.recording) reset(room);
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
module.exports = createHub;
