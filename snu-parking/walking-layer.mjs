export function createWalkingRouteLayer(map,maps){
  let lines=[];
  return {
    clear(){for(const line of lines)line.setMap(null);lines=[];},
    show(route){
      this.clear();if(!route||!maps.Polyline)return;
      const draw=(points,connector)=>{
        if(points.length<2)return;
        const line=new maps.Polyline({map,path:points.map(p=>new maps.LatLng(p.latitude,p.longitude)),strokeWeight:connector?4:5,strokeColor:connector?'#8a7560':'#255ba5',strokeOpacity:.9,strokeStyle:connector?'shortdash':'solid',zIndex:5});
        lines.push(line);
      };
      draw(route.networkPath,false);for(const connector of route.connectors)draw(connector,true);
      if(maps.LatLngBounds&&map.setBounds){const bounds=new maps.LatLngBounds();for(const p of [...route.networkPath,...route.connectors.flat()])bounds.extend(new maps.LatLng(p.latitude,p.longitude));map.setBounds(bounds);}
    }
  };
}
