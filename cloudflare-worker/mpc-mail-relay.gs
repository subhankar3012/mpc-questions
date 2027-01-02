// MPC handler. Shared builds wrap this source in an isolated function scope.
const props=PropertiesService.getScriptProperties()
const events=['test.preview','admin.login.challenge_failed','admin.login.failed','admin.login','admin.logout','admin.sessions.revoked','admin.login.new_device','admin.account.locked',
 'admin.login.failed_burst','admin.password.reset_requested','admin.password.changed',
 'admin.recovery.failed','admin.mfa.failed','operations.takedown','operations.failed','daily.digest']
function result(v){return ContentService.createTextOutput(JSON.stringify(v)).setMimeType(ContentService.MimeType.JSON)}
function hex(bytes){return bytes.map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('')}
function digest(v){return hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,v,Utilities.Charset.UTF_8))}
function doPost(e){
 const lock=LockService.getScriptLock()
 try{
  const {ts,nonce,body,sig}=JSON.parse(e.postData.contents)
  if(!Number.isSafeInteger(ts)||Math.abs(Date.now()-ts)>300000||!/^[a-f0-9]{64}$/.test(nonce)||typeof body!=='string'||body.length>65000||typeof sig!=='string'||sig.length!==64)return result({ok:false})
  if(!props.getProperty('MPC_RELAY_SECRET'))return result({ok:false})
  const expected=hex(Utilities.computeHmacSha256Signature(ts+'.'+nonce+'.'+body,props.getProperty('MPC_RELAY_SECRET'),Utilities.Charset.UTF_8))
  let mismatch=0
  for(let i=0;i<64;i++)mismatch|=expected.charCodeAt(i)^sig.charCodeAt(i)
  if(mismatch)return result({ok:false})
  const msg=JSON.parse(body)
  if(msg.app!=='mpc'||(!events.includes(msg.event)&&msg.event!=='relay.check')||!msg.key)return result({ok:false})
  if(!lock.tryLock(3500))return result({ok:false})
  const cache=CacheService.getScriptCache()
  if(cache.get(nonce))return result({ok:false})
  cache.put(nonce,'1',610)
  const recipient=props.getProperty('MPC_OWNER_EMAIL')
  if(!recipient||!/^[^@,;\s]+@[^@,;\s]+$/.test(recipient))return result({ok:false})
  if(msg.event==='relay.check'){
   const proof=hex(Utilities.computeHmacSha256Signature(nonce+'.mpc.'+recipient,props.getProperty('MPC_RELAY_SECRET'),Utilities.Charset.UTF_8))
   return result({ok:true,proof,available:MailApp.getRemainingDailyQuota()>0})
  }
  const key='mpc.sent.'+digest('mpc:'+msg.key)
  if(props.getProperty(key))return result({ok:true})
  if(!MailApp.getRemainingDailyQuota())return result({ok:false})
  if(props.getProperties && !cache.get('mpc.cleanup')){
   const all=props.getProperties()
   for(const name of Object.keys(all))if(name.startsWith('mpc.sent.')&&Number(all[name])<Date.now()-7*86400000)props.deleteProperty(name)
   cache.put('mpc.cleanup','1',21600)
  }
  const message=renderMail(msg,ts)
  MailApp.sendEmail({to:recipient,name:'MPC Questions',...message})
  props.setProperty(key,String(Date.now()))
  return result({ok:true})
 }catch(err){return result({ok:false})}finally{if(lock.hasLock())lock.releaseLock()}
}

