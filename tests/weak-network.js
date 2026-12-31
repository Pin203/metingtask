const assert=require('node:assert/strict');

// Local test only. Drop every twentieth encoded frame before the guest decodes it.
// RTP statistics alone cannot prove that the emulator actually lost frames.
async function watch(page){
  await page.addInitScript(()=>{
    const Native=window.RTCPeerConnection;
    const worker=new Worker(URL.createObjectURL(new Blob([`
      let active=false;
      onmessage=e=>{active=e.data};
      onrtctransform=({transformer})=>{
        let count=0;
        transformer.readable.pipeThrough(new TransformStream({
          transform(frame,controller){
            if(active && ++count%20===0){postMessage('dropped');return}
            controller.enqueue(frame);
          }
        })).pipeTo(transformer.writable).catch(()=>{});
      };
    `],{type:'text/javascript'})));
    let dropped=0,receiver;
    worker.onmessage=()=>dropped++;
    window.RTCPeerConnection=class extends Native{
      constructor(...args){
        super(...args);
        this.addEventListener('track',e=>{
          if(e.track.kind!=='audio')return;
          receiver=e.receiver;
          receiver.transform=new RTCRtpScriptTransform(worker);
        });
      }
    };
    window.dropFrames=active=>worker.postMessage(active);
    window.audioPackets=async()=>{
      for(const report of (await receiver.getStats()).values()){
        if(report.type==='inbound-rtp' && report.kind==='audio')
          return {received:report.packetsReceived,energy:report.totalAudioEnergy,dropped};
      }
    };
  });
}
async function exercise(page){
  const cdp=await page.context().newCDPSession(page);
  const apply=matchedNetworkConditions=>cdp.send('Network.emulateNetworkConditionsByRule',{matchedNetworkConditions});
  const read=()=>page.evaluate(()=>window.audioPackets());
  const before=await read();
  try{
    await apply([{urlPattern:'',latency:180,downloadThroughput:125000,
      uploadThroughput:90000,connectionType:'cellular3g'}]);
    await page.evaluate(()=>window.dropFrames(true));
    await page.waitForTimeout(12000);
    const during=await read();
    console.log('Guest under throttling',{received:during.received-before.received,droppedFrames:during.dropped});
    assert(during.received>before.received+100 && during.energy>before.energy,'audio stalled');
    assert(during.dropped>=5,'no observed frame loss, test inconclusive');
  }finally{
    await page.evaluate(()=>window.dropFrames(false));
    await apply([]);
    await cdp.detach();
  }
  const restored=await read();
  await page.waitForTimeout(3000);
  assert((await read()).energy>restored.energy,'audio did not resume');
}
module.exports={watch,exercise};
