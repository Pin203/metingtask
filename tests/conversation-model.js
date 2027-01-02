// Seconds relative to the first turn. Everyone keeps their microphone open.
function schedule(seconds,size=10){
  const turns=[];
  for(let i=0;i<seconds/5;i++){
    const add=(offset,start,length,level=1)=>turns.push({
      peer:(i+offset)%size,start:i*5+start,length,level
    });
    add(0,0,4);
    if(i%3!==0)add(1,1,1.6);
    if(i%3===2)add(2,1.5,1,0.4);
    if(i%6===5)add(3,1.75,0.8);
  }
  return turns;
}
function frequency(room,peer){return 620+200*peer+room*40}

// Check the marker in consecutive 50 ms windows, allowing for network delay.
function inspect(samples,rate,turns,room,offset){
  const width=Math.round(rate*.05);
  return turns.map(turn=>{
    const coef=2*Math.cos(2*Math.PI*frequency(room,turn.peer)/rate);
    const first=Math.max(0,Math.round((turn.start+offset-.1)*rate));
    const last=Math.min(samples.length,first+Math.round((turn.length+.55)*rate));
    let hits=0;
    for(let i=first;i+width<=last;i+=width){
      let a=0,b=0;
      for(let j=i;j<i+width;j++){
        const v=samples[j]+coef*a-b;
        b=a;a=v;
      }
      if(Math.sqrt(a*a+b*b-coef*a*b)/width > .006*turn.level)hits++;
    }
    return {...turn,detected:hits*.05,ok:hits*.05>=turn.length*.7};
  });
}
function fillTurn(samples,speech,hz,level){
  for(let i=0;i<samples.length;i++){
    const ramp=Math.min(1,i/160,(samples.length-i)/160);
    samples[i]=level*ramp*(speech[i%speech.length]/65536+.06*Math.sin(2*Math.PI*hz*i/16000));
  }
}
if(typeof module!=='undefined')module.exports={schedule,frequency,inspect,fillTurn};
else Object.assign(window,{inspectTurns:inspect,fillTurn});