function renderMail(msg,ts){
 const isDaily=msg.event==='daily.digest'
 const isTest=msg.event==='test.preview'
 const data=msg.data||{}
 const date=value=>Utilities.formatDate(new Date(value),'Asia/Kolkata','dd MMM yyyy, h:mm a')+' IST'
 const at=msg.occurredAt&&Number.isFinite(Date.parse(msg.occurredAt))?msg.occurredAt:ts
 const jobs=data.source==='syllabi'?'Syllabus extraction':'Paper OCR'
 const copy={
  'test.preview':['Test email','Automated alert test','The MPC Questions backend sent this test through Google Apps Script. No sign-in or password change occurred.','If you see this email, the test route reached your inbox. Automatic production alerts are still off.'],
  'admin.login.challenge_failed':['Sign-in blocked','Security check failed','A sign-in stopped before the password was checked. This attempt did not open the workspace.','If this was you, check the site address and verification setup. Otherwise, review recent activity for any successful sign-ins.'],
  'admin.login.failed':['Sign-in blocked','Password sign-in failed','The password step was unsuccessful. This attempt did not open the workspace.','If this was you, check your email and password. Otherwise, review recent sign-ins and keep your authenticator codes private.'],
  'admin.login.failed_burst':['Review activity','Three failed sign-ins','Three password attempts failed from the same network address in a 15-minute window.','If you forgot your password, use Forgot password on the admin sign-in page. If these attempts were unexpected, review Security activity.'],
  'admin.account.locked':['Temporary lock','Sign-in paused for 15 minutes','Five password attempts failed for this account from one network address.','Wait 15 minutes before trying again. If you did not try to sign in, check for unfamiliar successful sessions.'],
  'admin.login':['Account activity','Admin sign-in successful','A sign-in was confirmed after authenticator verification.','If this was you, no action is needed. Otherwise, open Security, sign out other sessions and change your password.'],
  'admin.login.new_device':['Review activity','New browser recognized','A verified sign-in used a browser we have not seen recently. Clearing browser data can also cause this alert.','If you do not recognize this sign-in, open Security, sign out other sessions and change your password.'],
  'admin.sessions.revoked':['Account activity','Other sessions signed out','A request to revoke other admin sessions was accepted.','If you did not request this, change your password and review your authenticator settings.'],
  'admin.logout':['Account activity','Sign-out requested','A sign-out was requested for an admin session.','If you signed out, no action is needed. Otherwise, review active sessions.'],
  'admin.password.reset_requested':['Account activity','Password reset requested','A recovery email was requested. This request alone does not change your password.','Use the latest recovery email only if you requested it. Otherwise, ignore the link and review your account activity.'],
  'admin.password.changed':['Review activity','Password changed','Your admin password was updated.','If you made this change, use your new password next time. Otherwise, recover the account immediately and sign out other sessions.'],
  'admin.recovery.failed':['Action needed','Recovery request failed','The email provider did not accept a password recovery request.','Check the recovery email configuration and delivery limits before requesting another link.'],
  'admin.mfa.failed':['Sign-in blocked','Authenticator verification failed','The authenticator step did not complete.','If this was you, use a fresh code from the selected authenticator. Otherwise, change your password and review your sessions.'],
  'operations.takedown':['Action needed','Takedown request received','A new removal request is waiting in the inbox.','Open Inbox, then Messages. Review the request and the affected paper before taking action.'],
  'operations.failed':['Action needed',jobs+' failed','A processing job needs review.','Open '+(data.source==='syllabi'?'Academics, then Syllabus queue':'Papers, then OCR queue')+'. Check the failure reason before retrying.'],
  'daily.digest':['Daily report','Your day at MPC Questions','Activity for the 24 hours ending at 9 PM IST.','Review pending items in Today, then check failed jobs. Unavailable means the count could not be read.']
 }
 const [label,title,summary,action]=copy[msg.event]
 const labels={uploads:'Papers submitted',approved:'Papers approved',ocrDone:'OCR completed',ocrFailed:'OCR failed',published:'Analyses published',issues:'Paper issues',messages:'Messages',logins:'Confirmed sign-ins',blockedChecks:'Blocked security check windows',locks:'Temporary locks',failedBursts:'Repeated sign-in failures',recoveries:'Reset requests',deployments:'Deployments'}
 const metrics=isDaily?Object.entries(labels).map(([key,name])=>[name,Number.isSafeInteger(data[key])?data[key]:'Unavailable']):[]
 const stamp=isDaily&&data.end?date(data.start)+' to '+date(data.end):date(at)
 const color=label==='Action needed'||label==='Sign-in blocked'||label==='Temporary lock'?'#a53519':'#194cc4'
 const footer='Open MPC Questions directly to review your account. Never share a password, recovery link or authenticator code.'
 const rows=metrics.map(([name,value])=>'<tr><td style="padding:9px 0;border-bottom:1px solid #e1e6ec">'+name+'</td><td align="right" style="border-bottom:1px solid #e1e6ec"><b>'+value+'</b></td></tr>').join('')
 const htmlBody='<div style="background:#f5f6f8;padding:20px 8px;font:15px/1.6 sans-serif;color:#10283d"><div style="max-width:520px;margin:auto;background:white;border:1px solid #d9dee5;border-radius:14px;padding:24px">'+
 '<b style="font-size:18px;color:#194cc4">MPC Questions</b><div style="margin-top:22px;color:'+color+';font-weight:bold">'+label+'</div>'+
 '<h1 style="font-size:24px;line-height:1.25;margin:6px 0">'+title+'</h1><div style="font-size:13px;color:#526274">'+stamp+'</div><p>'+summary+'</p>'+
 (rows?'<table width="100%" cellspacing="0" style="font-size:14px;color:#10283d">'+rows+'</table>':'')+
 '<div style="background:#f1f5ff;border-left:3px solid #245edb;margin:20px 0;padding:14px"><b>What to do next</b><br>'+action+'</div>'+
 '<div style="font-size:12px;color:#526274">'+footer+'</div></div></div>'
 return {subject:(isTest?'[TEST] ':'')+'MPC Questions | '+title,htmlBody,
   body:[label,title,stamp,'',summary,...metrics.map(([k,v])=>k+'  '+v),'','What to do next',action,'',footer].join('\n')}
}
