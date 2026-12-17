{
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* serviços padrão de toda conta nova. Em "Personalizar", cada profissional troca o nome, escolhe em quanto
   tempo cada um volta (dias; 0 = não volta), diz como falar na mensagem (do seu / da sua) e cria os seus */
const SVC0 = [
  {id: 'corte', nome: 'Corte de cabelo', dias: 30, g: 'o', fala: 'corte'},
  {id: 'barba', nome: 'Barba', dias: 15, g: 'a'},
  {id: 'barboterapia', nome: 'Barboterapia', dias: 15, g: 'a'},
  {id: 'sobrancelha', nome: 'Sobrancelha', dias: 0, g: 'a'},
  {id: 'quimica', nome: 'Química', dias: 45, g: 'a'}
];
const DEF_TPL = [
  'Fala, {nome}! Aqui é o Rodriggo, da Trois. Já passou {resumo}. Bora deixar em dia? Me chama que te passo os horários.',
  'E aí, {nome}, tudo certo? Passando pra lembrar que já são {resumo}. Quer que eu separe um horário pra você essa semana?',
  'Opa, {nome}! Como você tá? Lembrei de você aqui na Trois: já faz {resumo}. Vamos marcar?',
  'Salve, {nome}! Já faz {resumo}. Quando quiser voltar pra cadeira, é só me responder aqui.',
  'Oi, {nome}! Rodriggo aqui. Já são {resumo}, agora é a hora certa de retocar. Qual o melhor dia pra você?',
  '{nome}, tudo bem por aí? Já passou {resumo}. Tenho uns horários bons essa semana, quer que eu reserve um?'
].join('\n');
const DEF_BDAY = [
  'Parabéns, {nome}! 🎉 Hoje o dia é seu, e a gente da Trois não podia deixar passar: você é especial pra nós. Que esse novo ciclo venha cheio de coisa boa! Abraço, Rodriggo.',
  'Feliz aniversário, {nome}! Passando pra te desejar um dia incrível e dizer que é sempre um prazer te receber aqui. Você é especial pra gente. Tudo de bom!',
  '{nome}, hoje é seu dia! Que venha um ano de saúde, conquistas e muito estilo. Obrigado por fazer parte da nossa história. Você é especial pra nós. Abraço!'
].join('\n');
const DEF_AG1 = [
  'Oi, {nome}! Passando pra confirmar seu horário {quando} aqui na Trois. Tá de pé?',
  'Fala, {nome}! Lembrete: te espero {quando} pra {servico}. Se precisar mudar, me avisa.',
  'E aí, {nome}! Seu horário tá reservado {quando}. Qualquer imprevisto é só me chamar.'
].join('\n');
const DEF_AG2 = [
  'Opa, {nome}! Só lembrando do seu horário {quando}. Te espero aqui na Trois!',
  '{nome}, tudo certo pra {quando}? Já tá tudo pronto pra você.',
  'Fala, {nome}! Hoje é dia: te espero {quando}. Até já!'
].join('\n');
const DEF_SUM = [
  'Oi, {nome}! Faz tempo que você não aparece: já são {resumo}. Sentimos sua falta aqui na Trois. Quer que eu guarde um horário pra você?',
  '{nome}, tudo bem? Rodriggo aqui. Já faz {resumo} e lembrei de você. Se quiser voltar, tenho horários essa semana, é só responder.',
  'E aí, {nome}! Faz um tempão, {resumo}. Bora renovar o visual? Te encaixo no dia que for melhor pra você.'
].join('\n');
const CFG0 = {tpl: DEF_TPL, bday: DEF_BDAY, cycle: 30, ag1: DEF_AG1, ag2: DEF_AG2, sum: DEF_SUM};
let clients = [], trash = [], cfg = {...CFG0}, store = null, editing = null, atFor = null;
let soInc = false; /* lista de clientes mostrando só as fichas incompletas */

/* ---------- datas e textos ---------- */
const today = () => { const d = new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const dnum = s => { const [y,m,d] = s.split('-').map(Number); return Math.round(Date.UTC(y,m-1,d)/864e5); };
const since = s => dnum(today()) - dnum(s);
const br = s => s ? s.split('-').reverse().join('/') : '';
const parseBr = s => { const m = String(s).trim().match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/); if (!m) return /^\d{4}-\d{2}-\d{2}$/.test(String(s).trim()) ? String(s).trim() : null; const y = m[3].length === 2 ? '20'+m[3] : m[3]; return y+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0'); };
const parseNiver = s => { const m = String(s||'').trim().match(/^(\d{1,2})[\/.-](\d{1,2})/); if (!m) return ''; const d = +m[1], mo = +m[2]; return d>=1&&d<=31&&mo>=1&&mo<=12 ? String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0') : ''; };
const showNiver = s => s ? s.split('-').reverse().join('/') : '';
const daysToNiver = s => { if (!s) return 999; const t = today(), y = +t.slice(0,4); let n = dnum(y+'-'+s) - dnum(t); if (n < 0) n = dnum((y+1)+'-'+s) - dnum(t); return n; };
const phone = t => { let d = String(t).replace(/\D/g,''); if (d.length === 10 || d.length === 11) d = '55'+d; return d; };
const showTel = d => { const m = d.match(/^55(\d{2})(\d{4,5})(\d{4})$/); return m ? `(${m[1]}) ${m[2]}-${m[3]}` : d; };
const first = n => String(n).trim().split(/\s+/)[0] || '';
const lista = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' e ' + a.at(-1) : (a[0] || '');
/* ficha incompleta: dá para cadastrar só com o nome ou só com o número e completar depois */
const nomeDe = c => c.nome || (c.tel ? showTel(c.tel) : 'Sem nome');
const quem = c => c.nome ? first(c.nome) : c.tel ? showTel(c.tel) : 'Cliente';
const FALTA_K = ['niver', 'nome', 'tel'], FALTA = {niver: 'o aniversário', nome: 'o nome', tel: 'o número'};
const faltando = c => c ? FALTA_K.filter(k => !c[k]) : [];
const faltaTxt = c => { const f = faltando(c).map(k => FALTA[k]); return !f.length ? '' : f.length > 1 ? 'Faltam ' + f.slice(0, -1).join(', ') + ' e ' + f.at(-1) : 'Falta ' + f[0]; };
const byNome = (a, b) => (!a.nome - !b.nome) || nomeDe(a).localeCompare(nomeDe(b), 'pt');
/* sem nome, a mensagem sai sem ele: "Oi {nome}, tudo bem?" vira "Oi, tudo bem?" */
const putNome = (t, n) => n ? t.replaceAll('{nome}', n) : t
  .replace(/,?[ \t]*\{nome\}(?=[ \t]*[,!.?])/g, '').replace(/[ \t]*\{nome\}/g, '')
  .replace(/^[ \t]*[,!][ \t]*/gm, '').replace(/^\p{Ll}/gmu, m => m.toUpperCase());
const SVC_ID = /^[a-z0-9_]{1,24}$/;
const svcList = () => Array.isArray(cfg.servicos) && cfg.servicos.length ? cfg.servicos : SVC0;
const svcAtivos = () => svcList().filter(s => !s.off);
const svcById = id => svcList().find(s => s.id === id) || SVC0.find(s => s.id === id) || {id, nome: id, dias: 0, g: 'o', off: true};
const minus = t => /^\p{Lu}{2}/u.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1);
const fala = s => s.fala || minus(s.nome);
const artigo = s => (s.g === 'a' ? 'a ' : 'o ') + fala(s);
const posse = s => (s.g === 'a' ? 'da sua ' : 'do seu ') + fala(s);
const svcHue = k => { const i = svcList().findIndex(s => s.id === k); return [150, 32, 205, 280, 345, 95, 15, 250, 180, 60][(i < 0 ? hash(k) : i) % 10]; };
const svcOf = c => (c.serv && c.serv.length ? c.serv : ['corte']);
const svcText = c => lista(svcOf(c).map(k => artigo(svcById(k))));
const svcNames = c => svcOf(c).map(k => svcById(k).nome).join(' + ');
const lines = t => String(t).split('\n').map(l => l.trim()).filter(Boolean);
const hash = s => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
/* escolhe uma mensagem diferente da última que esse cliente recebeu */
const pick = (list, last, seed) => { const n = list.length; if (n < 2) return 0; if (last == null || last < 0 || last >= n) return hash(seed) % n; return (last + 1 + hash(seed) % (n - 1)) % n; };
const fill = (t, c) => putNome(t, first(c.nome)).replaceAll('{resumo}', plural(since(c.ult)) + ' ' + posse(svcById(svcOf(c)[0]))).replaceAll('{dias}', since(c.ult)).replaceAll('{servico}', svcText(c));
/* um relógio para cada serviço que tem volta (chave = serviço); o ciclo de cada cliente pode ser diferente do padrão */
const ritmo = c => {
  const r0 = c && c.ritmo && typeof c.ritmo === 'object' ? c.ritmo : null, s = svcOf(c || {});
  if (!r0) { const k = s.find(x => svcById(x).dias > 0) || 'corte'; return {[k]: {cic: c?.cic || svcById(k).dias || 30, ult: c?.ult || today(), avisado: c?.avisado || '', ultMsg: c?.ultMsg ?? null}}; }
  if (!('cabelo' in r0)) return r0;
  /* formato antigo (relógios "cabelo" e "barba"): vira o relógio do serviço que ele faz */
  const r = {};
  if (r0.cabelo) r[s.includes('corte') || !s.includes('quimica') ? 'corte' : 'quimica'] = r0.cabelo;
  if (r0.barba) r[s.includes('barba') || !s.includes('barboterapia') ? 'barba' : 'barboterapia'] = r0.barba;
  return r;
};
const ordem = k => { const i = svcList().findIndex(s => s.id === k); return i < 0 ? 99 : i; };
const relogios = r => Object.keys(r).filter(k => r[k] && r[k].cic).sort((a, b) => ordem(a) - ordem(b));
const items = c => { const r = ritmo(c); return relogios(r).filter(k => !svcById(k).off).map(k => ({c, k, cic: r[k].cic, ult: r[k].ult || c.ult, avisado: r[k].avisado || '', ultMsg: r[k].ultMsg ?? null})); };
const derive = r => { const act = relogios(r); return act.length ? {ult: act.map(k => r[k].ult).filter(Boolean).sort().at(-1), cic: Math.min(365, Math.max(5, r[act[0]].cic))} : {}; };
const trkText = it => artigo(svcById(it.k));
/* "45 dias do seu corte e 10 dias da sua barba" */
const trkNoun = it => posse(svcById(it.k));
const plural = n => n + (n === 1 ? ' dia' : ' dias');
const resumo = its => lista(its.map(it => `${plural(since(it.ult))} ${trkNoun(it)}`));
const msgIdx = (av, L = cfg.tpl) => pick(lines(L), av.its[0].ultMsg, av.c.id + av.its.map(it => it.k + it.ult).join(''));
const msgFor = (av, L = cfg.tpl) => { const its = av.its, t = lines(L)[msgIdx(av, L)] || '';
  return putNome(t, first(av.c.nome)).replaceAll('{resumo}', resumo(its))
    .replaceAll('{dias}', Math.max(...its.map(it => since(it.ult)))).replaceAll('{servico}', lista(its.map(trkText))); };
/* junta os serviços atrasados do mesmo cliente num aviso só */
const group = list => { const m = new Map(); list.forEach(it => { if (!m.has(it.c.id)) m.set(it.c.id, {c: it.c, its: []}); m.get(it.c.id).its.push(it); }); return [...m.values()]; };
const avOver = av => Math.max(...av.its.map(overdue));
const bdIdx = c => pick(lines(cfg.bday), c.ultMsgNiver, c.id + today().slice(0,4));
const waLink = (c, text) => 'https://wa.me/' + c.tel + '?text=' + encodeURIComponent(text);

/* ---------- armazenamento: Supabase ---------- */
const sb = supabase.createClient('https://sccbmjrlcafopawyscwv.supabase.co', 'sb_publishable_arVBHFX8DDSG42VLpsTR9g_-0i-bZa3');
let session = null;
const newId = () => crypto.randomUUID();
const toRow = o => ({niver: o.niver || null, nome: o.nome, tel: o.tel, ult: o.ult, cic: o.cic, obs: o.obs || null, serv: o.serv && o.serv.length ? o.serv : ['corte'], avisado: o.avisado || null, niver_enviado: o.niverEnviado || null, ult_msg: o.ultMsg ?? null, ult_msg_niver: o.ultMsgNiver ?? null, fotos: o.fotos || {}, fotos_marca: o.fotosMarca || {}, ritmo: o.ritmo || null, notas: o.notas || {}, agenda: o.agenda || null, visitas: Array.isArray(o.visitas) ? o.visitas : null, apagado_em: o.apagadoEm || null, lgpd: o.lgpd && Object.keys(o.lgpd).length ? o.lgpd : null, atualizado_em: new Date().toISOString()});
const fromRow = r => ({id: r.id, niver: r.niver || '', nome: r.nome || '', tel: r.tel || '', ult: r.ult, cic: r.cic, obs: r.obs || '', serv: r.serv, avisado: r.avisado || '', niverEnviado: r.niver_enviado || '', ultMsg: r.ult_msg, ultMsgNiver: r.ult_msg_niver, fotos: r.fotos || {}, fotosMarca: r.fotos_marca || {}, ritmo: r.ritmo || null, notas: r.notas || {}, agenda: r.agenda || null, visitas: Array.isArray(r.visitas) ? r.visitas : null, apagadoEm: r.apagado_em || '', lgpd: r.lgpd && typeof r.lgpd === 'object' ? r.lgpd : {}});
function status(t) { const s = $('#status'); s.hidden = !t; s.textContent = t || ''; }
let loading = false;
async function loadAll() {
  if (loading) return; loading = true;
  const timer = setTimeout(() => status('Demorando para carregar. Verifique a internet.'), 10000);
  try {
    const {data, error} = await sb.from('clientes').select('*');
    if (error) throw error;
    split(data.map(fromRow));
    const {data: c} = await sb.from('config').select('*').maybeSingle();
    if (c) { const x = c.extra || {}; cfg = {tpl: c.tpl || cfg.tpl, bday: c.bday || cfg.bday, cycle: c.cycle || cfg.cycle, ag1: x.ag1 || cfg.ag1, ag2: x.ag2 || cfg.ag2, sum: x.sum || cfg.sum,
      servicos: okServicos(x.servicos), espaco: typeof x.espaco === 'string' ? x.espaco.slice(0, 40) : '', tema: TEMAS[x.tema] ? x.tema : ''}; }
    aplicaVisual();
    status('');
  } catch (e) { status('Não consegui carregar seus clientes (' + (e.message || 'erro') + ').'); }
  clearTimeout(timer); loading = false; render(); purgeOld(); carregarAvisos();
}
/* clientes ativos e clientes na lixeira */
function split(all) { clients = all.filter(c => !c.apagadoEm); trash = all.filter(c => c.apagadoEm); }
store = {
  put: async (id, o) => {
    if (id === 'cfg') {
      const extra = {ag1: o.ag1, ag2: o.ag2, sum: o.sum, ...(o.servicos ? {servicos: o.servicos} : {}), ...(o.espaco ? {espaco: o.espaco} : {}), ...(o.tema ? {tema: o.tema} : {})};
      const {error} = await sb.from('config').upsert({owner: session.user.id, tpl: o.tpl, bday: o.bday, cycle: Math.min(365, Math.max(5, o.cycle || 30)), extra, atualizado_em: new Date().toISOString()});
      if (error) toast('Não salvou: ' + error.message);
      return;
    }
    const row = {id, ...toRow(o)}, before = [clients, trash];
    const all = [...clients, ...trash], i = all.findIndex(c => c.id === id);
    if (i >= 0) all[i] = fromRow(row); else all.push(fromRow(row));
    split(all); render();
    const {error} = await sb.from('clientes').upsert(row);
    if (error) { [clients, trash] = before; render(); toast('Não salvou: ' + error.message); return false; }
    return true;
  },
  del: async (id, quiet) => {
    const before = [clients, trash]; split([...clients, ...trash].filter(c => c.id !== id)); render();
    const {error} = await sb.from('clientes').delete().eq('id', id);
    if (error) { [clients, trash] = before; render(); if (!quiet) toast('Não apagou: ' + error.message); return false; }
    return true;
  }
};

/* ---------- login ---------- */
const TERMOS_VERSAO = '2026-12-14';
const GOOGLE_ON = true; /* botão do Google; precisa estar configurado no Supabase para funcionar */
let authMode = 'in', busy = false;
const passOk = p => p.length >= 8 && /[A-Za-zÀ-ÿ]/.test(p) && /\d/.test(p);
function showAuth(on) { $('#auth').hidden = !on; $('#app').hidden = on; }
function setMode(m) {
  authMode = m;
  $('#tabIn').setAttribute('aria-selected', m === 'in'); $('#tabUp').setAttribute('aria-selected', m === 'up');
  $('#pass2Wrap').hidden = m !== 'up'; $('#aPass2').required = m === 'up';
  $('#aPass').autocomplete = m === 'up' ? 'new-password' : 'current-password';
  $('#aGo').textContent = m === 'up' ? 'Criar minha conta' : 'Entrar';
  $('#aGoogle').hidden = !GOOGLE_ON; $('#ouSep').hidden = !GOOGLE_ON;
  $('#aForgot').hidden = m !== 'in';
  if (!$('#aMsg').dataset.keep) $('#aMsg').textContent = ''; $('#aMsg').dataset.keep = '';
  $('#aResend').hidden = true;
}
$('#tabIn').addEventListener('click', () => setMode('in'));
$('#tabUp').addEventListener('click', () => setMode('up'));
setMode('in');
let recovering = false;
function showRecovery() {
  recovering = true; showAuth(true);
  $('#authForm').hidden = true; $('#aGoogle').hidden = true; $('#ouSep').hidden = true;
  document.querySelector('.atabs').hidden = true; $('#recForm').hidden = false;
  setTimeout(() => $('#rPass').focus(), 50);
}
sb.auth.onAuthStateChange((ev, s) => {
  const had = session; session = s;
  if (ev === 'PASSWORD_RECOVERY') return showRecovery();
  if (recovering && ev !== 'SIGNED_OUT') return;
  if (s) { showAuth(false); if (!had) loadAll(); }
  else {
    /* saiu da conta: nada da conta anterior fica na tela nem na memória do app */
    closeSheets(); showAuth(true); clients = []; trash = []; cfg = {...CFG0}; soInc = false; psDraft = null; edCyc = {};
    $('#q').value = ''; $('#acZap').value = ''; $('#acDanger').open = false; aplicaVisual(); go('chamar'); render(); avisos = null; desenharAvisos();
  }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && session) loadAll(); });
$('#authForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (busy) return;
  const email = $('#aEmail').value.trim().toLowerCase(), pass = $('#aPass').value, msg = $('#aMsg');
  if (pass.length < 6) { msg.textContent = 'A senha precisa ter pelo menos 6 caracteres.'; return; }
  if (authMode === 'up' && !passOk(pass)) { msg.textContent = 'Crie uma senha com pelo menos 8 caracteres, misturando letras e números.'; return; }
  if (authMode === 'up' && pass !== $('#aPass2').value) { msg.textContent = 'As duas senhas não são iguais.'; return; }
  if (authMode === 'up' && !$('#aTerms').checked) { msg.textContent = 'Para criar a conta, marque que você aceita os Termos de uso e a Política de privacidade.'; return; }
  busy = true; $('#aGo').disabled = true; $('#aResend').hidden = true;
  msg.textContent = authMode === 'up' ? 'Criando sua conta…' : 'Entrando…';
  try {
    if (authMode === 'up') {
      const r = await sb.auth.signUp({email, password: pass, options: {emailRedirectTo: location.origin, data: {aceite_termos: new Date().toISOString(), versao_termos: TERMOS_VERSAO}}});
      if (r.error) throw r.error;
      if (r.data.session) msg.textContent = '';
      else if (r.data.user && r.data.user.identities && r.data.user.identities.length === 0) { msg.textContent = 'Esse e-mail já tem conta. Use a aba Entrar.'; }
      else { msg.textContent = `Pronto! Mandamos um link de confirmação para ${email}. Abra o e-mail, toque em confirmar e depois volte aqui para entrar.`; $('#aResend').hidden = false; }
    } else {
      const r = await sb.auth.signInWithPassword({email, password: pass});
      if (r.error) throw r.error;
      msg.textContent = '';
    }
  } catch (err) {
    const m = err.message || '';
    if (/not confirmed/i.test(m)) { msg.textContent = 'Seu e-mail ainda não foi confirmado. Procure o e-mail de confirmação (veja também o spam).'; $('#aResend').hidden = false; }
    else if (/Invalid login/i.test(m)) msg.textContent = 'E-mail ou senha incorretos. Ainda não tem conta? Use a aba Criar conta.';
    else if (/already registered/i.test(m)) msg.textContent = 'Esse e-mail já tem conta. Use a aba Entrar.';
    else if (/rate limit|security purposes/i.test(m)) msg.textContent = 'Muitas tentativas seguidas. Espere um minuto e tente de novo.';
    else msg.textContent = 'Não deu certo: ' + m;
  }
  busy = false; $('#aGo').disabled = false;
});
$('#aResend').addEventListener('click', async () => {
  const email = $('#aEmail').value.trim().toLowerCase();
  if (!email) return;
  $('#aResend').disabled = true;
  const r = await sb.auth.resend({type: 'signup', email, options: {emailRedirectTo: location.origin}});
  $('#aMsg').textContent = r.error ? 'Não reenviou: ' + r.error.message : 'E-mail reenviado para ' + email + '.';
  setTimeout(() => $('#aResend').disabled = false, 30000);
});
$('#aGoogle').addEventListener('click', async () => {
  $('#aGoogle').disabled = true; $('#aMsg').textContent = 'Abrindo o Google…';
  const {error} = await sb.auth.signInWithOAuth({provider: 'google', options: {redirectTo: location.origin}});
  if (error) {
    $('#aGoogle').disabled = false;
    $('#aMsg').textContent = /provider is not enabled|not enabled/i.test(error.message)
      ? 'O login com Google ainda não está ativado nesta conta.'
      : 'Não consegui abrir o Google: ' + error.message;
  }
});
/* se o Google voltar com erro (provedor desligado, endereço não liberado), mostra na tela */
(function oauthError() {
  const h = new URLSearchParams(location.hash.slice(1)), s = new URLSearchParams(location.search);
  const desc = h.get('error_description') || s.get('error_description') || h.get('error') || s.get('error');
  if (!desc) return;
  const msg = $('#aMsg'); msg.dataset.keep = '1';
  msg.textContent = /redirect|redirect_uri|requested path is invalid/i.test(desc)
    ? 'O endereço deste site ainda não foi liberado no Supabase para o login com Google.'
    : 'Login com Google não concluído: ' + decodeURIComponent(desc).replace(/\+/g, ' ');
  history.replaceState(null, '', location.pathname);
})();
$('#aForgot').addEventListener('click', async () => {
  const email = $('#aEmail').value.trim().toLowerCase(), msg = $('#aMsg');
  if (!/.+@.+\..+/.test(email)) { msg.textContent = 'Primeiro escreva seu e-mail no campo acima, depois toque aqui.'; $('#aEmail').focus(); return; }
  $('#aForgot').disabled = true; msg.textContent = 'Enviando o link…';
  const {error} = await sb.auth.resetPasswordForEmail(email, {redirectTo: location.origin});
  $('#aForgot').disabled = false;
  msg.textContent = error ? 'Não consegui enviar: ' + error.message
    : `Enviei um link para ${email}. Abra o e-mail (veja também o spam), toque no link e você volta aqui para criar uma senha nova.`;
});
$('#recForm').addEventListener('submit', async e => {
  e.preventDefault();
  const p = $('#rPass').value, msg = $('#rMsg');
  if (!passOk(p)) { msg.textContent = 'Crie uma senha com pelo menos 8 caracteres, misturando letras e números.'; return; }
  if (p !== $('#rPass2').value) { msg.textContent = 'As duas senhas não são iguais.'; return; }
  $('#rGo').disabled = true; msg.textContent = 'Salvando…';
  const {error} = await sb.auth.updateUser({password: p});
  if (error) { $('#rGo').disabled = false; msg.textContent = 'Não deu certo: ' + error.message; return; }
  recovering = false; $('#recForm').hidden = true; document.querySelector('.atabs').hidden = false; $('#authForm').hidden = false;
  showAuth(false); loadAll();
});
$('#logout').addEventListener('click', () => sb.auth.signOut());

