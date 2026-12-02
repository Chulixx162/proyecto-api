const state = {
  currentView: 'dashboard',
  rows: [],
  editingId: null,
  deletingId: null,
  search: '',
};

const els = {
  sidebar: document.getElementById('sidebar'),
  sidebarBackdrop: document.getElementById('sidebar-backdrop'),
  btnOpenSidebar: document.getElementById('btn-open-sidebar'),
  btnCloseSidebar: document.getElementById('btn-close-sidebar'),
  navMenu: document.getElementById('nav-menu'),
  viewTitle: document.getElementById('view-title'),
  viewSubtitle: document.getElementById('view-subtitle'),
  crudActions: document.getElementById('crud-actions'),
  searchInput: document.getElementById('search-input'),
  btnClearSearch: document.getElementById('btn-clear-search'),
  btnNew: document.getElementById('btn-new'),
  contentArea: document.getElementById('content-area'),
  apiStatus: document.getElementById('api-status'),
  formModal: document.getElementById('form-modal'),
  modalTitle: document.getElementById('modal-title'),
  entityForm: document.getElementById('entity-form'),
  formFields: document.getElementById('form-fields'),
  formErrors: document.getElementById('form-errors'),
  btnSave: document.getElementById('btn-save'),
  deleteModal: document.getElementById('delete-modal'),
  deleteMessage: document.getElementById('delete-message'),
  btnConfirmDelete: document.getElementById('btn-confirm-delete'),
  toastContainer: document.getElementById('toast-container'),
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toggleSidebar(open) {
  els.sidebar.classList.toggle('-translate-x-full', !open);
  els.sidebarBackdrop.classList.toggle('hidden', !open);
  document.body.classList.toggle('overflow-hidden', open);
}

function showToast(message, type = 'success') {
  const isErr = type === 'error';
  const toast = document.createElement('div');
  toast.className = `animate-toast pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg text-sm font-medium text-white ${
    isErr ? 'bg-red-600' : 'bg-emerald-600'
  }`;
  toast.innerHTML = `
    <i class="bi ${isErr ? 'bi-x-circle-fill' : 'bi-check-circle-fill'} text-base shrink-0"></i>
    <span class="flex-1">${escapeHtml(message)}</span>`;
  els.toastContainer.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}

function renderLoading(text = 'Cargando datos...') {
  els.contentArea.innerHTML = `
    <div class="bg-white/90 border border-slate-200/80 rounded-2xl p-12 flex flex-col items-center justify-center gap-3 text-slate-500 shadow-xs">
      <div class="w-9 h-9 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
      <p class="text-sm font-medium">${escapeHtml(text)}</p>
    </div>`;
}

async function checkApiHealth() {
  try {
    await Api.health();
    els.apiStatus.className =
      'inline-flex items-center gap-2 text-xs font-medium px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300';
    els.apiStatus.innerHTML =
      '<span class="w-2 h-2 rounded-full bg-emerald-400"></span>API conectada';
  } catch {
    els.apiStatus.className =
      'inline-flex items-center gap-2 text-xs font-medium px-2.5 py-1 rounded-full bg-red-500/15 text-red-300';
    els.apiStatus.innerHTML =
      '<span class="w-2 h-2 rounded-full bg-red-400"></span>API sin conexión';
  }
}

async function loadView(view) {
  state.currentView = view;
  state.search = '';
  els.searchInput.value = '';
  els.btnClearSearch.classList.add('hidden');
  toggleSidebar(false);

  els.navMenu.querySelectorAll('.nav-item').forEach((btn) => {
    const active = btn.dataset.view === view;
    btn.className = `nav-item w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
      active
        ? 'bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-950/50'
        : 'text-indigo-100/75 hover:bg-white/10 hover:text-white'
    }`;
  });

  if (view === 'dashboard') {
    els.viewTitle.textContent = 'Resumen General';
    els.viewSubtitle.textContent = 'Vista general del sistema académico';
    els.crudActions.classList.add('hidden');
    els.crudActions.hidden = true;
    await renderDashboard();
    return;
  }

  const config = ENTITIES[view];
  els.viewTitle.textContent = config.title;
  els.viewSubtitle.textContent = config.subtitle;
  els.crudActions.hidden = false;
  els.crudActions.classList.remove('hidden');
  els.btnNew.querySelector('span').textContent = `${config.newArticle || 'Nuevo'} ${config.singular}`;

  renderLoading();
  try {
    state.rows = await Api.list(view);
    renderTable();
  } catch (err) {
    els.contentArea.innerHTML = `
      <div class="bg-white border border-red-200 rounded-xl p-8 text-center text-red-600 text-sm">
        <i class="bi bi-wifi-off text-2xl block mb-2"></i>
        ${escapeHtml(err.message)}
      </div>`;
  }
}

async function renderDashboard() {
  renderLoading('Cargando resumen...');
  try {
    const [programas, aprendices, instructores, cursos, matriculas, calificaciones] = await Promise.all([
      Api.list('programas'),
      Api.list('aprendices'),
      Api.list('instructores'),
      Api.list('cursos'),
      Api.list('matriculas'),
      Api.list('calificaciones'),
    ]);

    const avg = calificaciones.length
      ? (calificaciones.reduce((sum, c) => sum + Number(c.nota || 0), 0) / calificaciones.length).toFixed(2)
      : '0.00';

    const kpis = [
      { label: 'Programas', value: programas.length, view: 'programas', icon: 'bi-journal-bookmark-fill', color: 'bg-indigo-50 text-indigo-600 ring-indigo-100' },
      { label: 'Aprendices', value: aprendices.length, view: 'aprendices', icon: 'bi-people-fill', color: 'bg-teal-50 text-teal-600 ring-teal-100' },
      { label: 'Instructores', value: instructores.length, view: 'instructores', icon: 'bi-person-badge-fill', color: 'bg-violet-50 text-violet-600 ring-violet-100' },
      { label: 'Cursos', value: cursos.length, view: 'cursos', icon: 'bi-laptop-fill', color: 'bg-amber-50 text-amber-600 ring-amber-100' },
      { label: 'Matrículas', value: matriculas.length, view: 'matriculas', icon: 'bi-clipboard2-check-fill', color: 'bg-cyan-50 text-cyan-600 ring-cyan-100' },
      { label: 'Promedio Notas', value: avg, view: 'calificaciones', icon: 'bi-star-fill', color: 'bg-rose-50 text-rose-600 ring-rose-100' },
    ];

    const kpiHtml = kpis
      .map(
        (k) => `
      <button type="button" data-jump="${k.view}" class="group text-left bg-white/95 border border-slate-200/80 hover:border-indigo-300 hover:shadow-md hover:-translate-y-0.5 rounded-2xl p-4 sm:p-5 transition-all flex items-center justify-between cursor-pointer">
        <div>
          <p class="text-[11px] font-bold uppercase tracking-wider text-slate-500 group-hover:text-indigo-600 transition-colors">${escapeHtml(k.label)}</p>
          <p class="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">${escapeHtml(k.value)}</p>
        </div>
        <div class="w-12 h-12 rounded-2xl ${k.color} ring-1 flex items-center justify-center text-xl shrink-0 transition-transform group-hover:scale-105">
          <i class="bi ${k.icon}"></i>
        </div>
      </button>`
      )
      .join('');

    const recentList = calificaciones.slice(-5).reverse();

    const recentRows = recentList
      .map(
        (c) => `
      <tr class="hover:bg-indigo-50/40 transition-colors">
        <td class="px-5 py-3.5 font-semibold text-slate-900">${escapeHtml(c.aprendizNombre)}</td>
        <td class="px-5 py-3.5 text-slate-600">${escapeHtml(c.cursoNombre)}</td>
        <td class="px-5 py-3.5">${formatCell(c.nota, { type: 'grade' })}</td>
        <td class="px-5 py-3.5 text-slate-600">${escapeHtml(c.observacion)}</td>
        <td class="px-5 py-3.5 text-slate-500 whitespace-nowrap">${escapeHtml(c.fecha)}</td>
      </tr>`
      )
      .join('');

    const recentMobileCards = recentList
      .map(
        (c) => `
      <div class="p-4 space-y-2">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="font-semibold text-slate-900 text-sm truncate">${escapeHtml(c.aprendizNombre)}</p>
            <p class="text-xs text-slate-500 truncate">${escapeHtml(c.cursoNombre)}</p>
          </div>
          ${formatCell(c.nota, { type: 'grade' })}
        </div>
        <p class="text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2">${escapeHtml(c.observacion)}</p>
        <p class="text-[11px] text-slate-400 flex items-center gap-1"><i class="bi bi-calendar3"></i> ${escapeHtml(c.fecha)}</p>
      </div>`
      )
      .join('');

    const totalRegistros = programas.length + aprendices.length + instructores.length + cursos.length + matriculas.length;

    els.contentArea.innerHTML = `
      <section class="relative overflow-hidden rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-teal-500 text-white p-5 sm:p-7 mb-6 shadow-lg shadow-indigo-500/20">
        <div class="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div class="space-y-1.5">
            <span class="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-xs">
              <i class="bi bi-stars"></i> Panel Académico
            </span>
            <h3 class="text-xl sm:text-2xl font-extrabold tracking-tight">Bienvenido al Sistema de Gestión</h3>
            <p class="text-xs sm:text-sm text-indigo-100 max-w-xl">
              Actualmente gestionas <strong>${totalRegistros} registros</strong> académicos con un promedio general de <strong>${escapeHtml(avg)}</strong>.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2.5 shrink-0">
            <button type="button" data-jump="aprendices" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 text-xs sm:text-sm font-bold shadow-sm transition cursor-pointer">
              <i class="bi bi-people-fill"></i> Aprendices
            </button>
            <button type="button" data-jump="calificaciones" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs sm:text-sm font-semibold backdrop-blur-xs transition cursor-pointer">
              <i class="bi bi-star-fill"></i> Calificaciones
            </button>
          </div>
        </div>
      </section>

      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">${kpiHtml}</div>

      <div class="bg-white/95 border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
        <div class="px-4 sm:px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/60">
          <div class="flex items-center gap-2.5">
            <span class="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center text-sm">
              <i class="bi bi-clock-history"></i>
            </span>
            <h3 class="text-sm font-bold text-slate-900">Últimas Calificaciones Registradas</h3>
          </div>
          <button type="button" data-jump="calificaciones" class="text-xs font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer shrink-0">
            Ver todas →
          </button>
        </div>
        <div class="hidden md:block overflow-x-auto">
          <table class="w-full text-sm text-left">
            <thead class="bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>
                <th class="px-5 py-3">Aprendiz</th>
                <th class="px-5 py-3">Curso</th>
                <th class="px-5 py-3">Nota</th>
                <th class="px-5 py-3">Observación</th>
                <th class="px-5 py-3">Fecha</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${recentRows || '<tr><td colspan="5" class="px-5 py-8 text-center text-slate-500">Sin calificaciones registradas</td></tr>'}
            </tbody>
          </table>
        </div>
        <div class="md:hidden divide-y divide-slate-100">
          ${recentMobileCards || '<p class="px-4 py-8 text-center text-sm text-slate-500">Sin calificaciones registradas</p>'}
        </div>
      </div>`;
  } catch (err) {
    els.contentArea.innerHTML = `
      <div class="bg-white border border-red-200 rounded-xl p-8 text-center text-red-600 text-sm">
        No se pudo cargar el resumen: ${escapeHtml(err.message)}
      </div>`;
  }
}

function badgeSpan(text, tone) {
  const styles = {
    success: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    warn: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    error: 'bg-red-50 text-red-700 ring-red-600/20',
  };
  return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ring-1 ring-inset ${styles[tone]}">${escapeHtml(text)}</span>`;
}

function formatCell(val, col) {
  if (col.type === 'bool') {
    return val ? badgeSpan('Activo', 'success') : badgeSpan('Inactivo', 'error');
  }
  if (col.type === 'badge') {
    const text = String(val ?? '');
    const tone = ['Activo', 'Disponible', 'Matriculado', 'Finalizado'].includes(text)
      ? 'success'
      : text === 'En curso'
      ? 'warn'
      : 'error';
    return badgeSpan(text, tone);
  }
  if (col.type === 'grade') {
    const num = Number(val ?? 0);
    const tone = num >= 3.5 ? 'success' : num >= 3.0 ? 'warn' : 'error';
    return badgeSpan(num.toFixed(1), tone);
  }
  return escapeHtml(col.format ? col.format(val) : val);
}

function renderTable() {
  const config = ENTITIES[state.currentView];
  const term = state.search.trim().toLowerCase();

  const filtered = term
    ? state.rows.filter((row) =>
        Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(term))
      )
    : state.rows;

  if (!filtered.length) {
    els.contentArea.innerHTML = `
      <div class="bg-white/95 border border-slate-200/80 rounded-2xl p-12 text-center shadow-xs">
        <i class="bi bi-inbox text-4xl text-indigo-200 block mb-2"></i>
        <p class="text-sm font-semibold text-slate-700">No hay registros para mostrar</p>
        <p class="text-xs text-slate-500 mt-1">${term ? 'Intenta con otro término de búsqueda.' : 'Crea el primer registro para comenzar.'}</p>
      </div>`;
    return;
  }

  const headers = config.columns
    .map((c) => `<th class="px-4 py-3.5 whitespace-nowrap">${escapeHtml(c.label)}</th>`)
    .join('');

  const body = filtered
    .map((row) => {
      const cells = config.columns
        .map((c) => `<td class="px-4 py-3.5 text-slate-700">${formatCell(row[c.key], c)}</td>`)
        .join('');
      return `
        <tr class="hover:bg-indigo-50/40 transition-colors">
          ${cells}
          <td class="px-4 py-3.5 whitespace-nowrap">
            <div class="flex items-center gap-1.5">
              <button class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition cursor-pointer" data-edit="${row.id}">
                <i class="bi bi-pencil-square"></i> Editar
              </button>
              <button class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition cursor-pointer" data-delete="${row.id}">
                <i class="bi bi-trash3"></i> Eliminar
              </button>
            </div>
          </td>
        </tr>`;
    })
    .join('');

  const statusCol = config.columns.find((c) => ['bool', 'badge', 'grade'].includes(c.type));
  const detailCols = config.columns.filter((c) => c.key !== 'id' && c !== statusCol);

  const mobileCards = filtered
    .map((row) => {
      const titleCol = detailCols[0];
      const titleText = titleCol ? formatCell(row[titleCol.key], titleCol) : `#${row.id}`;
      const badgeHtml = statusCol ? formatCell(row[statusCol.key], statusCol) : '';
      const metaHtml = detailCols
        .slice(1)
        .map(
          (c) => `
          <div class="min-w-0">
            <dt class="text-[10px] font-bold uppercase tracking-wider text-slate-400">${escapeHtml(c.label)}</dt>
            <dd class="text-xs font-medium text-slate-700 truncate mt-0.5">${formatCell(row[c.key], c)}</dd>
          </div>`
        )
        .join('');

      return `
        <article class="bg-white/95 border border-slate-200/80 rounded-2xl p-4 shadow-xs space-y-3">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <span class="text-[11px] font-bold text-indigo-600">#${escapeHtml(row.id)}</span>
              <h4 class="text-sm font-bold text-slate-900 truncate">${titleText}</h4>
            </div>
            ${badgeHtml}
          </div>
          ${metaHtml ? `<dl class="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">${metaHtml}</dl>` : ''}
          <div class="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
            <button class="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition cursor-pointer" data-edit="${row.id}">
              <i class="bi bi-pencil-square"></i> Editar
            </button>
            <button class="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition cursor-pointer" data-delete="${row.id}">
              <i class="bi bi-trash3"></i> Eliminar
            </button>
          </div>
        </article>`;
    })
    .join('');

  els.contentArea.innerHTML = `
    <div class="space-y-3">
      <div class="flex items-center justify-between px-1 text-xs text-slate-500">
        <span>Mostrando <strong class="text-slate-800">${filtered.length}</strong> de <strong class="text-slate-800">${state.rows.length}</strong> registros</span>
      </div>

      <div class="hidden md:block bg-white/95 border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
        <div class="overflow-x-auto">
          <table class="w-full text-sm text-left">
            <thead class="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>${headers}<th class="px-4 py-3.5">Acciones</th></tr>
            </thead>
            <tbody class="divide-y divide-slate-100">${body}</tbody>
          </table>
        </div>
      </div>

      <div class="md:hidden space-y-3">
        ${mobileCards}
      </div>
    </div>`;
}

