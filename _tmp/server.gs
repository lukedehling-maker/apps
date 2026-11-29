
// ===================== Sammlung (Instagram/Pinterest) und Training =====================
// Geteilte Videos und Bilder werden als Link gespeichert, sortiert nach Thema und Kategorie.
// Themen und Kategorien legst du in den Einstellungen selbst an (gespeichert in SAMMLUNG_STRUKTUR).
// Themen mit "Training" haben zusätzlich Pläne (SAMMLUNG_PLAENE) mit festen Tagen oder einem Wochenziel.
// Einträge und Erledigt-Haken stehen in der Tabelle "Mein Manager – Sammlung" (SAMMLUNG_TABELLE).
const SML_START = [{
  id: 'sport', name: 'Sport', training: true,
  kategorien: ['Rücken', 'Bauch', 'Beine', 'Oberkörper', 'Mobilität', 'Ausdauer'].map(function (k, i) { return { id: 'k' + (i + 1), name: k }; })
}];

function smlTabelle_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('SAMMLUNG_TABELLE');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) { /* neu anlegen */ } }
  const ss = SpreadsheetApp.create('Mein Manager – Sammlung');
  const e = ss.getSheets()[0];
  e.setName('Eintraege');
  e.getRange(1, 1, 1, 10).setValues([['ID', 'Gespeichert', 'Quelle', 'Link', 'Titel', 'Thema', 'Kategorie', 'Notiz', 'Menge', 'Favorit']]).setFontWeight('bold');
  e.setFrozenRows(1);
  const d = ss.insertSheet('Erledigt');
  d.getRange(1, 1, 1, 3).setValues([['Datum', 'Plan', 'Eintrag']]).setFontWeight('bold');
  d.setFrozenRows(1);
  props.setProperty('SAMMLUNG_TABELLE', ss.getId());
  return ss;
}

function smlZone_() { return (typeof EINSTELLUNGEN !== 'undefined' && EINSTELLUNGEN.zeitzone) || 'Europe/Berlin'; }
function smlHeute_() { return Utilities.formatDate(new Date(), smlZone_(), 'yyyy-MM-dd'); }
function smlTagText_(w) { return w instanceof Date ? Utilities.formatDate(w, smlZone_(), 'yyyy-MM-dd') : String(w || ''); }
function smlMontag_(tag) {
  const t = tag.split('-').map(Number);
  const d = new Date(Date.UTC(t[0], t[1] - 1, t[2], 12));
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return Utilities.formatDate(d, 'UTC', 'yyyy-MM-dd');
}
function smlId_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 10); }

function smlStruktur_() {
  try {
    const s = JSON.parse(PropertiesService.getScriptProperties().getProperty('SAMMLUNG_STRUKTUR') || 'null');
    if (s && s.length) return s;
  } catch (e) { /* Startwerte */ }
  return SML_START;
}
function smlPlaene_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('SAMMLUNG_PLAENE') || '[]') || []; }
  catch (e) { return []; }
}
function smlPlaeneSichern_(plaene) { PropertiesService.getScriptProperties().setProperty('SAMMLUNG_PLAENE', JSON.stringify(plaene)); }

function smlZeile_(blatt, id) {
  if (!id || blatt.getLastRow() < 2) return 0;
  const f = blatt.getRange(2, 1, blatt.getLastRow() - 1, 1).createTextFinder(String(id)).matchEntireCell(true).findNext();
  return f ? f.getRow() : 0;
}

function smlQuelle_(link) {
  if (/instagram\.com/i.test(link)) return 'instagram';
  if (/pinterest\.|pin\.it/i.test(link)) return 'pinterest';
  return 'link';
}

// Kurzlinks (pin.it) auf den echten Beitrag auflösen, damit die Vorschau im Manager klappt
function smlLinkAufloesen_(link) {
  let url = String(link || '').trim();
  for (let i = 0; i < 5 && /pin\.it\/|\/url_shortener\//i.test(url); i++) {
    try {
      const r = UrlFetchApp.fetch(url, { followRedirects: false, muteHttpExceptions: true });
      const h = r.getHeaders();
      const ziel = h['Location'] || h['location'];
      if (!ziel) break;
      url = ziel;
    } catch (e) { break; }
  }
  if (/instagram\.com|pinterest\./i.test(url)) url = url.split('?')[0].split('#')[0];
  return url;
}

// Alles für die Anzeige: Themen, Einträge (neueste zuerst), Pläne und die Haken dieser Woche
function sammlungLaden() {
  const ss = smlTabelle_();
  const e = ss.getSheetByName('Eintraege');
  const eintraege = [];
  if (e.getLastRow() > 1) {
    e.getRange(2, 1, e.getLastRow() - 1, 10).getValues().forEach(function (r) {
      if (!r[0]) return;
      eintraege.push({
        id: String(r[0]), datum: smlTagText_(r[1]), quelle: String(r[2]), link: String(r[3]), titel: String(r[4]),
        thema: String(r[5]), kategorie: String(r[6]), notiz: String(r[7]), menge: String(r[8]), favorit: r[9] === true || String(r[9]) === 'ja'
      });
    });
  }
  eintraege.reverse();
  const heute = smlHeute_();
  const montag = smlMontag_(heute);
  const d = ss.getSheetByName('Erledigt');
  const erledigt = [];
  if (d.getLastRow() > 1) {
    d.getRange(2, 1, d.getLastRow() - 1, 3).getValues().forEach(function (r) {
      const tag = smlTagText_(r[0]);
      if (tag >= montag) erledigt.push({ tag: tag, plan: String(r[1]), eintrag: String(r[2]) });
    });
  }
  return { heute: heute, montag: montag, themen: smlStruktur_(), eintraege: eintraege, plaene: smlPlaene_(), erledigt: erledigt };
}

