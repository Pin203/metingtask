// LiveKit orders active speakers by level. Keep the current page during pauses.
function followSpeaker(people,active,current,now,lastChange){
  const shared=people.findIndex(p=>p.screen);
  if(shared!==-1)return shared;
  if(now-lastChange<2000 && people[current]?.camera)return current;
  for(const id of active){
    const i=people.findIndex(p=>p.id===id && p.camera);
    if(i!==-1)return i;
  }
  return current;
}
module.exports=followSpeaker;