/* ---------- telas ---------- */
const tabs = ['chamar','clientes','ajustes'], views = [...tabs, 'mensagem'];
function go(t) {
  const tab = t === 'mensagem' ? 'ajustes' : t, sub = views.find(x => !$('#v-' + x).hidden);
  tabs.forEach(x => $('#t-'+x).setAttribute('aria-selected', x === tab));
  views.forEach(x => { $('#v-'+x).hidden = x !== t; });
  if (t === 'mensagem') fillMsg();
  if (t === 'ajustes') abrirAjustes();
  if ((t === 'mensagem') !== (sub === 'mensagem')) window.scrollTo(0, 0);
}
tabs.forEach(t => $('#t-'+t).addEventListener('click', () => go(t)));

const state = it => { const due = it.cic - since(it.ult); return due <= 0 ? 'late' : due <= Math.min(7, Math.floor(it.cic / 2)) ? 'soon' : 'fine'; };
const recentlyWarned = it => it.avisado && since(it.avisado) < Math.min(7, it.cic) && dnum(it.avisado) >= dnum(it.ult);
const overdue = it => since(it.ult) - it.cic;
const urgent = c => items(c).sort((a, b) => overdue(b) - overdue(a))[0];
const bdaySent = c => c.niverEnviado === today().slice(0,4);

