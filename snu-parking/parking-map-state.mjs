let snapshot=[];
const listeners=new Set();
export function publishParkingMapRows(rows){snapshot=rows;for(const listener of listeners)listener(snapshot);}
export function subscribeParkingMapRows(listener){listeners.add(listener);listener(snapshot);return()=>listeners.delete(listener);}

let plannerSnapshot=[];
const plannerListeners=new Set();
export function publishPlannerRows(rows){plannerSnapshot=rows;for(const listener of plannerListeners)listener(rows);}
export function subscribePlannerRows(listener){plannerListeners.add(listener);listener(plannerSnapshot);return ()=>plannerListeners.delete(listener);}
