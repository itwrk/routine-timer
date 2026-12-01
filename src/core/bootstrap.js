/* ============ MEMORY END ============ */

renderHome();
renderQuickTimer();
restoreMealState();
if(rvtStoredData.recoveryKey)toast('⚠️ 保存データを読み込めませんでした。元のデータはこの端末に復旧用として保管し、自動同期を停止しました。');
if(rvtSyncSetupError)toast(rvtSyncSetupError);
if(D.activeBoredom)startBoredomTimer();
expireOldOpenUrges();
/* タブ復帰時にクラウドから自動取得（両端末を開きっぱなしでも古いまま書かないため） */
let lastFocusPull=0;
function autoPullOnFocus(){
  if(!(D.settings.autoSync&&(D.settings.syncUrl||'').trim()))return;
  if(hasVisibleDataEditor())return; // 画面に見えている入力中の下書きを同期で消さない
  const runEl=document.getElementById('run');
  if(runEl&&runEl.classList.contains('active'))return;   // ルーチン実行中は触らない
  if(D.activeStopwatch)return; // 1ボタン計測中は開始端末の状態を維持
  if(D.activeBoredom)return; // チャレンジ中は開始端末の状態を維持
  if(memoryState.playing||memoryState.generation||memoryState.driveUpload)return; // 暗記音声の再生・生成を同期描画で中断しない
  if(Date.now()-lastFocusPull<45000)return;
  lastFocusPull=Date.now();
  syncPull(true);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)autoPullOnFocus();});
window.addEventListener('focus',autoPullOnFocus);
window.addEventListener('pageshow',autoPullOnFocus);
setInterval(()=>{
  const home=document.getElementById('scr-home');
  if(home&&home.classList.contains('active')){if(!checkItemMemoDrafts.size)renderHabits();renderJourneyCard();}
},30000);
if(D.settings.autoSync&&(D.settings.syncUrl||'').trim())syncPull(true);
