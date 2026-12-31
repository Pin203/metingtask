function subscriptions(pubs,visible,skipCameras=false){
  const screen=pubs.find(pub=>pub.source==='screen_share');
  const selected=[];
  for(const pub of pubs){
    const want=pub.kind==='audio'||(visible && (screen?pub===screen:!skipCameras));
    if(pub.isDesired!==want)pub.setSubscribed(want);
    if(want && pub.track)selected.push(pub.track.mediaStreamTrack);
  }
  return selected;
}
if(typeof module!=='undefined')module.exports=subscriptions;