function toggleModal(modalEl, open) {
  modalEl.classList.toggle('hidden', !open);
  modalEl.classList.toggle('flex', open);
  document.body.classList.toggle('overflow-hidden', open);
}

async function openFormModal(row = null) {
  const config = ENTITIES[state.currentView];
  state.editingId = row ? row.id : null;
  els.modalTitle.textContent = row ? `Editar ${config.singular}` : `${config.newArticle || 'Nuevo'} ${config.singular}`;
  els.formErrors.classList.add('hidden');
  els.formErrors.innerHTML = '';

  const relationData = {};
  const relationFields = config.fields.filter((f) => f.relation);
  if (relationFields.length) {
    const uniqueRelations = [...new Set(relationFields.map((f) => f.relation))];
    const fetched = await Promise.all(uniqueRelations.map((r) => Api.list(r)));
    uniqueRelations.forEach((r, idx) => {
      relationData[r] = fetched[idx];
    });
  }

  const inputCls =
    'w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition';

  els.formFields.innerHTML = config.fields
    .map((field) => {
      const rawVal = row
        ? row[field.name]
        : typeof field.default === 'function'
        ? field.default()
        : field.default ?? '';
      const val = rawVal === true ? 'true' : rawVal === false ? 'false' : String(rawVal ?? '');
      const fullClass = field.full ? 'sm:col-span-2' : '';
      const req = field.required ? 'required' : '';
      const labelHtml = `<label for="f-${field.name}" class="block text-xs font-semibold text-slate-700 mb-1">${escapeHtml(field.label)}</label>`;

      if (field.type === 'select') {
        let optionsHtml = '<option value="">Seleccione...</option>';
        if (field.relation) {
          optionsHtml += (relationData[field.relation] || [])
            .map((item) => {
              const selected = String(item.id) === val ? 'selected' : '';
              return `<option value="${item.id}" ${selected}>${escapeHtml(field.formatOption(item))}</option>`;
            })
            .join('');
        } else {
          optionsHtml += field.options
            .map((opt) => {
              const optVal = typeof opt === 'object' ? opt.value : opt;
              const optLabel = typeof opt === 'object' ? opt.label : opt;
              const selected = String(optVal) === val ? 'selected' : '';
              return `<option value="${escapeHtml(optVal)}" ${selected}>${escapeHtml(optLabel)}</option>`;
            })
            .join('');
        }
        return `<div class="${fullClass}">${labelHtml}<select id="f-${field.name}" name="${field.name}" class="${inputCls}" ${req}>${optionsHtml}</select></div>`;
      }

      if (field.type === 'textarea') {
        return `<div class="${fullClass}">${labelHtml}<textarea id="f-${field.name}" name="${field.name}" rows="3" class="${inputCls}" ${req}>${escapeHtml(val)}</textarea></div>`;
      }

      const attrs = [
        field.min !== undefined ? `min="${field.min}"` : '',
        field.max !== undefined ? `max="${field.max}"` : '',
        field.step !== undefined ? `step="${field.step}"` : '',
      ].join(' ');

      return `<div class="${fullClass}">${labelHtml}<input id="f-${field.name}" name="${field.name}" type="${field.type}" value="${escapeHtml(val)}" class="${inputCls}" ${attrs} ${req} /></div>`;
    })
    .join('');

  toggleModal(els.formModal, true);
  const firstInput = els.formFields.querySelector('input, select, textarea');
  if (firstInput) firstInput.focus();
}

