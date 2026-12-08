const normalize = value => String(value ?? '').trim().replace(/\s/g, '').toLowerCase();
const numberQuery = query => normalize(query).replace(/동$/, '');
export function filterDestinations(items, query='') {
  const q=normalize(query), n=numberQuery(query);
  return items.filter(r=>!q || normalize([r.name,r.college,r.buildingNumber,...r.aliases].join(' ')).includes(q)
    || (n && [r.buildingNumber,...r.aliases].some(v=>normalize(v).includes(n))))
    .sort((a,b)=>{
      const exact = r => n && [r.buildingNumber,...r.aliases].some(v=>normalize(v)===n);
      return Number(exact(b))-Number(exact(a))
        || String(a.buildingNumber??'힣').localeCompare(String(b.buildingNumber??'힣'),'ko',{numeric:true})
        || a.name.localeCompare(b.name,'ko') || a.id.localeCompare(b.id);
    });
}
export function destinationLabel(item) {
  return `${item.buildingNumber ? item.buildingNumber+'동 · ' : ''}${item.name}${item.college ? ' / '+item.college : ''}`;
}
export function destinationMapLinks(item) {
  const lat=item.latitude,lon=item.longitude;
  if(typeof lat!=='number'||typeof lon!=='number'||!Number.isFinite(lat)||!Number.isFinite(lon)
    ||lat < -90||lat > 90||lon < -180||lon > 180) throw new Error('좌표가 올바르지 않습니다.');
  const bounds=[Math.max(-180,lon-.003),Math.max(-90,lat-.002),Math.min(180,lon+.003),Math.min(90,lat+.002)];
  const embed=new URL('https://www.openstreetmap.org/export/embed.html');
  embed.search=new URLSearchParams({bbox:bounds.join(','),layer:'mapnik',marker:`${lat},${lon}`}).toString();
  const full=new URL('https://www.openstreetmap.org/');
  full.search=new URLSearchParams({mlat:String(lat),mlon:String(lon)}).toString();
  full.hash=`map=17/${lat}/${lon}`;
  return {embed:embed.href,full:full.href};
}
