export const parkingTypes=['general','accessible','compact','charging'];
export function occupancySnapshot(zones,payload){
  if(!Array.isArray(payload?.zones)||!Number.isFinite(Date.parse(payload.updatedAt)))throw new Error('Invalid occupancy snapshot');
  const known=new Map(zones.map(z=>[z.id,z])),seen=new Set(),result=new Map();
  for(const item of payload.zones){
    const zone=known.get(item.id);
    if(!zone||seen.has(item.id)||!item.occupied)throw new Error('Unknown or duplicate zone');
    seen.add(item.id);const occupied={};let used=0;
    for(const type of parkingTypes){const n=item.occupied[type];if(!Number.isInteger(n)||n<0||n>zone[type])throw new Error('Invalid occupied count');occupied[type]=n;used+=n;}
    result.set(zone.id,{occupied,used,available:zone.capacity-used,updatedAt:payload.updatedAt,source:'server'});
  }
  if(seen.size!==zones.length)throw new Error('Incomplete occupancy snapshot');
  return result;
}
export function createOccupancyStore(zones,{endpoint='',pollIntervalMs=15000,fetcher=globalThis.fetch}={}){
  let snapshot=new Map(zones.map(z=>[z.id,{occupied:Object.fromEntries(parkingTypes.map(t=>[t,0])),used:0,available:z.capacity,updatedAt:null,source:'initial'}]));
  let status='initial',updatedAt=null,timer,inFlight=null,generation=0;const listeners=new Set();
  const notify=()=>{for(const listener of listeners)listener();};
  const store={
    get:id=>snapshot.get(id),meta:()=>({status,updatedAt}),
    subscribe(listener){listeners.add(listener);listener();return ()=>listeners.delete(listener);},
    refresh(){
      if(!endpoint)return Promise.resolve(false);if(inFlight)return inFlight;
      const token=generation;
      inFlight=Promise.resolve().then(async()=>{
        try{
          const response=await fetcher(endpoint,{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!response.ok)throw new Error('Occupancy unavailable');
          const payload=await response.json(),next=occupancySnapshot(zones,payload);
          if(token!==generation)return false;
          if(updatedAt&&Date.parse(payload.updatedAt)<Date.parse(updatedAt))return false;
          snapshot=next;status='connected';updatedAt=payload.updatedAt;notify();return true;
        }catch{if(token===generation){status='unavailable';notify();}return false;}
      }).finally(()=>{inFlight=null;});return inFlight;
    },
    start(){if(!endpoint||timer)return;void store.refresh();timer=setInterval(()=>void store.refresh(),Math.max(1000,pollIntervalMs));timer.unref?.();},
    stop(){generation++;clearInterval(timer);timer=undefined;}
  };
  return store;
}