function closeFormModal() {
  toggleModal(els.formModal, false);
  state.editingId = null;
}

function openDeleteModal(id) {
  state.deletingId = id;
  els.deleteMessage.textContent = `¿Seguro que deseas eliminar el registro #${id}? Esta acción no se puede deshacer.`;
  toggleModal(els.deleteModal, true);
}

function closeDeleteModal() {
  toggleModal(els.deleteModal, false);
  state.deletingId = null;
}

els.btnOpenSidebar.addEventListener('click', () => toggleSidebar(true));
els.btnCloseSidebar.addEventListener('click', () => toggleSidebar(false));
els.sidebarBackdrop.addEventListener('click', () => toggleSidebar(false));

els.navMenu.addEventListener('click', (e) => {
  const btn = e.target.closest('.nav-item');
  if (btn) loadView(btn.dataset.view);
});

els.searchInput.addEventListener('input', (e) => {
  state.search = e.target.value;
  els.btnClearSearch.classList.toggle('hidden', state.search.length === 0);
  renderTable();
});

els.btnClearSearch.addEventListener('click', () => {
  state.search = '';
  els.searchInput.value = '';
  els.btnClearSearch.classList.add('hidden');
  renderTable();
  els.searchInput.focus();
});

els.btnNew.addEventListener('click', () => openFormModal());
document.getElementById('btn-close-modal').addEventListener('click', closeFormModal);
document.getElementById('btn-cancel-modal').addEventListener('click', closeFormModal);
document.getElementById('btn-close-delete').addEventListener('click', closeDeleteModal);
document.getElementById('btn-cancel-delete').addEventListener('click', closeDeleteModal);

