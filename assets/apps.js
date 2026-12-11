/* 系统管理 › 接入方管理（PRD 6.7.2）
 * 接入方列表 + 新建 / 编辑 / 重置密钥 / 停用
 * 减法清单 G1（Marvin 2026-12-10）：不做 API 调试台、调用审计页面；表单只保留
 * 名称、AppId / 密钥、AppId 前缀、负责人、允许发 OTP、回调地址、状态、备注。
 * 全部为演示数据 */

/* ================= 页面数据 ================= */
const AP_USERS = ['ken@', 'jay@', 'mia@', 'leo@', 'lily@', 'ann@', 'marvin@'];
const AP_EXTRA = {
  xl_01:  { remark: '星灵活动页通过 H5 SDK 配置触达；任务式 API 发送开赛提醒' },
  uc_01:  { remark: '注册欢迎 / 安全通知 / OTP' },
  rc_01:  { remark: '' },
  mms_01: { remark: '对接中，暂停' },
};
const AP_APPS = V2_APPS.map(a => Object.assign({
  prefix: a.prefix || a.appId.toUpperCase().replace(/_\d+$/, ''),
  allowOtp: a.allowOtp != null ? a.allowOtp : (a.cats || []).includes('OTP'),
}, a, AP_EXTRA[a.appId] || { remark: '' }));

/* ================= 通用小工具 ================= */
function apAppById(id) { return AP_APPS.find(a => a.appId === id); }
function apPad(n) { return String(n).padStart(2, '0'); }
function apSecret() {
  const c = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return 'sk_' + Array.from({ length: 32 }, () => c[Math.floor(Math.random() * c.length)]).join('');
}

/* ================= 接入方列表 ================= */
const apFilter = { name: '', status: '' };

function apRenderList() {
  const rows = AP_APPS.filter(a =>
    (!apFilter.name || a.name.includes(apFilter.name)) &&
    (!apFilter.status || a.status === apFilter.status));
  const body = document.getElementById('appRows');
  if (!rows.length) { body.innerHTML = '<tr><td colspan="8" class="v2-muted" style="text-align:center;padding:32px">暂无数据</td></tr>'; return; }
  body.innerHTML = rows.map(a => `<tr>
    <td><b>${esc(a.name)}</b></td>
    <td><code>${a.appId}</code></td>
    <td><code>${esc(a.prefix)}</code></td>
    <td>${esc(a.owner)}</td>
    <td>${a.allowOtp ? '<span class="tag tag-primary">是</span>' : '<span class="v2-muted">否</span>'}</td>
    <td class="ap-cb" title="${esc(a.callback)}">${a.callback ? esc(a.callback) : '<span class="v2-muted">-（只能查询）</span>'}</td>
    <td>${a.status === '启用' ? '<span class="tag tag-success">启用</span>' : '<span class="tag tag-gray">停用</span>'}</td>
    <td>
      <button class="link-btn" data-act="edit" data-id="${a.appId}">编辑</button>
      <button class="link-btn" data-act="secret" data-id="${a.appId}">密钥</button>
      <button class="link-btn ${a.status === '启用' ? 'link-btn-danger' : ''}" data-act="toggle" data-id="${a.appId}">${a.status === '启用' ? '停用' : '启用'}</button>
    </td></tr>`).join('');
  body.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => apRowAction(b.dataset.act, b.dataset.id)));
}

function apRowAction(act, id) {
  const app = apAppById(id);
  if (act === 'edit') apOpenForm(app);
  if (act === 'secret') apResetSecret(app);
  if (act === 'toggle') apToggle(app);
}

function apShowSecret(app, isReset) {
  const sec = apSecret();
  v2Modal({
    title: isReset ? '新密钥' : '接入方已创建',
    okText: '我已保存', hideCancel: true,
    body: `<div class="v2-callout warn"><i data-lucide="alert-triangle"></i><div>密钥仅显示这一次，关闭后无法再次查看，请立即复制并妥善保存。${isReset ? '重置后旧密钥 10 分钟内仍有效。' : ''}</div></div>
      <div class="desc-list">
        <div class="desc-item"><span class="desc-label">接入方</span><span>${esc(app.name)}</span></div>
        <div class="desc-item"><span class="desc-label">AppId</span><span><code>${app.appId}</code></span></div>
        <div class="desc-item"><span class="desc-label">AppId 前缀</span><span><code>${esc(app.prefix)}</code></span></div>
        <div class="desc-item"><span class="desc-label">密钥</span><span class="v2-flex"><code class="ap-secret" id="apSecretVal">${sec}</code><button class="btn btn-outline btn-sm" id="apCopy"><i data-lucide="copy"></i>复制</button></span></div>
      </div>`,
  });
  document.getElementById('apCopy').addEventListener('click', () => {
    try { navigator.clipboard && navigator.clipboard.writeText(sec).catch(() => {}); } catch (e) { /* 原型忽略 */ }
    showToast('密钥已复制');
  });
}

