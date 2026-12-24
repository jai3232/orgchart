(() => {
  'use strict';

  const STORAGE_KEY = 'adtec-kt-orgchart-v1';
  const STATUSES = ['Aktif', 'Kosong', 'CBSM', 'Penempatan Sementara', 'Interim', 'Cuti'];
  const TYPE_LABEL = { pejabat: '', jabatan: 'Jabatan', bahagian: 'Bahagian', unit: 'Unit' };
  const HEAD_ROLES = /^(pengarah|timbalan pengarah|ketua)/i;
  const MAX_HISTORY = 50;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  let state = null;
  let history = [];
  let zoom = 1;
  let drag = null; // { kind: 'person' | 'unit', id }

  // ---------- Persistence ----------
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (isValidState(s)) { normalizeMeta(s); return s; }
      }
    } catch (e) { console.warn('Could not read saved chart, using PDF data.', e); }
    const s = window.ORG_SEED.build();
    syncDerived(s);
    persist(s);
    return s;
  }

  const MONTHS = {
    januari: 1, january: 1, jan: 1, februari: 2, february: 2, feb: 2, mac: 3, march: 3, mar: 3,
    april: 4, apr: 4, mei: 5, may: 5, jun: 6, june: 6, julai: 7, july: 7, jul: 7,
    ogos: 8, august: 8, aug: 8, ogo: 8, september: 9, sep: 9, sept: 9,
    oktober: 10, october: 10, okt: 10, oct: 10, november: 11, nov: 11,
    disember: 12, december: 12, dis: 12, dec: 12,
  };

  /** Older saves used a free-text subtitle ("Bulan November 2026") and a manual date. */
  function normalizeMeta(s) {
    const m = (s.meta = s.meta || {});
    if (!/^\d{4}-\d{2}$/.test(m.period || '')) {
      const match = /([a-z]+)\s+(\d{4})/i.exec(m.subtitle || '');
      const month = match && MONTHS[match[1].toLowerCase()];
      m.period = month ? `${match[2]}-${String(month).padStart(2, '0')}` : '';
    }
    delete m.subtitle;
    delete m.date;
    return s;
  }

  function isValidState(s) {
    return s && Array.isArray(s.units) && Array.isArray(s.people) && s.units.length > 0;
  }

  function persist(s = state) {
    s.meta = s.meta || {};
    s.meta.updated = new Date().toISOString();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    } catch (e) {
      toast('Could not save to local storage: ' + e.message);
    }
  }

  /** Apply a change: snapshot for undo, mutate, re-derive, save, render. */
  function commit(mutate, message) {
    history.push(JSON.stringify(state));
    if (history.length > MAX_HISTORY) history.shift();
    mutate();
    syncDerived(state);
    persist();
    render();
    if (message) toast(message);
  }

  function undo() {
    if (!history.length) return toast('Nothing to undo');
    state = JSON.parse(history.pop());
    persist();
    render();
    toast('Undone');
  }

  // ---------- Model helpers ----------
  const unitById = (id, s = state) => s.units.find((u) => u.id === id);
  const personById = (id) => state.people.find((p) => p.id === id);
  const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0);
  const childUnits = (id, s = state) => s.units.filter((u) => u.parentId === id).sort(byOrder);
  const peopleIn = (unitId) => state.people.filter((p) => p.unitId === unitId).sort(byOrder);
  const uid = (prefix) => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function ancestors(unit, s = state) {
    const chain = [];
    const seen = new Set();
    let u = unit;
    while (u && !seen.has(u.id)) {
      chain.push(u);
      seen.add(u.id);
      u = u.parentId ? unitById(u.parentId, s) : null;
    }
    return chain; // self first, root last
  }

  function isDescendant(unitId, ofId) {
    const u = unitById(unitId);
    return ancestors(u).some((a) => a.id === ofId);
  }

  function colorOf(unit) {
    for (const u of ancestors(unit)) if (u.color) return u.color;
    return '#d9dee7';
  }

  /** Department / division / unit for a placement, derived from the unit tree. */
  function placementOf(unitId, s = state) {
    const chain = ancestors(unitById(unitId, s), s);
    const jabatan = chain.find((u) => u.type === 'jabatan');
    const office = chain.find((u) => u.type === 'pejabat');
    const bahagian = chain.find((u) => u.type === 'bahagian');
    const self = chain[0];
    return {
      department: jabatan ? 'Jabatan ' + jabatan.name : office ? office.name : '',
      division: bahagian ? 'Bahagian ' + bahagian.name : '',
      unit: self && self.type === 'unit' ? 'Unit ' + self.name : '',
    };
  }

  function syncDerived(s) {
    const ids = new Set(s.units.map((u) => u.id));
    const fallback = s.units.find((u) => !u.parentId) || s.units[0];
    s.people.forEach((p) => {
      if (!ids.has(p.unitId)) p.unitId = fallback.id;
      Object.assign(p, placementOf(p.unitId, s));
    });
  }

  function unitPath(unit) {
    return ancestors(unit).reverse().map((u) => u.name).join(' › ');
  }

  // ---------- Rendering ----------
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  function render() {
    const meta = state.meta || {};
    const title = meta.title || 'Organisation Chart';
    const periodText = formatPeriod(meta.period);
    const dateText = formatChartDate(meta.updated);
    $('#chartTitle').textContent = title;
    $('#chartPeriod').textContent = periodText;
    $('#chartDate').textContent = dateText ? (periodText ? ' · ' : '') + 'Tarikh: ' + dateText : '';
    document.title = title;

    const canvas = $('#canvas');
    canvas.innerHTML = '';

    // Heading on the chart itself, so it is included when printing
    const heading = el('header', 'chart-heading');
    heading.title = 'Click to edit chart name and date';
    heading.appendChild(el('h2', null, title));
    if (periodText) heading.appendChild(el('p', 'chart-sub', periodText));
    if (dateText) heading.appendChild(el('p', 'chart-date', 'Tarikh: ' + dateText));
    canvas.appendChild(heading);
    const tree = el('div', 'tree');
    const ids = new Set(state.units.map((u) => u.id));
    state.units
      .filter((u) => !u.parentId || !ids.has(u.parentId))
      .sort(byOrder)
      .forEach((u) => tree.appendChild(renderUnit(u, new Set())));
    canvas.appendChild(tree);

    renderPanel();
    refreshDatalists();
    applyFilter();
    $('#undoBtn').disabled = history.length === 0;
  }

  function renderUnit(unit, seen) {
    seen.add(unit.id);
    const node = el('div', 'node');
    const card = el('section', `unit-card type-${unit.type}`);
    card.dataset.unitId = unit.id;
    card.style.setProperty('--accent', colorOf(unit));

    const head = el('header', 'unit-head');
    head.draggable = true;
    head.dataset.unitId = unit.id;
    head.title = 'Drag to move this unit under another unit';
    const titles = el('div', 'unit-titles');
    if (TYPE_LABEL[unit.type]) titles.appendChild(el('span', 'unit-type', TYPE_LABEL[unit.type]));
    titles.appendChild(el('span', 'unit-name', unit.name));
    const tools = el('div', 'unit-tools');
    const addBtn = el('button', 'icon', '+');
    addBtn.title = 'Add person to ' + unit.name;
    addBtn.dataset.action = 'add-person';
    const editBtn = el('button', 'icon', '✎');
    editBtn.title = 'Edit unit';
    editBtn.dataset.action = 'edit-unit';
    tools.append(addBtn, editBtn);
    head.append(titles, tools);

    const list = el('ul', 'members');
    list.dataset.unitId = unit.id;
    const people = peopleIn(unit.id);
    people.forEach((p) => list.appendChild(renderPerson(p)));
    if (!people.length) list.appendChild(el('li', 'empty-hint', 'Drop people here'));

    const vacant = people.filter((p) => p.status === 'Kosong').length;
    if (people.length > 1) {
      const foot = el('footer', 'unit-foot', `${people.length - vacant}/${people.length} filled`);
      if (vacant) foot.classList.add('has-vacancy');
      card.append(head, list, foot);
    } else {
      card.append(head, list);
    }
    node.appendChild(card);

    const kids = childUnits(unit.id).filter((k) => !seen.has(k.id));
    if (kids.length) {
      const wrap = el('div', 'children ' + (unit.layout === 'column' ? 'col' : 'row'));
      kids.forEach((k) => wrap.appendChild(renderUnit(k, seen)));
      node.appendChild(wrap);
      node.classList.add(unit.layout === 'column' ? 'has-col' : 'has-row');
    }
    return node;
  }

  function renderPerson(p) {
    const li = el('li', 'person');
    li.draggable = true;
    li.dataset.id = p.id;
    li.classList.add('status-' + slug(p.status));
    if (HEAD_ROLES.test(p.role || '')) li.classList.add('is-head');

    const grade = el('span', 'grade', p.grade || '—');
    if (p.gradeNotes) grade.appendChild(el('small', null, p.gradeNotes));

    const info = el('span', 'pinfo');
    const vacant = p.status === 'Kosong';
    info.appendChild(el('span', 'pname', vacant ? 'KOSONG' + (p.name ? ` (${p.name})` : '') : p.name || '(no name)'));
    const meta = [p.role, p.status !== 'Aktif' && p.status !== 'Kosong' ? p.status : '']
      .filter(Boolean).join(' · ');
    if (meta) info.appendChild(el('span', 'pmeta', meta));

    li.append(grade, info);
    li.title = [
      p.name || 'Vacant post',
      p.position,
      `Grade: ${p.grade}${p.gradeNotes ? ' (' + p.gradeNotes + ')' : ''}`,
      `Status: ${p.status}`,
      p.department && `Department: ${p.department}`,
      p.division && `Division: ${p.division}`,
      p.unit && `Unit: ${p.unit}`,
      p.staffId && `Staff ID: ${p.staffId}`,
      p.email, p.phone,
      p.notes && `Notes: ${p.notes}`,
    ].filter(Boolean).join('\n');
    return li;
  }

  /** "2026-11" -> "November 2026" */
  function formatPeriod(period) {
    if (!/^\d{4}-\d{2}$/.test(period || '')) return '';
    const [y, m] = period.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('ms-MY', { month: 'long', year: 'numeric' });
  }

  /** Last-edited timestamp -> "2 Disember 2026" */
  function formatChartDate(iso) {
    const d = iso ? new Date(iso) : null;
    if (!d || isNaN(d)) return '';
    return d.toLocaleDateString('ms-MY', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');

  function gradeSortKey(g) {
    const m = /^([A-Z]+)(\d+)/.exec(g || '');
    return m ? [m[1], -Number(m[2])] : [g || '', 0];
  }

  function renderPanel() {
    const total = state.people.length;
    const count = (st) => state.people.filter((p) => p.status === st).length;
    const vacant = count('Kosong');
    $('#stats').innerHTML = '';
    [
      ['Positions', total],
      ['Filled', total - vacant],
      ['Vacant', vacant],
      ['Units', state.units.length],
    ].forEach(([label, val]) => {
      const box = el('div', 'stat');
      box.append(el('strong', null, String(val)), el('span', null, label));
      if (label === 'Vacant' && val) box.classList.add('warn');
      $('#stats').appendChild(box);
    });

    // Vacancies grouped by position + grade (mirrors the PDF's KEKOSONGAN JAWATAN table)
    const groups = new Map();
    state.people.filter((p) => p.status === 'Kosong').forEach((p) => {
      const g = p.grade + (p.gradeNotes ? `(${p.gradeNotes})` : '');
      const key = `${p.position}|${g}`;
      groups.set(key, (groups.get(key) || 0) + 1);
    });
    const tbody = $('#vacTable');
    tbody.innerHTML = '';
    [...groups.entries()]
      .sort((a, b) => {
        const [sa, na] = gradeSortKey(a[0].split('|')[1]);
        const [sb, nb] = gradeSortKey(b[0].split('|')[1]);
        return sa.localeCompare(sb) || na - nb;
      })
      .forEach(([key, n]) => {
        const [pos, g] = key.split('|');
        const tr = el('tr');
        tr.dataset.grade = g;
        tr.title = 'Click to highlight these vacancies';
        tr.append(el('td', null, pos), el('td', 'g', g), el('td', 'n', String(n)));
        tbody.appendChild(tr);
      });
    if (!groups.size) {
      const tr = el('tr');
      tr.appendChild(el('td', null, 'No vacancies'));
      tbody.appendChild(tr);
    } else {
      const tr = el('tr', 'total');
      tr.append(el('td', null, 'Total vacancies'), el('td'), el('td', 'n', String(vacant)));
      tbody.appendChild(tr);
    }

    const ul = $('#statusList');
    ul.innerHTML = '';
    STATUSES.forEach((st) => {
      const n = count(st);
      if (!n) return;
      const li = el('li', 'status-' + slug(st));
      li.dataset.status = st;
      li.append(el('span', 'dot'), el('span', null, st), el('b', null, String(n)));
      ul.appendChild(li);
    });

    const updated = state.meta?.updated ? new Date(state.meta.updated) : null;
    $('#savedAt').textContent = updated ? 'Last saved ' + updated.toLocaleString() : '';
  }

  function refreshDatalists() {
    const fill = (id, values) => {
      const dl = $(id);
      dl.innerHTML = '';
      [...new Set(values.filter(Boolean))].sort().forEach((v) => {
        const o = document.createElement('option');
        o.value = v;
        dl.appendChild(o);
      });
    };
    fill('#positionList', state.people.map((p) => p.position));
    fill('#gradeList', state.people.map((p) => p.grade));
  }

  // ---------- Search & filter ----------
  let highlightGrade = '';

  function applyFilter() {
    const q = $('#search').value.trim().toLowerCase();
    const st = $('#statusFilter').value;
    const active = q || st || highlightGrade;
    document.body.classList.toggle('filtering', !!active);
    let first = null;
    let hits = 0;
    $$('#canvas li.person').forEach((li) => {
      const p = personById(li.dataset.id);
      if (!p) return;
      const hay = [p.name, p.position, p.grade, p.gradeNotes, p.role, p.status,
        p.department, p.division, p.unit, p.staffId, p.email, p.notes].join(' ').toLowerCase();
      const g = p.grade + (p.gradeNotes ? `(${p.gradeNotes})` : '');
      const ok = active &&
        (!q || hay.includes(q)) &&
        (!st || p.status === st) &&
        (!highlightGrade || (p.status === 'Kosong' && g === highlightGrade));
      li.classList.toggle('match', !!ok);
      if (ok) { hits++; if (!first) first = li; }
    });
    return { first, hits };
  }

  function focusFirstMatch() {
    const { first, hits } = applyFilter();
    if (first) {
      first.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      toast(`${hits} match${hits === 1 ? '' : 'es'}`);
    } else if (document.body.classList.contains('filtering')) {
      toast('No matches');
    }
  }

  // ---------- Drag & drop ----------
  function clearDropMarks() {
    $$('.drop-before, .drop-after, .drop-into, .drop-unit').forEach((n) =>
      n.classList.remove('drop-before', 'drop-after', 'drop-into', 'drop-unit'));
  }

  function onDragStart(e) {
    const personLi = e.target.closest && e.target.closest('li.person');
    const head = e.target.closest && e.target.closest('.unit-head');
    if (personLi) {
      drag = { kind: 'person', id: personLi.dataset.id };
      personLi.classList.add('dragging');
    } else if (head) {
      drag = { kind: 'unit', id: head.dataset.unitId };
      head.closest('.unit-card').classList.add('dragging');
    } else {
      return;
    }
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', drag.id); // Firefox needs data set
    document.body.classList.add('is-dragging', 'drag-' + drag.kind);
  }

  function onDragEnd() {
    $$('.dragging').forEach((n) => n.classList.remove('dragging'));
    clearDropMarks();
    document.body.classList.remove('is-dragging', 'drag-person', 'drag-unit');
    drag = null;
  }

  /** Works out where the current drag would land, or null if it can't. */
  function dropTarget(e) {
    if (!drag) return null;
    const card = e.target.closest && e.target.closest('.unit-card');
    if (!card) return null;
    const unitId = card.dataset.unitId;

    if (drag.kind === 'unit') {
      if (unitId === drag.id || isDescendant(unitId, drag.id)) return null;
      return { kind: 'unit', unitId, mark: card, cls: 'drop-unit' };
    }

    const li = e.target.closest('li.person');
    if (li && li.dataset.id !== drag.id) {
      const r = li.getBoundingClientRect();
      const after = e.clientY > r.top + r.height / 2;
      return { kind: 'person', unitId, refId: li.dataset.id, after, mark: li, cls: after ? 'drop-after' : 'drop-before' };
    }
    if (li) return { kind: 'person', unitId, refId: null, noop: true, mark: li, cls: '' };
    return { kind: 'person', unitId, refId: null, mark: $('.members', card), cls: 'drop-into' };
  }

  function onDragOver(e) {
    const t = dropTarget(e);
    clearDropMarks();
    if (!t) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (t.cls) t.mark.classList.add(t.cls);
  }

  function onDrop(e) {
    const t = dropTarget(e);
    clearDropMarks();
    if (!t || t.noop) return;
    e.preventDefault();
    if (t.kind === 'person') movePerson(drag.id, t.unitId, t.refId, t.after);
    else moveUnit(drag.id, t.unitId);
  }

  function movePerson(id, unitId, refId, after) {
    const p = personById(id);
    if (!p) return;
    const target = unitById(unitId);
    commit(() => {
      const fromUnit = p.unitId;
      const list = peopleIn(unitId).filter((x) => x.id !== id);
      let idx = refId ? list.findIndex((x) => x.id === refId) : list.length;
      if (idx < 0) idx = list.length;
      else if (refId && after) idx += 1;
      list.splice(idx, 0, p);
      p.unitId = unitId;
      list.forEach((x, i) => { x.order = i; });
      if (fromUnit !== unitId) peopleIn(fromUnit).forEach((x, i) => { x.order = i; });
    }, `${p.name || 'Vacant post'} → ${target.name}`);
  }

  function moveUnit(id, newParentId) {
    const u = unitById(id);
    const parent = unitById(newParentId);
    if (!u || !parent) return;
    commit(() => {
      u.parentId = newParentId;
      u.order = childUnits(newParentId).length + 1;
      childUnits(newParentId).forEach((x, i) => { x.order = i; });
    }, `${u.name} now reports to ${parent.name}`);
  }

  // ---------- Person dialog ----------
  const personDialog = $('#personDialog');
  const personForm = $('#personForm');
  let editingPerson = null; // id or null for new
  let newPersonUnit = null;

  function unitOptions(select, { exclude, includeNone } = {}) {
    select.innerHTML = '';
    if (includeNone) select.appendChild(new Option('— None (top level) —', ''));
    const walk = (u, depth, seen) => {
      if (seen.has(u.id) || (exclude && isDescendant(u.id, exclude))) return;
      seen.add(u.id);
      const label = ' '.repeat(depth) + (TYPE_LABEL[u.type] ? TYPE_LABEL[u.type] + ' ' : '') + u.name;
      select.appendChild(new Option(label, u.id));
      childUnits(u.id).forEach((c) => walk(c, depth + 1, seen));
    };
    const ids = new Set(state.units.map((u) => u.id));
    const seen = new Set();
    state.units.filter((u) => !u.parentId || !ids.has(u.parentId)).sort(byOrder)
      .forEach((r) => walk(r, 0, seen));
  }

  function openPerson(id, unitId) {
    editingPerson = id || null;
    newPersonUnit = unitId || null;
    const p = id ? personById(id) : {
      name: '', position: '', grade: '', gradeNotes: '', status: 'Aktif', role: '',
      staffId: '', email: '', phone: '', joinDate: '', notes: '', unitId,
    };
    $('#personDialogTitle').textContent = id ? 'Edit person' : 'Add person';
    $('#personDelete').hidden = !id;
    unitOptions(personForm.unitId);
    const statusSel = personForm.status;
    if (!statusSel.options.length) STATUSES.forEach((s) => statusSel.appendChild(new Option(s, s)));
    ['name', 'position', 'grade', 'gradeNotes', 'status', 'role', 'staffId', 'email', 'phone', 'joinDate', 'notes', 'unitId']
      .forEach((k) => { personForm[k].value = p[k] ?? ''; });
    updateDerivedFields();
    personDialog.showModal();
    personForm.name.focus();
  }

  function updateDerivedFields() {
    const pl = placementOf(personForm.unitId.value);
    personForm.department.value = pl.department;
    personForm.division.value = [pl.division, pl.unit].filter(Boolean).join(' / ');
  }

  personForm.unitId.addEventListener('change', updateDerivedFields);
  personForm.status.addEventListener('change', () => {
    personForm.name.placeholder = personForm.status.value === 'Kosong' ? 'Vacant post' : 'Full name';
  });

  personForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = personForm;
    const data = {
      name: f.name.value.trim(),
      position: f.position.value.trim(),
      grade: f.grade.value.trim().toUpperCase(),
      gradeNotes: f.gradeNotes.value.trim(),
      status: f.status.value,
      role: f.role.value.trim(),
      staffId: f.staffId.value.trim(),
      email: f.email.value.trim(),
      phone: f.phone.value.trim(),
      joinDate: f.joinDate.value,
      notes: f.notes.value.trim(),
    };
    if (!data.name && data.status !== 'Kosong') {
      f.name.setCustomValidity('Enter a name, or set status to Kosong for a vacant post.');
      f.name.reportValidity();
      return;
    }
    const unitId = f.unitId.value;
    commit(() => {
      if (editingPerson) {
        const p = personById(editingPerson);
        const moved = p.unitId !== unitId;
        Object.assign(p, data);
        if (moved) { p.unitId = unitId; p.order = peopleIn(unitId).length + 1; }
      } else {
        state.people.push({ id: uid('p'), unitId, order: peopleIn(unitId).length, ...data });
      }
    }, editingPerson ? 'Saved' : 'Person added');
    personDialog.close();
  });
  personForm.name.addEventListener('input', () => personForm.name.setCustomValidity(''));

  $('#personCancel').addEventListener('click', () => personDialog.close());
  $('#personDelete').addEventListener('click', () => {
    const p = personById(editingPerson);
    if (!p) return;
    if (!confirm(`Delete "${p.name || 'vacant post'}" from the chart?\nTip: to keep the position, set status to Kosong instead.`)) return;
    commit(() => { state.people = state.people.filter((x) => x.id !== p.id); }, 'Deleted');
    personDialog.close();
  });

  // ---------- Unit dialog ----------
  const unitDialog = $('#unitDialog');
  const unitForm = $('#unitForm');
  let editingUnit = null;
  let newUnitParent = null;

  function openUnit(id, parentId) {
    editingUnit = id || null;
    newUnitParent = parentId ?? null;
    const u = id ? unitById(id) : { name: '', type: 'bahagian', layout: 'row', color: '', parentId };
    $('#unitDialogTitle').textContent = id ? 'Edit unit' : 'Add unit';
    $('#unitDelete').hidden = !id;
    $('#unitAddChild').hidden = !id;
    unitOptions(unitForm.parentId, { exclude: id, includeNone: true });
    unitForm.name.value = u.name;
    unitForm.type.value = u.type;
    unitForm.layout.value = u.layout || 'row';
    unitForm.parentId.value = u.parentId || '';
    unitForm.inherit.checked = !u.color;
    unitForm.color.value = u.color || colorOfParent(u.parentId);
    unitForm.color.disabled = unitForm.inherit.checked;
    unitDialog.showModal();
    unitForm.name.focus();
  }

  function colorOfParent(parentId) {
    const p = parentId && unitById(parentId);
    const c = p ? colorOf(p) : '#d9dee7';
    return /^#[0-9a-f]{6}$/i.test(c) ? c : '#d9dee7';
  }

  unitForm.inherit.addEventListener('change', () => { unitForm.color.disabled = unitForm.inherit.checked; });

  unitForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = {
      name: unitForm.name.value.trim(),
      type: unitForm.type.value,
      layout: unitForm.layout.value,
      parentId: unitForm.parentId.value || null,
      color: unitForm.inherit.checked ? '' : unitForm.color.value,
    };
    if (!data.name) return;
    commit(() => {
      if (editingUnit) {
        const u = unitById(editingUnit);
        if (u.parentId !== data.parentId) data.order = childUnits(data.parentId).length + 1;
        Object.assign(u, data);
      } else {
        state.units.push({ id: uid('u'), order: childUnits(data.parentId).length, ...data });
      }
    }, editingUnit ? 'Unit saved' : 'Unit added');
    unitDialog.close();
  });

  $('#unitCancel').addEventListener('click', () => unitDialog.close());
  $('#unitAddChild').addEventListener('click', () => {
    const parent = editingUnit;
    unitDialog.close();
    openUnit(null, parent);
  });
  $('#unitDelete').addEventListener('click', () => {
    const u = unitById(editingUnit);
    if (!u) return;
    const nPeople = peopleIn(u.id).length;
    const nKids = childUnits(u.id).length;
    if (!u.parentId && (nPeople || nKids)) {
      alert('This is a top-level unit. Move its people and sub-units elsewhere before deleting it.');
      return;
    }
    const parent = unitById(u.parentId);
    const msg = nPeople || nKids
      ? `Delete "${u.name}"?\nIts ${nPeople} people and ${nKids} sub-units will move to "${parent.name}".`
      : `Delete "${u.name}"?`;
    if (!confirm(msg)) return;
    commit(() => {
      peopleIn(u.id).forEach((p) => { p.unitId = u.parentId; p.order = 999 + (p.order || 0); });
      childUnits(u.id).forEach((c) => { c.parentId = u.parentId; });
      state.units = state.units.filter((x) => x.id !== u.id);
      peopleIn(u.parentId).forEach((x, i) => { x.order = i; });
    }, 'Unit deleted');
    unitDialog.close();
  });

  // ---------- Chart details (name & date) ----------
  const metaDialog = $('#metaDialog');
  const metaForm = $('#metaForm');

  function openMeta() {
    const meta = state.meta || {};
    metaForm.title.value = meta.title || '';
    metaForm.period.value = meta.period || '';
    metaForm.updated.value = formatChartDate(meta.updated) || '—';
    metaDialog.showModal();
    metaForm.title.focus();
  }

  metaForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = metaForm.title.value.trim();
    if (!title) return;
    commit(() => {
      state.meta = {
        ...state.meta,
        title,
        period: metaForm.period.value,
      };
    }, 'Chart details saved');
    metaDialog.close();
  });
  $('#metaCancel').addEventListener('click', () => metaDialog.close());
  $('#brandBtn').addEventListener('click', openMeta);

  // ---------- Zoom & pan ----------
  const viewport = $('#viewport');
  const canvas = $('#canvas');

  function setZoom(z, anchor) {
    const old = zoom;
    zoom = Math.min(2, Math.max(0.2, Math.round(z * 100) / 100));
    const ax = anchor ? anchor.x : viewport.clientWidth / 2;
    const ay = anchor ? anchor.y : viewport.clientHeight / 2;
    const cx = (viewport.scrollLeft + ax) / old;
    const cy = (viewport.scrollTop + ay) / old;
    canvas.style.zoom = zoom;
    viewport.scrollLeft = cx * zoom - ax;
    viewport.scrollTop = cy * zoom - ay;
    $('#zoomLabel').textContent = Math.round(zoom * 100) + '%';
    localStorage.setItem(STORAGE_KEY + ':zoom', String(zoom));
  }

  function fit() {
    canvas.style.zoom = 1;
    const tree = $('.tree', canvas);
    const w = tree.scrollWidth + 80;
    const headingEl = $('.chart-heading', canvas);
    const h = tree.scrollHeight + (headingEl ? headingEl.offsetHeight + 28 : 0) + 80;
    const z = Math.min(viewport.clientWidth / w, viewport.clientHeight / h, 1);
    zoom = 1;
    setZoom(z);
    viewport.scrollTo({ left: (viewport.scrollWidth - viewport.clientWidth) / 2, top: 0 });
  }

  $('#zoomIn').addEventListener('click', () => setZoom(zoom + 0.1));
  $('#zoomOut').addEventListener('click', () => setZoom(zoom - 0.1));
  $('#zoomLabel').addEventListener('click', () => setZoom(1));
  $('#zoomFit').addEventListener('click', fit);

  viewport.addEventListener('wheel', (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    const r = viewport.getBoundingClientRect();
    setZoom(zoom * (e.deltaY < 0 ? 1.1 : 0.9), { x: e.clientX - r.left, y: e.clientY - r.top });
  }, { passive: false });

  // Drag the empty background to pan
  let pan = null;
  viewport.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('.unit-card')) return;
    pan = { x: e.clientX, y: e.clientY, l: viewport.scrollLeft, t: viewport.scrollTop };
    viewport.setPointerCapture(e.pointerId);
    viewport.classList.add('panning');
  });
  viewport.addEventListener('pointermove', (e) => {
    if (!pan) return;
    viewport.scrollLeft = pan.l - (e.clientX - pan.x);
    viewport.scrollTop = pan.t - (e.clientY - pan.y);
  });
  const endPan = () => { pan = null; viewport.classList.remove('panning'); };
  viewport.addEventListener('pointerup', endPan);
  viewport.addEventListener('pointercancel', endPan);

  // ---------- Events ----------
  canvas.addEventListener('dragstart', onDragStart);
  canvas.addEventListener('dragend', onDragEnd);
  canvas.addEventListener('dragover', onDragOver);
  canvas.addEventListener('drop', onDrop);
  canvas.addEventListener('dragleave', (e) => { if (!canvas.contains(e.relatedTarget)) clearDropMarks(); });

  canvas.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (btn) {
      const unitId = btn.closest('.unit-card').dataset.unitId;
      if (btn.dataset.action === 'add-person') openPerson(null, unitId);
      if (btn.dataset.action === 'edit-unit') openUnit(unitId);
      return;
    }
    const li = e.target.closest('li.person');
    if (li) openPerson(li.dataset.id);
  });

  canvas.addEventListener('click', (e) => {
    if (e.target.closest('.chart-heading')) openMeta();
  });

  canvas.addEventListener('dblclick', (e) => {
    const head = e.target.closest('.unit-head');
    if (head && !e.target.closest('button')) openUnit(head.dataset.unitId);
  });

  const statusFilter = $('#statusFilter');
  STATUSES.forEach((s) => statusFilter.appendChild(new Option(s, s)));
  let searchTimer;
  $('#search').addEventListener('input', () => {
    clearTimeout(searchTimer);
    highlightGrade = '';
    searchTimer = setTimeout(applyFilter, 120);
  });
  $('#search').addEventListener('keydown', (e) => { if (e.key === 'Enter') focusFirstMatch(); });
  statusFilter.addEventListener('change', () => { highlightGrade = ''; focusFirstMatch(); });

  $('#vacTable').addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-grade]');
    if (!tr) return;
    highlightGrade = highlightGrade === tr.dataset.grade ? '' : tr.dataset.grade;
    $('#search').value = '';
    statusFilter.value = '';
    $$('#vacTable tr').forEach((r) => r.classList.toggle('active', r.dataset.grade === highlightGrade && !!highlightGrade));
    focusFirstMatch();
  });
  $('#statusList').addEventListener('click', (e) => {
    const li = e.target.closest('li[data-status]');
    if (!li) return;
    statusFilter.value = statusFilter.value === li.dataset.status ? '' : li.dataset.status;
    highlightGrade = '';
    focusFirstMatch();
  });

  $('#undoBtn').addEventListener('click', undo);
  $('#addUnitBtn').addEventListener('click', () => openUnit(null, state.units.find((u) => !u.parentId)?.id ?? null));
  $('#panelBtn').addEventListener('click', () => { $('#panel').hidden = !$('#panel').hidden; });
  $('#panelClose').addEventListener('click', () => { $('#panel').hidden = true; });

  // Drop-down menus (More ⋯ and Help): one open at a time, close on outside click / Esc
  [['#menuBtn', '#menuList'], ['#helpBtn', '#helpList']].forEach(([btnSel, listSel]) => {
    $(btnSel).addEventListener('click', (e) => {
      e.stopPropagation();
      const list = $(listSel);
      const show = list.hidden;
      $$('.menu-list').forEach((m) => { m.hidden = true; });
      list.hidden = !show;
    });
  });
  const closeMenus = () => $$('.menu-list').forEach((m) => { m.hidden = true; });
  document.addEventListener('click', closeMenus);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenus();
    if (e.key === 'F1') {
      e.preventDefault();
      const lang = (navigator.language || '').toLowerCase().startsWith('ms') ? 'ms' : 'en';
      window.open('manual.html#' + (localStorage.getItem('orgchart-manual-lang') || lang), '_blank', 'noopener');
    }
  });

  $('#exportBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `orgchart-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('#importBtn').addEventListener('click', () => $('#importFile').click());
  $('#importFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!isValidState(data)) throw new Error('File does not contain "units" and "people" lists.');
      normalizeMeta(data);
      data.people.forEach((p) => { if (!p.id) p.id = uid('p'); if (!STATUSES.includes(p.status)) p.status = 'Aktif'; });
      commit(() => { state = data; }, `Imported ${data.people.length} people`);
    } catch (err) {
      alert('Import failed: ' + err.message);
    }
  });
  $('#printBtn').addEventListener('click', () => { fit(); setTimeout(() => window.print(), 100); });
  $('#resetBtn').addEventListener('click', () => {
    if (!confirm('Replace the current chart with the original data from the PDF? You can undo this.')) return;
    commit(() => { state = window.ORG_SEED.build(); }, 'Reset to PDF data');
    fit();
  });

  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing && !$('dialog[open]')) {
      e.preventDefault();
      undo();
    }
    if (e.key === '/' && !typing && !$('dialog[open]')) {
      e.preventDefault();
      $('#search').focus();
    }
  });

  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY && e.newValue) {
      try { const s = JSON.parse(e.newValue); if (isValidState(s)) { state = s; render(); toast('Updated from another tab'); } } catch { /* ignore */ }
    }
  });

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  // ---------- Boot ----------
  state = load();
  render();
  const savedZoom = Number(localStorage.getItem(STORAGE_KEY + ':zoom'));
  requestAnimationFrame(() => {
    if (savedZoom) {
      setZoom(savedZoom);
      viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
    } else {
      fit();
    }
  });
})();
