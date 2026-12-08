export function filterZones(rows,{query='',category='',group='',type='capacity',hideZero=true}={}){
 const q=query.trim().toLowerCase();
 return rows.filter(r=>(!q||[r.name,r.group,r.id,r.category].join(' ').toLowerCase().includes(q))&&(!category||r.category===category)&&(!group||r.group===group)&&(!hideZero||r.capacity>0)&&(type==='capacity'||r[type]>0));
}
export function simulatedVacancy(sim,row,type){const v=sim[row.id]?.[type];return Number.isInteger(v)&&v>=0&&v<=row[type]?v:null;}
export function validVacancy(raw,capacity){const n=Number(raw);return raw.trim()!==''&&Number.isInteger(n)&&n>=0&&n<=capacity;}