/* ---------- agendamento ---------- */
const DIAS = ['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
const agOf = c => (c && c.agenda && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(c.agenda.em || '')) ? c.agenda : null;
const agDate = ag => { const [d, h] = ag.em.split('T'), [y, m, dd] = d.split('-').map(Number), [hh, mi] = h.split(':').map(Number); return new Date(y, m - 1, dd, hh, mi); };
const agMin = ag => Math.round((agDate(ag) - Date.now()) / 6e4);
const agDays = ag => dnum(ag.em.slice(0, 10)) - dnum(today());
const hora = ag => { const [h, m] = ag.em.slice(11).split(':'); return (+h) + 'h' + (m === '00' ? '' : m); };
const diaTxt = ag => { const n = agDays(ag); return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n === -1 ? 'ontem' : DIAS[agDate(ag).getDay()] + ', ' + br(ag.em.slice(0, 10)).slice(0, 5); };
const quando = ag => diaTxt(ag) + ' às ' + hora(ag);
/* qual lembrete está na hora: 1 = um ou dois dias antes, 2 = nas 5 horas antes; 'veio' = já passou */
const agStage = c => { const ag = agOf(c); if (!ag) return null;
  const min = agMin(ag), n = agDays(ag);
  if (min <= -30) return 'veio';
  if (n === 0 && min <= 300 && !ag.av2) return 2;
  if ((n === 1 || n === 2) && !ag.av1) return 1;
  return 'fut'; };
const agMsgIdx = (c, k) => { const L = k === 2 ? cfg.ag2 : cfg.ag1; return pick(lines(L), c.agenda?.ultMsg ?? null, c.id + c.agenda.em + k); };
const agMsg = (c, k) => { const ag = agOf(c), t = lines(k === 2 ? cfg.ag2 : cfg.ag1)[agMsgIdx(c, k)] || '';
  return putNome(t, first(c.nome)).replaceAll('{quando}', quando(ag)).replaceAll('{servico}', svcText(c)); };
/* sumido: passou de 60 dias, ou do dobro do ciclo */
const isSumido = it => since(it.ult) >= Math.max(60, 2 * it.cic);
const lastNote = c => { const n = c.notas || {}, d = Object.keys(n).filter(k => n[k]).sort().at(-1); return d ? {d, t: n[d]} : null; };

/* ---------- histórico: cada dia que o cliente veio vira uma visita, mesmo sem ficha preenchida ---------- */
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
/* autorizações do cliente (LGPD): fotos guardadas e pedido para não receber mensagens */
const lgpdOf = c => (c && c.lgpd && typeof c.lgpd === 'object') ? c.lgpd : {};
const optout = c => isDay(lgpdOf(c).optout);
const fotoOk = c => isDay(lgpdOf(c).fotos);
const PHOTO_Q = {title: 'Ele autorizou guardar fotos?', text: 'A foto do rosto é um dado pessoal (LGPD). Guarde só com a autorização do cliente; se for criança, quem autoriza é o pai, a mãe ou o responsável. As fotos ficam privadas: só você vê.', ok: 'Sim, ele autorizou', safe: true};
/* pergunta uma vez por cliente e guarda a data da autorização */
async function photoGuard(id) {
  const c = id && byId(id); if (c && fotoOk(c)) return true;
  const ok = await ask(PHOTO_Q); if (!ok) { toast('Foto não guardada'); return false; }
  const cur = id && byId(id);
  if (cur) await store.put(cur.id, {...plain(cur), lgpd: {...lgpdOf(cur), fotos: today()}});
  return true;
}
const svcShort = s => s.map(k => svcById(k).nome).join(' + ');
const hasTrk = (s, k) => (s || []).includes(k);
/* junta as visitas registradas com as datas de fotos, de anotações e do último atendimento de cada relógio */
function histOf(c) {
  const m = new Map(), explicit = new Set();
  const add = (d, s) => { if (!isDay(d)) return; const e = m.get(d) || {d, s: []}; (s || []).forEach(x => { if (SVC_ID.test(x) && !e.s.includes(x)) e.s.push(x); }); m.set(d, e); };
  (Array.isArray(c.visitas) ? c.visitas : []).forEach(v => { if (v && isDay(v.d)) { explicit.add(v.d); add(v.d, v.s); } });
  const r = ritmo(c);
  relogios(r).forEach(k => { const u = r[k].ult; if (u) add(u, explicit.has(u) ? [] : [k]); });
  add(c.ult, []);
  Object.keys(normFotos(c)).forEach(d => add(d, []));
  Object.entries(c.notas || {}).forEach(([d, t]) => { if (t) add(d, []); });
  return [...m.values()].sort((a, b) => b.d.localeCompare(a.d));
}
const visitCount = c => histOf(c).length;
/* muda (ou cria) a visita do dia d e acerta os relógios: só mexe no relógio do serviço que mudou */
function visitChange(c, d, sNew, at) {
  const H = histOf(c), sOld = (H.find(v => v.d === d) || {s: []}).s;
  const vis = [...H.filter(v => v.d !== d), {d, s: sNew}].sort((a, b) => b.d.localeCompare(a.d)).map(v => ({d: v.d, s: v.s}));
  const r = JSON.parse(JSON.stringify(ritmo(c))), reset = [];
  /* serviço com volta que ele fez pela primeira vez (na visita mais recente) ganha o seu relógio;
     serviço que ele já tinha marcado como "não volta" continua sem relógio */
  if (at && !H.some(v => v.d > d)) { const antes = new Set(svcOf(c));
    sNew.forEach(k => { const s = svcById(k); if (!r[k] && !antes.has(k) && s.dias > 0 && !s.off) r[k] = {cic: s.dias, ult: '', avisado: ''}; }); }
  relogios(r).forEach(k => {
    if (hasTrk(sNew, k)) { if (d > (r[k].ult || '') || (at && d === r[k].ult)) { r[k] = {...r[k], ult: d, avisado: ''}; reset.push(k); } }
    else if (hasTrk(sOld, k) && r[k].ult === d) { const alt = vis.filter(v => v.d !== d && hasTrk(v.s, k)).map(v => v.d).sort().at(-1); if (alt) r[k] = {...r[k], ult: alt}; }
  });
  const dv = derive(r), ult = [dv.ult, ...vis.map(v => v.d)].filter(Boolean).sort().at(-1);
  return {o: {visitas: vis, ritmo: r, ...dv, ult}, reset};
}
/* apaga a visita do dia d (com fotos e anotação); o relógio volta para a visita anterior */
function visitRemove(c, d) {
  const vis = histOf(c).filter(v => v.d !== d).map(v => ({d: v.d, s: v.s}));
  if (!vis.length) return null;
  const r = JSON.parse(JSON.stringify(ritmo(c))), all = vis.map(v => v.d).sort();
  relogios(r).forEach(k => { if (r[k].ult === d) r[k] = {...r[k], ult: vis.filter(v => hasTrk(v.s, k)).map(v => v.d).sort().at(-1) || all.at(-1)}; });
  const f = normFotos(c), gone = Object.values(f[d] || {}); delete f[d];
  const notas = {...(c.notas || {})}; delete notas[d];
  const m = marks(c), fm = {...(c.fotosMarca || {}), fav: m.fav === d ? '' : m.fav, nao: m.nao.filter(x => x !== d)};
  if (fm.avatar && gone.includes(fm.avatar)) delete fm.avatar;
  const dv = derive(r), ult = [dv.ult, ...all].filter(Boolean).sort().at(-1);
  return {o: {visitas: vis, ritmo: r, ...dv, ult, fotos: f, notas, fotosMarca: fm}, gone};
}
const agoTxt = d => { const n = since(d); return n <= 0 ? 'hoje' : n === 1 ? 'ontem' : 'há ' + n + ' dias'; };
function histSummary(c) {
  const H = histOf(c), n = H.length; if (!n) return '';
  const first = H.at(-1).d, avg = n > 1 ? Math.round((dnum(H[0].d) - dnum(first)) / (n - 1)) : 0;
  return `${n} visita${n === 1 ? '' : 's'} · cliente desde ${br(first)}${avg ? ' · volta a cada ' + avg + ' dias, em média' : ''}`;
}

const TRASH_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/* relógio de cada serviço: barrinha que enche até o dia de voltar */
function clocks(c, hi = []) {
  const its = items(c), lw = Math.max(5, ...its.map(it => svcById(it.k).nome.length));
  return `<div class="clocks" style="--lw:${Math.min(lw, 18)}">` + its.map(it => {
    const s = state(it), due = it.cic - since(it.ult), pct = Math.max(4, Math.min(100, Math.round(since(it.ult) / it.cic * 100)));
    const txt = due < 0 ? `${-due} dia${due === -1 ? '' : 's'} atrasado` : due === 0 ? 'volta hoje' : `faltam ${due} dia${due === 1 ? '' : 's'}`;
    return `<div class="clk ${s}${hi.includes(it.k) ? ' hi' : ''}"><b>${esc(svcById(it.k).nome)}</b><span class="bar"><i style="width:${pct}%"></i></span><em>${txt}</em></div>`;
  }).join('') + '</div>';
}
/* aviso discreto de ficha incompleta e botão para pôr o número que falta */
const faltaBtn = c => `<button type="button" class="falta" data-edit="${esc(c.id)}" data-foco="${faltando(c)[0]}">${esc(faltaTxt(c))} · <u>completar</u></button>`;
const semNumero = c => `<button type="button" class="btn" data-edit="${esc(c.id)}" data-foco="tel">Adicionar número</button>`;
function card(av, full, sum) {
  if (!av || !av.its.length) return '';
  const c = av.c, its = av.its, top = its.slice().sort((a, b) => overdue(b) - overdue(a))[0];
  const s = state(top), due = top.cic - since(top.ult);
  const isToday = s === 'late' && due === 0;
  const big = isToday ? 'hoje' : s === 'late' ? '+' + (-due) : due;
  const lbl = isToday ? '' : s === 'late' ? 'dias de atraso' : 'dias p/ voltar';
  const niv = c.niver ? ` · 🎂 ${showNiver(c.niver)}` : '';
  const av0 = its.map(it => it.avisado).filter(Boolean).sort().at(-1);
  const meta = `${svcNames(c)}${av0 ? ' · avisado em ' + br(av0) : ''}`;
  const ks = its.map(it => it.k), label = lista(ks.map(k => fala(svcById(k))));
  return `<div class="c ${s}">
    <div class="num">${esc(big)}<small>${lbl}</small></div>
    <div class="who">${avatarHtml(c)}<span class="nm">${esc(nomeDe(c))}${full ? '' : ks.map(k => ` <span class="trk" style="--th:${svcHue(k)}">${esc(svcById(k).nome)}</span>`).join('')}</span></div>
    <div class="meta">${esc(meta)}${esc(niv)}${c.obs ? ' · ' + esc(c.obs) : ''}</div>
    ${full && faltando(c).length ? faltaBtn(c) : ''}
    ${optout(c) ? `<div class="agl"><span class="tag">Não quer receber mensagens</span></div>` : ''}
    ${agOf(c) && agStage(c) !== 'veio' ? `<div class="agl">📅 Agendado ${esc(quando(agOf(c)))}</div>` : ''}
    ${full && lastNote(c) ? `<div class="nota"><b>Características (${esc(br(lastNote(c).d))}):</b> ${esc(lastNote(c).t)}</div>` : ''}
    ${clocks(c, full ? [] : ks)}
    <div class="acts">
      ${optout(c) ? '' : !c.tel ? semNumero(c) : `<a class="btn wa" href="${esc(waLink(c, msgFor(av, sum ? cfg.sum : cfg.tpl)))}" target="_blank" rel="noopener" data-warn="${esc(c.id + '|' + ks.join(',') + (sum ? '|s' : ''))}">WhatsApp${full ? '' : ' · ' + label}</a>`}
      <button class="btn" data-ag="${esc(c.id)}">${agOf(c) ? 'Agendado' : 'Agendou'}</button>
      <button class="btn" data-at="${esc(c.id)}">Atendi hoje</button>
      <button class="btn" data-foto="${esc(c.id)}" aria-label="Histórico de ${esc(nomeDe(c))}: ${visitCount(c)} visitas">Histórico</button>
      <button class="btn ghost" data-edit="${esc(c.id)}">Editar</button>
      <button class="btn ghost ico" data-del="${esc(c.id)}" aria-label="Apagar ${esc(nomeDe(c))}" title="Apagar cliente">${TRASH_SVG}</button>
    </div></div>`;
}
function bdCard(c) {
  const n = daysToNiver(c.niver), text = fill(lines(cfg.bday)[bdIdx(c)] || '', c);
  return `<div class="c niver">
    <div class="num">${n === 0 ? 'hoje' : esc(n)}<small>${n === 0 ? 'aniversário' : n === 1 ? 'dia' : 'dias'}</small></div>
    <div class="who">${avatarHtml(c)}<span class="nm">${esc(nomeDe(c))}</span></div>
    <div class="meta">Faz aniversário em ${esc(showNiver(c.niver))}${bdaySent(c) ? ' · parabéns enviado' : ''}</div>
    <div class="acts">${n === 0 ? (c.tel ? `<a class="btn bd" href="${esc(waLink(c, text))}" target="_blank" rel="noopener" data-bd="${esc(c.id)}">Mandar parabéns</a>` : semNumero(c)) : ''}<button class="btn ghost" data-edit="${esc(c.id)}">Editar</button></div></div>`;
}
function agCard(c) {
  const ag = agOf(c), st = agStage(c);
  const acts = st === 'veio'
    ? `<button class="btn pri" data-at="${esc(c.id)}">Veio, atendi</button><button class="btn" data-nveio="${esc(c.id)}">Não veio</button><button class="btn ghost" data-ag="${esc(c.id)}">Remarcar</button>`
    : (!optout(c) && (st === 1 || st === 2) ? (c.tel ? `<a class="btn wa" href="${esc(waLink(c, agMsg(c, st)))}" target="_blank" rel="noopener" data-agw="${esc(c.id + '|' + st)}">Lembrar no WhatsApp</a>` : semNumero(c)) : '')
      + `<button class="btn" data-ag="${esc(c.id)}">Mudar horário</button><button class="btn ghost" data-at="${esc(c.id)}">Atendi hoje</button>`;
  const sent = [ag.av1 && 'lembrete da véspera enviado', ag.av2 && 'lembrete do dia enviado'].filter(Boolean).join(' · ');
  const sub = st === 'veio' ? 'Era ' + quando(ag) + '. Ele veio?' : st === 2 ? 'Faltam ' + (agMin(ag) >= 60 ? Math.floor(agMin(ag) / 60) + 'h' + String(agMin(ag) % 60).padStart(2, '0') : agMin(ag) + ' min') + '. Mande o lembrete do dia.' : st === 1 ? 'Mande o lembrete da véspera.' : '';
  return `<div class="c ag${st === 'veio' ? ' veio' : ''}">
    <div class="num">${esc(hora(ag))}<small>${esc(diaTxt(ag))}</small></div>
    <div class="who">${avatarHtml(c)}<span class="nm">${esc(nomeDe(c))}</span></div>
    <div class="meta">${esc(svcNames(c))}${sent ? ' · ' + esc(sent) : ''}</div>
    ${sub ? `<div class="agl">${esc(sub)}</div>` : ''}
    <div class="acts">${acts}</div></div>`;
}
const block = (title, sub, list, fn) => list.length ? `<h2>${title} <small>${sub}</small></h2><div class="list">${list.map(fn).join('')}</div>` : '';

function render() {
  const agC = clients.filter(agOf), agIds = new Set(agC.map(c => c.id));
  const agRem = agC.filter(c => !optout(c) && (agStage(c) === 1 || agStage(c) === 2)).sort((a, b) => agDate(agOf(a)) - agDate(agOf(b)));
  const agVeio = agC.filter(c => agStage(c) === 'veio');
  const agFut = agC.filter(c => agStage(c) === 'fut' || (optout(c) && (agStage(c) === 1 || agStage(c) === 2))).sort((a, b) => agDate(agOf(a)) - agDate(agOf(b)));
  const allIt = clients.filter(c => !agIds.has(c.id) && !optout(c)).flatMap(items);
  const lateAll = allIt.filter(it => state(it) === 'late');
  const sumG = group(lateAll).filter(av => av.its.every(isSumido)), sumIds = new Set(sumG.map(av => av.c.id));
  const late = lateAll.filter(it => !sumIds.has(it.c.id));
  const toCall = group(late.filter(it => !recentlyWarned(it))).sort((a, b) => avOver(b) - avOver(a));
  const warned = group(late.filter(recentlyWarned));
  const sumidos = sumG.sort((a, b) => (a.its.some(it => it.avisado && since(it.avisado) < 30) - b.its.some(it => it.avisado && since(it.avisado) < 30)) || avOver(b) - avOver(a));
  const soon = group(allIt.filter(it => state(it) === 'soon')).sort((a, b) => avOver(b) - avOver(a));
  const bdToday = clients.filter(c => c.niver && !optout(c) && daysToNiver(c.niver) === 0);
  const bdPend = bdToday.filter(c => !bdaySent(c)), bdDone = bdToday.filter(bdaySent);
  const bdNext = clients.filter(c => { const n = daysToNiver(c.niver); return !optout(c) && n > 0 && n <= 7; }).sort((a,b) => daysToNiver(a.niver) - daysToNiver(b.niver));
  $('#sLate').textContent = toCall.length + agRem.length; $('#sNiver').textContent = bdPend.length; $('#sSoon').textContent = soon.length; $('#sAll').textContent = clients.length;
  $('#callList').innerHTML = !clients.length
    ? `<div class="empty">Nenhum cliente ainda.<br><br><button class="btn pri" id="firstAdd">Cadastrar o primeiro</button> <button class="btn" id="firstImp">Importar lista</button></div>`
    : block('Aniversário hoje', 'mande os parabéns', bdPend, bdCard)
      + block('Lembrar agendamento', 'mensagem pronta', agRem, agCard)
      + block('Ele veio?', 'o horário já passou', agVeio, agCard)
      + (toCall.length || bdPend.length || agRem.length ? '' : `<div class="empty">Ninguém atrasado sem aviso. Agenda em dia.</div>`)
      + block('Chamar agora', toCall.length + (toCall.length === 1 ? ' cliente' : ' clientes'), toCall, av => card(av))
      + block('Já avisados', 'aguardando resposta', warned, av => card(av))
      + block('Vencem em breve', 'chame já, se quiser adiantar', soon, av => card(av))
      + block('Agendados', 'o app avisa a hora de lembrar', agFut, agCard)
      + block('Sumidos', 'mensagem de reconquista', sumidos, av => card(av, false, true))
      + block('Próximos aniversários', 'nos próximos 7 dias', bdNext, bdCard)
      + block('Parabéns já enviado', 'hoje', bdDone, bdCard);
  const q = $('#q').value.trim().toLowerCase(), qd = q.replace(/\D/g,'');
  const inc = clients.filter(c => faltando(c).length); if (!inc.length) soInc = false;
  const ni = inc.length, s = ni === 1 ? '' : 's';
  $('#incLine').innerHTML = !ni ? '' : soInc
    ? `<span class="falta on">Mostrando só ${ni} ficha${s} incompleta${s}</span><button type="button" class="lnk" id="incTodos">Ver todos</button>`
    : `<button type="button" class="falta" id="incVer">${ni} ficha${s} incompleta${s} · <u>ver</u></button>`;
  const all = clients.filter(c => (!q || nomeDe(c).toLowerCase().includes(q) || (qd && c.tel.includes(qd))) && (!soInc || faltando(c).length)).sort(byNome);
  $('#allList').innerHTML = all.length ? all.map(c => { const lt = items(c).filter(it => state(it) === 'late'); return card({c, its: lt.length ? lt : [urgent(c)].filter(Boolean)}, true); }).join('') : `<div class="empty">${clients.length ? 'Ninguém com esse nome.' : 'Sua lista está vazia.'}</div>`;
  renderTrash(); signAvatars();
}

/* ---------- ações nos cartões ---------- */
const byId = id => clients.find(c => c.id === id) || trash.find(c => c.id === id);
const plain = c => { const r = {...c}; delete r.id; return r; };
document.addEventListener('click', e => {
  const t = e.target.closest('[data-warn],[data-bd],[data-at],[data-foto],[data-edit],[data-ag],[data-agw],[data-nveio],[data-del],#firstAdd,#firstImp');
  if (!t) return;
  if (t.id === 'firstAdd') return openEd(null);
  if (t.id === 'firstImp') return openSheet('#impSheet');
  if (t.dataset.agw) { const [id, k] = t.dataset.agw.split('|'), c = byId(id), ag = agOf(c); if (!ag) return;
    store.put(c.id, {...plain(c), agenda: {...ag, ['av' + k]: today(), ultMsg: agMsgIdx(c, +k)}}); return; }
  if (t.dataset.nveio) { const c = byId(t.dataset.nveio); if (c) { store.put(c.id, {...plain(c), agenda: null}); toast(quem(c) + ' voltou para a lista de retorno'); } return; }
  if (t.dataset.ag) return openAg(byId(t.dataset.ag));
  if (t.dataset.warn) { const [id, ks, md] = t.dataset.warn.split('|'), c = byId(id); if (!c) return;
    const its = items(c).filter(x => ks.split(',').includes(x.k)); if (!its.length || its.every(it => it.avisado === today())) return;
    const idx = msgIdx({c, its}, md === 's' ? cfg.sum : cfg.tpl), r = JSON.parse(JSON.stringify(ritmo(c)));
    its.forEach(it => { r[it.k] = {...r[it.k], avisado: today(), ultMsg: idx}; });
    store.put(c.id, {...plain(c), ritmo: r, ...derive(r)}); return; }
  if (t.dataset.bd) { const c = byId(t.dataset.bd); if (c && !bdaySent(c)) store.put(c.id, {...plain(c), niverEnviado: today().slice(0,4), ultMsgNiver: bdIdx(c)}); return; }
  if (t.dataset.at) return openAt(byId(t.dataset.at));
  if (t.dataset.foto) return openFotos(byId(t.dataset.foto));
  if (t.dataset.del) return trashClient(byId(t.dataset.del));
  if (t.dataset.edit) openEd(byId(t.dataset.edit), t.dataset.foco);
});
$('#q').addEventListener('input', render);
$('#incLine').addEventListener('click', e => { if (e.target.closest('#incVer')) soInc = true; else if (e.target.closest('#incTodos')) soInc = false; else return; render(); });
$('#csvBtn').addEventListener('click', async () => {
  const ok = await ask({title: 'Baixar a planilha?', text: 'Ela tem nomes, telefones e anotações dos seus clientes. Guarde num lugar seguro e não mande para outras pessoas.', ok: 'Baixar', safe: true});
  if (!ok) return;
  const cel = v => { v = String(v ?? ''); return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const head = ['Nome', 'WhatsApp', 'Aniversário', 'Último atendimento', 'Visitas', 'Primeira visita', 'Serviços', 'Volta (dias)', 'Agendamento', 'Observação', 'Últimas características'];
  const rows = clients.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt')).map(c => { const r = ritmo(c), ag = agOf(c), n = lastNote(c), H = histOf(c);
    return [c.nome, showTel(c.tel), showNiver(c.niver), br(c.ult), H.length, H.length ? br(H.at(-1).d) : '', svcNames(c), relogios(r).map(k => svcById(k).nome + ': ' + r[k].cic).join(', '), ag ? br(ag.em.slice(0, 10)) + ' ' + ag.em.slice(11) : '', c.obs, n ? br(n.d) + ': ' + n.t : '']; });
  const csv = '﻿' + [head, ...rows].map(r => r.map(cel).join(';')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
  a.download = 'clientes-' + today() + '.csv'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Planilha baixada: ' + clients.length + ' clientes');
});

/* ---------- seletor de serviços ---------- */
const svcHtml = sel => { const at = svcAtivos().map(s => s.id), ids = [...at, ...sel.filter(k => !at.includes(k))];
  return ids.map(k => `<button type="button" data-s="${esc(k)}" aria-pressed="${sel.includes(k)}">${esc(svcById(k).nome)}</button>`).join(''); };
const svcRead = box => [...box.querySelectorAll('[aria-pressed=true]')].map(b => b.dataset.s);
document.querySelectorAll('.svc').forEach(box => box.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); }));