function apResetSecret(app) {
  v2Modal({
    title: '重置密钥', okText: '确认重置', danger: true,
    body: `<p>确认重置「${esc(app.name)}」（${app.appId}）的密钥？</p><p class="v2-hint">新密钥只显示一次；重置后旧密钥 10 分钟内仍有效，请在此期间完成替换。</p>`,
    onOk: () => { setTimeout(() => apShowSecret(app, true), 0); showToast('密钥已重置'); },
  });
}

function apToggle(app) {
  const off = app.status === '启用';
  v2Modal({
    title: off ? '停用接入方' : '启用接入方', okText: off ? '确认停用' : '确认启用', danger: off,
    body: off ? `<p>确认停用「${esc(app.name)}」？</p><p class="v2-hint">停用后该接入方的新调用（发送 / 查询 / H5 SDK）全部拒绝，已创建任务不受影响。</p>`
      : `<p>确认启用「${esc(app.name)}」？启用后按当前配置立即生效。</p>`,
    onOk: () => { app.status = off ? '停用' : '启用'; apRenderList(); showToast(off ? '已停用' : '已启用'); },
  });
}

/* ---------- 新建 / 编辑表单 ---------- */
let apEditing = null;

function apOpenForm(app) {
  apEditing = app || null;
  const a = app || { name: '', appId: '', prefix: '', owner: '', allowOtp: false, callback: '', status: '启用', remark: '' };
  document.getElementById('appDrawerTitle').textContent = app ? `编辑接入方 · ${app.name}` : '新建接入方';
  document.getElementById('appFormBody').innerHTML = `
    <div id="apFormErr"></div>
    <div class="v2-form ap-form">
      <label class="req">接入方名称</label><input class="input" id="fmName" maxlength="50" placeholder="请输入" value="${esc(a.name)}" data-char-count="off">
      <label class="req">AppId</label><div>${app ? `<code>${a.appId}</code> <span class="v2-hint">创建后不可改</span>` : '<span class="v2-muted">保存后系统生成</span>'}</div>
      <label class="req">AppId 前缀</label>${app
        ? `<div><code>${esc(a.prefix)}</code> <span class="v2-hint">创建后不可改</span></div>`
        : `<input class="input" id="fmPrefix" maxlength="8" placeholder="如 XL" value="" data-char-count="off" style="width:200px">`}
      <span class="v2-hint">全局唯一；同时作为 H5 SDK 任务code 前缀（如 ${esc(a.prefix || 'XL')}_20261210_001）</span>
      <label class="req">密钥</label><div class="v2-flex"><code>****************</code><span class="v2-hint">仅创建 / 重置时显示一次</span>${app ? '<button class="btn btn-outline btn-sm" id="fmReset" type="button">重置密钥</button>' : ''}</div>
      <label class="req">负责人</label><input class="input" id="fmOwner" list="apUsers" placeholder="选择对接负责人" value="${esc(a.owner)}" data-char-count="off">
      <span class="v2-hint">接收回调连续失败提醒</span>
      <label class="req">允许发 OTP</label><div class="v2-flex"><label class="v2-switch"><input type="checkbox" id="fmOtp" ${a.allowOtp ? 'checked' : ''}><span></span></label><span class="v2-hint" style="margin:0">开 → 可发消息类别 = OTP 的消息；关 → OTP 调用拒绝；营销不受此限制</span></div>
      <label>审批</label><span class="v2-hint" style="margin:0;align-self:center">不在触达配置：上游业务单需审批的，审批通过后才调用触达并传入审批人；无需审批的，审批人显示「无需审批」</span>
      <label>回调地址</label><input class="input" id="fmCallback" placeholder="接收任务级状态事件，https://…" value="${esc(a.callback)}" data-char-count="off">
      <span class="v2-hint">保存时连通性测试；留空不回调，只能查询</span>
      <label class="req">状态</label><div class="v2-flex"><label class="v2-switch"><input type="checkbox" id="fmStatus" ${a.status === '启用' ? 'checked' : ''}><span></span></label><span id="fmStatusTxt">${a.status}</span></div>
      <label>备注</label><textarea class="textarea" id="fmRemark" maxlength="500" placeholder="对接说明" data-char-count="off">${esc(a.remark)}</textarea>
    </div>
    <p class="v2-hint" style="margin-top:12px">速率不在表单配置：系统统一默认 50 次 / 秒，个别接入方由研发调整。</p>
    <datalist id="apUsers">${AP_USERS.map(u => `<option value="${u}">`).join('')}</datalist>`;
  document.getElementById('fmStatus').addEventListener('change', e => { document.getElementById('fmStatusTxt').textContent = e.target.checked ? '启用' : '停用'; });
  const rs = document.getElementById('fmReset');
  if (rs) rs.addEventListener('click', () => apResetSecret(apEditing));
  openDrawer('appDrawer');
  refreshIcons();
}

