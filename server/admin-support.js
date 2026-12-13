'use strict';

(() => {
  const byId = (id) => document.getElementById(id);
  const el = (tag, text) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    return node;
  };
  const button = (text, fn) => {
    const node = el('button', text);
    node.type = 'button';
    node.onclick = fn;
    return node;
  };
  const report = (text, ok = false) => {
    const status = byId('supportStatus');
    status.textContent = text;
    status.className = ok ? 'ok' : 'err';
  };
  const run = (fn) => async (ev) => {
    const control = ev?.submitter || ev?.currentTarget;
    if (control instanceof HTMLButtonElement) control.disabled = true;
    try { await fn(ev); } catch (e) { report(e.message); }
    finally { if (control instanceof HTMLButtonElement) control.disabled = false; }
  };
  let page = 0, query = '', catalog = [], requestId = 0, selectedCharacter;
  async function accounts(next = 0) {
    const data = await api('suporte/contas?' + new URLSearchParams({ q: query, page: next }));
    page = data.page;
    const table = el('table');
    const header = table.createTHead().insertRow();
    for (const title of ['Conta', 'E-mail', 'Personagens', 'Ações']) header.append(el('th', title));
    const rows = table.createTBody();
    for (const account of data.accounts) {
      const row = rows.insertRow();
      row.insertCell().textContent = account.name;
      row.insertCell().textContent = [account.verified && account.email + ' confirmado', account.pending && account.pending + ' pendente'].filter(Boolean).join(' · ') || 'Sem e-mail cadastrado';
      const characters = row.insertCell();
      characters.className = 'row';
      for (const name of account.characters) characters.append(button(name, run(() => character(name))));
      row.insertCell().append(recoveryButton(account.name, account.verified && account.email), emailForm(account));
    }
    byId('accountResults').replaceChildren(data.accounts.length ? table : el('p', 'Nenhuma conta nesta página.'));
    byId('accountPage').textContent = `${data.total} contas · Página ${page + 1} de ${Math.max(1, Math.ceil(data.total / 20))}`;
    byId('prevAccount').disabled = page === 0;
    byId('nextAccount').disabled = (page + 1) * 20 >= data.total;
  }

  function emailForm(account) {
    const box = el('details');
    box.append(el('summary', account.email ? 'Alterar e-mail' : 'Atribuir e-mail'));
    const form = el('form');
    form.className = 'row';
    const emailLabel = el('label', 'Novo e-mail ');
    const email = el('input');
    Object.assign(email, { type: 'email', required: true, maxLength: 254 });
    emailLabel.append(email);
    const reasonLabel = el('label', 'Motivo da alteração ');
    const reason = el('input');
    Object.assign(reason, { required: true, maxLength: 200 });
    reasonLabel.append(reason);
    form.append(emailLabel, reasonLabel, el('button', 'Guardar e-mail'));
    form.onsubmit = run(async (ev) => {
      ev.preventDefault();
      const address = email.value.trim();
      if (!confirm(`Definir ${address} como e-mail de recuperação da conta ${account.name}?`)) return;
      const { msg } = await api('suporte/email', { account: account.name, email: address, reason: reason.value });
      const opened = selectedCharacter;
      await accounts(page);
      if (opened && account.characters.includes(opened)) await character(opened);
      report(msg, true);
    });
    box.append(form);
    return box;
  }

  function recoveryButton(account, email) {
    const recovery = button('Enviar link de recuperação', run(async () => {
      if (!confirm(`Enviar um link de recuperação para ${email}, da conta ${account}?`)) return;
      await api('suporte/reset-senha', { account });
      report('Link de recuperação enviado para ' + email + '.', true);
    }));
    recovery.disabled = !account || !email;
    return recovery;
  }

  function resourceForm(label, action, min, max, mutate) {
    const form = el('form');
    form.className = 'row';
    const field = el('label', label + ' ');
    const amount = el('input');
    Object.assign(amount, { type: 'number', min, max, step: 1, required: true });
    field.append(amount);
    form.append(field, el('button', action));
    form.onsubmit = run(async (ev) => {
      ev.preventDefault();
      await mutate(amount.valueAsNumber);
    });
    return form;
  }

  async function character(name) {
    const currentRequest = ++requestId;
    const s = await api('suporte/personagem?' + new URLSearchParams({ name }));
    if (currentRequest !== requestId) return;
    selectedCharacter = s.name;
    const section = byId('supportCharacter');
    section.hidden = false;
    section.replaceChildren(el('h3', s.name),
      el('p', `${s.vocation} · Nível ${s.level} · ${s.gold} moedas · ${s.map} · ${s.online ? 'Em jogo ou desconectando' : 'Fora do jogo'}`),
      button('Atualizar ficha', run(() => character(name))));
    if (s.account) section.append(
      el('p', `Conta ${s.account} · ${[s.recoveryVerified && s.recoveryEmail + ' confirmado', s.recoveryPending && s.recoveryPending + ' pendente'].filter(Boolean).join(' · ') || 'Sem e-mail cadastrado'}`),
      recoveryButton(s.account, s.recoveryVerified && s.recoveryEmail));
    if (s.online) section.append(el('p', 'Peça ao jogador para sair antes de alterar a ficha.'));
    const why = el('input');
    why.maxLength = 200;
    why.placeholder = 'Ex.: devolução após chamado';
    const reasonLabel = el('label', 'Motivo da alteração ');
    reasonLabel.append(why);
    const mutate = async (action, data) => {
      if (!why.value.trim()) { why.focus(); throw new Error('Informe o motivo da alteração.'); }
      const result = await api('suporte/' + action, { ...data, name, revision: s.revision, reason: why.value });
      await character(name);
      report(result.backup ? result.action + '. Cópia anterior ' + result.backup + '.' : 'Alteração salva.', true);
    };
    if (!s.online) {
      section.append(el('h4', 'Recursos do personagem'), reasonLabel,
        resourceForm('Moedas', 'Adicionar ouro', 1, Number.MAX_SAFE_INTEGER - (s.gold || 0),
          (amount) => mutate('recurso', { resource: 'gold', amount })));
      if (s.level < 5000) section.append(resourceForm('Novo nível', 'Aumentar nível', s.level + 1, 5000,
        (amount) => mutate('recurso', { resource: 'level', amount })));
    }
    const grid = el('div');
    grid.className = 'support-grid';
    for (const [target, title, contents] of [['eq', 'Equipamento', s.equipment], ['bp', 'Mochila', s.inventory],
      ['depot', 'Depósito', s.depot], ['overflow', 'Itens pendentes', s.overflow]]) {
      const detail = el('details');
      detail.append(el('summary', title + ' (' + contents.length + ')'));
      const list = el('ul');
      for (const item of contents) {
        const row = el('li', `${item.quantity} × ${item.name} `);
        if (!s.online) row.append(button('Remover', run(async () => {
          const value = prompt('Quantidade a remover de ' + item.name, String(item.quantity));
          if (value == null) return;
          const quantity = Number(value);
          if (!Number.isInteger(quantity) || quantity < 1 || quantity > item.quantity) throw new Error('Quantidade inválida.');
          await mutate('item', { operation: 'remove', target, slot: target === 'eq' ? item.slot : Number(item.slot), quantity });
        })));
        list.append(row);
      }
      detail.append(list);
      grid.append(detail);
    }
    section.append(grid);
    const chests = el('details');
    chests.append(el('summary', 'Baús de exploração'));
    const chestList = el('ul');
    for (const chest of s.chests) {
      const row = el('li', chest.name + (chest.opened ? ' · Aberto ' : ' · Disponível'));
      if (chest.opened && !s.online) row.append(button('Reabrir', run(async () => {
        if (confirm('Permitir que ' + s.name + ' receba novamente o conteúdo deste baú?')) {
          await mutate('bau', { chest: chest.key });
        }
      })));
      chestList.append(row);
    }
    chests.append(chestList);
    section.append(chests);
    if (s.online) return;
    const grant = el('form');
    grant.className = 'row';
    const item = el('select');
    item.setAttribute('aria-label', 'Item a entregar');
    for (const entry of catalog) item.add(new Option(entry.name, entry.key));
    const target = el('select');
    target.setAttribute('aria-label', 'Destino do item');
    target.add(new Option('Mochila', 'bp'));
    target.add(new Option('Depósito', 'depot'));
    const quantity = el('input');
    Object.assign(quantity, { type: 'number', min: '1', max: '100', value: '1', required: true });
    quantity.setAttribute('aria-label', 'Quantidade');
    const submit = el('button', 'Entregar item');
    grant.append(item, quantity, target, submit);
    grant.onsubmit = run(async (ev) => {
      ev.preventDefault();
      await mutate('item', { operation: 'grant', target: target.value, item: item.value, quantity: quantity.valueAsNumber });
    });
    section.append(el('h4', 'Entregar item'), grant,
      button('Reiniciar personagem', run(async () => {
        const typed = prompt('O personagem voltará ao nível 1 e receberá o equipamento inicial. A mochila, o depósito e o progresso serão reiniciados. Digite o nome exato para continuar.');
        if (typed == null) return;
        if (typed !== s.name) throw new Error('O nome digitado não corresponde ao personagem.');
        await mutate('reset-personagem', { confirm: typed });
      })), button('Restaurar cópia', run(async () => {
        const backup = prompt('Cole o identificador da cópia indicado no histórico do suporte.');
        if (!backup) return;
        const typed = prompt('A ficha atual será substituída pela cópia. Digite o nome exato do personagem.');
        if (typed == null) return;
        if (typed !== s.name) throw new Error('O nome digitado não corresponde ao personagem.');
        await mutate('restaurar-personagem', { confirm: typed, backup: backup.trim() });
      })));
  }

  byId('accountSearch').onsubmit = run((ev) => {
    ev.preventDefault();
    query = ev.currentTarget.elements.query.value.trim();
    return accounts();
  });
  byId('prevAccount').onclick = run(() => accounts(Math.max(0, page - 1)));
  byId('nextAccount').onclick = run(() => accounts(page + 1));
  byId('loadAudit').onclick = run(async () => {
    const { entries } = await api('suporte/auditoria');
    const rows = entries.map((entry) => el('li', [
      new Date(entry.at).toLocaleString(), entry.target, entry.action, entry.item, entry.quantity,
      entry.previous != null ? entry.previous + ' → ' + entry.current : '', entry.chest, entry.reason, entry.backup && 'Cópia ' + entry.backup,
    ].filter(Boolean).join(' · ')));
    byId('supportAudit').replaceChildren(...(rows.length ? rows : [el('li', 'Nenhuma alteração registrada.')]));
  });
  window.loadSupport = async () => {
    selectedCharacter = undefined;
    catalog = (await api('suporte/catalogo')).items.sort((a, b) => a.name.localeCompare(b.name, 'pt'));
    byId('support').hidden = false;
    await accounts();
  };
})();