/* ---------- folhas ---------- */
function openSheet(s) { $(s).classList.add('on'); setTimeout(() => $(s).querySelector('input:not([type=date]):not([type=file]),textarea,button')?.focus(), 50); }
function closeSheets() { document.querySelectorAll('.sheet').forEach(s => s.classList.remove('on')); }
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('.sheet').classList.remove('on')));
document.querySelectorAll('.sheet').forEach(s => s.addEventListener('click', e => { if (e.target === s) s.classList.remove('on'); }));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#viewer').classList.contains('on')) { const open = [...document.querySelectorAll('.sheet.on')]; open.at(-1)?.classList.remove('on'); } });
/* janela aberta: trava a página de trás; ao fechar o histórico, salva a ficha; ao fechar a confirmação, conta como "Cancelar" */
const sheetObs = new MutationObserver(() => {
  document.documentElement.classList.toggle('lock', !!document.querySelector('.sheet.on'));
  if (!$('#fotoSheet').classList.contains('on') && hist && hist.draft) saveFicha();
  if (!$('#cfSheet').classList.contains('on') && cfRes) cfDone(false);
  if (!$('#psSheet').classList.contains('on') && psDraft) { psDraft = null; aplicaVisual(); }
});
document.querySelectorAll('.sheet').forEach(sh => sheetObs.observe(sh, {attributes: true, attributeFilter: ['class']}));
/* teclado do celular: a janela encolhe para a parte visível da tela, e o Salvar fica sempre à mostra */
(function () {
  const vv = window.visualViewport; if (!vv) return;
  const root = document.documentElement.style;
  const typing = () => { const el = document.activeElement;
    return !!(el && el.closest && el.closest('.sheet.on') && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|file|date|time|range|color)$/.test(el.type)))); };
  const sync = () => {
    if (typing() && vv.height < window.innerHeight - 60) { root.setProperty('--vh', Math.round(vv.height) + 'px'); root.setProperty('--vt', Math.round(vv.offsetTop) + 'px'); }
    else { root.removeProperty('--vh'); root.removeProperty('--vt'); }
  };
  vv.addEventListener('resize', sync); vv.addEventListener('scroll', sync);
  document.addEventListener('focusin', () => { setTimeout(sync, 60); setTimeout(() => { if (typing()) document.activeElement.scrollIntoView({block: 'center'}); }, 380); });
  document.addEventListener('focusout', () => setTimeout(sync, 60));
})();
const PRESET = [[7, '1 semana'], [15, '15 dias'], [30, '1 mês'], [45, '45 dias']];
const diasHtml = (val, zero = 'Não volta') => {
  val = Math.round(Number(val)) || 0;
  const pre = !val || PRESET.some(([v]) => v === val);
  return `<div class="chips cyc">${PRESET.map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${val === v}">${t}</button>`).join('')}<button type="button" data-v="0" aria-pressed="${!val}">${zero}</button></div>
    <div class="outro"><span>Outro:</span><input type="number" min="1" max="365" step="1" inputmode="numeric" placeholder="ex.: 20" value="${pre ? '' : val}" aria-label="Outro número de dias"><span>dias</span></div>`;
};
/* lê o que foi escolhido; o número digitado em "Outro" vale mais que os botões. null = número fora de 1 a 365 */
const diasRead = box => { const raw = box.querySelector('.outro input').value.trim(), n = Number(raw);
  if (raw) return Number.isInteger(n) && n >= 1 && n <= 365 ? n : null;
  return Number(box.querySelector('[aria-pressed=true]')?.dataset.v || 0); };
document.addEventListener('click', e => { const b = e.target.closest('.diasw .cyc [data-v]'); if (!b) return;
  const w = b.closest('.diasw'); w.querySelectorAll('.cyc [data-v]').forEach(x => x.setAttribute('aria-pressed', x === b)); w.querySelector('.outro input').value = ''; w.dispatchEvent(new Event('dias', {bubbles: true})); });
document.addEventListener('input', e => { const i = e.target.closest('.diasw .outro input'); if (!i) return;
  const w = i.closest('.diasw'); if (i.value.trim()) w.querySelectorAll('.cyc [data-v]').forEach(x => x.setAttribute('aria-pressed', false)); w.dispatchEvent(new Event('dias', {bubbles: true})); });
/* no cadastro: uma linha "volta a cada" para cada serviço marcado */
let edCyc = {};
function cycRender() {
  const sel = svcRead($('#fSvc')), cur = {};
  $('#cycBox').querySelectorAll('.cycrow').forEach(row => { const v = diasRead(row); if (v !== null) cur[row.dataset.k] = v; });
  $('#cycBox').innerHTML = sel.map(k => { const s = svcById(k), v = k in cur ? cur[k] : k in edCyc ? edCyc[k] : s.dias;
    return `<div class="cycrow diasw" data-k="${esc(k)}"><label>${esc(s.nome)} volta a cada</label>${diasHtml(v)}</div>`; }).join('');
}
$('#fSvc').addEventListener('click', e => { if (e.target.closest('[data-s]')) cycRender(); });
$('#addBtn').addEventListener('click', () => openEd(null));
$('#impBtn').addEventListener('click', () => openSheet('#impSheet'));
$('#fNiver').addEventListener('input', e => { let v = e.target.value.replace(/\D/g,'').slice(0,4); if (v.length > 2) v = v.slice(0,2) + '/' + v.slice(2); e.target.value = v; });


/* ---------- fotos de referência, em pastas por data ---------- */
const SLOTS = [['frente','Frente'],['esquerdo','Lado esquerdo'],['direito','Lado direito'],['tras','Atrás'],['topo','Topo (se precisar)']];
const slotName = k => (SLOTS.find(s => s[0] === k) || ['', k])[1].replace(' (se precisar)', '');
/* fotos = { "2026-12-01": { frente: caminho, ... }, ... } — formato antigo (sem data) vira a pasta do último atendimento */
const normFotos = c => {
  const f = c?.fotos || {}, out = {}, flat = {};
  for (const [k, v] of Object.entries(f)) { if (typeof v === 'string') flat[k] = v; else if (v && typeof v === 'object') out[k] = {...v}; }
  if (Object.keys(flat).length) out[c.ult || today()] = {...(out[c.ult || today()] || {}), ...flat};
  return out;
};
const allPaths = f => Object.values(f).flatMap(a => Object.values(a));
const nFotos = c => allPaths(normFotos(c)).length;
const urlCache = {};
const url = p => { const e = urlCache[p]; return e && Date.now() - e.t < 50 * 6e4 ? e.u : ''; };
async function signAll(paths) {
  const need = paths.filter(p => !url(p)); if (!need.length) return;
  const {data} = await sb.storage.from('fotos').createSignedUrls(need, 3600);
  (data || []).forEach(d => { if (d.signedUrl && /^(https:|blob:)/.test(d.signedUrl)) urlCache[d.path] = {u: d.signedUrl, t: Date.now()}; });
}
async function shrink(file) {
  try {
    const img = await createImageBitmap(file, {imageOrientation: 'from-image'});
    const s = Math.min(1, 1600 / Math.max(img.width, img.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    const b = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.85));
    if (!b) throw new Error('sem imagem');
    return b;
  } catch { throw new Error('não consegui preparar essa foto. Tente outra (JPG ou PNG)'); }
}
async function uploadFoto(cid, date, k, file) {
  const blob = await shrink(file);
  const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${session.user.id}/${cid}/${date}/${k}-${Date.now()}.${ext}`;
  const {error} = await sb.storage.from('fotos').upload(path, blob, {contentType: blob.type || 'image/jpeg'});
  if (error) throw error;
  return path;
}
async function setFotoAt(cid, date, k, path) {
  const c = byId(cid); if (!c) return;
  const f = normFotos(c);
  if (path) (f[date] = f[date] || {})[k] = path; else if (f[date]) { delete f[date][k]; if (!Object.keys(f[date]).length) delete f[date]; }
  await store.put(cid, {...plain(c), fotos: f});
}
const slotHtml = (key, n, u, has, busy, acts) => `<div class="slot"><button type="button" class="ph${u ? ' has' : ''}" data-ph="${key}" aria-label="${has ? 'Ver ' : 'Adicionar '}${n}">${busy ? '<span>Enviando…</span>' : u ? `<img src="${esc(u)}" alt="${n}">` : has ? '<span>Carregando…</span>' : '<span class="plus">+</span><span>Foto</span>'}</button><div class="sl">${n}</div>${has ? acts : ''}</div>`;

/* histórico: barra de pastas no topo (4 mais recentes + pasta "+N" com todas) */
let hist = null, hPick = null, sendingKey = '';
const FOLDER_SVG = '<svg viewBox="0 0 24 20" aria-hidden="true"><path d="M2 3.5A1.5 1.5 0 0 1 3.5 2h5.6l2 2.4h9.4A1.5 1.5 0 0 1 22 5.9V16.5a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 16.5z"/></svg>';
const STAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17.1l-5.9 3.2 1.3-6.5L2.5 9.3l6.6-.8z"/></svg>';
const X_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" fill="none"/></svg>';
const marks = c => ({fav: c?.fotosMarca?.fav || '', nao: Array.isArray(c?.fotosMarca?.nao) ? c.fotosMarca.nao : []});
/* a pasta favorita vem sempre primeiro; depois as mais recentes */
const orderDates = (c, dates) => { const {fav} = marks(c), s = [...dates].sort().reverse(); return fav && s.includes(fav) ? [fav, ...s.filter(d => d !== fav)] : s; };
const badge = (c, d) => { const m = marks(c); return m.fav === d ? `<span class="bdg fav" title="Referência">${STAR_SVG}</span>` : m.nao.includes(d) ? `<span class="bdg nao" title="Não faria de novo">${X_SVG}</span>` : ''; };
const foldClass = (c, d) => { const m = marks(c); return m.fav === d ? ' isfav' : m.nao.includes(d) ? ' isnao' : ''; };
/* foto principal (avatar): escolhida, ou a de frente da referência, ou a mais recente; sem foto, iniciais */
const avatarPath = c => {
  const m = c?.fotosMarca || {}; if (m.avatar) return m.avatar;
  const f = normFotos(c), ds = Object.keys(f).sort().reverse();
  if (m.fav && f[m.fav]?.frente) return f[m.fav].frente;
  for (const d of ds) if (f[d].frente) return f[d].frente;
  for (const d of ds) { const v = Object.values(f[d])[0]; if (v) return v; }
  return '';
};
const initials = n => { const w = String(n || '').trim().split(/\s+/).filter(Boolean); return ((w[0]?.[0] || '') + (w.length > 1 ? w.at(-1)[0] : '')).toUpperCase() || '?'; };
const avatarHtml = (c, cls = '') => { const p = avatarPath(c), u = p && url(p);
  return `<span class="av ${cls}" style="--h:${hash(c.id || c.nome || '') % 360}"><b>${esc(initials(c.nome))}</b>${u ? `<img src="${esc(u)}" alt="">` : ''}</span>`; };
document.addEventListener('error', e => { if (e.target.tagName === 'IMG' && e.target.parentElement?.classList.contains('av')) e.target.remove(); }, true);
const signing = new Set();
function signAvatars() {
  const need = [...clients, ...trash].map(avatarPath).filter(p => p && !url(p) && !signing.has(p));
  if (!need.length) return; need.forEach(p => signing.add(p));
  signAll(need).then(render).catch(() => {});
}
async function squareShrink(file) {
  try {
    const img = await createImageBitmap(file, {imageOrientation: 'from-image'});
    const s = Math.min(img.width, img.height), out = Math.min(512, s);
    const cv = document.createElement('canvas'); cv.width = cv.height = out;
    cv.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, out, out);
    const b = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.86));
    if (!b) throw new Error('não consegui preparar essa foto. Tente outra (JPG ou PNG)');
    return b;
  } catch { return file; }
}
async function setMark(c, d, kind) {
  const m = marks(c), nm = {...(c.fotosMarca || {}), fav: m.fav, nao: [...m.nao]};
  if (kind === 'fav') { nm.fav = m.fav === d ? '' : d; nm.nao = nm.nao.filter(x => x !== d); }
  else { if (nm.nao.includes(d)) nm.nao = nm.nao.filter(x => x !== d); else { nm.nao.push(d); if (nm.fav === d) nm.fav = ''; } }
  await store.put(c.id, {...plain(c), fotosMarca: nm});
}
const histDates = c => orderDates(c, histOf(c).map(v => v.d));
async function openFotos(c, sel, mode) {
  if (!c) return;
  if (hist && hist.draft) await saveFicha();
  hist = {id: c.id, sel: null, mode: mode || 'folder', draft: null};
  hist.sel = sel || histDates(c)[0] || null;
  $('#fotoTitle').textContent = 'Histórico: ' + quem(c);
  $('#histFalta').hidden = !faltando(c).length; $('#histFalta').innerHTML = esc(faltaTxt(c)) + ' · <u>completar</u>';
  renderHist(); openSheet('#fotoSheet');
  await signAll(allPaths(normFotos(c))); renderHist();
}
const shortDate = d => d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(2, 4);
const thumbsHtml = a => `<span class="thumbs">${SLOTS.map(([k]) => { const u = a[k] && url(a[k]); return u ? `<img src="${esc(u)}" alt="${slotName(k)}">` : `<i></i>`; }).join('')}</span>`;
function renderHist() {
  const c = hist && byId(hist.id); if (!c) return;
  if (typeof renderPastBar === 'function') {
    if ($('#atSheet').classList.contains('on') && atFor && atFor.id === c.id) renderPastBar('#atPast', c, $('#aData').value || today());
    if ($('#edSheet').classList.contains('on') && editing && editing.id === c.id) renderPastBar('#edPast', c, $('#fUlt').value || today());
  }
  const f = normFotos(c), H = histOf(c), dates = orderDates(c, H.map(v => v.d)), byD = Object.fromEntries(H.map(v => [v.d, v]));
  if (hist.sel && !dates.includes(hist.sel)) hist.sel = dates[0] || null;
  $('#histSum').innerHTML = esc(histSummary(c)) + (nFotos(c) && !fotoOk(c) ? '<br><span class="warnl">Autorização das fotos não registrada: confirme com o cliente e marque em Editar.</span>' : '');
  const top = dates.slice(0, 4), rest = dates.length - top.length;
  const chip = d => { const n = Object.keys(f[d] || {}).length;
    return `<button type="button" class="fold${foldClass(c, d)}${hist.mode === 'folder' && d === hist.sel ? ' on' : ''}" data-fold="${d}" aria-label="Visita de ${br(d)}">${badge(c, d)}${FOLDER_SVG}<b>${d === today() ? 'Hoje' : shortDate(d)}</b><small>${n ? n + ' foto' + (n === 1 ? '' : 's') : 'sem fotos'}</small></button>`; };
  $('#folderBar').innerHTML = top.map(chip).join('')
    + (dates.length > 1 ? `<button type="button" class="fold more${hist.mode === 'all' ? ' on' : ''}" data-all="1" aria-label="Ver todas as ${dates.length} visitas">${FOLDER_SVG}<b>${rest > 0 ? '+' + rest : 'Todas'}</b><small>${rest > 0 ? 'ver todas' : dates.length + ' visitas'}</small></button>` : '');
  $('#folderBar').hidden = !dates.length;
  if (hist.mode === 'all') {
    const nf = allPaths(f).length;
    $('#albums').innerHTML = `<h3 class="ftitle">Todas as visitas <small>${dates.length} visita${dates.length === 1 ? '' : 's'} · ${nf} foto${nf === 1 ? '' : 's'}</small></h3><div class="vlist">`
      + H.map(v => { const d = v.d, a = f[d] || {}, n = Object.keys(a).length, nt = (c.notas || {})[d];
        return `<button type="button" class="vrow${foldClass(c, d)}" data-open="${d}"><span class="vtop"><span class="vdate">${badge(c, d)}<b>${br(d)}</b><small>${agoTxt(d)}</small></span><span class="vsvc${v.s.length ? '' : ' none'}">${v.s.length ? esc(svcShort(v.s)) : 'serviço não anotado'}</span></span>`
          + (n ? thumbsHtml(a) : '') + (nt ? `<span class="vnote">${esc(nt)}</span>` : '') + (!n && !nt ? `<span class="vempty">Sem fotos nem características. Toque para preencher a ficha.</span>` : '') + `</button>`; }).join('') + '</div>';
    return;
  }
  if (!hist.sel) { $('#albums').innerHTML = '<div class="empty">Nenhuma visita ainda. Toque em <b>+ Nova visita</b> para registrar.</div>'; return; }
  const d = hist.sel, a = f[d] || {}, n = Object.keys(a).length, m = marks(c), v = byD[d] || {d, s: []};
  const dr = hist.draft && hist.draft.d === d ? hist.draft : null, sv = dr ? dr.s : v.s, tv = dr ? dr.t : ((c.notas || {})[d] || '');
  $('#albums').innerHTML = `<h3 class="ftitle">${br(d)} <small>${agoTxt(d)} · ${n} de 5 fotos</small></h3>
    <div class="mrow"><button type="button" class="mk fav${m.fav === d ? ' on' : ''}" data-mfav="${d}" aria-pressed="${m.fav === d}">${STAR_SVG}${m.fav === d ? 'Referência dos próximos cortes' : 'Marcar como referência'}</button>
    <button type="button" class="mk nao${m.nao.includes(d) ? ' on' : ''}" data-mnao="${d}" aria-pressed="${m.nao.includes(d)}">${X_SVG}${m.nao.includes(d) ? 'Não faria de novo' : 'Não gostei'}</button></div>
    <label>O que ele fez nessa visita</label>
    <div class="chips" id="vSvc">${svcHtml(sv)}</div>
    <label for="notaTxt">Características do atendimento</label>
    <textarea id="notaTxt" class="notatx" maxlength="600" placeholder="Ex.: degradê na 1, tesoura 4 dedos em cima, risca do lado esquerdo, pomada matte">${esc(tv)}</textarea>
    <div class="nfoot"><small>${dr ? 'Alterações ainda não salvas' : ''}</small><button type="button" class="btn${dr ? ' pri' : ''}" data-vsave="${d}"${dr ? '' : ' disabled'}>${dr ? 'Salvar ficha' : 'Ficha salva'}</button></div>
    <label>Fotos dessa visita</label>
    <div class="slots mini">${SLOTS.map(([k]) => { const p = a[k], key = d + '|' + k;
      return slotHtml(key, slotName(k), p && url(p), !!p, sendingKey === key, `<div class="sa"><button type="button" class="lk" data-htrocar="${key}">Trocar</button><button type="button" class="lk" data-hdel="${key}">Remover</button></div>`); }).join('')}</div>
    ${H.length > 1 ? `<div class="vdelrow"><button type="button" class="btn ghost danger" data-vdel="${d}">Apagar esta visita</button></div>` : ''}`;
}
/* rascunho da ficha: guarda o que foi digitado até salvar (não se perde ao trocar foto) */
function fichaDraft() {
  if (!hist || hist.mode !== 'folder' || !hist.sel || !$('#vSvc')) return;
  hist.draft = {d: hist.sel, s: svcRead($('#vSvc')), t: $('#notaTxt').value};
  const b = $('#albums [data-vsave]'); if (b) { b.disabled = false; b.classList.add('pri'); b.textContent = 'Salvar ficha'; b.previousElementSibling.textContent = 'Alterações ainda não salvas'; }
}
async function saveFicha() {
  const dr = hist && hist.draft; if (!dr) return true;
  const c = byId(hist.id); hist.draft = null; if (!c) return true;
  const {o} = visitChange(c, dr.d, dr.s, false), notas = {...(c.notas || {})}, t = dr.t.trim().slice(0, 600);
  if (t) notas[dr.d] = t; else delete notas[dr.d];
  const ok = await store.put(c.id, {...plain(c), ...o, notas});
  if (ok) toast('Ficha de ' + br(dr.d) + ' salva');
  return ok;
}
$('#folderBar').addEventListener('click', async e => {
  const b = e.target.closest('[data-fold],[data-all]'); if (!b) return;
  await saveFicha();
  if (b.dataset.fold) { hist.sel = b.dataset.fold; hist.mode = 'folder'; }
  else if (b.dataset.all) hist.mode = 'all';
  renderHist(); $('#fotoSheet .panel').scrollTop = 0;
});
$('#newVisit').addEventListener('click', async () => {
  const c = hist && byId(hist.id); if (!c) return;
  await saveFicha(); $('#fotoSheet').classList.remove('on'); openAt(c);
});
$('#histDone').addEventListener('click', async () => { await saveFicha(); $('#fotoSheet').classList.remove('on'); });
$('#histFalta').addEventListener('click', async () => {
  const c = hist && byId(hist.id); if (!c) return;
  await saveFicha(); $('#fotoSheet').classList.remove('on'); openEd(c, faltando(c)[0]);
});
$('#albums').addEventListener('input', e => { if (e.target.id === 'notaTxt') fichaDraft(); });
$('#albums').addEventListener('click', async e => {
  const sv = e.target.closest('#vSvc [data-s]');
  if (sv) { sv.setAttribute('aria-pressed', sv.getAttribute('aria-pressed') !== 'true'); fichaDraft(); return; }
  if (e.target.closest('[data-vsave]')) { await saveFicha(); renderHist(); return; }
  const vd = e.target.closest('[data-vdel]');
  if (vd) {
    const c = byId(hist.id), d = vd.dataset.vdel, nf = Object.keys(normFotos(c)[d] || {}).length, nt = (c.notas || {})[d];
    const extra = [nf ? nf + ' foto' + (nf === 1 ? '' : 's') : '', nt ? 'as características' : ''].filter(Boolean).join(' e ');
    const ok = await ask({title: 'Apagar a visita de ' + br(d) + '?', text: (extra ? 'Também serão apagadas ' + extra + ' desse dia. ' : '') + 'Se essa era a última visita, o relógio volta a contar da visita anterior. Isso não tem como desfazer.', ok: 'Apagar visita'});
    if (!ok) return;
    const cur = byId(hist.id), rm = visitRemove(cur, d); if (!rm) return toast('Ele precisa ter pelo menos uma visita');
    hist.draft = null;
    if (await store.put(cur.id, {...plain(cur), ...rm.o})) {
      if (rm.gone.length) sb.storage.from('fotos').remove(rm.gone);
      hist.sel = null; hist.mode = 'folder'; renderHist(); toast('Visita de ' + br(d) + ' apagada');
    }
    return;
  }
  const r = e.target.closest('[data-open]');
  if (r) { hist.sel = r.dataset.open; hist.mode = 'folder'; renderHist(); $('#fotoSheet .panel').scrollTop = 0; return; }
  const mk = e.target.closest('[data-mfav],[data-mnao]');
  if (mk) { const c = byId(hist.id), d = mk.dataset.mfav || mk.dataset.mnao; const fav = !!mk.dataset.mfav;
    await setMark(c, d, fav ? 'fav' : 'nao'); renderHist(); const m = marks(byId(hist.id));
    toast(fav ? (m.fav === d ? 'Visita marcada como referência' : 'Referência removida') : (m.nao.includes(d) ? 'Marcada como "não faria de novo"' : 'Marcação removida')); return; }
  const b = e.target.closest('[data-ph],[data-htrocar],[data-hdel]'); if (!b || sendingKey) return;
  const key = b.dataset.ph || b.dataset.htrocar || b.dataset.hdel, [d, k] = key.split('|');
  const c = byId(hist.id), p = (normFotos(c)[d] || {})[k];
  if (b.dataset.ph && p) return openViewer(c, k, d);
  if (b.dataset.hdel) {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Confirmar'; setTimeout(() => { b.dataset.sure = ''; b.textContent = 'Remover'; }, 3000); return; }
    await keepVisit(c, d); await sb.storage.from('fotos').remove([p]); await setFotoAt(c.id, d, k, null); renderHist(); toast('Foto removida'); return;
  }
  hPick = key; $('#fotoIn').value = ''; $('#fotoIn').click();
});
/* garante que o dia continua no histórico mesmo sem fotos */
async function keepVisit(c, d) {
  if ((Array.isArray(c.visitas) ? c.visitas : []).some(v => v.d === d)) return;
  const v = histOf(c).find(x => x.d === d) || {d, s: []};
  await store.put(c.id, {...plain(c), visitas: [...histOf(c).filter(x => x.d !== d).map(x => ({d: x.d, s: x.s})), {d, s: v.s}].sort((a, b) => b.d.localeCompare(a.d))});
}
$('#fotoIn').addEventListener('change', async () => {
  const file = $('#fotoIn').files[0]; if (!file || !hPick || !hist) return;
  if (!await photoGuard(hist.id)) { $('#fotoIn').value = ''; return; }
  const [d, k] = hPick.split('|'), c = byId(hist.id), old = (normFotos(c)[d] || {})[k];
  sendingKey = hPick; renderHist();
  try {
    const path = await uploadFoto(c.id, d, k, file);
    await setFotoAt(c.id, d, k, path);
    if (old) sb.storage.from('fotos').remove([old]);
    await signAll([path]); toast('Foto salva');
  } catch (err) { toast('Não enviou a foto: ' + (err.message || 'erro')); }
  sendingKey = ''; renderHist();
});

