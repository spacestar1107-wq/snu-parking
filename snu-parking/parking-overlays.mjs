export function createParkingOverlayLayer(map,maps,{documentObject=globalThis.document,onSelectGroup=()=>{}}={}){
  let overlays=[];
  return {
    clear(){for(const overlay of overlays)overlay.setMap(null);overlays=[];},
    render(groups){
      this.clear();
      for(const group of groups){
        const button=documentObject.createElement('button');button.type='button';
        button.className='parking-map-pin';
        button.textContent='P';
        button.title=group.zones.map(z=>z.name).join(' / ');
        button.setAttribute('aria-label',`${group.zones.length}개 주차 구역: ${button.title}`);
        button.onclick=event=>{event.stopPropagation();maps.event?.preventMap?.();onSelectGroup(group);};
        const overlay=new maps.CustomOverlay({position:new maps.LatLng(group.latitude,group.longitude),
          content:button,xAnchor:-0.35,yAnchor:1,zIndex:3});
        overlay.setMap(map);overlays.push(overlay);
      }
    }
  };
}
