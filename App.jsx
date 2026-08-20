import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Users, LayoutGrid, Sun, CalendarDays, PackageCheck, GraduationCap,
  Plus, Check, X, Paperclip, ChevronRight, ChevronLeft,
  AlertCircle, Link2, Download, LogOut, Flag, Circle,
  CheckCircle2, Loader2, UserCircle2, Presentation, Copy, School,
  ArrowRight, Hourglass, Trash2, ClipboardList, Eye, EyeOff, Mail,
} from "lucide-react";
import { supabase } from "./lib/supabase";
import * as api from "./lib/api";

/* ======================================================================
   DESIGN TOKENS — mesmos da versão anterior
   ====================================================================== */

const GROUP_PALETTE = [
  { name: "teal", ink: "#45D9C7", soft: "#132C2C", ring: "#1E4642" },
  { name: "amber", ink: "#F7A83E", soft: "#332411", ring: "#4a3620" },
  { name: "coral", ink: "#F1607A", soft: "#331A21", ring: "#4d2530" },
  { name: "violet", ink: "#9C86FF", soft: "#231F3D", ring: "#332c5c" },
  { name: "blue", ink: "#5AA6FF", soft: "#131F33", ring: "#1f3350" },
  { name: "pink", ink: "#FF87B4", soft: "#331A29", ring: "#4d283f" },
];
const colorFor = (i) => GROUP_PALETTE[((i % GROUP_PALETTE.length) + GROUP_PALETTE.length) % GROUP_PALETTE.length];

const uid = () => crypto.randomUUID();
const todayISO = () => new Date().toISOString().slice(0, 10);
const fmtDate = (iso) => {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};
function daysBetween(a, b) {
  const A = new Date(a + "T00:00:00");
  const B = new Date(b + "T00:00:00");
  return Math.round((B - A) / 86400000);
}

/* ======================================================================
   UI ATOMS
   ====================================================================== */

function Btn({ children, onClick, variant = "primary", size = "md", icon: Icon, disabled, type = "button", full }) {
  const base = "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98]";
  const sizes = { sm: "text-xs px-3 py-1.5", md: "text-sm px-4 py-2.5", lg: "text-base px-6 py-3.5" };
  const variants = {
    primary: "bg-[#45D9C7] text-[#0B1013] hover:bg-[#63e3d3]",
    amber: "bg-[#F7A83E] text-[#1a1206] hover:bg-[#ffb95c]",
    ghost: "bg-transparent text-[#F3F5FA] border border-[#333B52] hover:border-[#45D9C7] hover:text-[#45D9C7]",
    danger: "bg-transparent text-[#F1607A] border border-[#4d2530] hover:bg-[#26141a]",
    subtle: "bg-[#232941] text-[#F3F5FA] hover:bg-[#2c3350]",
  };
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`${base} ${sizes[size]} ${variants[variant]} ${full ? "w-full" : ""}`}>
      {Icon && <Icon size={size === "sm" ? 14 : 16} />}
      {children}
    </button>
  );
}

function Field({ label, children, hint }) {
  return (
    <label className="block mb-3.5">
      <span className="block text-[11px] uppercase tracking-wider text-[#7D8399] mb-1.5 font-semibold">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-[#5B6178] mt-1">{hint}</span>}
    </label>
  );
}

const inputCls = "w-full bg-[#14171F] border border-[#333B52] rounded-lg px-3.5 py-2.5 text-sm text-[#F3F5FA] placeholder:text-[#4B5169] outline-none focus:border-[#45D9C7] focus:ring-2 focus:ring-[#45D9C7]/20 transition-colors";

function Card({ children, className = "" }) {
  return <div className={`bg-[#1D2230] border border-[#2A3146] rounded-2xl shadow-[0_2px_16px_rgba(0,0,0,0.25)] ${className}`}>{children}</div>;
}

function Pill({ children, tone = "neutral" }) {
  const tones = {
    neutral: "bg-[#232941] text-[#8D93A8]",
    doing: "bg-[#332411] text-[#F7A83E]",
    done: "bg-[#132C2C] text-[#45D9C7]",
    blocked: "bg-[#331A21] text-[#F1607A]",
  };
  return <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${tones[tone]}`}>{children}</span>;
}

function Empty({ icon: Icon, title, hint }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6">
      <div className="w-12 h-12 rounded-2xl bg-[#232941] flex items-center justify-center mb-4"><Icon size={22} className="text-[#4B5169]" /></div>
      <p className="text-sm font-medium text-[#F3F5FA]">{title}</p>
      {hint && <p className="text-xs text-[#7D8399] mt-1.5 max-w-xs leading-relaxed">{hint}</p>}
    </div>
  );
}

function Avatar({ name, color }) {
  const initials = (name || "?").trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
  return (
    <div className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0" style={{ background: color?.soft || "#232941", color: color?.ink || "#8D93A8" }}>
      {initials}
    </div>
  );
}

function CopyBtn({ value }) {
  const [copied, setCopied] = useState(false);
  return (
    <button onClick={async () => { try { await navigator.clipboard.writeText(value); } catch {} setCopied(true); setTimeout(() => setCopied(false), 1400); }} className="text-[#7D8399] hover:text-[#45D9C7] transition-colors" title="Copiar">
      {copied ? <Check size={14} className="text-[#45D9C7]" /> : <Copy size={14} />}
    </button>
  );
}

function IdBadge({ label, code, tone = "#45D9C7", toneSoft = "#132C2C" }) {
  return (
    <div className="relative rounded-2xl p-4 flex items-center gap-3.5" style={{ background: toneSoft, border: `1.5px dashed ${tone}55` }}>
      <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${tone}22` }}><School size={17} style={{ color: tone }} /></div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: `${tone}bb` }}>{label}</p>
        <p className="font-mono text-lg font-semibold tracking-[0.15em] text-[#F3F5FA]">{code}</p>
      </div>
      <CopyBtn value={code} />
    </div>
  );
}

function SprintClock({ sprint }) {
  if (!sprint) return <div className="flex items-center gap-2 text-[#4B5169] text-xs font-mono"><Circle size={9} /> sem sprint ativa</div>;
  const total = Math.max(1, daysBetween(sprint.start, sprint.end));
  const elapsed = Math.min(total, Math.max(0, daysBetween(sprint.start, todayISO())));
  const pct = Math.round((elapsed / total) * 100);
  const left = Math.max(0, total - elapsed);
  return (
    <div className="flex items-center gap-3">
      <div className="font-mono text-xs text-[#7D8399]"><span className="text-[#F3F5FA]">{sprint.name}</span></div>
      <div className="w-28 h-1.5 rounded-full bg-[#14171F] overflow-hidden"><div className="h-full bg-gradient-to-r from-[#45D9C7] to-[#F7A83E]" style={{ width: `${pct}%` }} /></div>
      <div className="font-mono text-xs text-[#45D9C7]">{left}d</div>
    </div>
  );
}

/* ======================================================================
   TELAS DE AUTENTICAÇÃO
   ====================================================================== */

