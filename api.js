import { supabase } from "./supabase";

/* ============================================================
   Helpers
   ============================================================ */

const SAFE_CHARS = "ABCDEFGHJKMNPQRTUVWXY3467913579";
function genCode(len = 5) {
  let s = "";
  for (let i = 0; i < len; i++) s += SAFE_CHARS[Math.floor(Math.random() * SAFE_CHARS.length)];
  return s;
}

async function uniqueSalaCode() {
  for (let i = 0; i < 8; i++) {
    const code = genCode(5);
    const { data } = await supabase.from("salas").select("id").eq("codigo", code).maybeSingle();
    if (!data) return code;
  }
  throw new Error("Não foi possível gerar um código de sala único.");
}

async function uniqueGroupCode() {
  for (let i = 0; i < 8; i++) {
    const code = `G-${genCode(4)}`;
    const { data } = await supabase.from("grupos").select("id").eq("codigo", code).maybeSingle();
    if (!data) return code;
  }
  throw new Error("Não foi possível gerar um código de grupo único.");
}

/* ============================================================
   Autenticação — Professor
   ============================================================ */

export async function signUpProfessor({ email, password, nome, salaNome, escola }) {
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { nome, role: "professor" } },
  });
  if (authError) return { error: authError.message };
  const userId = authData.user?.id;
  if (!userId) return { error: "no_session" };

  const codigo = await uniqueSalaCode();
  const { data: sala, error: salaError } = await supabase
    .from("salas")
    .insert({ nome: salaNome, escola, professor_id: userId, professor_nome: nome, codigo })
    .select()
    .single();
  if (salaError) return { error: salaError.message };

  return { sala, needsEmailConfirm: !authData.session };
}

export async function signInProfessor({ email, password }) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message };
  const { data: sala, error: salaError } = await supabase
    .from("salas")
    .select("*")
    .eq("professor_id", data.user.id)
    .maybeSingle();
  if (salaError) return { error: salaError.message };
  if (!sala) return { error: "no_sala" };
  return { sala, professorName: data.user.user_metadata?.nome || "" };
}

export async function requestPasswordReset(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin,
  });
  return { error: error?.message || null };
}

export async function updateOwnPassword(newPassword) {
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  return { error: error?.message || null };
}

export async function signOut() {
  await supabase.auth.signOut();
}

export async function getCurrentSession() {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

/* ============================================================
   Autenticação — Aluno
   ============================================================ */

export async function findSalaByCode(codigo) {
  const { data, error } = await supabase
    .from("salas")
    .select("*")
    .eq("codigo", codigo.trim().toUpperCase())
    .maybeSingle();
  if (error || !data) return null;
  return data;
}

export async function searchSalas(query) {
  const q = query.trim();
  let req = supabase.from("salas").select("*").order("nome");
  if (q) req = req.or(`nome.ilike.%${q}%,escola.ilike.%${q}%`);
  const { data, error } = await req.limit(20);
  if (error) return [];
  return data;
}

export async function signUpStudent({ email, password, nome, whatsapp, salaId }) {
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { nome, role: "aluno" } },
  });
  if (authError) return { error: authError.message };
  const userId = authData.user?.id;
  if (!userId) return { error: "no_session" };

  const { data: aluno, error: alunoError } = await supabase
    .from("alunos")
    .insert({ user_id: userId, sala_id: salaId, nome, whatsapp, status: "pending" })
    .select()
    .single();
  if (alunoError) return { error: alunoError.message };

  return { aluno, needsEmailConfirm: !authData.session };
}

export async function signInStudent({ email, password, salaId }) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message };

  let { data: aluno } = await supabase
    .from("alunos")
    .select("*")
    .eq("user_id", data.user.id)
    .eq("sala_id", salaId)
    .maybeSingle();

  // Já tem conta (usada em outra turma) mas ainda não é membro desta sala: cria o vínculo.
  if (!aluno) {
    const nome = data.user.user_metadata?.nome || data.user.email;
    const { data: novo, error: insErr } = await supabase
      .from("alunos")
      .insert({ user_id: data.user.id, sala_id: salaId, nome, status: "pending" })
      .select()
      .single();
    if (insErr) return { error: insErr.message };
    aluno = novo;
  }

  return { aluno };
}

/* ============================================================
   Turma (grupos + alunos)
   ============================================================ */