/* foto ampliada: anda entre as datas do mesmo ângulo, para acompanhar a evolução */
let view = null;
function openViewer(c, k, d) {
  const f = normFotos(c);
  const list = Object.keys(f).sort().filter(x => f[x][k]).map(x => ({d: x, p: f[x][k]}));
  view = {list, i: Math.max(0, list.findIndex(x => x.d === d)), k, cid: c.id};
  showView(); $('#viewer').classList.add('on');
}
function showView() {
  const {list, i, k} = view, it = list[i];
  $('#viewImg').src = url(it.p) || '';
  const mm = marks(byId(view.cid)), tag = mm.fav === it.d ? ' · ★ referência' : mm.nao.includes(it.d) ? ' · ✕ não faria de novo' : '';
  $('#viewCap').textContent = `${slotName(k)} · ${br(it.d)}${tag}` + (list.length > 1 ? ` (${i + 1} de ${list.length})` : '');
  $('#vPrev').hidden = i <= 0; $('#vNext').hidden = i >= list.length - 1;
  const isAv = (byId(view.cid)?.fotosMarca || {}).avatar === it.p;
  $('#vAvatar').textContent = isAv ? '✓ É a foto principal' : 'Usar como foto principal'; $('#vAvatar').disabled = isAv;
}
$('#vAvatar').addEventListener('click', async e => {
  e.stopPropagation(); const c = byId(view.cid), it = view.list[view.i]; if (!c || !it) return;
  const old = (c.fotosMarca || {}).avatar;
  await store.put(c.id, {...plain(c), fotosMarca: {...(c.fotosMarca || {}), avatar: it.p}});
  if (old && old.includes('/avatar-')) sb.storage.from('fotos').remove([old]);
  showView(); toast('Foto principal de ' + quem(c) + ' trocada');
});
$('#vPrev').addEventListener('click', e => { e.stopPropagation(); view.i--; showView(); });
$('#vNext').addEventListener('click', e => { e.stopPropagation(); view.i++; showView(); });
$('#viewImg').addEventListener('click', e => e.stopPropagation());
$('#viewer').addEventListener('click', () => $('#viewer').classList.remove('on'));
document.addEventListener('keydown', e => {
  if (!$('#viewer').classList.contains('on')) return;
  if (e.key === 'Escape') $('#viewer').classList.remove('on');
  if (e.key === 'ArrowLeft' && view.i > 0) { view.i--; showView(); }
  if (e.key === 'ArrowRight' && view.i < view.list.length - 1) { view.i++; showView(); }
});

/* fotos dentro de um formulário (cadastro e atendimento): ficam no aparelho até tocar em Salvar */
function slotEditor(boxSel, inputSel, guard) {
  const ed = {items: {}, date: null, pick: null};
  ed.load = (c, date) => {
    ed.clear(); ed.date = date;
    const a = normFotos(c || {})[date] || {};
    for (const [k, p] of Object.entries(a)) ed.items[k] = {path: p};
    ed.render();
    const ps = Object.values(a); if (ps.length) signAll(ps).then(ed.render);
  };
  ed.render = () => {
    $(boxSel).innerHTML = SLOTS.map(([k]) => {
      const f = ed.items[k], has = !!(f && !f.remove && (f.file || f.path));
      const u = has ? (f.file ? f.url : url(f.path)) : '';
      return slotHtml(k, slotName(k), u, has, false, `<button type="button" class="lk" data-edel="${k}">Remover</button>`);
    }).join('');
  };
  $(boxSel).addEventListener('click', e => {
    const b = e.target.closest('[data-ph],[data-edel]'); if (!b) return;
    if (b.dataset.edel) { const f = ed.items[b.dataset.edel]; if (f.file) URL.revokeObjectURL(f.url); if (f.path) ed.items[b.dataset.edel] = {path: f.path, remove: true}; else delete ed.items[b.dataset.edel]; ed.render(); return; }
    ed.pick = b.dataset.ph; $(inputSel).value = ''; $(inputSel).click();
  });
  $(inputSel).addEventListener('change', async () => {
    const file = $(inputSel).files[0]; if (!file || !ed.pick) return;
    if (guard && !await guard()) { $(inputSel).value = ''; return; }
    const prev = ed.items[ed.pick] || {};
    if (prev.file) URL.revokeObjectURL(prev.url);
    ed.items[ed.pick] = {path: prev.path, file, url: URL.createObjectURL(file)};
    ed.render();
  });
  ed.pending = () => Object.values(ed.items).some(f => f.file || f.remove);
  ed.save = async (c, cid, saveDate) => {
    const f = normFotos(c || {}), gone = [];
    for (const [k, it] of Object.entries(ed.items)) {
      if (it.remove || it.file) { if (it.path) { gone.push(it.path); if (f[ed.date]) delete f[ed.date][k]; } }
      if (it.file) (f[saveDate] = f[saveDate] || {})[k] = await uploadFoto(cid, saveDate, k, it.file);
    }
    for (const d of Object.keys(f)) if (!Object.keys(f[d]).length) delete f[d];
    return {fotos: f, gone};
  };
  ed.clear = () => { Object.values(ed.items).forEach(f => f.file && URL.revokeObjectURL(f.url)); ed.items = {}; };
  return ed;
}
/* no cadastro, a autorização fica na caixinha e é salva junto com o cliente */
async function formPhotoGuard() {
  if ($('#fFotoOk').checked) return true;
  const ok = await ask(PHOTO_Q); if (!ok) { toast('Foto não guardada'); return false; }
  $('#fFotoOk').checked = true; return true;
}
const edEd = slotEditor('#edSlots', '#edFotoIn', formPhotoGuard), atEd = slotEditor('#aSlots', '#aFotoIn', () => photoGuard(atFor && atFor.id));
async function withFotos(ed, btn, c, cid, date, o) {
  if (!ed.pending()) return true;
  btn.disabled = true; const label = btn.textContent; btn.textContent = 'Salvando fotos…';
  try { const r = await ed.save(c, cid, date); o.fotos = r.fotos; if (r.gone.length) sb.storage.from('fotos').remove(r.gone); return true; }
  catch (err) { toast('Não enviou as fotos: ' + (err.message || 'erro')); return false; }
  finally { btn.disabled = false; btn.textContent = label; }
}


/* barra de visitas anteriores dentro do atendimento e do cadastro */
function renderPastBar(sel, c, exclude) {
  const box = $(sel), f = c ? normFotos(c) : {};
  const dates = orderDates(c, Object.keys(f).filter(d => d !== exclude && Object.keys(f[d]).length));
  box.hidden = !dates.length; if (!dates.length) { box.innerHTML = ''; return; }
  const top = dates.slice(0, 4), rest = dates.length - top.length;
  box.dataset.cid = c.id;
  box.innerHTML = `<div class="pbl">Fotos das visitas anteriores</div><div class="fbar">` + top.map(d => { const n = Object.keys(f[d]).length;
    return `<button type="button" class="fold${foldClass(c, d)}" data-pfold="${d}" aria-label="Ver fotos de ${br(d)}">${badge(c, d)}${FOLDER_SVG}<b>${d === today() ? 'Hoje' : shortDate(d)}</b><small>${n} foto${n === 1 ? '' : 's'}</small></button>`; }).join('')
    + (rest > 0 ? `<button type="button" class="fold more" data-pall="1" aria-label="Ver todas as fotos">${FOLDER_SVG}<b>+${rest}</b><small>ver todas</small></button>` : `<button type="button" class="fold more" data-pall="1" aria-label="Ver todas as fotos">${FOLDER_SVG}<b>Todas</b><small>${dates.length} pasta${dates.length === 1 ? '' : 's'}</small></button>`) + '</div>';
}
['#atPast', '#edPast'].forEach(sel => $(sel).addEventListener('click', e => {
  const b = e.target.closest('[data-pfold],[data-pall]'); if (!b) return;
  const c = byId($(sel).dataset.cid); if (!c) return;
  if (b.dataset.pfold) openFotos(c, b.dataset.pfold, 'folder'); else openFotos(c, null, 'all');
}));
/* ---------- agendamento ---------- */
let agFor = null;
function openAg(c) {
  if (!c) return; agFor = c; const ag = agOf(c);
  $('#agTitle').textContent = 'Agendou: ' + quem(c);
  const dflt = new Date(Date.now() + 864e5);
  $('#agData').value = ag ? ag.em.slice(0, 10) : dflt.getFullYear() + '-' + String(dflt.getMonth() + 1).padStart(2, '0') + '-' + String(dflt.getDate()).padStart(2, '0');
  $('#agHora').value = ag ? ag.em.slice(11) : '';
  $('#agDel').hidden = !ag; agInfo(); openSheet('#agSheet');
}
function agInfo() {
  const d = $('#agData').value, h = $('#agHora').value;
  if (!d || !h) { $('#agInfo').textContent = 'Escolha o dia e a hora.'; return; }
  const ag = {em: d + 'T' + h}, n = agDays(ag);
  if (agMin(ag) < 0) { $('#agInfo').textContent = 'Esse horário já passou.'; return; }
  const t5 = new Date(agDate(ag) - 5 * 36e5), h5 = t5.getHours() + 'h' + (t5.getMinutes() ? String(t5.getMinutes()).padStart(2, '0') : '');
  const parts = [];
  if (n === 1) parts.push('hoje, na véspera,'); else if (n >= 2) parts.push('um ou dois dias antes');
  parts.push((n === 0 ? '' : n === 1 ? 'amanhã ' : 'no dia, ') + 'a partir das ' + h5);
  $('#agInfo').textContent = 'Fica ' + quando(ag) + '. O app te lembra de mandar mensagem ' + parts.join(' e ') + '.';
}
['#agData', '#agHora'].forEach(sel => $(sel).addEventListener('input', agInfo));
$('#agGo').addEventListener('click', async () => {
  const c = agFor && byId(agFor.id); if (!c || !store) return;
  const d = $('#agData').value, h = $('#agHora').value;
  if (!d || !h) return toast('Escolha o dia e a hora');
  const em = d + 'T' + h; if (agMin({em}) < 0) return toast('Esse horário já passou');
  const old = agOf(c), same = old && old.em === em;
  await store.put(c.id, {...plain(c), agenda: same ? old : {em, av1: '', av2: '', ultMsg: old?.ultMsg ?? null}});
  closeSheets(); toast(quem(c) + ' agendado ' + quando({em}));
});
$('#agDel').addEventListener('click', async () => {
  const c = agFor && byId(agFor.id); if (!c) return;
  await store.put(c.id, {...plain(c), agenda: null}); closeSheets(); toast('Agendamento cancelado');
});
setInterval(() => { if (session && !document.hidden) render(); }, 60000);

