import {createKakaoSDKLoader} from './kakao-map.mjs?v=20261209-compact1';
import {kakaoJavaScriptKey} from './map-config.js?v=20261209-compact1';
// 목적지 지도와 주차 위치 편집기가 SDK 요청 하나를 공유합니다.
export const loadKakaoSDK=createKakaoSDKLoader({appKey:kakaoJavaScriptKey});
