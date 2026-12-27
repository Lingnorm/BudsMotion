// SPDX-License-Identifier: GPL-3.0-only
(() => {
  'use strict';
  const strings = {
    local:['离线处理','Offline'],
    title:['固件生成器','Firmware builder'],
    lead:['用原厂 AVF1 在本机生成手势固件。文件不上传，工具不会连接耳机。','Turn a stock AVF1 file into gesture firmware locally. No uploads or device access.'],
    selectTitle:['选择固件文件','Choose a firmware file'],
    choose:['选择 .bin 文件','Select a .bin file'],
    dropInfo:['也可以把文件拖到这里','Or drop it here'],
    inspectTip:['已有本工具生成的 .bin？选择该文件即可复验。','To verify a saved build, choose the .bin you generated here.'],
    confirm:['我已核对耳机型号为 SM-R190，了解刷写可能造成永久失联。','I checked that my model is SM-R190 and understand flashing could permanently disable it.'],
    build:['生成固件','Build firmware'],
    reset:['重新选择','Start over'],
    details:['兼容范围','Compatibility'],
    device:['耳机型号','Earbuds'],
    revision:['· 初代','· first generation'],
    base:['原厂版本','Base firmware'],
    bytes:['文件大小','File size'],
    side:['LE 广播名','LE name'],
    auto:['生成时分配','Assigned on build'],
    warning:['实验固件','Experimental firmware'],
    risk:['原型仅在一副 SM-R190 rev0.2 上实测过。其他型号请勿使用。文件校验无法保证开机、蓝牙连接或故障恢复。','The prototype was tried on one rev0.2 pair. Never use on another model. Verification cannot guarantee boot, pairing or recovery.'],
    faqInput:['如何选择原厂文件？','Which stock file do I need?'],
    inputInfo:['请选择你有权使用的完整 FOTA_R190XXU0AVF1.bin。改名、解包后的分段、旧版或其他固件无法替代正确内容。原厂文件的 SHA-256 应为','Use a complete FOTA_R190XXU0AVF1.bin you are authorized to use. A renamed file, extracted segment or other version will fail. The required SHA-256 is'],
    faqPair:['为什么每次生成的文件都不同？','Why does each build differ?'],
    pairInfo:['每份文件都带有随机生成的低功耗蓝牙标识。请为每副耳机单独生成一份，双耳使用同一份，私下保存。重新生成后再刷入可能需要重新配对 LE。广播名仅用于在附近识别设备。','Each build gets a new random Bluetooth LE identity. Use one file for both earbuds of a single pair. Keep it private. Flashing a newly generated file may require pairing LE again. The advertised name is only a visual hint.'],
    faqScope:['能做哪些手势？复验能确认什么？','What do gestures and verification cover?'],
    scopeInfo:['左右转脸回正切歌，点头暂停或继续，仰头请求喜欢。喜欢需要普通蓝牙和 LE 连接及播放器支持，可能误触。复验检查文件结构、完整性和版本，不检测实物型号或当前设置。调档会复用关闭状态下的自定义环境音滑块。','Turn to skip, nod to pause or resume, and look up to request a like. Likes require audio and LE links plus player support. Gestures may fire accidentally. File checks cannot identify your physical hardware or settings. Tuning reuses disabled custom ambient sound sliders.'],
    working:['正在核对文件…','Checking file…'],
    making:['正在重排配置表并核对输出…','Repacking and verifying the output…'],
    stockTitle:['已核对原厂文件','Stock file verified'],
    validBase:['SM-R190 · AVF1 匹配','SM-R190 · AVF1 matched'],
    inputHash:['原厂文件 SHA-256','Stock SHA-256'],
    outputHash:['生成文件 SHA-256','Output SHA-256'],
    madeTitle:['生成完成','Build complete'],
    checkedTitle:['复验完成','Verification complete'],
    good:['STEP7424 校验通过','STEP7424 verified'],
    preSave:['7 个分段、823 行配置及完整文件均已校验。双耳用同一份，请勿分享生成结果。','All 7 segments, 823 rows and the full file passed. Keep this build private and use it for one pair only.'],
    rechecked:['7 个分段与整包内容均已核对。可将 SHA-256 与生成时记录的值比较。','All 7 segments and the complete image match. Compare the hash to the one recorded at build time.'],
    save:['保存 .bin 固件','Save .bin file'],
    again:['选择已保存的文件复验','Check a saved file'],
    copy:['复制','Copy'],
    copied:['已复制','Copied'],
    selectHash:['已选中，请手动复制','Selected for manual copy'],
    SIZE:['大小不符。请选择完整的 AVF1，文件应为 2,339,478 字节。','Wrong size. Select the complete 2,339,478-byte AVF1 file.'],
    BASE:['文件与原厂 AVF1 不匹配。请确认型号、版本和 SHA-256。','This file does not match stock AVF1. Check the model, version and SHA-256.'],
    IDENTITY:['LE 标识不匹配。请使用本工具生成的文件复验。','Unrecognized LE identity. Verify a file made by this tool.'],
    CRYPTO:['当前环境不支持本地校验。请用近期版本的桌面浏览器直接打开下载的 HTML。','Local checks are unavailable. Open the downloaded HTML in a recent desktop browser.'],
    PATCH:['内置补丁与生成器版本不匹配。请重新下载完整 HTML。','The embedded patch does not match. Download a fresh HTML file.'],
    invalid:['校验失败。请勿刷写此文件，请重新核对原厂版本和文件完整性。','Verification failed. Do not flash this file. Check the stock version and file integrity.'],
    single:['一次只能选择一个文件。','Choose one file at a time.'],
    read:['无法读取本地文件，请重新选择。','Could not read the local file. Select it again.'],
    boot:['内置补丁检查失败，请从项目发布页重新下载。','Embedded patch check failed. Download the file again from the release page.']
  };
  const $ = id => document.getElementById(id);
  const tr = key => strings[key][language];
  let language = 0, phase = 'pick', url = '', fileName = '', info = null;
  let bytes = null, alertKey = '', sequence = 0, copyTimer;
  const busy = () => phase === 'reading' || phase === 'building' || phase === 'failed';
  function render() {
    const ready = phase === 'stock', done = phase === 'built' || phase === 'checked';
    document.documentElement.lang = language ? 'en' : 'zh-Hans';
    $('lang').textContent = language ? '中文' : 'English';
    $('workTitle').dataset.t = ready ? 'stockTitle' : done ?
      (phase === 'built' ? 'madeTitle' : 'checkedTitle') : 'selectTitle';
    $('chooser').hidden = !!info;
    $('summary').hidden = !info;
    $('clear').hidden = !info || busy();
    $('prepare').hidden = done;
    $('finish').hidden = !done;
    $('drop').disabled = busy();
    $('agree').disabled = !ready;
    $('build').disabled = !ready || !$('agree').checked;
    $('build').querySelector('span').dataset.t = phase === 'building' ? 'making' : 'build';
    $('save').hidden = phase !== 'built';
    $('again').hidden = phase !== 'built';
    $('pairTip').dataset.t = phase === 'built' ? 'preSave' : 'rechecked';
    if (info) {
      $('badge').textContent = tr(done ? 'good' : 'validBase');
      $('name').textContent = fileName;
      $('hashTitle').textContent = tr(done ? 'outputHash' : 'inputHash');
      $('hash').textContent = info.sha256;
    }
    if (done) {
      delete $('le').dataset.t;
      $('le').textContent = info.name;
    } else $('le').dataset.t = 'auto';
    for (const el of document.querySelectorAll('[data-t]')) el.textContent = tr(el.dataset.t);
    const message = phase === 'reading' ? 'working' : alertKey;
    $('message').hidden = !message;
    $('message').classList.toggle('error',!!alertKey);
    $('message').textContent = message ? tr(message) : '';
  }
  function release() {
    if (url) URL.revokeObjectURL(url);
    url = '';
    $('save').removeAttribute('href');
    $('save').removeAttribute('download');
  }
  function reset(next='pick',error='') {
    sequence++;
    release();
    phase = next;
    alertKey = error;
    info = bytes = null;
    fileName = '';
    $('fileInput').value = '';
    $('agree').checked = false;
    $('hash').textContent = $('name').textContent = '';
    render();
  }
  const reason = err => Object.hasOwn(strings,err.code) ? err.code : 'invalid';
  async function pick(files) {
    if (busy() || !files.length) return;
    if (files.length !== 1) return reset('pick','single');
    const file = files[0];
    if (file.size !== BudsFirmware.SIZE) return reset('pick','SIZE');
    reset('reading');
    const version = sequence;
    let data;
    try {
      data = new Uint8Array(await file.arrayBuffer());
      const result = await BudsFirmware.inspect(data);
      if (version !== sequence) return;
      info = result;
      fileName = file.name;
      phase = info.kind === 'stock' ? 'stock' : 'checked';
      if (phase === 'stock') bytes = data;
      render();
      if (phase === 'stock') $('agree').focus();
      else $('clear').focus();
    } catch (err) {
      if (version === sequence) reset('pick',data ? reason(err) : 'read');
    }
  }
  $('lang').onclick = () => { language = 1-language; render(); };
  $('clear').onclick = () => { reset(); $('drop').focus(); };
  $('drop').onclick = $('again').onclick = () => {
    $('fileInput').value = '';
    $('fileInput').click();
  };
  $('fileInput').onchange = e => pick(e.target.files);
  $('agree').onchange = render;
  window.addEventListener('dragover',e => e.preventDefault());
  window.addEventListener('drop',e => e.preventDefault());
  $('drop').ondragover = () => $('drop').classList.add('over');
  $('drop').ondragleave = () => $('drop').classList.remove('over');
  $('drop').ondrop = e => {
    e.preventDefault();
    $('drop').classList.remove('over');
    pick(e.dataTransfer.files);
  };
  $('build').onclick = async () => {
    if (phase !== 'stock' || !$('agree').checked) return;
    phase = 'building';
    render();
    try {
      const result = await BudsFirmware.build(bytes,PATCH_TEXT);
      const blob = new Blob([result.bytes],{type:'application/octet-stream'});
      const saved = await BudsFirmware.inspect(await blob.arrayBuffer());
      if (saved.sha256 !== result.sha256) throw new Error('Blob mismatch');
      url = URL.createObjectURL(blob);
      $('save').href = url;
      $('save').download = saved.filename;
      bytes = null;
      info = saved;
      fileName = saved.filename;
      phase = 'built';
      render();
      $('save').focus();
    } catch (err) {
      reset('pick',reason(err));
    }
  };
  $('copy').onclick = async () => {
    if (!info) return;
    const label = $('copy').querySelector('span');
    clearTimeout(copyTimer);
    try {
      await navigator.clipboard.writeText(info.sha256);
      label.textContent = tr('copied');
    } catch {
      window.getSelection().selectAllChildren($('hash'));
      label.textContent = tr('selectHash');
    }
    copyTimer = setTimeout(() => { label.textContent = tr('copy'); }, 2000);
  };
  window.addEventListener('pagehide',release);
  window.addEventListener('pageshow',e => { if (e.persisted) reset(); });
  reset('reading');
  BudsFirmware.readPatch(PATCH_TEXT).then(() => reset()).catch(err => {
    reset('failed',err.code === 'CRYPTO' ? 'CRYPTO' : 'boot');
  });
})();