/* ---------- atendimento ---------- */
let atSnap = null;
/* carrega a ficha do dia escolhido (serviços, características e fotos, se já existir) */
function atLoad(c, d) {
  const v = histOf(c).find(x => x.d === d), sv = v && v.s.length ? v.s : svcOf(c), nt = (c.notas || {})[d] || '';
  $('#aSvc').innerHTML = svcHtml(sv); $('#aNota').value = nt;
  atSnap = {d, s: sv.join(), t: nt};
  atEd.load(c, d); renderPastBar('#atPast', c, d); atTitle(c, d);
}
const atTitle = (c, d) => { $('#atTitle').textContent = (d === today() ? 'Atendimento: ' : 'Visita de ' + br(d) + ': ') + quem(c); };
function openAt(c) {
  if (!c) return; atFor = c;
  $('#aData').value = today(); $('#aData').max = today();
  atLoad(c, today()); openSheet('#atSheet');
}
$('#aData').addEventListener('change', () => {
  const c = atFor && byId(atFor.id); if (!c) return;
  const d = $('#aData').value || today();
  const touched = atEd.pending() || !atSnap || $('#aNota').value !== atSnap.t || svcRead($('#aSvc')).join() !== atSnap.s;
  if (touched) { atTitle(c, d); renderPastBar('#atPast', c, d); } else atLoad(c, d);
});
$('#atGo').addEventListener('click', async () => {
  if (!atFor || !store || $('#atGo').disabled) return;
  const serv = svcRead($('#aSvc'));
  if (!serv.length) return toast('Marque pelo menos um serviço');
  const date = $('#aData').value || today(), c = byId(atFor.id) || atFor;
  if (date > today()) return toast('A data não pode ser depois de hoje');
  const newest = !histOf(c).some(v => v.d > date), {o: vc, reset} = visitChange(c, date, serv, true);
  const nota = $('#aNota').value.trim(), notas = {...(c.notas || {})};
  if (nota) notas[date] = nota.slice(0, 600); else delete notas[date];
  const ag = agOf(c), keepAg = ag && date < today() && ag.em.slice(0, 10) > date;
  const o = {...plain(c), ...vc, serv: newest ? serv : c.serv, avisado: reset.length ? '' : c.avisado, notas, agenda: keepAg ? c.agenda : null};
  if (!await withFotos(atEd, $('#atGo'), c, c.id, date, o)) return;
  if (!await store.put(c.id, o)) return;
  atEd.clear(); closeSheets();
  toastCompletar(c, quem(c) + (reset.length ? ': ciclo de ' + lista(reset.map(k => fala(svcById(k)))) + ' recomeçou' : date === today() ? ': atendimento salvo no histórico' : ': visita de ' + br(date) + ' salva no histórico'));
});

/* depois de atender: se a ficha está incompleta, oferece completar na hora (o cliente ainda está ali) */
function toastCompletar(c, msg) {
  const n = byId(c.id) || c, f = faltando(n);
  if (!f.length) return toast(msg);
  toast(msg + '. ' + faltaTxt(n) + '.', {label: 'Completar', fn: () => openEd(byId(c.id), f[0])});
}
/* ---------- cadastro ---------- */
let edAv = {file: null, url: '', remove: false};
function renderAvPick() {
  const c = editing ? {...editing} : {id: 'novo', nome: $('#fNome').value};
  c.nome = $('#fNome').value || c.nome;
  if (edAv.remove) c.fotosMarca = {...(c.fotosMarca || {}), avatar: ''};
  $('#avBtn').innerHTML = edAv.file ? `<span class="av xl"><img src="${esc(edAv.url)}" alt=""></span>` : avatarHtml(c, 'xl');
  const explicit = !edAv.remove && (edAv.file || (editing?.fotosMarca || {}).avatar);
  $('#avDel').hidden = !explicit;
  $('#avHint').textContent = edAv.file ? 'Nova foto, salva ao tocar em Salvar' : explicit ? 'Toque para trocar' : avatarPath(c) ? 'Usando a foto de frente mais recente. Toque para escolher outra' : 'Toque para tirar ou escolher a foto';
}
$('#avBtn').addEventListener('click', () => { $('#avIn').value = ''; $('#avIn').click(); });
$('#avIn').addEventListener('change', async () => { const f = $('#avIn').files[0]; if (!f) return; if (!await formPhotoGuard()) { $('#avIn').value = ''; return; } if (edAv.url) URL.revokeObjectURL(edAv.url); edAv = {file: f, url: URL.createObjectURL(f), remove: false}; renderAvPick(); });
$('#avDel').addEventListener('click', () => { if (edAv.url) URL.revokeObjectURL(edAv.url); edAv = {file: null, url: '', remove: true}; renderAvPick(); });
$('#fNome').addEventListener('input', () => { if (!edAv.file) renderAvPick(); });
function openEd(c, foco) {
  editing = c;
  $('#edTitle').textContent = c ? 'Editar cliente' : 'Novo cliente';
  $('#fNiver').value = c ? showNiver(c.niver) : '';
  $('#fNome').value = c?.nome || ''; $('#fTel').value = c ? showTel(c.tel) : '';
  $('#fUlt').value = c?.ult || today(); $('#fObs').value = c?.obs || '';
  const r0 = c ? ritmo(c) : {};
  const sel0 = c ? [...new Set([...svcOf(c), ...relogios(r0)])] : [(svcAtivos().find(s => s.dias > 0) || svcAtivos()[0] || SVC0[0]).id];
  edCyc = {}; if (c) sel0.forEach(k => { edCyc[k] = r0[k]?.cic || 0; });
  $('#fSvc').innerHTML = svcHtml(sel0); $('#cycBox').innerHTML = ''; cycRender();
  const lg = lgpdOf(c);
  $('#fFotoOk').checked = fotoOk(c); $('#fOptOut').checked = optout(c);
  $('#fFotoOkSince').textContent = fotoOk(c) ? 'Autorizado em ' + br(lg.fotos) + '. Se ele retirar, desmarque: as fotos dele serão apagadas.' : 'Se for criança, quem autoriza é o pai, a mãe ou o responsável.';
  $('#delBtn').hidden = !c; $('#dxBtn').hidden = !c;
  if (edAv.url) URL.revokeObjectURL(edAv.url); edAv = {file: null, url: '', remove: false};
  edEd.load(c, c?.ult || today()); renderPastBar('#edPast', c, c?.ult || today()); renderAvPick(); openSheet('#edSheet');
  marcaFalta();
  const el = FOCO[foco];
  if (el) setTimeout(() => { $(el).focus(); $(el).scrollIntoView({block: 'center'}); }, 120);
}
/* no cadastro: marca de leve o que ainda falta (só para cliente já cadastrado) */
const FOCO = {niver: '#fNiver', nome: '#fNome', tel: '#fTel'};
function marcaFalta() {
  const ed = !!editing, v = {niver: $('#fNiver').value.trim(), nome: $('#fNome').value.trim(), tel: $('#fTel').value.trim()};
  FALTA_K.forEach(k => $(FOCO[k]).classList.toggle('falt', ed && !v[k]));
  const t = ed ? faltaTxt(v) : '';
  $('#edFalta').hidden = !t; $('#edFalta').textContent = t ? t + '. Dá para completar agora ou depois.' : '';
  $('#edPressa').hidden = ed;
}
['#fNiver', '#fNome', '#fTel'].forEach(s => $(s).addEventListener('input', marcaFalta));
$('#edForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!store || $('#edSave').disabled) return;
  const nome = $('#fNome').value.trim(), tRaw = $('#fTel').value.trim(), tel = tRaw ? phone(tRaw) : '';
  if (!nome && !tRaw) { $('#fNome').focus(); return toast('Coloque pelo menos o nome ou o número'); }
  if (tRaw && tel.length < 12) return toast('Confira o telefone com DDD');
  const nv = $('#fNiver').value.trim(), niver = parseNiver(nv);
  if (nv && !niver) return toast('Aniversário no formato dia/mês, ex.: 25/12');
  const serv = svcRead($('#fSvc'));
  if (!serv.length) return toast('Marque pelo menos um serviço que ele faz');
  const cyc = {}; let ruim = false;
  $('#cycBox').querySelectorAll('.cycrow').forEach(row => { const v = diasRead(row); if (v === null) ruim = true; else cyc[row.dataset.k] = v; });
  if (ruim) return toast('Em "Outro", coloque um número de 1 a 365 dias');
  const fu = $('#fUlt').value || today(), old = editing ? ritmo(editing) : {};
  const moved = !editing || fu !== editing.ult;
  const r = {};
  serv.forEach(k => { const v = cyc[k]; if (v > 0) r[k] = {...(old[k] || {}), cic: v, ult: (moved || !old[k]?.ult) ? fu : old[k].ult}; });
  const sv = serv, vs = [...sv];
  let visitas = editing ? histOf(editing).map(v => ({d: v.d, s: v.s})) : [];
  if (moved) { const ov = visitas.find(v => v.d === fu); visitas = [...visitas.filter(v => v.d !== fu), {d: fu, s: ov ? [...new Set([...ov.s, ...vs])] : vs}].sort((a, b) => b.d.localeCompare(a.d)); }
  const o = {...(editing ? plain(editing) : {}), niver, nome, tel, obs: $('#fObs').value.trim(), serv: sv, avisado: editing?.avisado || '', ritmo: r, ...derive(r), visitas};
  if (!o.ult) o.ult = fu; if (!o.cic) o.cic = 30;
  const id = editing?.id || newId(), wasEdit = !!editing, lg0 = lgpdOf(editing);
  const fOk = $('#fFotoOk').checked, oOut = $('#fOptOut').checked;
  const hasNew = Object.values(edEd.items).some(f => f.file) || !!edAv.file;
  if (!fOk && hasNew) return toast('Para guardar fotos, marque que o cliente autorizou');
  o.lgpd = {...lg0, fotos: fOk ? (isDay(lg0.fotos) ? lg0.fotos : today()) : '', optout: oOut ? (isDay(lg0.optout) ? lg0.optout : today()) : ''};
  if (!o.lgpd.fotos) delete o.lgpd.fotos; if (!o.lgpd.optout) delete o.lgpd.optout;
  /* retirou a autorização: apaga as fotos e a foto principal dele */
  if (editing && fotoOk(editing) && !fOk) {
    const paths = [...allPaths(normFotos(editing)), ...((editing.fotosMarca || {}).avatar ? [editing.fotosMarca.avatar] : [])];
    if (paths.length) {
      const ok = await ask({title: 'Ele retirou a autorização das fotos?', text: 'As ' + paths.length + ' foto' + (paths.length === 1 ? '' : 's') + ' dele serão apagadas agora, para sempre. O histórico de visitas e as características continuam.', ok: 'Apagar as fotos'});
      if (!ok) { $('#fFotoOk').checked = true; return toast('Nada foi apagado'); }
      try { await wipeFiles(editing); } catch (err) { return toast('Não apagou as fotos: ' + (err.message || 'erro')); }
      edEd.clear(); o.fotos = {}; o.fotosMarca = {nao: []}; edAv = {file: null, url: '', remove: false};
    }
  }
  if (!await withFotos(edEd, $('#edSave'), editing, id, o.ult || today(), o)) return;
  if (edAv.file || edAv.remove) {
    const oldAv = (editing?.fotosMarca || {}).avatar, fm = {...(o.fotosMarca || editing?.fotosMarca || {})};
    if (edAv.file) {
      try { const blob = await squareShrink(edAv.file), p = `${session.user.id}/${id}/avatar-${Date.now()}.jpg`;
        const {error} = await sb.storage.from('fotos').upload(p, blob, {contentType: 'image/jpeg'}); if (error) throw error; fm.avatar = p; }
      catch (err) { return toast('Não enviou a foto principal: ' + (err.message || 'erro')); }
    } else delete fm.avatar;
    o.fotosMarca = fm;
    if (oldAv && oldAv !== fm.avatar && oldAv.includes('/avatar-')) sb.storage.from('fotos').remove([oldAv]);
  }
  if (!await store.put(id, o)) return;
  edEd.clear(); closeSheets(); toast((wasEdit ? 'Cliente atualizado' : 'Cliente cadastrado') + (faltando(o).length ? '. ' + faltaTxt(o) + ', dá para completar depois' : ''));
});

/* ---------- dados de um cliente (direito de acesso do titular, LGPD) ---------- */
function dadosTxt(c) {
  const H = histOf(c), f = normFotos(c), nf = allPaths(f).length + ((c.fotosMarca || {}).avatar ? 1 : 0), lg = lgpdOf(c), ag = agOf(c);
  const notas = Object.entries(c.notas || {}).filter(([d, t]) => t).sort((a, b) => b[0].localeCompare(a[0]));
  return [
    `Dados de ${nomeDe(c)} guardados no app Retorno de clientes (em ${br(today())}):`, '',
    `Nome: ${c.nome || 'não informado'}`, `WhatsApp: ${c.tel ? showTel(c.tel) : 'não informado'}`, `Aniversário: ${c.niver ? showNiver(c.niver) : 'não informado'}`,
    `Serviços que costuma fazer: ${svcNames(c)}`,
    `Visitas registradas: ${H.length}${H.length ? ' (desde ' + br(H.at(-1).d) + ')' : ''}`,
    ...H.map(v => `  • ${br(v.d)}${v.s.length ? ' — ' + svcShort(v.s) : ''}`),
    ...(notas.length ? ['Características dos atendimentos:', ...notas.map(([d, t]) => `  • ${br(d)}: ${t}`)] : []),
    `Observação: ${c.obs || 'nenhuma'}`,
    ...(ag ? [`Horário agendado: ${br(ag.em.slice(0, 10))} às ${ag.em.slice(11)}`] : []),
    `Fotos de referência guardadas: ${nf}${nf ? ' (posso te mandar, se quiser)' : ''}`,
    `Autorização para fotos: ${isDay(lg.fotos) ? 'sim, desde ' + br(lg.fotos) : 'não registrada'}`,
    `Mensagens de lembrete: ${isDay(lg.optout) ? 'você pediu para não receber (desde ' + br(lg.optout) + ')' : 'recebe'}`,
    '', 'Esses dados são usados só para lembrar a hora do seu retorno e guardar como foi o seu corte. Para corrigir ou apagar, é só pedir.'
  ].join('\n');
}
$('#dxBtn').addEventListener('click', () => {
  const c = editing && byId(editing.id); if (!c) return;
  const t = dadosTxt(c); $('#dxTxt').value = t; $('#dxWa').href = waLink(c, t); $('#dxTitle').textContent = 'Dados de ' + quem(c); $('#dxWa').hidden = !c.tel;
  openSheet('#dxSheet');
});
$('#dxCopy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#dxTxt').value); toast('Copiado'); }
  catch { $('#dxTxt').select(); toast('Selecionei o texto: toque em Copiar'); }
});

/* ---------- Gerenciar: planilha e exclusão da conta (LGPD) ---------- */
/* aba Gerenciar (engrenagem no topo): tudo o que o profissional configura na conta dele (a Gerência é outra coisa, só da equipe) */
function abrirAjustes() {
  const u = session?.user || {};
  $('#acMail').textContent = u.email || '';
  $('#ajResumo').textContent = (cfg.espaco || 'Nome da barbearia ainda não colocado') + ' · ' + clients.length + (clients.length === 1 ? ' cliente' : ' clientes');
  $('#ajVisualSub').textContent = (cfg.espaco || 'Sem nome no topo') + ' · cor ' + (TEMAS[cfg.tema] || TEMAS.verde).n.toLowerCase();
  const at = svcAtivos(); $('#ajServSub').textContent = at.length + (at.length === 1 ? ' serviço: ' : ' serviços: ') + at.slice(0, 3).map(s => s.nome).join(', ') + (at.length > 3 ? '…' : '');
  ajustesStatus();
  $('#ajUltimo').textContent = 'Neste aparelho: ' + aparelho() + (u.last_sign_in_at ? ' · último login em ' + quandoBr(u.last_sign_in_at) : '');
  if (!$('#acDanger').open) { $('#acTyped').value = ''; $('#acDel').disabled = true; }
  if (!$('#acZap').value) sb.rpc('meu_whatsapp').then(({data}) => { if (data && !$('#acZap').value) $('#acZap').value = data; }, () => {});
}
/* linha de status de "Falar com a equipe" e "Avisos da equipe" (muda quando chega resposta) */
function ajustesStatus() {
  const p = avisos?.pedido, resp = p && (p.respostas || []).some(r => r.de === 'suporte'), nc = (avisos?.comunicados || []).length;
  $('#ajAjudaSub').innerHTML = p ? (p.acesso ? '<i class="luz"></i>Pedido aberto: a equipe pode ver sua conta' : 'Conversa aberta') + (resp ? ' · <b>tem resposta</b>' : '') : 'Dúvida, problema ou sugestão';
  $('#ajAvisosSub').textContent = nc ? nc + (nc === 1 ? ' aviso novo' : ' avisos novos') : 'Novidades e manutenções do app';
}
$('#acTyped').addEventListener('input', () => { $('#acDel').disabled = $('#acTyped').value.trim().toUpperCase() !== 'EXCLUIR'; });
$('#acCsv').addEventListener('click', () => $('#csvBtn').click());

/* ---------- suporte: pedir ajuda, comunicados e avisos de acesso ----------
   Tudo pelo banco e só da própria conta. Se as funções ainda não existirem no banco, nada aparece e o app segue normal. */