export async function fetchRoster(salaId) {
  const [{ data: grupos, error: gErr }, { data: alunos, error: aErr }] = await Promise.all([
    supabase.from("grupos").select("*").eq("sala_id", salaId).order("created_at"),
    supabase.from("alunos").select("*").eq("sala_id", salaId).order("created_at"),
  ]);
  if (gErr || aErr) throw gErr || aErr;

  const groups = (grupos || []).map((g) => ({
    id: g.id,
    code: g.codigo,
    name: g.nome,
    corIndex: g.cor_index,
    members: (alunos || []).filter((a) => a.grupo_id === g.id && a.status === "approved").map((a) => a.nome),
  }));
  const students = (alunos || []).map((a) => ({
    id: a.id,
    name: a.nome,
    email: a.email,
    whatsapp: a.whatsapp,
    groupId: a.grupo_id,
    status: a.status,
  }));
  return { groups, students };
}

export async function createGroup(salaId, nome, corIndex) {
  const codigo = await uniqueGroupCode();
  const { data, error } = await supabase
    .from("grupos")
    .insert({ sala_id: salaId, nome, cor_index: corIndex, codigo })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteGroup(groupId) {
  const { error } = await supabase.from("grupos").delete().eq("id", groupId);
  if (error) throw error;
}

export async function setStudentGroup(studentId, groupId) {
  const { error } = await supabase.from("alunos").update({ grupo_id: groupId }).eq("id", studentId);
  if (error) throw error;
}

export async function setStudentStatus(studentId, status) {
  const { error } = await supabase.from("alunos").update({ status }).eq("id", studentId);
  if (error) throw error;
}

/* ============================================================
   Sprints
   ============================================================ */

export async function fetchSprints(groupIds) {
  if (!groupIds.length) return [];
  const { data, error } = await supabase.from("sprints").select("*").in("grupo_id", groupIds).order("created_at");
  if (error) throw error;
  return data.map((s) => ({ id: s.id, groupId: s.grupo_id, name: s.nome, start: s.inicio, end: s.fim, goal: s.meta || "" }));
}

export async function createSprint(groupId, { name, start, end, goal }) {
  const { data, error } = await supabase
    .from("sprints")
    .insert({ grupo_id: groupId, nome: name, inicio: start, fim: end, meta: goal })
    .select()
    .single();
  if (error) throw error;
  return { id: data.id, groupId: data.grupo_id, name: data.nome, start: data.inicio, end: data.fim, goal: data.meta || "" };
}

/* ============================================================
   Tarefas
   ============================================================ */

export async function fetchTasks(groupIds) {
  if (!groupIds.length) return [];
  const { data, error } = await supabase.from("tarefas").select("*").in("grupo_id", groupIds).order("created_at");
  if (error) throw error;
  return data.map((t) => ({
    id: t.id, sprintId: t.sprint_id, groupId: t.grupo_id, title: t.titulo,
    assignee: t.responsavel, status: t.status, attachments: t.anexos || [],
  }));
}

export async function createTask(sprintId, groupId, { title, assignee }) {
  const { data, error } = await supabase
    .from("tarefas")
    .insert({ sprint_id: sprintId, grupo_id: groupId, titulo: title, responsavel: assignee, status: "todo", anexos: [] })
    .select()
    .single();
  if (error) throw error;
  return { id: data.id, sprintId: data.sprint_id, groupId: data.grupo_id, title: data.titulo, assignee: data.responsavel, status: data.status, attachments: [] };
}

export async function updateTaskStatus(taskId, status) {
  const { error } = await supabase.from("tarefas").update({ status }).eq("id", taskId);
  if (error) throw error;
}

export async function addTaskAttachment(taskId, currentAttachments, attachment) {
  const next = [...(currentAttachments || []), attachment];
  const { error } = await supabase.from("tarefas").update({ anexos: next }).eq("id", taskId);
  if (error) throw error;
  return next;
}

/* ============================================================
   Reuniões (daily / semanal)
   ============================================================ */

export async function fetchMeetings(groupIds) {
  if (!groupIds.length) return [];
  const { data, error } = await supabase.from("reunioes").select("*").in("grupo_id", groupIds).order("data", { ascending: false });
  if (error) throw error;
  return data.map((m) => ({ id: m.id, groupId: m.grupo_id, kind: m.tipo, date: m.data, notes: m.notas || "", entries: m.entradas || [] }));
}

export async function createMeeting(groupId, kind, date, entries) {
  const { data, error } = await supabase
    .from("reunioes")
    .insert({ grupo_id: groupId, tipo: kind, data: date, notas: "", entradas: entries })
    .select()
    .single();
  if (error) throw error;
  return { id: data.id, groupId: data.grupo_id, kind: data.tipo, date: data.data, notes: "", entries };
}

export async function updateMeetingEntries(meetingId, entries) {
  const { error } = await supabase.from("reunioes").update({ entradas: entries }).eq("id", meetingId);
  if (error) throw error;
}

export async function updateMeetingNotes(meetingId, notes) {
  const { error } = await supabase.from("reunioes").update({ notas: notes }).eq("id", meetingId);
  if (error) throw error;
}
