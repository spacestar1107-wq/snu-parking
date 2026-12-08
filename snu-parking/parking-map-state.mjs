let snapshot=[];
const listeners=new Set();
export function publishParkingMapRows(rows){snapshot=rows;for(const listener of listeners)listener(snapshot);}
export function subscribeParkingMapRows(listener){listeners.add(listener);listener(snapshot);return()=>listeners.delete(listener);}
