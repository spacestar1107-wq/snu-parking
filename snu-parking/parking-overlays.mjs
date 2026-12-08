export function createParkingOverlayLayer(map,maps,{documentObject=globalThis.document,onSelectGroup=()=>{}}={}){
  let overlays=[];
  return {
    clear(){for(const overlay of overlays)overlay.setMap(null);overlays=[];},
    render(groups){
      this.clear();
      for(const group of groups){
        const button=documentObject.createElement('button');button.type='button';
        button.className='parking-map-pin'+(group.containsProxy?' parking-map-pin-proxy':'');
        button.textContent=group.zones.length===1?'P':`P ${group.zones.length}`;
        button.title=group.zones.map(z=>z.name).join(' / ')+(group.containsProxy?' · 건물 기준 임시 위치 포함':'');
        button.setAttribute('aria-label',`${group.zones.length}개 주차 구역: ${button.title}`);
        button.onclick=event=>{event.stopPropagation();maps.event?.preventMap?.();onSelectGroup(group);};
        const overlay=new maps.CustomOverlay({position:new maps.LatLng(group.latitude,group.longitude),
          content:button,xAnchor:-0.35,yAnchor:1,zIndex:group.containsProxy?2:3});
        overlay.setMap(map);overlays.push(overlay);
      }
    }
  };
}