let avisos = null;
const quandoBr = iso => { const d = new Date(iso); return d.toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit'}) + ' às ' + d.toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'}); };
const aparelho = () => {
  const u = navigator.userAgent;
  const so = /iPhone|iPad/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Android' : /Macintosh/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : 'Outro';
  const nav = /Edg\//.test(u) ? 'Edge' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /FxiOS|Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : 'navegador';
  return so + ' · ' + nav;
};
const telaAtual = () => ({chamar: 'Chamar', clientes: 'Clientes', ajustes: 'Gerenciar', mensagem: 'Mensagens automáticas'})[views.find(t => !$('#v-' + t).hidden)] || 'App';
async function carregarAvisos() {
  try { const {data, error} = await sb.rpc('meus_avisos'); if (error) throw error; avisos = data || null; }
  catch { avisos = null; }
  desenharAvisos();
}
function desenharAvisos() {
  const box = $('#avisos'), a = avisos;
  if (!a) { box.innerHTML = ''; caixa(0); return; }
  const TIP = {novidade: 'Novidade', manutencao: 'Manutenção', importante: 'Importante'};
  const h = [];
  if (a.pedido) { const p = a.pedido, resp = (p.respostas || []).some(r => r.de === 'suporte');
    h.push(`<div class="aviso ${p.acesso ? 'luzon' : 'acesso'}"><b>${p.acesso ? '<i class="luz"></i> Seu pedido de ajuda está aberto' : 'Sua conversa com a equipe está aberta'}</b><p>${p.acesso ? 'A equipe pode ver a sua conta até resolver.' : 'A equipe vê só a conversa, não os seus clientes.'}${resp ? ' <strong>Tem resposta da equipe.</strong>' : ''}</p><div class="aacoes"><button type="button" class="btn mini" data-av="pedido">Ver conversa</button></div></div>`); }
  if (a.resolvido) h.push(`<div class="aviso ok"><b>Seu pedido de ajuda foi resolvido</b><p>${esc(a.resolvido.nota || 'O suporte concluiu')}. O acesso da equipe à sua conta foi fechado.</p><div class="aacoes"><button type="button" class="btn mini" data-av="resolvido" data-id="${+a.resolvido.id}">Ok</button></div></div>`);
  (a.acessos || []).forEach(x => h.push(`<div class="aviso acesso"><b>A equipe acessou a sua conta</b><p>Em ${esc(quandoBr(x.em))}. Motivo: ${esc(x.motivo)}. Fica tudo registrado.</p><div class="aacoes"><button type="button" class="btn mini" data-av="acesso" data-id="${+x.id}">Ok</button></div></div>`));
  (a.comunicados || []).forEach(c => h.push(`<div class="aviso ${['novidade', 'manutencao', 'importante'].includes(c.tipo) ? c.tipo : 'novidade'}"><b>${esc(TIP[c.tipo] || 'Aviso')}: ${esc(c.titulo)}</b><p>${esc(c.texto)}</p><div class="aacoes"><button type="button" class="btn mini" data-av="comunicado" data-id="${+c.id}">Entendi</button></div></div>`));
  box.innerHTML = h.join('');
  caixa(h.length, a.pedido && a.pedido.acesso);
  if (!$('#v-ajustes').hidden) ajustesStatus();
}
/* caixa de mensagens discreta no topo: mostra quantas tem e abre a lista ao tocar */
function caixa(n, luz) {
  const cx = $('#caixa'); cx.hidden = !n;
  if (!n) { $('#cxSheet').classList.remove('on'); return; }
  const t = n === 1 ? '1 mensagem da equipe' : n + ' mensagens da equipe';
  $('#caixaTxt').innerHTML = (luz ? '<i class="luz"></i>' : '') + t; $('#caixaN').textContent = n;
  cx.setAttribute('aria-label', t + (luz ? ', com acesso da equipe aberto' : '') + '. Toque para ver.');
}
$('#caixa').addEventListener('click', () => openSheet('#cxSheet'));
$('#avisos').addEventListener('click', async e => {
  const b = e.target.closest('[data-av]'); if (!b) return;
  if (b.dataset.av === 'pedido') return verAjuda();
  const fn = {comunicado: 'comunicado_visto', acesso: 'acesso_visto', resolvido: 'resolvido_visto'}[b.dataset.av];
  b.disabled = true;
  try { await sb.rpc(fn, {p_id: +b.dataset.id}); } catch {}
  carregarAvisos();
});
const conversaHtml = p => (p.respostas || []).map(r => `<li class="${r.de === 'suporte' ? 'sup' : 'eu'}"><small>${r.de === 'suporte' ? 'Equipe' : 'Você'} · ${esc(quandoBr(r.em))}</small>${esc(r.texto)}</li>`).join('');
/* com pedido aberto e o app na tela, confere a cada 20 s se o suporte respondeu ou resolveu */
setInterval(async () => {
  if (!avisos?.pedido || !session || document.hidden) return;
  await carregarAvisos();
  if (!$('#ajSheet').classList.contains('on')) return;
  if (!avisos?.pedido) $('#ajSheet').classList.remove('on');
  else desenharPedido(avisos.pedido);
}, 20000);
const ASSUNTO = {problema: ['Algo deu errado', 'Ex.: tiro a foto do cliente e ela não salva.', true], seguranca: ['Segurança', 'Ex.: acho que alguém entrou na minha conta, ou sumiu um cliente.', true],
  duvida: ['Dúvida', 'Ex.: como mudo o tempo de volta de um cliente?', false], sugestao: ['Sugestão', 'Ex.: seria bom ter um aviso por e-mail também.', false]};
function assunto(k) {
  const a = ASSUNTO[k] ? k : 'problema';
  $('#ajAssunto').querySelectorAll('[data-as]').forEach(b => b.setAttribute('aria-pressed', b.dataset.as === a));
  $('#ajMsg').placeholder = ASSUNTO[a][1]; $('#ajAcesso').checked = ASSUNTO[a][2];
}
$('#ajAssunto').addEventListener('click', e => { const b = e.target.closest('[data-as]'); if (b) assunto(b.dataset.as); });
function desenharPedido(p) {
  $('#ajStatus').className = 'aviso ' + (p.acesso ? 'luzon' : 'acesso');
  $('#ajStatusT').innerHTML = p.acesso ? '<i class="luz"></i> A equipe pode ver a sua conta' : 'A equipe vê só a conversa';
  $('#ajDesde').textContent = 'Aberto em ' + quandoBr(p.aberto_em) + (ASSUNTO[p.assunto] ? ' · ' + ASSUNTO[p.assunto][0] : '') + (p.acesso ? '. Fica liberado até resolver.' : '.');
  $('#ajAcessoBtn').textContent = p.acesso ? 'Fechar o acesso' : 'Liberar acesso à minha conta';
  $('#ajCancelar').textContent = p.acesso ? 'Encerrar e fechar o acesso' : 'Encerrar conversa';
  $('#ajTexto').textContent = '“' + p.mensagem + '”';
  $('#ajConversa').innerHTML = conversaHtml(p);
}
async function verAjuda(op) {
  await carregarAvisos();
  const p = avisos?.pedido, as = op && op.assunto;
  $('#ajNovo').hidden = !!p; $('#ajAberto').hidden = !p; $('#ajEnviar').hidden = !!p;
  $('#ajTitle').textContent = p ? 'Sua conversa com a equipe' : as === 'seguranca' ? 'Avisar a equipe' : 'Falar com a equipe';
  if (p) { desenharPedido(p); $('#ajMais').value = ''; }
  else { $('#ajMsg').value = ''; assunto(as || 'problema'); }
  closeSheets(); openSheet('#ajSheet');
}
$('#ajudaBtn').addEventListener('click', () => verAjuda());
$('#acAjuda').addEventListener('click', () => verAjuda());
$('#ajProblema').addEventListener('click', () => verAjuda({assunto: 'seguranca'}));
$('#ajAcessoBtn').addEventListener('click', async () => {
  const p = avisos?.pedido; if (!p) return; const era = !!p.acesso;
  try { const {error} = await sb.rpc('pedido_acesso', {p_acesso: !era}); if (error) throw error;
    toast(era ? 'Acesso fechado. A conversa continua.' : 'Acesso liberado até resolver.');
    await carregarAvisos(); if (avisos?.pedido) desenharPedido(avisos.pedido); }
  catch { toast('Não consegui mudar agora.'); }
});
$('#ajEnviar').addEventListener('click', async () => {
  const msg = $('#ajMsg').value.trim();
  if (msg.length < 5) { toast('Escreva em poucas palavras o que você precisa.'); $('#ajMsg').focus(); return; }
  const as = $('#ajAssunto [aria-pressed=true]')?.dataset.as || 'problema', acesso = $('#ajAcesso').checked;
  const b = $('#ajEnviar'); b.disabled = true;
  try {
    const {error} = await sb.rpc('pedir_ajuda', {p_msg: msg, p_tela: telaAtual(), p_aparelho: aparelho(), p_assunto: as, p_acesso: acesso});
    if (error) throw error;
    toast('Enviado. A equipe responde aqui no app.');
    await verAjuda();
  } catch { toast('Não consegui enviar agora. Tente de novo em instantes.'); }
  b.disabled = false;
});
$('#ajMaisBtn').addEventListener('click', async () => {
  const t = $('#ajMais').value.trim(); if (!t) return;
  try { const {error} = await sb.rpc('pedido_mais', {p_texto: t}); if (error) throw error; toast('Enviado.'); verAjuda(); }
  catch { toast('Não consegui enviar agora.'); }
});
$('#ajCancelar').addEventListener('click', async () => {
  const ac = !!avisos?.pedido?.acesso;
  if (!await ask({title: 'Encerrar a conversa?', text: (ac ? 'A equipe deixa de ver a sua conta na hora. ' : '') + 'Se precisar de novo, é só chamar.', ok: 'Encerrar', safe: true})) return;
  try { const {error} = await sb.rpc('cancelar_pedido'); if (error) throw error; toast(ac ? 'Conversa encerrada. O acesso da equipe foi fechado.' : 'Conversa encerrada.'); closeSheets(); carregarAvisos(); }
  catch { toast('Não consegui cancelar agora.'); }
});
async function lsOpen(titulo, fn, linha, vazio) {
  $('#lsTitle').textContent = titulo; $('#lsBody').innerHTML = '<p class="note">Carregando…</p>'; openSheet('#lsSheet');
  try { const {data, error} = await sb.rpc(fn); if (error) throw error;
    $('#lsBody').innerHTML = (data || []).length ? data.map(linha).join('') : `<p class="note">${vazio}</p>`; }
  catch { $('#lsBody').innerHTML = '<p class="note">Não consegui carregar agora. Tente de novo em instantes.</p>'; }
}
const TIPO_AV = {novidade: 'Novidade', manutencao: 'Manutenção', importante: 'Importante'};
$('#ajAvisos').addEventListener('click', () => lsOpen('Avisos da equipe', 'meus_comunicados',
  c => `<div class="lsitem"><b>${esc(TIPO_AV[c.tipo] || 'Aviso')}: ${esc(c.titulo)}</b>${esc(c.texto)}<br><small>${esc(quandoBr(c.em))}</small></div>`, 'Nenhum aviso por enquanto.'));
$('#ajAcessos').addEventListener('click', () => lsOpen('Quando a equipe abriu sua conta', 'meus_acessos',
  x => `<div class="lsitem"><b>${esc(quandoBr(x.em))}</b>${esc(x.motivo)}<br><small>${x.origem === 'pedido' ? 'Você pediu ajuda e liberou o acesso' : 'Aberto pela equipe, por até 30 minutos'}</small></div>`, 'A equipe nunca abriu a sua conta.'));
/* segurança: trocar senha e sair de todos os aparelhos */
$('#ajSenha').addEventListener('click', () => { $('#nsSenha').value = ''; $('#nsSenha2').value = ''; openSheet('#senhaSheet'); });
$('#nsOk').addEventListener('click', async () => {
  const p = $('#nsSenha').value;
  if (!passOk(p)) return toast('Use pelo menos 8 caracteres, misturando letras e números.');
  if (p !== $('#nsSenha2').value) return toast('As duas senhas não são iguais.');
  $('#nsOk').disabled = true;
  const {error} = await sb.auth.updateUser({password: p});
  $('#nsOk').disabled = false;
  if (error) { const m = error.message || '';
    return toast(/different from the old/i.test(m) ? 'A senha nova precisa ser diferente da atual.' : /reauth|recent/i.test(m) ? 'Por segurança, saia e entre de novo antes de trocar a senha.' : /rate limit|security purposes/i.test(m) ? 'Muitas tentativas seguidas. Espere um minuto.' : 'Não deu certo: ' + m); }
  $('#senhaSheet').classList.remove('on'); toast('Senha trocada');
});
$('#ajSairTodos').addEventListener('click', async () => {
  if (!await ask({title: 'Sair de todos os aparelhos?', text: 'A sua conta sai de todos os celulares e computadores, inclusive deste. Para voltar, é só entrar de novo.', ok: 'Sair de todos', safe: true})) return;
  const {error} = await sb.auth.signOut({scope: 'global'});
  if (error) toast('Não consegui sair de todos agora. Confira a internet e tente de novo.');
});
/* WhatsApp do profissional: opcional, só para a equipe falar com ele */
$('#acZapOk').addEventListener('click', async () => {
  const t = $('#acZap').value.replace(/\D/g, '');
  if (t && (t.length < 10 || t.length > 13)) { toast('Confira o número com DDD.'); return; }
  try { const {error} = await sb.rpc('salvar_meu_whatsapp', {p_tel: t || null}); if (error) throw error; toast(t ? 'WhatsApp salvo. Só a equipe usa.' : 'WhatsApp apagado.'); }
  catch { toast('Não consegui salvar agora.'); }
});
/* apaga tudo o que estiver na pasta da conta (fotos de todos os clientes) */
async function wipeAccountFiles() {
  const root = session.user.id, bucket = sb.storage.from('fotos'), paths = [];
  const walk = async (pre, depth) => {
    const {data, error} = await bucket.list(pre, {limit: 1000}); if (error) throw error;
    for (const e of data || []) { const p = pre + '/' + e.name; if (e.id) paths.push(p); else if (depth < 3) await walk(p, depth + 1); }
  };
  await walk(root, 0);
  for (let i = 0; i < paths.length; i += 100) { const {error} = await bucket.remove(paths.slice(i, i + 100)); if (error) throw error; }
}
$('#acDel').addEventListener('click', async () => {
  if ($('#acTyped').value.trim().toUpperCase() !== 'EXCLUIR' || !session) return;
  const ok = await ask({title: 'Excluir a conta de vez?', text: 'Todos os ' + (clients.length + trash.length) + ' clientes, fotos e histórico serão apagados para sempre. Isso não tem como desfazer.', ok: 'Excluir tudo'});
  if (!ok) return;
  const b = $('#acDel'); b.disabled = true; b.textContent = 'Apagando…';
  try {
    for (const c of [...clients, ...trash]) await wipeFiles(c);
    await wipeAccountFiles();
    const {error} = await sb.rpc('excluir_minha_conta'); if (error) throw error;
    closeSheets(); try { await sb.auth.signOut(); } catch {}
    clients = []; trash = []; render(); showAuth(true);
    $('#aMsg').dataset.keep = '1'; setMode('in'); $('#aMsg').textContent = 'Sua conta e todos os dados foram apagados.';
  } catch (err) { b.disabled = false; b.textContent = 'Excluir minha conta e todos os dados'; toast('Não terminou de apagar: ' + (err.message || 'erro') + '. Tente de novo.'); }
});
$('#delBtn').addEventListener('click', () => { if (editing) trashClient(byId(editing.id) || editing); });

/* ---------- confirmação ---------- */
let cfRes = null;
function ask({title, text, ok = 'Apagar', av = '', safe = false}) {
  if (cfRes) cfRes(false);
  $('#cfTitle').textContent = title; $('#cfText').textContent = text; $('#cfOk').textContent = ok; $('#cfOk').className = 'btn ' + (safe ? 'pri' : 'danger');
  $('#cfAv').innerHTML = av; $('#cfAv').hidden = !av;
  openSheet('#cfSheet');
  return new Promise(res => { cfRes = res; });
}
function cfDone(v) { const r = cfRes; cfRes = null; $('#cfSheet').classList.remove('on'); if (r) r(v); }
$('#cfOk').addEventListener('click', () => cfDone(true));
$('#cfNo').addEventListener('click', () => cfDone(false));