function Landing({ onPick }) {
  return (
    <div className="min-h-screen bg-[#14171F] relative overflow-hidden flex items-center justify-center px-4">
      <div className="absolute inset-0 opacity-60 pointer-events-none" style={{ background: "radial-gradient(600px circle at 20% 10%, rgba(69,217,199,0.10), transparent 60%), radial-gradient(500px circle at 85% 85%, rgba(247,168,62,0.08), transparent 60%)" }} />
      <div className="relative w-full max-w-md text-center">
        <div className="inline-flex items-center gap-2.5 mb-3">
          <div className="w-10 h-10 rounded-xl bg-[#45D9C7] flex items-center justify-center"><LayoutGrid size={19} className="text-[#0B1013]" /></div>
          <span className="font-semibold text-2xl tracking-tight" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>AgilClass</span>
        </div>
        <p className="text-sm text-[#8D93A8] mb-10 leading-relaxed">Gestão ágil de projetos escolares — sprints, dailies e entregas.</p>
        <div className="grid grid-cols-2 gap-3.5">
          <button onClick={() => onPick("professor")} className="group flex flex-col items-center gap-2.5 py-8 rounded-2xl border border-[#2A3146] bg-[#1D2230] hover:border-[#F7A83E] transition-colors">
            <div className="w-11 h-11 rounded-xl bg-[#332411] flex items-center justify-center group-hover:scale-105 transition-transform"><GraduationCap size={20} className="text-[#F7A83E]" /></div>
            <span className="text-sm font-medium">Sou professor(a)</span>
          </button>
          <button onClick={() => onPick("aluno")} className="group flex flex-col items-center gap-2.5 py-8 rounded-2xl border border-[#2A3146] bg-[#1D2230] hover:border-[#45D9C7] transition-colors">
            <div className="w-11 h-11 rounded-xl bg-[#132C2C] flex items-center justify-center group-hover:scale-105 transition-transform"><UserCircle2 size={20} className="text-[#45D9C7]" /></div>
            <span className="text-sm font-medium">Sou aluno(a)</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function AuthShell({ children, onBack }) {
  return (
    <div className="min-h-screen bg-[#14171F] flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <button onClick={onBack} className="flex items-center gap-1.5 text-xs text-[#7D8399] hover:text-[#F3F5FA] mb-5"><ChevronLeft size={14} /> Voltar</button>
        <Card className="p-6">{children}</Card>
      </div>
    </div>
  );
}

function EmailConfirmNotice({ email }) {
  return (
    <div className="mb-4 p-3.5 rounded-xl bg-[#132C2C] border border-[#1E4642] flex gap-2.5">
      <Mail size={16} className="text-[#45D9C7] shrink-0 mt-0.5" />
      <p className="text-xs text-[#8D93A8] leading-relaxed">
        Enviamos um link de confirmação para <span className="text-[#F3F5FA]">{email}</span>. Confirme por lá antes de entrar.
      </p>
    </div>
  );
}

function ProfessorAuth({ onBack, onReady }) {
  const [mode, setMode] = useState("choose");
  const [salaName, setSalaName] = useState("");
  const [escola, setEscola] = useState("");
  const [profName, setProfName] = useState("");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPw, setLoginPw] = useState("");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSent, setForgotSent] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState(null);

  async function handleCreate() {
    setBusy(true); setErr("");
    const res = await api.signUpProfessor({ email: email.trim(), password: pw, nome: profName.trim(), salaNome: salaName.trim(), escola: escola.trim() });
    setBusy(false);
    if (res.error) { setErr(traduzErro(res.error)); return; }
    if (res.needsEmailConfirm) { setConfirmEmail(email.trim()); return; }
    onReady({ sala: res.sala, professorName: profName.trim() });
  }

  async function handleLogin() {
    setBusy(true); setErr("");
    const res = await api.signInProfessor({ email: loginEmail.trim(), password: loginPw });
    setBusy(false);
    if (res.error === "no_sala") { setErr("Essa conta não tem uma sala associada."); return; }
    if (res.error) { setErr(traduzErro(res.error)); return; }
    onReady({ sala: res.sala, professorName: res.professorName });
  }

  async function handleForgot() {
    setBusy(true); setErr("");
    const res = await api.requestPasswordReset(forgotEmail.trim());
    setBusy(false);
    if (res.error) { setErr(traduzErro(res.error)); return; }
    setForgotSent(true);
  }

  const canCreate = salaName.trim() && profName.trim() && email.trim() && pw.length >= 6 && pw === pw2;

  return (
    <AuthShell onBack={mode === "choose" ? onBack : () => { setMode("choose"); setErr(""); setConfirmEmail(null); setForgotSent(false); }}>
      {mode === "choose" && (
        <div className="space-y-3">
          <button onClick={() => setMode("create")} className="w-full text-left p-4 rounded-xl border border-[#2A3146] hover:border-[#F7A83E] transition-colors flex items-center justify-between">
            <div><p className="text-sm font-medium">Criar nova sala</p><p className="text-xs text-[#7D8399] mt-0.5">Crie sua conta de professor</p></div>
            <ArrowRight size={16} className="text-[#7D8399]" />
          </button>
          <button onClick={() => setMode("login")} className="w-full text-left p-4 rounded-xl border border-[#2A3146] hover:border-[#F7A83E] transition-colors flex items-center justify-between">
            <div><p className="text-sm font-medium">Já tenho conta</p><p className="text-xs text-[#7D8399] mt-0.5">Entrar com e-mail e senha</p></div>
            <ArrowRight size={16} className="text-[#7D8399]" />
          </button>
        </div>
      )}

      {mode === "create" && (
        <div>
          {confirmEmail ? <EmailConfirmNotice email={confirmEmail} /> : (
            <>
              <Field label="Nome da sala/turma"><input className={inputCls} value={salaName} onChange={(e) => setSalaName(e.target.value)} placeholder="Ex: Turma 3A — Projetos" /></Field>
              <Field label="Escola (opcional)"><input className={inputCls} value={escola} onChange={(e) => setEscola(e.target.value)} placeholder="Ex: Colégio Nova Era" /></Field>
              <Field label="Seu nome"><input className={inputCls} value={profName} onChange={(e) => setProfName(e.target.value)} placeholder="Ex: Marina Souza" /></Field>
              <Field label="E-mail"><input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu@email.com" /></Field>
              <Field label="Senha">
                <div className="relative">
                  <input className={inputCls + " pr-10"} type={showPw ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Mínimo 6 caracteres" />
                  <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7D8399]">{showPw ? <EyeOff size={14} /> : <Eye size={14} />}</button>
                </div>
              </Field>
              <Field label="Confirmar senha"><input className={inputCls} type={showPw ? "text" : "password"} value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder="Repita a senha" /></Field>
              {err && <p className="text-xs text-[#F1607A] mb-3 flex items-center gap-1.5"><AlertCircle size={13} />{err}</p>}
              <Btn full variant="amber" disabled={!canCreate || busy} onClick={handleCreate}>{busy ? "Criando…" : "Criar conta e sala"}</Btn>
            </>
          )}
        </div>
      )}

      {mode === "login" && (
        <div>
          <Field label="E-mail"><input type="email" className={inputCls} value={loginEmail} onChange={(e) => { setLoginEmail(e.target.value); setErr(""); }} placeholder="seu@email.com" /></Field>
          <Field label="Senha">
            <div className="relative">
              <input className={inputCls + " pr-10"} type={showPw ? "text" : "password"} value={loginPw} onChange={(e) => { setLoginPw(e.target.value); setErr(""); }} placeholder="Sua senha" onKeyDown={(e) => e.key === "Enter" && loginEmail && loginPw && handleLogin()} />
              <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7D8399]">{showPw ? <EyeOff size={14} /> : <Eye size={14} />}</button>
            </div>
          </Field>
          {err && <p className="text-xs text-[#F1607A] mb-3 flex items-center gap-1.5"><AlertCircle size={13} />{err}</p>}
          <Btn full variant="amber" disabled={!loginEmail.trim() || !loginPw || busy} onClick={handleLogin}>{busy ? "Entrando…" : "Entrar no painel"}</Btn>
          <button onClick={() => { setMode("forgot"); setErr(""); }} className="w-full text-center text-xs text-[#7D8399] hover:text-[#F7A83E] mt-3.5">Esqueci minha senha</button>
        </div>
      )}

      {mode === "forgot" && (
        <div>
          {forgotSent ? (
            <EmailConfirmNotice email={forgotEmail} />
          ) : (
            <>
              <p className="text-xs text-[#7D8399] mb-4">Informe o e-mail da conta. Vamos te enviar um link para criar uma nova senha.</p>
              <Field label="E-mail"><input type="email" className={inputCls} value={forgotEmail} onChange={(e) => { setForgotEmail(e.target.value); setErr(""); }} placeholder="seu@email.com" /></Field>
              {err && <p className="text-xs text-[#F1607A] mb-3 flex items-center gap-1.5"><AlertCircle size={13} />{err}</p>}
              <Btn full variant="amber" disabled={!forgotEmail.trim() || busy} onClick={handleForgot}>{busy ? "Enviando…" : "Enviar link de recuperação"}</Btn>
            </>
          )}
        </div>
      )}
    </AuthShell>
  );
}