// Neu anlegen (ohne id) oder ändern (mit id)
function sammlungEintragSpeichern(x) {
  x = x || {};
  const ss = smlTabelle_();
  const e = ss.getSheetByName('Eintraege');
  const z = x.id ? smlZeile_(e, x.id) : 0;
  const link = z ? String(x.link || '').trim() : smlLinkAufloesen_(x.link);
  if (!/^https?:\/\//i.test(link)) throw new Error('Kein gültiger Link gefunden.');
  const titel = String(x.titel || '').trim();
  if (!titel) throw new Error('Bitte einen Titel eingeben.');
  const zeile = [x.id || smlId_(), x.datum || smlHeute_(), smlQuelle_(link), link, titel, String(x.thema || ''), String(x.kategorie || ''),
    String(x.notiz || '').trim(), String(x.menge || '').trim(), x.favorit ? 'ja' : ''];
  if (z) e.getRange(z, 1, 1, 10).setValues([zeile]);
  else e.appendRow(zeile);
  e.getRange(z || e.getLastRow(), 2).setNumberFormat('@').setValue(zeile[1]);
  return sammlungLaden();
}

function sammlungFavorit(id) {
  const e = smlTabelle_().getSheetByName('Eintraege');
  const z = smlZeile_(e, id);
  if (z) {
    const c = e.getRange(z, 10);
    c.setValue(String(c.getValue()) === 'ja' ? '' : 'ja');
  }
  return sammlungLaden();
}

function sammlungEintragLoeschen(id) {
  const e = smlTabelle_().getSheetByName('Eintraege');
  const z = smlZeile_(e, id);
  if (z) e.deleteRow(z);
  const plaene = smlPlaene_();
  plaene.forEach(function (p) { p.uebungen = (p.uebungen || []).filter(function (u) { return u !== id; }); });
  smlPlaeneSichern_(plaene);
  return sammlungLaden();
}

// Themen und Kategorien aus den Einstellungen
function sammlungStrukturSpeichern(themen) {
  if (!Array.isArray(themen)) throw new Error('Ungültige Themen.');
  const sauber = themen.map(function (t) {
    return {
      id: String(t.id || smlId_()), name: String(t.name || '').trim() || 'Ohne Namen', training: !!t.training,
      kategorien: (t.kategorien || []).filter(function (k) { return String(k.name || '').trim(); })
        .map(function (k) { return { id: String(k.id || smlId_()), name: String(k.name).trim() }; })
    };
  });
  PropertiesService.getScriptProperties().setProperty('SAMMLUNG_STRUKTUR', JSON.stringify(sauber));
  return sammlungLaden();
}

function sammlungPlanSpeichern(p) {
  p = p || {};
  const name = String(p.name || '').trim();
  if (!name) throw new Error('Bitte einen Namen für den Plan eingeben.');
  const plan = {
    id: String(p.id || smlId_()), name: name,
    uebungen: (p.uebungen || []).map(String),
    tage: (p.tage || []).map(Number).filter(function (t) { return t >= 1 && t <= 7; }).sort(),
    proWoche: Math.max(0, Math.min(14, Number(p.proWoche) || 0))
  };
  const plaene = smlPlaene_().filter(function (x) { return x.id !== plan.id; });
  const alt = smlPlaene_().map(function (x) { return x.id; }).indexOf(plan.id);
  if (alt >= 0) plaene.splice(alt, 0, plan); else plaene.push(plan);
  smlPlaeneSichern_(plaene);
  return sammlungLaden();
}

function sammlungPlanLoeschen(id) {
  smlPlaeneSichern_(smlPlaene_().filter(function (p) { return p.id !== id; }));
  return sammlungLaden();
}

// Haken setzen oder entfernen. eintrag = Übungs-ID oder "*" für "Training an diesem Tag gemacht"
function sammlungAbhaken(tag, plan, eintrag, an) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = smlTabelle_().getSheetByName('Erledigt');
    if (d.getLastRow() > 1) {
      const werte = d.getRange(2, 1, d.getLastRow() - 1, 3).getValues();
      for (let i = werte.length - 1; i >= 0; i--) {
        if (smlTagText_(werte[i][0]) === tag && String(werte[i][1]) === plan && String(werte[i][2]) === eintrag) d.deleteRow(i + 2);
      }
    }
    if (an) {
      d.appendRow([tag, plan, eintrag]);
      d.getRange(d.getLastRow(), 1).setNumberFormat('@').setValue(tag);
    }
  } finally { lock.releaseLock(); }
  return sammlungLaden();
}