/* ---------- lixeira: apagado fica 30 dias, depois some de vez (com fotos) ---------- */
const LX_DIAS = 30;
const localDay = iso => { const d = new Date(iso); return isNaN(d) ? today() : d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const trashLeft = c => LX_DIAS - since(localDay(c.apagadoEm));
async function trashClient(c) {
  if (!c || c.apagadoEm) return;
  const ok = await ask({title: 'Apagar ' + nomeDe(c) + '?', text: 'Ele vai para a Lixeira (na aba Clientes), com fotos e histórico. Dá para recuperar em até ' + LX_DIAS + ' dias; depois disso ele é apagado de vez.', ok: 'Apagar', av: avatarHtml(c, 'xl')});
  if (!ok) return;
  closeSheets();
  if (await store.put(c.id, {...plain(byId(c.id) || c), apagadoEm: new Date().toISOString()}))
    toast(quem(c) + ' foi para a Lixeira', {label: 'Desfazer', fn: () => restoreClient(c.id)});
}
async function restoreClient(id) {
  const c = byId(id); if (!c || !c.apagadoEm) return;
  if (await store.put(c.id, {...plain(c), apagadoEm: ''})) toast(quem(c) + ' voltou para a lista');
}
/* apaga todos os arquivos do cliente (fotos das visitas e foto principal), só dentro da pasta dele */
async function wipeFiles(c) {
  const base = session.user.id + '/' + c.id + '/', bucket = sb.storage.from('fotos');
  const paths = new Set([...allPaths(normFotos(c)), ...((c.fotosMarca || {}).avatar ? [c.fotosMarca.avatar] : [])]);
  try {
    const {data: top} = await bucket.list(base.slice(0, -1), {limit: 1000});
    for (const e of top || []) {
      if (e.id) { paths.add(base + e.name); continue; }
      const {data: sub} = await bucket.list(base + e.name, {limit: 1000});
      (sub || []).forEach(x => { if (x.id) paths.add(base + e.name + '/' + x.name); });
    }
  } catch {}
  const list = [...paths].filter(p => typeof p === 'string' && p.startsWith(base));
  if (list.length) { const {error} = await bucket.remove(list); if (error) throw error; }
}
async function purgeClient(c, quiet) {
  try { await wipeFiles(c); } catch (err) { if (!quiet) toast('Não apagou as fotos: ' + (err.message || 'erro')); return false; }
  return store.del(c.id, quiet);
}
let purging = false;
async function purgeOld() {
  if (purging || !session) return; purging = true;
  try { for (const c of trash.filter(c => trashLeft(c) <= 0)) await purgeClient(c, true); } catch {}
  purging = false;
}
const leftTxt = n => n <= 0 ? 'some hoje' : n === 1 ? 'some amanhã' : 'some em ' + n + ' dias';
function renderTrash() {
  const L = trash.slice().sort((a, b) => b.apagadoEm.localeCompare(a.apagadoEm));
  $('#lxBtn').hidden = !L.length; $('#lxBtn').textContent = 'Lixeira (' + L.length + ')';
  $('#lxList').innerHTML = L.length ? L.map(c => `<div class="lx">${avatarHtml(c)}<div class="lxi"><b>${esc(nomeDe(c))}</b><small>Apagado em ${br(localDay(c.apagadoEm))} · ${leftTxt(trashLeft(c))}</small></div>
    <div class="lxa"><button type="button" class="btn" data-rest="${esc(c.id)}">Recuperar</button><button type="button" class="btn ghost danger" data-purge="${esc(c.id)}">Apagar de vez</button></div></div>`).join('')
    : '<div class="empty">A lixeira está vazia.</div>';
}
$('#lxBtn').addEventListener('click', () => { renderTrash(); openSheet('#lxSheet'); });
$('#lxList').addEventListener('click', async e => {
  const b = e.target.closest('[data-rest],[data-purge]'); if (!b) return;
  const c = byId(b.dataset.rest || b.dataset.purge); if (!c) return;
  if (b.dataset.rest) { await restoreClient(c.id); if (!trash.length) $('#lxSheet').classList.remove('on'); return; }
  const ok = await ask({title: 'Apagar ' + nomeDe(c) + ' de vez?', text: 'As fotos, o histórico e todos os dados dele serão apagados para sempre. Isso não tem como desfazer.', ok: 'Apagar de vez', av: avatarHtml(c, 'xl')});
  if (!ok) return;
  b.disabled = true;
  if (await purgeClient(c)) toast(quem(c) + ' foi apagado de vez');
  if (!trash.length) $('#lxSheet').classList.remove('on');
});

/* ---------- importar ---------- */
$('#impGo').addEventListener('click', async () => {
  if (!store) return toast('Carregando, tente em instantes');
  let ok = 0, bad = 0;
  for (const l of lines($('#impTxt').value)) {
    let parts = l.split(/[;\t]/).map(x => x.trim());
    let niver = '';
    if (parts.length > 1 && (/^\d{1,2}[\/.-]\d{1,2}$/.test(parts[0]) || parts[0] === '')) { niver = parseNiver(parts[0]); parts = parts.slice(1); }
    if (parts.length === 1 && /^[\d\s()+.-]{8,}$/.test(parts[0])) parts = ['', parts[0]];
    const [nome = '', tel = '', data] = parts;
    const t = tel ? phone(tel) : '', ult = data ? parseBr(data) : today();
    if ((!nome && !t) || (tel && t.length < 12) || !ult) { bad++; continue; }
    const s0 = svcAtivos().find(s => s.dias > 0) || SVC0[0], dd = s0.dias || 30;
    await store.put(newId(), {niver, nome, tel: t, ult, cic: Math.max(5, dd), obs: '', serv: [s0.id], avisado: '', ritmo: {[s0.id]: {cic: dd, ult}}, visitas: [{d: ult, s: [s0.id]}]});
    ok++;
  }
  $('#impInfo').textContent = bad ? `${bad} linha(s) com problema ficaram de fora.` : '';
  if (ok) { toast(ok + ' cliente(s) importado(s)'); if (!bad) { $('#impTxt').value = ''; closeSheets(); } }
});

/* ---------- mensagens ---------- */
function fillMsg() { $('#tpl').value = cfg.tpl; $('#tplB').value = cfg.bday; $('#tplS').value = cfg.sum; $('#tplA1').value = cfg.ag1; $('#tplA2').value = cfg.ag2; preview(); }
function preview() {
  const ex = {nome: 'João', ult: new Date(Date.now() - 34*864e5).toISOString().slice(0,10), serv: ['corte','barba']};
  $('#prev').textContent = fill(lines($('#tpl').value)[0] || '', ex);
}
$('#tpl').addEventListener('input', preview);
$('#saveTpl').addEventListener('click', () => {
  if (!store) return toast('Carregando, tente em instantes');
  const L = (sel, d) => lines($(sel).value).join('\n') || d;
  cfg = {...cfg, tpl: L('#tpl', DEF_TPL), bday: L('#tplB', DEF_BDAY), sum: L('#tplS', DEF_SUM), ag1: L('#tplA1', DEF_AG1), ag2: L('#tplA2', DEF_AG2)};
  store.put('cfg', cfg); toast('Mensagens salvas');
});

/* ---------- personalizar: nome no topo, cor do app e serviços da conta ---------- */
const TEMAS = {
  verde: {n: 'Verde-garrafa', c: ['#123a2e', '#0a2a20']}, petroleo: {n: 'Azul-petróleo', c: ['#0f3a4a', '#0a2733']},
  marinho: {n: 'Azul-marinho', c: ['#16294d', '#0c1a33']}, vinho: {n: 'Vinho', c: ['#4a1526', '#2e0c17']},
  cafe: {n: 'Café', c: ['#3d2a1e', '#261a12']}, grafite: {n: 'Grafite', c: ['#25292d', '#16191c']}
};
/* só aceita lista de serviços bem formada (vem do banco) */
function okServicos(l) {
  if (!Array.isArray(l) || !l.length || l.length > 30) return null;
  const ok = l.filter(s => s && SVC_ID.test(s.id) && typeof s.nome === 'string' && s.nome.trim() && Number.isInteger(s.dias) && s.dias >= 0 && s.dias <= 365)
    .map(s => ({id: s.id, nome: s.nome.trim().slice(0, 40), dias: s.dias, g: s.g === 'a' ? 'a' : 'o', ...(s.fala ? {fala: String(s.fala).slice(0, 40)} : {}), ...(s.off ? {off: true} : {})}));
  return ok.some(s => !s.off) ? ok : null;
}
function temaCor(k) { const t = TEMAS[k] || TEMAS.verde, root = document.documentElement.style;
  if (k && TEMAS[k] && k !== 'verde') root.setProperty('--band', `light-dark(${t.c[0]},${t.c[1]})`); else root.removeProperty('--band');
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t.c[0]); }
function aplicaVisual() { temaCor(cfg.tema); const n = cfg.espaco || 'Retorno de clientes'; $('#appNome').textContent = n; $('#appNome').classList.toggle('longo', n.length > 22); }
/* palpite de "do seu / da sua" pelo nome (o profissional pode trocar) */
const generoDe = n => { const w = minus(String(n).trim()).split(/\s+/)[0] || ''; return /(a|ção|são|gem|dade|ise)$/.test(w) ? 'a' : 'o'; };
/* duas telas separadas: "Meus serviços" (nomes e tempo de volta) e "Nome e cor do app" */
let psDraft = null, psModo = 'servicos';
function psOpen(modo) {
  psModo = modo === 'visual' ? 'visual' : 'servicos';
  psDraft = {tema: TEMAS[cfg.tema] ? cfg.tema : 'verde', servicos: JSON.parse(JSON.stringify(svcList()))};
  $('#psTitle').textContent = psModo === 'visual' ? 'Nome e cor do app' : 'Meus serviços';
  $('#psVisual').hidden = psModo !== 'visual'; $('#psServ').hidden = psModo === 'visual';
  $('#psEspaco').value = cfg.espaco || ''; psTemas(); psRender(); openSheet('#psSheet');
}
function psTemas() { $('#psTemas').innerHTML = Object.entries(TEMAS).map(([k, t]) => `<button type="button" class="tema" data-tema="${k}" aria-pressed="${psDraft.tema === k}" style="--tc:${t.c[0]}"><i></i>${t.n}</button>`).join(''); }
/* guarda no rascunho o que está escrito na tela */
function psSync() {
  $('#psSvc').querySelectorAll('.pscard').forEach(card => { const s = psDraft.servicos.find(x => x.id === card.dataset.id); if (!s) return;
    s.nome = card.querySelector('.psnome').value.trim().slice(0, 40); const v = diasRead(card); s.dias = v === null ? s.dias : v; s._ruim = v === null;
    s.g = card.querySelector('[data-g="a"]').getAttribute('aria-pressed') === 'true' ? 'a' : 'o';
    const d0 = SVC0.find(x => x.id === s.id); if (d0 && d0.fala) { if (s.nome === d0.nome) s.fala = d0.fala; else delete s.fala; } });
}
function psExemplo(card) {
  const nome = card.querySelector('.psnome').value.trim(), g = card.querySelector('[data-g="a"]').getAttribute('aria-pressed') === 'true' ? 'a' : 'o', v = diasRead(card);
  const d0 = SVC0.find(x => x.id === card.dataset.id), s = {nome: nome || 'serviço', g, ...(d0 && d0.fala && nome === d0.nome ? {fala: d0.fala} : {})};
  card.querySelector('.psex').textContent = v === null ? 'Em "Outro", use de 1 a 365 dias.' : !v ? 'Não volta: o app não chama o cliente por este serviço.' : `Ex.: "já faz ${plural(v)} ${posse(s)}"`;
}
function psRender() {
  const at = psDraft.servicos.filter(s => !s.off), off = psDraft.servicos.filter(s => s.off);
  $('#psSvc').innerHTML = at.map(s => `<div class="pscard diasw" data-id="${esc(s.id)}"${s.nome ? ' data-gman="1"' : ''}>
      <div class="psrow"><input class="psnome" value="${esc(s.nome)}" maxlength="40" placeholder="Nome do serviço" aria-label="Nome do serviço" autocomplete="off"><button type="button" class="btn ghost ico psdel" aria-label="Remover ${esc(s.nome || 'serviço')}" title="Remover">${TRASH_SVG}</button></div>
      <span class="pslab">Volta em</span>${diasHtml(s.dias)}
      <div class="psfala"><span>Na mensagem:</span><span class="chips seg"><button type="button" data-g="o" aria-pressed="${s.g !== 'a'}">do seu</button><button type="button" data-g="a" aria-pressed="${s.g === 'a'}">da sua</button></span></div>
      <p class="psex"></p></div>`).join('')
    + (off.length ? `<p class="note psoff">Removidos: ${off.map(s => `<button type="button" class="lnk" data-volta="${esc(s.id)}">${esc(s.nome)} (trazer de volta)</button>`).join(' · ')}</p>` : '');
  $('#psSvc').querySelectorAll('.pscard').forEach(psExemplo);
}
const usaServico = id => [...clients, ...trash].some(c => svcOf(c).includes(id) || ritmo(c)[id] || (Array.isArray(c.visitas) && c.visitas.some(v => (v.s || []).includes(id))));
$('#psTemas').addEventListener('click', e => { const b = e.target.closest('[data-tema]'); if (!b) return;
  psDraft.tema = b.dataset.tema; $('#psTemas').querySelectorAll('[data-tema]').forEach(x => x.setAttribute('aria-pressed', x === b)); temaCor(psDraft.tema); });
$('#psSvc').addEventListener('input', e => { const card = e.target.closest('.pscard'); if (!card) return;
  if (e.target.classList.contains('psnome') && !card.dataset.gman) { const g = generoDe(e.target.value); card.querySelectorAll('[data-g]').forEach(x => x.setAttribute('aria-pressed', x.dataset.g === g)); }
  psExemplo(card); });
$('#psSvc').addEventListener('dias', e => { const card = e.target.closest('.pscard'); if (card) psExemplo(card); });
$('#psSvc').addEventListener('click', async e => {
  const g = e.target.closest('[data-g]'), del = e.target.closest('.psdel'), volta = e.target.closest('[data-volta]');
  if (g) { const card = g.closest('.pscard'); card.dataset.gman = '1'; card.querySelectorAll('[data-g]').forEach(x => x.setAttribute('aria-pressed', x === g)); psExemplo(card); return; }
  if (volta) { psSync(); const s = psDraft.servicos.find(x => x.id === volta.dataset.volta); if (s) delete s.off; psRender(); return; }
  if (!del) return;
  psSync(); const id = del.closest('.pscard').dataset.id, s = psDraft.servicos.find(x => x.id === id);
  if (psDraft.servicos.filter(x => !x.off).length < 2) return toast('Deixe pelo menos um serviço');
  if (usaServico(id)) {
    if (!await ask({title: 'Remover ' + (s.nome || 'este serviço') + '?', text: 'Ele sai da lista e o app para de chamar os clientes por ele. Quem já fez esse serviço continua com o histórico. Dá para trazer de volta depois.', ok: 'Remover'})) return;
    s.off = true;
  } else psDraft.servicos = psDraft.servicos.filter(x => x.id !== id);
  psRender();
});
$('#psAdd').addEventListener('click', () => {
  psSync(); if (psDraft.servicos.filter(x => !x.off).length >= 20) return toast('Dá para ter até 20 serviços');
  const id = 's' + Date.now().toString(36) + Math.floor(Math.random() * 36 * 36).toString(36);
  psDraft.servicos.push({id, nome: '', dias: 30, g: 'o'}); psRender();
  const inp = $('#psSvc').querySelector(`[data-id="${id}"] .psnome`); inp.focus(); inp.scrollIntoView({block: 'center'});
});
$('#psSave').addEventListener('click', () => {
  if (!store || !psDraft) return;
  psSync();
  const at = psDraft.servicos.filter(s => !s.off);
  const vazio = at.find(s => !s.nome); if (vazio) { $('#psSvc').querySelector(`[data-id="${vazio.id}"] .psnome`)?.focus(); return toast('Dê um nome para cada serviço'); }
  if (at.some(s => s._ruim)) return toast('Em "Outro", coloque um número de 1 a 365 dias');
  const nomes = at.map(s => s.nome.toLowerCase()); if (new Set(nomes).size < nomes.length) return toast('Tem dois serviços com o mesmo nome');
  const servicos = psDraft.servicos.filter(s => s.nome).map(s => ({id: s.id, nome: s.nome, dias: s.dias, g: s.g, ...(s.fala ? {fala: s.fala} : {}), ...(s.off ? {off: true} : {})}));
  const base = at.find(s => s.id === 'corte' && s.dias > 0) || at.find(s => s.dias > 0);
  cfg = {...cfg, servicos, espaco: $('#psEspaco').value.trim().slice(0, 40), tema: psDraft.tema === 'verde' ? '' : psDraft.tema, cycle: base ? base.dias : cfg.cycle};
  psDraft = null; store.put('cfg', cfg); aplicaVisual(); render(); if (!$('#v-ajustes').hidden) abrirAjustes();
  $('#psSheet').classList.remove('on'); toast(psModo === 'visual' ? 'Nome e cor salvos' : 'Serviços salvos');
  /* se estava cadastrando ou atendendo, a lista de serviços já vem atualizada */
  if ($('#edSheet').classList.contains('on')) { $('#fSvc').innerHTML = svcHtml(svcRead($('#fSvc'))); cycRender(); }
  if ($('#atSheet').classList.contains('on')) $('#aSvc').innerHTML = svcHtml(svcRead($('#aSvc')));
});
$('#acServ').addEventListener('click', () => psOpen('servicos'));
$('#acVisual').addEventListener('click', () => psOpen('visual'));
$('#ajMensagens').addEventListener('click', () => go('mensagem'));
$('#msgVoltar').addEventListener('click', () => go('ajustes'));
$('#msgPers').addEventListener('click', () => psOpen('servicos'));
$('#edPers').addEventListener('click', () => psOpen('servicos'));

let tt; function toast(t, act) {
  const el = $('#toast'); el.textContent = t;
  if (act) { const b = document.createElement('button'); b.type = 'button'; b.textContent = act.label; b.addEventListener('click', () => { el.classList.remove('on'); clearTimeout(tt); act.fn(); }); el.append(b); }
  el.classList.toggle('act', !!act); el.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('on'), act ? 7000 : 2400);
}
render();
}