function apSaveForm() {
  const v = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
  const data = {
    name: v('fmName'), owner: v('fmOwner'), allowOtp: document.getElementById('fmOtp').checked,
    callback: v('fmCallback'), status: document.getElementById('fmStatus').checked ? '启用' : '停用', remark: v('fmRemark'),
  };
  if (!apEditing) data.prefix = v('fmPrefix').toUpperCase();
  const errs = [];
  if (!data.name) errs.push('请输入接入方名称');
  else if (AP_APPS.some(x => x.name === data.name && x !== apEditing)) errs.push('接入方名称已存在');
  if (!apEditing) {
    if (!/^[A-Z0-9]{2,8}$/.test(data.prefix)) errs.push('AppId 前缀需为 2–8 位大写字母 / 数字');
    else if (AP_APPS.some(x => x.prefix === data.prefix)) errs.push('前缀已存在');
  }
  if (!data.owner) errs.push('请选择负责人');
  if (data.callback && !/^https:\/\/\S+$/.test(data.callback)) errs.push('回调地址需为 https URL');
  const errBox = document.getElementById('apFormErr');
  if (errs.length) {
    errBox.innerHTML = `<div class="v2-callout danger" style="margin-bottom:16px"><i data-lucide="alert-circle"></i><div>${errs.join('；')}</div></div>`;
    refreshIcons(); document.getElementById('appFormBody').scrollTop = 0; return;
  }
  errBox.innerHTML = '';
  if (data.callback) showToast('回调地址连通性测试通过（HTTP 200 · 86 ms）');
  if (apEditing) {
    Object.assign(apEditing, data);
    closeDrawer('appDrawer');
    setTimeout(() => showToast('已保存，立即生效'), data.callback ? 1200 : 0);
  } else {
    const app = Object.assign({ appId: `${data.prefix.toLowerCase()}_01` }, data);
    AP_APPS.push(app);
    closeDrawer('appDrawer');
    apShowSecret(app, false);
  }
  apRenderList();
}

/* ================= 初始化 ================= */
function apBindStatic() {
  document.getElementById('createAppBtn').addEventListener('click', () => apOpenForm(null));
  document.getElementById('appSaveBtn').addEventListener('click', apSaveForm);
  document.getElementById('fQuery').addEventListener('click', () => { apFilter.name = document.getElementById('fName').value.trim(); apFilter.status = document.getElementById('fStatus').value; apRenderList(); });
  document.getElementById('fReset').addEventListener('click', () => {
    Object.assign(apFilter, { name: '', status: '' });
    document.getElementById('fName').value = ''; document.getElementById('fStatus').value = '';
    apRenderList();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  renderSidebar('reach', 'reach-admin');
  renderTopbar();
  if (!hasPerm('admin')) {
    showToast('无权限访问「接入方管理」');
    setTimeout(() => { location.href = 'index.html'; }, 1200);
    refreshIcons();
    return;
  }
  document.getElementById('appsMain').hidden = false;
  if (location.hash) history.replaceState(null, '', location.pathname + location.search); /* 旧 #api / #audit 链接回到列表 */
  apBindStatic();
  apRenderList();
  refreshIcons();
  bindDrawerClose();
});