els.formModal.addEventListener('click', (e) => {
  if (e.target === els.formModal) closeFormModal();
});
els.deleteModal.addEventListener('click', (e) => {
  if (e.target === els.deleteModal) closeDeleteModal();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!els.formModal.classList.contains('hidden')) closeFormModal();
    if (!els.deleteModal.classList.contains('hidden')) closeDeleteModal();
  }
});

els.contentArea.addEventListener('click', (e) => {
  const jumpBtn = e.target.closest('[data-jump]');
  if (jumpBtn) {
    loadView(jumpBtn.dataset.jump);
    return;
  }
  const editBtn = e.target.closest('[data-edit]');
  if (editBtn) {
    const id = Number(editBtn.dataset.edit);
    const row = state.rows.find((r) => Number(r.id) === id);
    if (row) openFormModal(row);
    return;
  }
  const delBtn = e.target.closest('[data-delete]');
  if (delBtn) {
    openDeleteModal(Number(delBtn.dataset.delete));
  }
});

els.entityForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const config = ENTITIES[state.currentView];
  const formData = new FormData(els.entityForm);
  const payload = {};

  config.fields.forEach((field) => {
    const raw = formData.get(field.name);
    if (field.valueType === 'boolean') {
      payload[field.name] = raw === 'true';
    } else if (field.valueType === 'number' || field.type === 'number') {
      payload[field.name] = raw === '' ? null : Number(raw);
    } else {
      payload[field.name] = String(raw ?? '').trim();
    }
  });

  els.btnSave.disabled = true;
  els.btnSave.querySelector('span').textContent = 'Guardando...';

  try {
    if (state.editingId !== null) {
      await Api.update(state.currentView, state.editingId, payload);
      showToast(`${config.singular} actualizado correctamente.`);
    } else {
      await Api.create(state.currentView, payload);
      showToast(`${config.singular} creado correctamente.`);
    }
    closeFormModal();
    await loadView(state.currentView);
  } catch (err) {
    const list = err.details?.length
      ? `<ul class="list-disc ml-5 mt-1 space-y-0.5">${err.details.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ul>`
      : '';
    els.formErrors.innerHTML = `<strong>${escapeHtml(err.message)}</strong>${list}`;
    els.formErrors.classList.remove('hidden');
  } finally {
    els.btnSave.disabled = false;
    els.btnSave.querySelector('span').textContent = 'Guardar';
  }
});

els.btnConfirmDelete.addEventListener('click', async () => {
  if (state.deletingId === null) return;
  els.btnConfirmDelete.disabled = true;
  els.btnConfirmDelete.querySelector('span').textContent = 'Eliminando...';
  try {
    await Api.remove(state.currentView, state.deletingId);
    showToast('Registro eliminado correctamente.');
    closeDeleteModal();
    await loadView(state.currentView);
  } catch (err) {
    showToast(err.message, 'error');
    closeDeleteModal();
  } finally {
    els.btnConfirmDelete.disabled = false;
    els.btnConfirmDelete.querySelector('span').textContent = 'Eliminar';
  }
});

checkApiHealth();
loadView('dashboard');
