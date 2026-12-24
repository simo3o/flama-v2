/* =========================================================
   RENDERING: VOLUME
   ========================================================= */
function renderVolume() {
  const today = toYMD(new Date());
  const refDate = selectedDate || today;
  const weekly = computeWeeklyVolume(refDate);
  const acr = computeAcuteChronicRatio(refDate);
  const mono = computeMonotony(refDate);
  const strain = computeStrain(refDate);
  const bars = [];
  for (let w = 7; w >= 0; w--) bars.push(computeWeeklyVolume(addDaysYMD(refDate, -w * 7)).totalKg);
  const maxBar = Math.max(...bars, 1);
  const panel = document.getElementById('volumePanel');
  if (panel) {
    const acrCls = acr === null ? '' : (acr < 0.8 ? 'warn' : acr > 1.3 ? 'danger' : '');
    const monoCls = mono === null ? '' : (mono > 2.0 ? 'danger' : '');
    panel.innerHTML = `
      <div class="small-note" style="margin-bottom:6px;">Referència: ${formatDateCatalan(refDate)}</div>
      <div class="ratio-grid">
        <div class="ratio-box"><div class="ratio-lbl">Volum setmanal</div><div class="ratio-num">${weekly.totalKg} kg</div><div class="ratio-ref">${weekly.sessions} sessions</div></div>
        <div class="ratio-box"><div class="ratio-lbl">Ratio agut:crònic</div><div class="ratio-num">${acr !== null ? acr.toFixed(2) : '—'}</div><div class="ratio-ref ${acrCls}">${acr !== null ? (acr < 0.8 ? 'Baix (recuperació)' : acr > 1.3 ? 'Alt (risc)' : 'Òptim 0.8-1.3') : 'Sense dades'}</div></div>
        <div class="ratio-box"><div class="ratio-lbl">Monotonia</div><div class="ratio-num">${mono !== null ? mono.toFixed(2) : '—'}</div><div class="ratio-ref ${monoCls}">${mono !== null ? (mono > 2.0 ? 'Alta (risc)' : 'Òptim <2.0') : 'Sense dades'}</div></div>
        <div class="ratio-box"><div class="ratio-lbl">Strain</div><div class="ratio-num">${strain !== null ? Math.round(strain) : '—'}</div><div class="ratio-ref">Òptim 500-1000 UA</div></div>
      </div>
      <div class="form-label" style="margin-top:12px;">Volum últimes 8 setmanes:</div>
      <div class="vol-bar">${bars.map((b, i) => b > 0 ? `<div class="vol-bar-col" style="height:${Math.max(4, (b/maxBar)*100)}%;" title="Setmana -${7-i}: ${b} kg"></div>` : `<div class="vol-bar-col empty" style="height:4%;" title="Sense dades"></div>`).join('')}</div>
      <div class="small-note" style="text-align:center; margin-top:4px;">-7 setmanes → avui</div>
    `;
  }
  loadWellnessForm(refDate);
  const readinessPanel = document.getElementById('readinessPanel');
  if (readinessPanel) {
    const r = getReadinessFactor(refDate);
    const rpe = getRpeFactor(refDate);
    const age = getAgeFactor();
    const ctx = getProgramContext(refDate);
    readinessPanel.innerHTML = `
      <div class="ratio-grid">
        <div class="ratio-box"><div class="ratio-lbl">Readiness</div><div class="ratio-num">${(r*100).toFixed(0)}%</div><div class="ratio-ref ${r >= 0.95 ? '' : r >= 0.85 ? '' : 'warn'}">${r >= 0.95 ? 'Òptim' : r >= 0.85 ? 'Bo' : 'Baix'}</div></div>
        <div class="ratio-box"><div class="ratio-lbl">RPE factor</div><div class="ratio-num">${(rpe*100).toFixed(0)}%</div><div class="ratio-ref">${rpe > 1 ? 'Pujar càrrega' : rpe < 1 ? 'Baixar càrrega' : 'Mantenir'}</div></div>
        <div class="ratio-box"><div class="ratio-lbl">Age factor</div><div class="ratio-num">${(age*100).toFixed(0)}%</div><div class="ratio-ref">Volum ajustat edat</div></div>
        <div class="ratio-box"><div class="ratio-lbl">Macro bonus</div><div class="ratio-num">+${ctx.macroBonus}%</div><div class="ratio-ref">${ctx.totalSessions} sessions</div></div>
      </div>
    `;
  }
  const adaptationPanel = document.getElementById('adaptationPanel');
  if (adaptationPanel) {
    const enabled = appState.adaptation.enabled === true;
    const autoMinor = appState.adaptation.settings?.autoMinorChanges === true || appState.adaptation.autoMinorChanges === true;
    const pending = appState.adaptation.pending?.[refDate];
    const latest = appState.adaptation.history?.[refDate] || (enabled ? buildAdaptationDecision(refDate) : null);
    adaptationPanel.innerHTML = `
      <div class="form-group"><label><input type="checkbox" ${enabled?'checked':''} onchange="configureAdaptation(this.checked, document.getElementById('autoMinorAdapt').checked)"> Activar motor d'adaptació</label></div>
      <div class="form-group"><label><input id="autoMinorAdapt" type="checkbox" ${autoMinor?'checked':''} onchange="configureAdaptation(document.querySelector('#adaptationPanel input[type=checkbox]').checked, this.checked)"> Aplicar automàticament ajustos menors (-5%)</label></div>
      <div class="small-note">Els ajustos importants sempre requereixen confirmació. El motor no augmenta automàticament la càrrega.</div>
      ${!enabled ? '<div class="small-note" style="margin-top:8px;">Activa el motor per generar recomanacions.</div>' : ''}
      ${pending ? `<div class="card" style="margin-top:10px;padding:12px;"><strong>Cal confirmar: ${pending.title}</strong><div class="small-note">${pending.reasons.join(' · ')}</div><div class="action-row" style="margin-top:8px;"><button class="btn btn-primary btn-sm" onclick="applyAdaptation('${refDate}',true)">Aplicar ajust</button><button class="btn btn-outlined btn-sm" onclick="applyAdaptation('${refDate}',false)">Rebutjar</button></div></div>` : ''}
      ${latest && !pending ? `<div class="small-note" style="margin-top:8px;"><strong>${latest.title}</strong>${latest.readiness!==null?` · Readiness ${latest.readiness}/100`:''}${latest.ratio!==null?` · Ratio sRPE ${latest.ratio.toFixed(2)}`:''}<br>${(latest.reasons||[]).join(' · ')}</div>` : ''}
      <div class="small-note" style="margin-top:10px;"><strong>Revisió setmanal:</strong> ${Array.from({length:7},(_,i)=>appState.wellness[addDaysYMD(refDate,-i)]).filter(Boolean).length} dies amb dades de benestar · ${Array.from({length:7},(_,i)=>getDailySrpe(addDaysYMD(refDate,-i))).reduce((a,b)=>a+b,0)} UA sRPE acumulades en 7 dies. La tendència es mostra com a suport, no com a diagnòstic.</div>
    `;
  }
}

