import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import type { WebSocket } from 'ws';

interface Member {
  id: string;
  name: string;
  socket: WebSocket;
  mic: boolean;
  cam: boolean;
  consent: boolean;
  localTake?: boolean;
  hand: boolean;
}

interface Room {
  codeHash?: Buffer;
  attempts: number[];
  invite: string;
  expires: number;
  members: Map<string, Member>;
  host: string;
  channel: string;
  recording: boolean;
  session?: {id:string, start:number, localTake:boolean};
  locked: boolean;
  moderated: boolean;
  queue: Map<string, Member>;
}

export function createHub(
  uuid: () => string,
  admit: (socket: WebSocket, channel: string, id: string) => void,
  remove: (channel: string, id: string) => void,
  now: () => number = Date.now,
) {
  const rooms = new Map<string, Room>();
  const send = (peer: Member, data: object) => peer.socket.send(JSON.stringify(data));
  const broadcast = (room: Room, data: object) => {
    for (const peer of room.members.values()) send(peer, data);
  };
  function notifyHost(room: Room) {
    const host=room.members.get(room.host);
    if(host && room.moderated)send(host,{
      type:'queue', guests:Array.from(room.queue.values(),({id,name})=>({id,name}))
    });
  }
  function enter(room: Room, guest: Member){
    room.members.set(guest.id,guest);
    reset(room);
    send(guest,{type:'invite',key:room.invite,expires:room.expires});
    admit(guest.socket,room.channel,guest.id);
    roster(room);
    notifyHost(room);
  }
  function publishInvite(room: Room) {
    room.expires=now()+60*60*1000;
    rooms.set(room.invite,room);
    broadcast(room,{type:'invite',key:room.invite,expires:room.expires});
  }
  function roster(room: Room) {
    broadcast(room, {
      sessionId: room.session?.id, localTake:room.session?.localTake===true,
      type: 'room', host: room.host, locked: room.locked, recording: room.recording,
      members: Array.from(room.members.values(), ({id,name,mic,cam,consent,hand,localTake}) =>
        ({id,name,mic,cam,consent,hand,localTake:consent && localTake===true}))
    });
  }
  function reset(room: Room) {
    room.recording = false;
    delete room.session;
    for (const p of room.members.values()) p.consent = false;
  }
  return (socket: WebSocket) => {
    let room: Room | null = null, key = '';
    const me: Member = {name:'', hand:false, id:uuid(), socket, consent:false, mic:false, cam:false};
    function leave() {
      if (!room) return;
      if(!room.members.has(me.id)){
        if(room.queue.delete(me.id))notifyHost(room);
        room=null;
        return;
      }
      room.members.delete(me.id);
      remove(room.channel,me.id);
      reset(room);
      if (!room.members.size) {
        rooms.delete(room.invite);
        const guests=[...room.queue.values()];
        room.queue.clear();
        for(const guest of guests)guest.socket.close(4002,'ended');
      }
      else {
        if (room.host === me.id) room.host = room.members.keys().next().value!;
        roster(room);
        notifyHost(room);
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
            (m.key!=='' && !/^[0-9a-f-]{36}$/.test(m.key)) || typeof m.name !== 'string' ||
            !m.name.trim() || m.name.length > 48) return socket.close(1008);
        key = m.key;
        const current = rooms.get(key);
        if(key && (!current || current.expires<=now()))return socket.close(4003,'expired');
        if (current?.locked || current?.recording || (current?.members.size ?? 0) >= 50)
          return socket.close(4001, 'busy');
        const code=typeof m.code==='string'?m.code:'';
        if(code && !/^[A-F0-9]{24}$/.test(code))return socket.close(4004,'invalid');
        const digest=code?createHash('sha256').update(code).digest():undefined;
        if(current?.codeHash){
          current.attempts=current.attempts.filter(t=>now()-t<60000);
          if(current.attempts.length>=12)return socket.close(4005,'busy');
          if(!digest || !timingSafeEqual(digest,current.codeHash)){
            current.attempts.push(now());
            return socket.close(4004,'invalid');
          }
        }
        if (!current && rooms.size >= 100) return socket.close(4001, 'busy');
        room = current || {codeHash:digest,attempts:[],invite:randomUUID(),expires:0,members:new Map(), host:me.id, channel:uuid(), recording:false, locked:false, moderated:m.moderated===true, queue:new Map()};
        if(!current)publishInvite(room);
        me.name = m.name.trim();
        me.mic = m.mic === true;
        me.cam = m.cam === true;
        if(current?.moderated){
          if(current.queue.size>=20)return socket.close(4001,'busy');
          current.queue.set(me.id,me);
          send(me,{type:'waiting'});
          notifyHost(current);
          return;
        }
        return enter(room,me);
      }
      if(!room.members.has(me.id))return;
      switch(m.type) {
        case 'clock':
          if(room.session && room.session.id===m.sessionId && Number.isFinite(m.sent))
            send(me,{type:'clock', sessionId:room.session.id, sent:m.sent,
              elapsed:performance.now()-room.session.start});
          break;
        case 'rotate': {
          if(room.host!==me.id)return;
          rooms.delete(room.invite);
          room.invite=randomUUID();
          room.attempts=[];
          publishInvite(room);
          const pending=[...room.queue.values()];
          room.queue.clear();
          for(const guest of pending)guest.socket.close(4003,'expired');
          notifyHost(room);
          break;
        }
        case 'review': {
          if(room.host!==me.id || typeof m.allow!=='boolean')return;
          const guest=room.queue.get(m.id);
          if(!guest)return;
          if(m.allow && now()>=room.expires){
            guest.socket.close(4003,'expired');
            return;
          }
          if(m.allow && (room.locked || room.recording || room.members.size>=50)){
            send(me,{type:'reviewBlocked'});
            return;
          }
          room.queue.delete(guest.id);
          if(m.allow)enter(room,guest);
          else {
            guest.socket.close(4002,'denied');
            notifyHost(room);
          }
          break;
        }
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
          if(room.recording && m.value===true)return;
          me.consent = m.value === true;
          me.localTake = me.consent && m.localTake===true;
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
            const localTake=m.localTake===true;
            if(localTake && (![...room.members.values()].every(p=>p.localTake) ||
                ![...room.members.values()].some(p=>p.mic)))return;
            room.recording = true;
            room.session = {id:uuid(), start:performance.now(),localTake};
          } else reset(room);
          roster(room);
          break;
      }
    });
  };
}