function StudentAuth({ onBack, onReady }) {
  const [step, setStep] = useState("choice");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const [searchMode, setSearchMode] = useState("name");
  const [salaCode, setSalaCode] = useState("");
  const [salaFound, setSalaFound] = useState(null);

  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState(null);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPw, setLoginPw] = useState("");

  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSent, setForgotSent] = useState(false);

  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSearch() {
    setBusy(true); setErr("");
    const res = await api.searchSalas(query);
    setBusy(false);
    setResults(res);
  }
  async function handleSearchByCode() {
    setBusy(true); setErr("");
    const res = await api.findSalaByCode(salaCode);
    setBusy(false);
    if (!res) { setErr("Sala não encontrada. Confira o código com seu professor."); return; }
    setSalaFound(res);
  }
  function pickSala(sala) { setSalaFound(sala); }
  function changeSala() { setSalaFound(null); setResults(null); setQuery(""); setSalaCode(""); setErr(""); }

  async function handleCreateAccount() {
    setBusy(true); setErr("");
    const res = await api.signUpStudent({ email: email.trim(), password: pw, nome: name.trim(), whatsapp: whatsapp.trim(), salaId: salaFound.id });
    setBusy(false);
    if (res.error) { setErr(traduzErro(res.error)); return; }
    if (res.needsEmailConfirm) { setConfirmEmail(email.trim()); return; }
    onReady({ sala: salaFound, aluno: res.aluno });
  }

  async function handleLogin() {
    setBusy(true); setErr("");
    const res = await api.signInStudent({ email: loginEmail.trim(), password: loginPw, salaId: salaFound.id });
    setBusy(false);
    if (res.error) { setErr(traduzErro(res.error)); return; }
    onReady({ sala: salaFound, aluno: res.aluno });
  }

  async function handleForgot() {
    setBusy(true); setErr("");
    const res = await api.requestPasswordReset(forgotEmail.trim());
    setBusy(false);
    if (res.error) { setErr(traduzErro(res.error)); return; }
    setForgotSent(true);
  }

  const canCreate = salaFound && name.trim() && email.trim() && pw.length >= 6 && pw === pw2;

  const back =
    step === "choice" ? onBack :
    step === "forgot" ? () => { setStep("login"); setErr(""); setForgotSent(false); } :
    () => { setStep("choice"); changeSala(); setErr(""); setConfirmEmail(null); };

  function SalaPicker() {
    if (salaFound) {
      return (
        <div className="mb-4 p-3 rounded-xl bg-[#132C2C] border border-[#1E4642] flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <School size={15} className="text-[#45D9C7] shrink-0" />
            <div className="min-w-0"><p className="text-sm font-medium truncate">{salaFound.nome}</p>{salaFound.escola && <p className="text-xs text-[#7D8399] truncate">{salaFound.escola}</p>}</div>
          </div>
          <button onClick={changeSala} className="text-xs text-[#7D8399] hover:text-[#45D9C7] shrink-0">trocar</button>
        </div>
      );
    }
    return (
      <div className="mb-4 p-3.5 rounded-xl border border-[#2A3146] bg-[#14171F]">
        <p className="text-[11px] uppercase tracking-wider text-[#7D8399] font-semibold mb-2.5">Qual é a sua turma?</p>
        <div className="flex gap-2 mb-2.5 text-xs">
          <button type="button" onClick={() => { setSearchMode("name"); setErr(""); }} className={`px-2.5 py-1 rounded-full border ${searchMode === "name" ? "border-[#45D9C7] text-[#45D9C7]" : "border-[#333B52] text-[#7D8399]"}`}>Buscar</button>
          <button type="button" onClick={() => { setSearchMode("id"); setErr(""); }} className={`px-2.5 py-1 rounded-full border ${searchMode === "id" ? "border-[#45D9C7] text-[#45D9C7]" : "border-[#333B52] text-[#7D8399]"}`}>Tenho o código</button>
        </div>
        {searchMode === "name" ? (
          <div>
            <div className="flex gap-2">
              <input className={inputCls} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nome da turma ou escola" onKeyDown={(e) => e.key === "Enter" && handleSearch()} />
              <Btn size="sm" disabled={busy} onClick={handleSearch}>{busy ? "…" : "Buscar"}</Btn>
            </div>
            {results && (
              <div className="mt-2.5 space-y-1.5">
                {results.length === 0 && <p className="text-xs text-[#4B5169] py-2">Nenhuma turma encontrada.</p>}
                {results.map((r) => (
                  <button key={r.id} type="button" onClick={() => pickSala(r)} className="w-full text-left p-2.5 rounded-lg border border-[#2A3146] hover:border-[#45D9C7] transition-colors flex items-center justify-between">
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{r.nome}</p>
                      <p className="text-[11px] text-[#7D8399] truncate">{r.escola || "—"}{r.professor_nome ? ` · Prof. ${r.professor_nome}` : ""}</p>
                    </div>
                    <ArrowRight size={13} className="text-[#7D8399] shrink-0 ml-2" />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex gap-2">
            <input className={inputCls + " font-mono tracking-widest uppercase"} value={salaCode} onChange={(e) => { setSalaCode(e.target.value); setErr(""); }} placeholder="EX: 7XQKM" maxLength={6} />
            <Btn size="sm" disabled={!salaCode.trim() || busy} onClick={handleSearchByCode}>{busy ? "…" : "OK"}</Btn>
          </div>
        )}
      </div>
    );
  }

  return (
    <AuthShell onBack={back}>
      {step === "choice" && (
        <div className="space-y-3">
          <button onClick={() => setStep("create")} className="w-full text-left p-4 rounded-xl border border-[#2A3146] hover:border-[#45D9C7] transition-colors flex items-center justify-between">
            <div><p className="text-sm font-medium">Criar minha conta</p><p className="text-xs text-[#7D8399] mt-0.5">Cadastro de aluno novo</p></div>
            <ArrowRight size={16} className="text-[#7D8399]" />
          </button>
          <button onClick={() => setStep("login")} className="w-full text-left p-4 rounded-xl border border-[#2A3146] hover:border-[#45D9C7] transition-colors flex items-center justify-between">
            <div><p className="text-sm font-medium">Já tenho conta</p><p className="text-xs text-[#7D8399] mt-0.5">Entrar com e-mail e senha</p></div>
            <ArrowRight size={16} className="text-[#7D8399]" />
          </button>
        </div>
      )}

      {step === "create" && (
        <div>
          {confirmEmail ? <EmailConfirmNotice email={confirmEmail} /> : (
            <>
              <SalaPicker />
              <Field label="Seu nome"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: João Silva" /></Field>
              <Field label="E-mail"><input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" /></Field>
              <Field label="WhatsApp"><input className={inputCls} value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="(11) 90000-0000" /></Field>
              <Field label="Senha">
                <div className="relative">
                  <input className={inputCls + " pr-10"} type={showPw ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Mínimo 6 caracteres" />
                  <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7D8399]">{showPw ? <EyeOff size={14} /> : <Eye size={14} />}</button>
                </div>
              </Field>
              <Field label="Confirmar senha"><input className={inputCls} type={showPw ? "text" : "password"} value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder="Repita a senha" /></Field>
              {err && <p className="text-xs text-[#F1607A] mb-3 flex items-center gap-1.5"><AlertCircle size={13} />{err}</p>}
              {!salaFound && <p className="text-xs text-[#F7A83E] mb-3 flex items-center gap-1.5"><AlertCircle size={13} />Escolha sua turma acima para concluir o cadastro.</p>}
              <Btn full disabled={!canCreate || busy} onClick={handleCreateAccount}>{busy ? "Criando…" : "Criar conta e entrar"}</Btn>
            </>
          )}
        </div>
      )}

      {step === "login" && (
        <div>
          <SalaPicker />
          <Field label="E-mail"><input type="email" className={inputCls} value={loginEmail} onChange={(e) => { setLoginEmail(e.target.value); setErr(""); }} placeholder="voce@email.com" /></Field>
          <Field label="Senha">
            <div className="relative">
              <input className={inputCls + " pr-10"} type={showPw ? "text" : "password"} value={loginPw} onChange={(e) => { setLoginPw(e.target.value); setErr(""); }} placeholder="Sua senha" onKeyDown={(e) => e.key === "Enter" && salaFound && loginEmail && loginPw && handleLogin()} />
              <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7D8399]">{showPw ? <EyeOff size={14} /> : <Eye size={14} />}</button>
            </div>
          </Field>
          {err && <p className="text-xs text-[#F1607A] mb-3 flex items-center gap-1.5"><AlertCircle size={13} />{err}</p>}
          {!salaFound && <p className="text-xs text-[#F7A83E] mb-3 flex items-center gap-1.5"><AlertCircle size={13} />Escolha sua turma acima para entrar.</p>}
          <Btn full disabled={!salaFound || !loginEmail.trim() || !loginPw || busy} onClick={handleLogin}>{busy ? "Entrando…" : "Entrar"}</Btn>
          <button onClick={() => { setStep("forgot"); setErr(""); }} className="w-full text-center text-xs text-[#7D8399] hover:text-[#45D9C7] mt-3.5">Esqueci minha senha</button>
        </div>
      )}

      {step === "forgot" && (
        <div>
          {forgotSent ? <EmailConfirmNotice email={forgotEmail} /> : (
            <>
              <p className="text-xs text-[#7D8399] mb-4">Informe seu e-mail. Vamos te enviar um link para criar uma nova senha.</p>
              <Field label="E-mail"><input type="email" className={inputCls} value={forgotEmail} onChange={(e) => { setForgotEmail(e.target.value); setErr(""); }} placeholder="voce@email.com" /></Field>
              {err && <p className="text-xs text-[#F1607A] mb-3 flex items-center gap-1.5"><AlertCircle size={13} />{err}</p>}
              <Btn full disabled={!forgotEmail.trim() || busy} onClick={handleForgot}>{busy ? "Enviando…" : "Enviar link de recuperação"}</Btn>
            </>
          )}
        </div>
      )}
    </AuthShell>
  );
}

function traduzErro(msg) {
  if (!msg) return "Algo deu errado. Tente de novo.";
  if (msg.includes("already registered") || msg.includes("already exists")) return "Já existe uma conta com esse e-mail.";
  if (msg.includes("Invalid login credentials")) return "E-mail ou senha incorretos.";
  if (msg.includes("Password should be at least")) return "A senha precisa ter pelo menos 6 caracteres.";
  if (msg.includes("Unable to validate email")) return "E-mail inválido.";
  return msg;
}

function CredentialsReveal({ sala, onContinue }) {
  return (
    <div className="min-h-screen bg-[#14171F] flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-6">
          <div className="w-11 h-11 rounded-xl bg-[#332411] flex items-center justify-center mx-auto mb-3"><CheckCircle2 size={20} className="text-[#F7A83E]" /></div>
          <h2 className="text-lg font-semibold" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>Sala criada!</h2>
          <p className="text-xs text-[#7D8399] mt-1.5 max-w-[280px] mx-auto leading-relaxed">Compartilhe este código com os alunos para eles entrarem na sala.</p>
        </div>
        <div className="space-y-3 mb-6"><IdBadge label="Código da sala — compartilhe com os alunos" code={sala.codigo} tone="#45D9C7" toneSoft="#132C2C" /></div>
        <Btn full variant="amber" icon={ArrowRight} onClick={onContinue}>Ir para o painel</Btn>
      </div>
    </div>
  );
}

function StatusScreen({ icon: Icon, tone, title, message, onLeave }) {
  return (
    <div className="min-h-screen bg-[#14171F] flex items-center justify-center px-4">
      <div className="w-full max-w-sm text-center">
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-4" style={{ background: tone.soft }}><Icon size={20} style={{ color: tone.ink }} /></div>
        <h2 className="text-base font-semibold mb-1.5">{title}</h2>
        <p className="text-sm text-[#8D93A8] leading-relaxed mb-6">{message}</p>
        <Btn variant="ghost" size="sm" icon={LogOut} onClick={onLeave}>Sair</Btn>
      </div>
    </div>
  );
}

/* ======================================================================
   BOARD (Kanban) + sprints
   ====================================================================== */

const STATUS = [
  { id: "todo", label: "A fazer", tone: "neutral" },
  { id: "doing", label: "Em andamento", tone: "doing" },
  { id: "done", label: "Concluído", tone: "done" },
];

function BoardView({ group, members, sprints, tasks, onCreateSprint, onCreateTask, onMoveTask, onAddAttachment }) {
  const groupSprints = sprints.filter((s) => s.groupId === group.id).sort((a, b) => (a.start < b.start ? 1 : -1));
  const [activeSprintId, setActiveSprintId] = useState(groupSprints[0]?.id || null);
  const [showNewSprint, setShowNewSprint] = useState(false);
  const [showNewTask, setShowNewTask] = useState(false);

  useEffect(() => { if (!activeSprintId && groupSprints[0]) setActiveSprintId(groupSprints[0].id); }, [groupSprints, activeSprintId]);

  const activeSprint = groupSprints.find((s) => s.id === activeSprintId) || null;
  const sprintTasks = tasks.filter((t) => t.sprintId === activeSprintId);

  async function handleCreateSprint(data) { const s = await onCreateSprint(group.id, data); setActiveSprintId(s.id); setShowNewSprint(false); }
  async function handleCreateTask(data) { await onCreateTask(activeSprintId, group.id, data); setShowNewTask(false); }

  return (
    <div>
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {groupSprints.map((s) => (
            <button key={s.id} onClick={() => setActiveSprintId(s.id)} className={`text-xs font-mono px-3 py-1.5 rounded-full border transition-colors ${activeSprintId === s.id ? "border-[#45D9C7] text-[#45D9C7] bg-[#132C2C]" : "border-[#2A3146] text-[#7D8399]"}`}>{s.name}</button>
          ))}
        </div>
        <Btn size="sm" variant="ghost" icon={Plus} onClick={() => setShowNewSprint(true)}>Nova sprint</Btn>
      </div>

      {showNewSprint && <NewSprintForm onCancel={() => setShowNewSprint(false)} onCreate={handleCreateSprint} />}
      {!activeSprint && !showNewSprint && <Empty icon={Flag} title="Nenhuma sprint criada" hint="Crie a primeira sprint do grupo para começar a organizar o board." />}

      {activeSprint && (
        <>
          <Card className="p-4 mb-5 flex items-center justify-between flex-wrap gap-3">
            <div><p className="text-sm text-[#F3F5FA] font-medium">{activeSprint.goal || "Sem meta definida"}</p><p className="text-xs text-[#7D8399] font-mono mt-1">{fmtDate(activeSprint.start)} → {fmtDate(activeSprint.end)}</p></div>
            <SprintClock sprint={activeSprint} />
          </Card>
          <div className="flex justify-end mb-3"><Btn size="sm" icon={Plus} onClick={() => setShowNewTask(true)}>Nova tarefa</Btn></div>
          {showNewTask && <NewTaskForm members={members} onCancel={() => setShowNewTask(false)} onCreate={handleCreateTask} />}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {STATUS.map((col) => (
              <div key={col.id}>
                <div className="flex items-center gap-2 mb-3"><Pill tone={col.tone}>{col.label}</Pill><span className="text-xs text-[#4B5169] font-mono">{sprintTasks.filter((t) => t.status === col.id).length}</span></div>
                <div className="space-y-3 min-h-[80px]">
                  {sprintTasks.filter((t) => t.status === col.id).map((t) => <TaskCard key={t.id} task={t} onMove={onMoveTask} onAddAttachment={onAddAttachment} />)}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function NewSprintForm({ onCancel, onCreate }) {
  const [name, setName] = useState(""); const [start, setStart] = useState(todayISO()); const [end, setEnd] = useState(todayISO()); const [goal, setGoal] = useState(""); const [busy, setBusy] = useState(false);
  return (
    <Card className="p-4 mb-5">
      <div className="grid sm:grid-cols-2 gap-3.5">
        <Field label="Nome da sprint"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Sprint 1" /></Field>
        <Field label="Meta"><input className={inputCls} value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="O que o time vai entregar" /></Field>
        <Field label="Início"><input type="date" className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="Fim"><input type="date" className={inputCls} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
      </div>
      <div className="flex gap-2 justify-end mt-1">
        <Btn variant="ghost" size="sm" onClick={onCancel}>Cancelar</Btn>
        <Btn size="sm" disabled={!name.trim() || !start || !end || busy} onClick={async () => { setBusy(true); await onCreate({ name: name.trim(), start, end, goal: goal.trim() }); setBusy(false); }}>Criar sprint</Btn>
      </div>
    </Card>
  );
}

function NewTaskForm({ members, onCancel, onCreate }) {
  const [title, setTitle] = useState(""); const [assignee, setAssignee] = useState(members[0] || ""); const [busy, setBusy] = useState(false);
  return (
    <Card className="p-4 mb-4">
      <div className="grid sm:grid-cols-2 gap-3.5">
        <Field label="Tarefa / entrega"><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex: Wireframe da tela inicial" /></Field>
        <Field label="Responsável"><select className={inputCls} value={assignee} onChange={(e) => setAssignee(e.target.value)}>{members.map((m) => <option key={m}>{m}</option>)}</select></Field>
      </div>
      <div className="flex gap-2 justify-end mt-1">
        <Btn variant="ghost" size="sm" onClick={onCancel}>Cancelar</Btn>
        <Btn size="sm" disabled={!title.trim() || busy} onClick={async () => { setBusy(true); await onCreate({ title: title.trim(), assignee }); setBusy(false); }}>Adicionar</Btn>
      </div>
    </Card>
  );
}

function TaskCard({ task, onMove, onAddAttachment }) {
  const [showAtt, setShowAtt] = useState(false); const [attTitle, setAttTitle] = useState(""); const [attUrl, setAttUrl] = useState("");
  const idx = STATUS.findIndex((s) => s.id === task.status);
  return (
    <Card className="p-3.5">
      <p className="text-sm text-[#F3F5FA] leading-snug">{task.title}</p>
      <div className="flex items-center justify-between mt-2.5">
        <span className="text-xs text-[#8D93A8] flex items-center gap-1"><UserCircle2 size={13} /> {task.assignee}</span>
        <div className="flex gap-1">
          {idx > 0 && <button onClick={() => onMove(task.id, STATUS[idx - 1].id)} className="text-[#4B5169] hover:text-[#45D9C7]"><ChevronLeft size={15} /></button>}
          {idx < STATUS.length - 1 && <button onClick={() => onMove(task.id, STATUS[idx + 1].id)} className="text-[#4B5169] hover:text-[#45D9C7]"><ChevronRight size={15} /></button>}
        </div>
      </div>
      {task.attachments?.length > 0 && <div className="mt-2.5 space-y-1">{task.attachments.map((a, i) => <div key={i} className="flex items-center gap-1.5 text-xs text-[#45D9C7]"><Paperclip size={11} /> {a.title}</div>)}</div>}
      {!showAtt ? (
        <button onClick={() => setShowAtt(true)} className="text-xs text-[#7D8399] hover:text-[#45D9C7] flex items-center gap-1 mt-2.5"><Plus size={12} /> anexar material</button>
      ) : (
        <div className="mt-2.5 space-y-2">
          <input className={inputCls} placeholder="Título do material" value={attTitle} onChange={(e) => setAttTitle(e.target.value)} />
          <input className={inputCls} placeholder="Link (Drive, GitHub…)" value={attUrl} onChange={(e) => setAttUrl(e.target.value)} />
          <div className="flex gap-2 justify-end">
            <Btn size="sm" variant="ghost" onClick={() => setShowAtt(false)}>Cancelar</Btn>
            <Btn size="sm" icon={Link2} disabled={!attTitle.trim() || !attUrl.trim()} onClick={() => { onAddAttachment(task.id, task.attachments, { title: attTitle.trim(), url: attUrl.trim() }); setAttTitle(""); setAttUrl(""); setShowAtt(false); }}>Salvar</Btn>
          </div>
        </div>
      )}
    </Card>
  );
}

/* ======================================================================
   DAILY / REUNIÕES
   ====================================================================== */

function MeetingsView({ group, members, meetings, kind, onCreateMeeting, onUpdateEntries, onUpdateNotes }) {
  const list = meetings.filter((m) => m.groupId === group.id && m.kind === kind).sort((a, b) => (a.date < b.date ? 1 : -1));
  const todaysOne = list.find((m) => m.date === todayISO());
  const label = kind === "daily" ? "Daily" : "Reunião semanal";

  async function handleCreate() {
    const entries = members.map((name) => ({ name, present: false, did: "", doing: "", blockers: "" }));
    await onCreateMeeting(group.id, kind, todayISO(), entries);
  }
  function updateEntry(m, name, patch) { onUpdateEntries(m.id, m.entries.map((e) => (e.name === name ? { ...e, ...patch } : e))); }

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <p className="text-sm text-[#8D93A8]">{list.length} {label.toLowerCase()}(s) registrada(s)</p>
        {!todaysOne && <Btn size="sm" icon={Plus} onClick={handleCreate}>Registrar {label.toLowerCase()} de hoje</Btn>}
      </div>
      {list.length === 0 && <Empty icon={kind === "daily" ? Sun : CalendarDays} title={`Nenhuma ${label.toLowerCase()} ainda`} hint="Registre o check-in do grupo para controlar presença e andamento." />}
      <div className="space-y-4">
        {list.map((m) => (
          <Card key={m.id} className="p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono text-xs text-[#7D8399]">{fmtDate(m.date)}</span>
              <span className="text-xs text-[#45D9C7]">{m.entries.filter((e) => e.present).length}/{m.entries.length} presentes</span>
            </div>
            <div className="space-y-2.5">
              {m.entries.map((e) => (
                <div key={e.name} className="bg-[#14171F] rounded-xl p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">{e.name}</span>
                    <button onClick={() => updateEntry(m, e.name, { present: !e.present })} className={`flex items-center gap-1 text-xs px-2 py-1 rounded-full border ${e.present ? "border-[#45D9C7] text-[#45D9C7]" : "border-[#333B52] text-[#4B5169]"}`}>
                      {e.present ? <CheckCircle2 size={12} /> : <Circle size={12} />}{e.present ? "Presente" : "Ausente"}
                    </button>
                  </div>
                  {kind === "daily" && (
                    <div className="grid sm:grid-cols-3 gap-2">
                      <input className={inputCls + " text-xs py-1.5"} placeholder="Fez ontem" value={e.did} onChange={(ev) => updateEntry(m, e.name, { did: ev.target.value })} />
                      <input className={inputCls + " text-xs py-1.5"} placeholder="Fará hoje" value={e.doing} onChange={(ev) => updateEntry(m, e.name, { doing: ev.target.value })} />
                      <input className={inputCls + " text-xs py-1.5 border-[#4d2530]"} placeholder="Impedimentos" value={e.blockers} onChange={(ev) => updateEntry(m, e.name, { blockers: ev.target.value })} />
                    </div>
                  )}
                </div>
              ))}
            </div>
            {kind === "weekly" && <textarea className={inputCls + " mt-3 min-h-[70px]"} placeholder="Ata da reunião — pauta, decisões, retrospectiva…" defaultValue={m.notes} onBlur={(ev) => onUpdateNotes(m.id, ev.target.value)} />}
          </Card>
        ))}
      </div>
    </div>
  );
}

/* ======================================================================
   ENTREGAS
   ====================================================================== */

function buildSummaryText(salaMeta, group, sprints, tasks, meetings) {
  const gs = sprints.filter((s) => s.groupId === group.id);
  const lines = [`RELATÓRIO FINAL — ${group.name}`, `Sala: ${salaMeta.nome}${salaMeta.escola ? " · " + salaMeta.escola : ""}`, `Integrantes: ${group.members.join(", ")}`, ""];
  gs.forEach((s) => {
    lines.push(`SPRINT: ${s.name} (${fmtDate(s.start)} a ${fmtDate(s.end)})`, `Meta: ${s.goal || "—"}`);
    tasks.filter((t) => t.sprintId === s.id).forEach((t) => { lines.push(`  - [${t.status}] ${t.title} — responsável: ${t.assignee}`); t.attachments?.forEach((a) => lines.push(`      material: ${a.title} (${a.url})`)); });
    lines.push("");
  });
  const dailies = meetings.filter((m) => m.groupId === group.id && m.kind === "daily");
  lines.push(`DAILIES (${dailies.length})`);
  dailies.forEach((m) => lines.push(`  ${fmtDate(m.date)} — presentes: ${m.entries.filter((e) => e.present).map((e) => e.name).join(", ") || "nenhum"}`));
  lines.push("");
  const weeklies = meetings.filter((m) => m.groupId === group.id && m.kind === "weekly");
  lines.push(`REUNIÕES SEMANAIS (${weeklies.length})`);
  weeklies.forEach((m) => lines.push(`  ${fmtDate(m.date)}: ${m.notes || "sem ata registrada"}`));
  return lines.join("\n");
}

function downloadText(filename, text) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

function DeliveriesView({ salaMeta, group, sprints, tasks, meetings }) {
  const groupTasks = tasks.filter((t) => t.groupId === group.id);
  const done = groupTasks.filter((t) => t.status === "done");
  const withAttachments = groupTasks.filter((t) => t.attachments?.length);
  const dailies = meetings.filter((m) => m.groupId === group.id && m.kind === "daily");
  const weeklies = meetings.filter((m) => m.groupId === group.id && m.kind === "weekly");
  const summary = useMemo(() => buildSummaryText(salaMeta, group, sprints, tasks, meetings), [salaMeta, group, sprints, tasks, meetings]);
  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <Stat label="Tarefas concluídas" value={`${done.length}/${groupTasks.length}`} />
        <Stat label="Materiais anexados" value={withAttachments.length} />
        <Stat label="Dailies registradas" value={dailies.length} />
        <Stat label="Reuniões semanais" value={weeklies.length} />
      </div>
      <Card className="p-5 mb-5">
        <div className="flex items-center gap-2 mb-1"><Presentation size={16} className="text-[#45D9C7]" /><p className="text-sm font-medium">Compilar entrega final</p></div>
        <p className="text-xs text-[#7D8399] mb-4">Reúne sprints, tarefas concluídas, materiais anexados e atas das reuniões num resumo estruturado.</p>
        <Btn size="sm" icon={Download} onClick={() => downloadText(`${group.name.replace(/\s+/g, "_")}_relatorio_final.txt`, summary)}>Baixar resumo estruturado</Btn>
      </Card>
      <Card className="p-5">
        <p className="text-sm font-medium mb-3">Materiais anexados por tarefa</p>
        {withAttachments.length === 0 ? <p className="text-xs text-[#4B5169]">Nenhum material anexado ainda.</p> : (
          <div className="space-y-2">
            {withAttachments.map((t) => (
              <div key={t.id} className="bg-[#14171F] rounded-xl p-3">
                <p className="text-sm">{t.title} <span className="text-xs text-[#4B5169]">· {t.assignee}</span></p>
                <div className="mt-1.5 space-y-1">{t.attachments.map((a, i) => <a key={i} href={a.url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-xs text-[#45D9C7] hover:underline"><Link2 size={11} /> {a.title}</a>)}</div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function Stat({ label, value }) {
  return <Card className="p-3.5"><p className="text-[10px] uppercase tracking-wide text-[#7D8399] mb-1">{label}</p><p className="text-xl font-semibold font-mono text-[#F3F5FA]">{value}</p></Card>;
}

/* ======================================================================
   PROFESSOR — TURMA
   ====================================================================== */

function TurmaView({ roster, onCreateGroup, onDeleteGroup, onAssignStudent, onSetStatus }) {
  const [newGroupName, setNewGroupName] = useState("");
  const pending = roster.students.filter((s) => s.status === "pending");
  const approved = roster.students.filter((s) => s.status !== "pending");
  const unassigned = approved.filter((s) => !s.groupId && s.status === "approved");

  return (
    <div className="space-y-6">
      {pending.length > 0 && (
        <Card className="p-5 !border-[#4a3620]">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-medium flex items-center gap-2"><Hourglass size={15} className="text-[#F7A83E]" /> Solicitações de acesso</p>
            <Pill tone="doing">{pending.length} pendente(s)</Pill>
          </div>
          <div className="space-y-2">
            {pending.map((s) => (
              <div key={s.id} className="flex items-center justify-between bg-[#14171F] rounded-xl px-3.5 py-2.5 gap-3">
                <div className="flex items-center gap-2.5 min-w-0"><Avatar name={s.name} /><div className="min-w-0"><p className="text-sm truncate">{s.name}</p><p className="text-[11px] text-[#5B6178] truncate">{s.email}</p></div></div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => onSetStatus(s.id, "rejected")} className="w-8 h-8 rounded-lg border border-[#4d2530] text-[#F1607A] hover:bg-[#26141a] flex items-center justify-center"><X size={14} /></button>
                  <button onClick={() => onSetStatus(s.id, "approved")} className="w-8 h-8 rounded-lg border border-[#1E4642] text-[#45D9C7] hover:bg-[#132C2C] flex items-center justify-center"><Check size={14} /></button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card className="p-5">
        <p className="text-sm font-medium mb-3 flex items-center gap-2"><Users size={15} className="text-[#45D9C7]" /> Grupos da sala</p>
        <div className="flex gap-2 mb-4">
          <input className={inputCls} placeholder="Nome do novo grupo" value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && newGroupName.trim() && (onCreateGroup(newGroupName.trim(), roster.groups.length), setNewGroupName(""))} />
          <Btn icon={Plus} disabled={!newGroupName.trim()} onClick={() => { onCreateGroup(newGroupName.trim(), roster.groups.length); setNewGroupName(""); }}>Criar</Btn>
        </div>
        {roster.groups.length === 0 ? <p className="text-xs text-[#4B5169]">Nenhum grupo criado ainda.</p> : (
          <div className="grid sm:grid-cols-2 gap-3">
            {roster.groups.map((g, i) => {
              const c = colorFor(g.corIndex ?? i);
              return (
                <div key={g.id} className="rounded-xl p-3.5 flex items-center justify-between" style={{ background: c.soft, border: `1px solid ${c.ring}` }}>
                  <div className="min-w-0"><p className="text-sm font-medium truncate">{g.name}</p><p className="text-[11px] font-mono mt-0.5" style={{ color: c.ink }}>{g.code} · {g.members.length} aluno(s)</p></div>
                  <button onClick={() => onDeleteGroup(g.id)} className="text-[#4B5169] hover:text-[#F1607A] shrink-0 ml-2"><Trash2 size={14} /></button>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card className="p-5">
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-medium flex items-center gap-2"><ClipboardList size={15} className="text-[#F7A83E]" /> Alunos aprovados</p>
          {unassigned.length > 0 && <Pill tone="blocked">{unassigned.length} sem grupo</Pill>}
        </div>
        {approved.length === 0 ? <Empty icon={Users} title="Nenhum aluno aprovado ainda" hint="Aprove as solicitações de acesso para que os alunos apareçam aqui." /> : (
          <div className="space-y-2">
            {approved.map((s) => {
              const gIdx = roster.groups.findIndex((g) => g.id === s.groupId);
              const c = gIdx >= 0 ? colorFor(roster.groups[gIdx].corIndex ?? gIdx) : null;
              const rejected = s.status === "rejected";
              return (
                <div key={s.id} className="flex items-center justify-between bg-[#14171F] rounded-xl px-3.5 py-2.5 gap-3">
                  <div className="flex items-center gap-2.5 min-w-0"><Avatar name={s.name} color={c} /><div className="min-w-0"><p className="text-sm truncate">{s.name}</p><p className="text-[11px] text-[#5B6178] truncate">{s.email}</p></div></div>
                  {rejected ? (
                    <div className="flex items-center gap-2 shrink-0"><Pill tone="blocked">Recusado</Pill><button onClick={() => onSetStatus(s.id, "approved")} className="text-xs text-[#7D8399] hover:text-[#45D9C7]">Reconsiderar</button></div>
                  ) : (
                    <select className="bg-[#1D2230] border border-[#333B52] rounded-lg px-2.5 py-1.5 text-xs text-[#F3F5FA] outline-none focus:border-[#45D9C7] shrink-0" value={s.groupId || ""} onChange={(e) => onAssignStudent(s.id, e.target.value || null)}>
                      <option value="">Não atribuído</option>
                      {roster.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                    </select>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

/* ======================================================================
   PROFESSOR — ACOMPANHAMENTO
   ====================================================================== */

function AcompanhamentoView({ salaMeta, roster, sprints, tasks, meetings }) {
  const [selected, setSelected] = useState(roster.groups[0]?.id || null);
  const group = roster.groups.find((g) => g.id === selected);
  if (roster.groups.length === 0) return <Empty icon={LayoutGrid} title="Nenhum grupo criado ainda" hint="Crie grupos na aba Turma para acompanhar o progresso aqui." />;
  return (
    <div className="grid md:grid-cols-[240px_1fr] gap-6">
      <div className="space-y-2">
        {roster.groups.map((g, i) => {
          const c = colorFor(g.corIndex ?? i);
          const gt = tasks.filter((t) => t.groupId === g.id);
          const done = gt.filter((t) => t.status === "done").length;
          return (
            <button key={g.id} onClick={() => setSelected(g.id)} className="w-full text-left p-3.5 rounded-xl border transition-colors" style={{ borderColor: selected === g.id ? c.ink : "#2A3146", background: selected === g.id ? c.soft : "transparent" }}>
              <p className="text-sm font-medium">{g.name}</p>
              <p className="text-xs text-[#7D8399] mt-0.5 font-mono">{g.code} · {done}/{gt.length} tarefas</p>
            </button>
          );
        })}
      </div>
      {group && (
        <div>
          <div className="mb-5"><h2 className="text-lg font-semibold" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{group.name}</h2><p className="text-xs text-[#7D8399] mt-0.5">{group.members.join(", ") || "sem integrantes ainda"}</p></div>
          <GroupDetail salaMeta={salaMeta} group={group} sprints={sprints} tasks={tasks} meetings={meetings} />
        </div>
      )}
    </div>
  );
}

function GroupDetail({ salaMeta, group, sprints, tasks, meetings }) {
  const gs = sprints.filter((s) => s.groupId === group.id);
  const gt = tasks.filter((t) => t.groupId === group.id);
  const dailies = meetings.filter((m) => m.groupId === group.id && m.kind === "daily");
  const weeklies = meetings.filter((m) => m.groupId === group.id && m.kind === "weekly");
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat label="Sprints" value={gs.length} /><Stat label="Tarefas concluídas" value={`${gt.filter((t) => t.status === "done").length}/${gt.length}`} /><Stat label="Dailies" value={dailies.length} /><Stat label="Semanais" value={weeklies.length} />
      </div>
      <Card className="p-4">
        <p className="text-sm font-medium mb-3">Entregas por responsável</p>
        <div className="space-y-2">
          {group.members.map((m) => { const mine = gt.filter((t) => t.assignee === m); const done = mine.filter((t) => t.status === "done").length; return <div key={m} className="flex items-center justify-between bg-[#14171F] rounded-xl px-3.5 py-2.5"><span className="text-sm">{m}</span><span className="text-xs font-mono text-[#7D8399]">{done}/{mine.length} concluídas</span></div>; })}
          {group.members.length === 0 && <p className="text-xs text-[#4B5169]">Nenhum aluno atribuído a este grupo.</p>}
        </div>
      </Card>
      <Card className="p-4">
        <p className="text-sm font-medium mb-3">Presença nas reuniões</p>
        <div className="space-y-2 max-h-56 overflow-auto pr-1">
          {[...dailies, ...weeklies].sort((a, b) => (a.date < b.date ? 1 : -1)).map((m) => <div key={m.id} className="flex items-center justify-between text-xs bg-[#14171F] rounded-xl px-3.5 py-2"><span className="font-mono text-[#7D8399]">{fmtDate(m.date)} · {m.kind === "daily" ? "daily" : "semanal"}</span><span className="text-[#45D9C7]">{m.entries.filter((e) => e.present).length}/{m.entries.length}</span></div>)}
          {dailies.length + weeklies.length === 0 && <p className="text-xs text-[#4B5169]">Nenhuma reunião registrada.</p>}
        </div>
      </Card>
      <Card className="p-4">
        <div className="flex items-center justify-between mb-1"><p className="text-sm font-medium">Trabalho final</p><Btn size="sm" icon={Download} onClick={() => downloadText(`${group.name.replace(/\s+/g, "_")}_relatorio_final.txt`, buildSummaryText(salaMeta, group, sprints, tasks, meetings))}>Baixar resumo</Btn></div>
        <p className="text-xs text-[#7D8399]">Consolidado de sprints, entregas, anexos e atas do grupo.</p>
      </Card>
    </div>
  );
}

/* ======================================================================
   APP SHELL
   ====================================================================== */

const STUDENT_TABS = [
  { id: "board", label: "Board & Sprints", icon: LayoutGrid },
  { id: "daily", label: "Daily", icon: Sun },
  { id: "weekly", label: "Reunião semanal", icon: CalendarDays },
  { id: "deliveries", label: "Entregas", icon: PackageCheck },
];
const PROFESSOR_TABS = [
  { id: "turma", label: "Turma", icon: Users },
  { id: "acompanhamento", label: "Acompanhamento", icon: LayoutGrid },
];

export default function App() {
  const [stage, setStage] = useState("checking"); // checking | landing | professor-auth | student-auth | credentials | app | pending | rejected
  const [role, setRole] = useState(null);
  const [sala, setSala] = useState(null);
  const [professorName, setProfessorName] = useState("");
  const [myAlunoId, setMyAlunoId] = useState(null);
  const [myAlunoName, setMyAlunoName] = useState("");

  const [roster, setRoster] = useState({ groups: [], students: [] });
  const [sprints, setSprints] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [tab, setTab] = useState("board");
  const [credSala, setCredSala] = useState(null);

  const loadAll = useCallback(async (salaId) => {
    const r = await api.fetchRoster(salaId);
    setRoster(r);
    const groupIds = r.groups.map((g) => g.id);
    const [s, t, m] = await Promise.all([api.fetchSprints(groupIds), api.fetchTasks(groupIds), api.fetchMeetings(groupIds)]);
    setSprints(s); setTasks(t); setMeetings(m);
  }, []);

  // Restaura sessão ao abrir o app
  useEffect(() => {
    (async () => {
      const session = await api.getCurrentSession();
      if (!session) { setStage("landing"); return; }
      const meta = session.user.user_metadata || {};
      if (meta.role === "professor") {
        const { data: s } = await supabase.from("salas").select("*").eq("professor_id", session.user.id).maybeSingle();
        if (s) { setRole("professor"); setSala(s); setProfessorName(meta.nome || ""); await loadAll(s.id); setStage("app"); setTab("turma"); return; }
      }
      if (meta.role === "aluno") {
        const { data: alunos } = await supabase.from("alunos").select("*, salas(*)").eq("user_id", session.user.id);
        if (alunos && alunos.length === 1) { await enterAsStudent(alunos[0].salas, alunos[0]); return; }
      }
      setStage("landing");
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function enterAsStudent(salaRow, alunoRow) {
    setRole("aluno"); setSala(salaRow); setMyAlunoId(alunoRow.id); setMyAlunoName(alunoRow.nome);
    if (alunoRow.status === "pending") { setStage("pending"); return; }
    if (alunoRow.status === "rejected") { setStage("rejected"); return; }
    await loadAll(salaRow.id);
    setStage("app");
  }

  async function handleLogout() { await api.signOut(); setRole(null); setSala(null); setStage("landing"); setTab("board"); }

  /* ---- handlers que persistem no Supabase e atualizam o estado local ---- */

  const handleCreateGroup = async (nome, count) => { const g = await api.createGroup(sala.id, nome, count); setRoster((r) => ({ ...r, groups: [...r.groups, { id: g.id, code: g.codigo, name: g.nome, corIndex: g.cor_index, members: [] }] })); };
  const handleDeleteGroup = async (groupId) => { await api.deleteGroup(groupId); setRoster((r) => ({ groups: r.groups.filter((g) => g.id !== groupId), students: r.students.map((s) => (s.groupId === groupId ? { ...s, groupId: null } : s)) })); setSprints((s) => s.filter((x) => x.groupId !== groupId)); setTasks((t) => t.filter((x) => x.groupId !== groupId)); setMeetings((m) => m.filter((x) => x.groupId !== groupId)); };
  const handleAssignStudent = async (studentId, groupId) => {
    await api.setStudentGroup(studentId, groupId);
    setRoster((r) => {
      const students = r.students.map((s) => (s.id === studentId ? { ...s, groupId } : s));
      const groups = r.groups.map((g) => ({ ...g, members: students.filter((s) => s.groupId === g.id && s.status === "approved").map((s) => s.name) }));
      return { groups, students };
    });
  };
  const handleSetStatus = async (studentId, status) => {
    await api.setStudentStatus(studentId, status);
    setRoster((r) => {
      const students = r.students.map((s) => (s.id === studentId ? { ...s, status } : s));
      const groups = r.groups.map((g) => ({ ...g, members: students.filter((s) => s.groupId === g.id && s.status === "approved").map((s) => s.name) }));
      return { groups, students };
    });
  };

  const handleCreateSprint = async (groupId, data) => { const s = await api.createSprint(groupId, data); setSprints((prev) => [...prev, s]); return s; };
  const handleCreateTask = async (sprintId, groupId, data) => { const t = await api.createTask(sprintId, groupId, data); setTasks((prev) => [...prev, t]); return t; };
  const handleMoveTask = async (taskId, status) => { await api.updateTaskStatus(taskId, status); setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t))); };
  const handleAddAttachment = async (taskId, current, att) => { const next = await api.addTaskAttachment(taskId, current, att); setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, attachments: next } : t))); };

  const handleCreateMeeting = async (groupId, kind, date, entries) => { const m = await api.createMeeting(groupId, kind, date, entries); setMeetings((prev) => [...prev, m]); };
  const handleUpdateEntries = async (meetingId, entries) => { await api.updateMeetingEntries(meetingId, entries); setMeetings((prev) => prev.map((m) => (m.id === meetingId ? { ...m, entries } : m))); };
  const handleUpdateNotes = async (meetingId, notes) => { await api.updateMeetingNotes(meetingId, notes); setMeetings((prev) => prev.map((m) => (m.id === meetingId ? { ...m, notes } : m))); };

  /* ---- roteamento de telas ---- */

  if (stage === "checking") return <div className="min-h-screen bg-[#14171F] flex items-center justify-center"><Loader2 className="animate-spin text-[#45D9C7]" size={22} /></div>;

  if (stage === "landing") return <Landing onPick={(r) => setStage(r === "professor" ? "professor-auth" : "student-auth")} />;

  if (stage === "professor-auth") {
    return <ProfessorAuth onBack={() => setStage("landing")} onReady={async ({ sala: s, professorName: pn }) => {
      // Se veio de criação de conta e precisa de confirmação de e-mail, ProfessorAuth já trata isso internamente.
      setCredSala(s); setProfessorName(pn); setStage("credentials");
    }} />;
  }

  if (stage === "credentials" && credSala) {
    return <CredentialsReveal sala={credSala} onContinue={async () => { setRole("professor"); setSala(credSala); await loadAll(credSala.id); setStage("app"); setTab("turma"); }} />;
  }

  if (stage === "student-auth") {
    return <StudentAuth onBack={() => setStage("landing")} onReady={async ({ sala: s, aluno }) => { await enterAsStudent(s, aluno); }} />;
  }

  if (stage === "pending") return <StatusScreen icon={Hourglass} tone={{ soft: "#332411", ink: "#F7A83E" }} title={`Oi, ${myAlunoName} 👋`} message={`Sua conta foi criada, mas sua entrada em ${sala?.nome} ainda depende da aprovação do professor.`} onLeave={handleLogout} />;
  if (stage === "rejected") return <StatusScreen icon={X} tone={{ soft: "#331A21", ink: "#F1607A" }} title={`Oi, ${myAlunoName}`} message={`Seu acesso a ${sala?.nome} não foi aprovado pelo professor. Fale com ele(a) para mais informações.`} onLeave={handleLogout} />;

  const myGroup = role === "aluno" ? roster.groups.find((g) => g.id === roster.students.find((s) => s.id === myAlunoId)?.groupId) : null;
  if (role === "aluno" && !myGroup) {
    return <StatusScreen icon={Hourglass} tone={{ soft: "#232941", ink: "#F7A83E" }} title={`Oi, ${myAlunoName} 👋`} message={`Você está registrado(a) em ${sala?.nome}. Aguardando o professor atribuir seu grupo.`} onLeave={handleLogout} />;
  }

  return (
    <div className="min-h-screen bg-[#14171F] text-[#F3F5FA]" style={{ fontFamily: "'Inter', sans-serif" }}>
      <header className="border-b border-[#232941] px-5 py-3.5 flex items-center justify-between sticky top-0 bg-[#14171F]/95 backdrop-blur z-10">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#45D9C7] flex items-center justify-center shrink-0"><LayoutGrid size={14} className="text-[#0B1013]" /></div>
          <span className="font-semibold text-sm shrink-0" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>AgilClass</span>
          <span className="text-xs text-[#4B5169] font-mono truncate hidden sm:inline">/ {sala?.nome}{myGroup ? ` / ${myGroup.name}` : ""}</span>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs text-[#8D93A8] hidden sm:inline">{role === "professor" ? professorName : myAlunoName}</span>
          <button onClick={handleLogout} className="text-[#4B5169] hover:text-[#F1607A]"><LogOut size={15} /></button>
        </div>
      </header>

      {role === "professor" ? (
        <main className="max-w-6xl mx-auto px-5 py-6">
          <div className="flex items-center justify-between flex-wrap gap-4 mb-6">
            <h1 className="text-xl font-semibold flex items-center gap-2" style={{ fontFamily: "'Space Grotesk', sans-serif" }}><GraduationCap size={20} className="text-[#F7A83E]" /> Painel do professor</h1>
            <div className="font-mono text-[11px] text-[#7D8399] flex items-center gap-1.5 bg-[#1D2230] border border-[#2A3146] rounded-full px-3 py-1.5"><School size={12} className="text-[#45D9C7]" /> {sala?.codigo} <CopyBtn value={sala?.codigo} /></div>
          </div>
          <nav className="flex gap-1.5 mb-6">
            {PROFESSOR_TABS.map((t) => <button key={t.id} onClick={() => setTab(t.id)} className={`flex items-center gap-1.5 text-sm px-3.5 py-2 rounded-lg transition-colors ${tab === t.id ? "bg-[#1D2230] text-[#45D9C7]" : "text-[#7D8399] hover:text-[#F3F5FA]"}`}><t.icon size={15} /> {t.label}</button>)}
          </nav>
          {tab === "turma" && <TurmaView roster={roster} onCreateGroup={handleCreateGroup} onDeleteGroup={handleDeleteGroup} onAssignStudent={handleAssignStudent} onSetStatus={handleSetStatus} />}
          {tab === "acompanhamento" && <AcompanhamentoView salaMeta={sala} roster={roster} sprints={sprints} tasks={tasks} meetings={meetings} />}
        </main>
      ) : (
        <main className="max-w-6xl mx-auto px-5 py-6">
          {(() => {
            const gIdx = roster.groups.findIndex((g) => g.id === myGroup.id);
            const gColor = colorFor(myGroup.corIndex ?? gIdx);
            const mySprint = sprints.filter((s) => s.groupId === myGroup.id).sort((a, b) => (a.start < b.start ? 1 : -1))[0];
            return (
              <>
                <div className="rounded-2xl p-5 mb-6 relative overflow-hidden" style={{ background: `linear-gradient(135deg, ${gColor.soft}, #14171F 75%)`, border: `1px solid ${gColor.ring}` }}>
                  <div className="flex items-center justify-between flex-wrap gap-4">
                    <div className="flex items-center gap-3"><Avatar name={myAlunoName} color={gColor} /><div><p className="text-xs text-[#8D93A8]">Bem-vindo(a) de volta</p><p className="text-base font-semibold" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{myAlunoName}</p></div></div>
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-full" style={{ background: "#14171F99", border: `1px solid ${gColor.ring}` }}><Users size={13} style={{ color: gColor.ink }} /><span className="text-xs font-medium" style={{ color: gColor.ink }}>{myGroup.name}</span></div>
                  </div>
                  {mySprint && <div className="mt-4 pt-4" style={{ borderTop: `1px solid ${gColor.ring}` }}><SprintClock sprint={mySprint} /></div>}
                </div>
                <nav className="flex gap-1.5 mb-6 overflow-x-auto pb-1">
                  {STUDENT_TABS.map((t) => <button key={t.id} onClick={() => setTab(t.id)} className="flex items-center gap-1.5 text-sm px-3.5 py-2 rounded-lg whitespace-nowrap transition-colors" style={tab === t.id ? { background: gColor.soft, color: gColor.ink } : { color: "#7D8399" }}><t.icon size={15} /> {t.label}</button>)}
                </nav>
              </>
            );
          })()}
          {tab === "board" && <BoardView group={myGroup} members={myGroup.members} sprints={sprints} tasks={tasks} onCreateSprint={handleCreateSprint} onCreateTask={handleCreateTask} onMoveTask={handleMoveTask} onAddAttachment={handleAddAttachment} />}
          {tab === "daily" && <MeetingsView group={myGroup} members={myGroup.members} meetings={meetings} kind="daily" onCreateMeeting={handleCreateMeeting} onUpdateEntries={handleUpdateEntries} onUpdateNotes={handleUpdateNotes} />}
          {tab === "weekly" && <MeetingsView group={myGroup} members={myGroup.members} meetings={meetings} kind="weekly" onCreateMeeting={handleCreateMeeting} onUpdateEntries={handleUpdateEntries} onUpdateNotes={handleUpdateNotes} />}
          {tab === "deliveries" && <DeliveriesView salaMeta={sala} group={myGroup} sprints={sprints} tasks={tasks} meetings={meetings} />}
        </main>
      )}
    </div>
  );
}
