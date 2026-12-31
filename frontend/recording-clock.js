'use strict';
// Relative thresholds alone can conceal nearly six lost minutes in an hour.
function clockLag(elapsed,processed){
  if(elapsed<5 || !Number.isFinite(elapsed) || !Number.isFinite(processed))return 0;
  const lag=elapsed-processed;
  return lag>=2 || lag>elapsed*0.1 ? lag : 0;
}
module.exports=clockLag;
