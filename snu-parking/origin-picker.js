import {loadKakaoSDK} from './kakao-runtime.js?v=20261209-compact1';
import {gates,gatePlace} from './gate-core.mjs?v=20261209-compact1';
export function createOriginPicker({onChange,documentObject=globalThis.document,loadSDK=loadKakaoSDK,timeoutMs=12000}){
  const $=id=>documentObject.getElementById(id),cache=new Map();let point,revision=0;
  const selected=()=>gates[$('entrance').value]||gates.front;
  async function resolve(){
    const gate=selected(),token=++revision;point=undefined;onChange(null);
    $('originStatus').textContent=gate.label+'의 지도 위치를 확인하고 있어요…';
    try{
      let found=cache.get(gate.id);
      if(!found){
        const maps=await loadSDK();if(token!==revision)return;
        if(!maps.services?.Places)throw new Error('출입구 위치 검색을 불러오지 못했어요.');
        const places=new maps.services.Places();
        for(const query of gate.queries){
          const result=await new Promise((accept,reject)=>{
            const timer=setTimeout(()=>reject(new Error('출입구 위치 검색 시간이 초과됐어요.')),timeoutMs);
            places.keywordSearch(query,(rows,status)=>{clearTimeout(timer);accept(status===maps.services.Status.OK?gatePlace(gate.id,rows):null);},{size:15});
          });
          if(token!==revision)return;if(result){found=result;break;}
        }
        if(!found)throw new Error('해당 출입구의 지도 위치를 확인하지 못했어요.');
        cache.set(gate.id,found);
      }
      if(token!==revision)return;
      point=found;$('originStatus').textContent=gate.label+' 출발 · 지도 장소: '+found.placeName;
      onChange(point);
    }catch(error){if(token===revision){$('originStatus').textContent=error.message+' 출입구 위치 다시 확인을 눌러 주세요.';onChange(null);}}
  }
  $('entrance').addEventListener('change',resolve);$('retryGate').onclick=resolve;
  // Defer notification until the caller has received this controller.
  const ready=Promise.resolve().then(resolve);
  return {get:()=>point,gate:()=>selected(),ready};
}
