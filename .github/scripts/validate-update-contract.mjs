import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';

const read = file => readFileSync(file, 'utf8');
export function inputs(){
  return {
    html: read('index.html'), sw: read('sw.js'),
    release: JSON.parse(read('release.json')),
    history: JSON.parse(read('release-history.json')).releases
  };
}

function between(text, start, end){
  const a = text.indexOf(start), b = text.indexOf(end, a + start.length);
  return a < 0 || b < 0 ? '' : text.slice(a,b);
}
function unique(text, token){
  const pos = text.indexOf(token);
  return pos >= 0 && text.indexOf(token, pos + token.length) < 0;
}
function identity(text, key){
  const matches = [...text.matchAll(new RegExp('^const ' + key + "='([^']+)';", 'gm'))];
  return matches.length === 1 ? matches[0][1] : null;
}

// Check the published program, independent of source layout. The accompanying
// protocol, failure and browser tests exercise these branches with live events.
export function violations({html,sw,release,history}){
  const failures = [];
  const require = (condition, name) => { if (!condition) failures.push(name); };
  const version = identity(html,'APP_VERSION');
  const cache = identity(sw,'CACHE_NAME');
  const generation = Number(cache?.match(/^moy-zikr-pro-v([1-9]\d*)$/)?.[1]);
  const patch = Number(version?.match(/^1\.2\.([1-9]\d*)$/)?.[1]);
  require(Number.isSafeInteger(patch) && patch >= 127 && version === identity(sw,'APP_VERSION') &&
    version === release.version, 'version mismatch or rollback');
  require(Number.isSafeInteger(generation) && generation >= 278 &&
    (patch === 127) === (generation === 278), 'cache generation');
  require(release.showChanges === true && release.title?.trim() && Array.isArray(release.changes) &&
    release.changes.length && release.changes.every(s => typeof s === 'string' && s.trim()), 'visible release notes');
  const visible = history.filter(entry => entry.visibility !== 'internal');
  require(isDeepStrictEqual(visible[0],release) && visible[1]?.version === release.previousVersion &&
    new Set(visible.map(row=>row.version)).size === visible.length, 'public release history');

  const code = between(html, 'function workerRelease(', '\nrender();');
  const later = between(code, "$('appUpdateLater').onclick=", "$('appUpdateModal').addEventListener");
  const now = between(code, "$('appUpdateNow').onclick=", "navigator.serviceWorker?.addEventListener('controllerchange'");
  const finish = between(code, 'function finishApprovedAppUpdate(', 'function reportAppUpdateFailure(');
  for (const id of ['appUpdateNow','appUpdateLater','manualAppUpdate']){
    const token = 'id="'+id+'"';
    const button = html.match(new RegExp('<button [^>]*'+token+'[^>]*>[^<]+</button>'))?.[0];
    require(unique(html,token) && button && !/disabled|hidden|display:\s*none/i.test(button)
      && unique(code,"$('"+id+"').onclick="), id);
  }
  require(unique(html,'id="appUpdateModal"') &&
    html.includes('id="appBuildVariant" class="mzpDataValue">Основная</strong>'), 'update UI');
  require(unique(code,' recordInstalledAppVersion(APP_VERSION);') &&
    unique(code,'refreshWorkerLabel(registration);') && unique(code,'navigator.serviceWorker.ready.then(refreshWorkerLabel);') &&
    unique(code,"serviceWorker.register('./sw.js', { updateViaCache: 'none' })"), 'startup and registration');
  require(later.includes('snoozeAppUpdate(pendingAppRelease.version)') && later.includes('closeAppUpdateModal()') &&
    !/reload|postMessage|\.click\(/.test(later) && code.includes("sessionStorage.setItem('mzp_update_snoozed_version'") &&
    code.includes("sessionStorage.removeItem('mzp_update_snoozed_version')"), 'session deferral and manual retry');
  require(code.includes('candidateVersion!==release.version') && code.includes('!isNewerAppRelease(release.version)') &&
    now.includes('worker!==verifiedWaitingWorker') && now.includes('event.data.version!==expected') &&
    now.includes("type:waiting?'MZP_SKIP_WAITING':'MZP_APPROVE_UPDATE',version:expected") &&
    unique(code,'appUpdateReloadApproved=true') && now.includes('appUpdateReloadApproved=true'), 'verified consent');
  require(unique(code,'location.reload()') && finish.includes('location.reload()') &&
    finish.includes('!appUpdateReloadApproved') && finish.includes("worker.state!=='activated'") &&
    finish.includes('navigator.serviceWorker.controller!==worker'), 'controlled restart');
  require(!/\b(?:localStorage\s*\.\s*(?:clear|removeItem)|indexedDB\s*\.\s*deleteDatabase)\s*\(/.test(code+sw), 'user storage');

  const message = between(sw,"self.addEventListener('message'",'function generation(');
  require(sw.includes('const canonicalMigrations=new Set();') && !sw.includes('AUTO_APPROVE_VERSION') &&
    unique(sw,'await installLegacyConsentBridge();') && sw.includes('mzp-legacy-consent-bridge-v2') &&
    sw.includes('await historicalShell('), 'legacy compatibility');
  require(message.includes("type==='MZP_GET_VERSION'") && message.includes("type==='MZP_APPROVE_UPDATE'") &&
    message.includes('expected!==APP_VERSION') && unique(sw,'writeApprovedVersion(APP_VERSION)') &&
    unique(sw,'self.skipWaiting(') && /await writeApprovedVersion\(APP_VERSION\);\s*if\(type==='MZP_SKIP_WAITING'\)await self\.skipWaiting\(\)/.test(message),
    'versioned worker consent before activation');
  require(sw.includes("store.put(version,'approvedVersion')") && sw.includes('isNewerVersion(previous.result)') &&
    sw.includes('if(approved&&isNewerVersion(approved))throw') && sw.includes('if(await readApprovedVersion()!==APP_VERSION') &&
    sw.includes("cache.put('./pending-shell',shell)") && sw.includes('event.respondWith(navigationResponse())'), 'offline and rollback protection');
  const restore = between(sw,'async function restoreApprovedShell()', 'async function approvedShell()');
  require(sw.includes("store.put(digest,'approvedShellSHA256')") &&
    restore.includes('if(!digest)return null') && restore.includes('await shellDigest(response.clone())!==digest') &&
    restore.includes('if(await readApprovedVersion()!==APP_VERSION)return null') &&
    sw.includes('previous?.version!==release.previousVersion'), 'verified cache recovery');
  return failures;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url){
  const bundle = inputs();
  const failures = violations(bundle);
  if (failures.length){
    console.error('Update contract failed:', failures.join(', '));
    process.exitCode = 1;
  } else console.log('Update contract OK', bundle.release.version);
}
