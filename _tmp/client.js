
  // ===================== Sammlung (Instagram/Pinterest) und Training =====================
  var SML = null, SML_ZEIT = 0, SML_THEMA = null, SML_KAT = '', SML_SUCHE = '', SML_FAV = false;
  var SML_DETAIL = null, SML_EDIT = false, SML_LOESCH = null, SML_FORM = null, SML_TEILEN = null, SML_EINST = null;
  var TR_EDIT = null, TR_LOESCH = false, TR_KAT = '';
  var SML_WT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

  function smlSetzen(v) {
    SML = v; SML_ZEIT = Date.now();
    try { merken('sammlung_v1', JSON.stringify(v)); } catch (e) {}
  }
  function smlLaden(stumm, danach) {
    if (!SML) { try { var alt = holen('sammlung_v1'); if (alt) SML = JSON.parse(alt); } catch (e) {} }
    if (!stumm) melden('Lädt …');
    google.script.run
      .withSuccessHandler(function (v) {
        var warLeer = !SML;
        smlSetzen(v);
        if (!stumm) melden('');
        if (danach) return danach();
        if (ansicht === 'start' || (ansicht === 'sammlung' && !SML_EDIT) || (ansicht === 'training' && !TR_EDIT) ||
            (warLeer && (ansicht === 'teilen' || ansicht === 'sammlungeinst'))) zeigen();
      })
      .withFailureHandler(stumm ? function () {} : fehlschlag)
      .sammlungLaden();
  }
  function smlHintergrund() { if (!SML_ZEIT || Date.now() - SML_ZEIT > 10 * 60 * 1000) smlLaden(true); }
  function smlSpeichern(funktion, argumente, meldung, danach) {
    melden('Speichert …');
    var r = google.script.run
      .withSuccessHandler(function (v) { smlSetzen(v); if (danach) danach(); zeigen(); melden(meldung, 1800); })
      .withFailureHandler(fehlschlag);
    r[funktion].apply(r, argumente);
  }
  function smlNeueId() { return 'x' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }
  function smlThema(id) { return SML ? (SML.themen || []).filter(function (t) { return t.id === id; })[0] || null : null; }
  function smlKatName(thId, kId) {
    var t = smlThema(thId);
    var k = t && (t.kategorien || []).filter(function (x) { return x.id === kId; })[0];
    return k ? k.name : 'Ohne Kategorie';
  }
  function smlEintrag(id) { return SML ? SML.eintraege.filter(function (e) { return e.id === id; })[0] || null : null; }
  function smlIstTraining(e) { var t = e && smlThema(e.thema); return !!(t && t.training); }
  function smlQuelleName(q) { return q === 'instagram' ? 'Instagram' : q === 'pinterest' ? 'Pinterest' : 'Browser'; }
  function smlEinbettung(link) {
    var m = String(link).match(/instagram\.com\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]+)/i);
    if (m) return { url: 'https://www.instagram.com/' + (m[1].toLowerCase() === 'p' ? 'p' : 'reel') + '/' + m[2] + '/embed/', hoehe: 620 };
    m = String(link).match(/pinterest\.[a-z.]+\/pin\/(?:[\w-]*--)?(\d+)/i);
    if (m) return { url: 'https://assets.pinterest.com/ext/embed.html?id=' + m[1], hoehe: 560 };
    return null;
  }
  function smlIkon(e) {
    var bild = e.quelle === 'pinterest';
    return '<span class="sml-ik ' + esc(e.quelle) + '" aria-hidden="true">' + (bild ? '◫' : '▶') + '</span>';
  }

  // ---------- Sammlung: Liste ----------
  function sammlungOeffnen(thema) {
    ansicht = 'sammlung'; SML_DETAIL = null; SML_EDIT = false; SML_LOESCH = null; SML_KAT = ''; SML_SUCHE = ''; SML_FAV = false;
    if (thema) SML_THEMA = thema;
    window.scrollTo(0, 0);
    if (!SML) { try { var alt = holen('sammlung_v1'); if (alt) SML = JSON.parse(alt); } catch (e) {} }
    zeigen();
    smlLaden(!!SML);
  }
  function smlThemaWahl(id) { SML_THEMA = id; SML_KAT = ''; SML_FAV = false; zeigen(); }
  function smlKatWahl(id) { SML_KAT = id; SML_FAV = false; zeigen(); }
  function smlFavWahl() { SML_FAV = !SML_FAV; SML_KAT = ''; zeigen(); }

  function smlZeigen() {
    var kopf = document.getElementById('kopf'), inh = document.getElementById('inhalt');
    if (!SML) { kopf.innerHTML = kopfHtml('Sammlung', 'Videos und Bilder', ''); inh.innerHTML = '<div class="laden">Wird geladen …</div>'; return; }
    if (SML_DETAIL) return smlDetailZeigen();
    if (!SML_THEMA || !smlThema(SML_THEMA)) SML_THEMA = SML.themen.length ? SML.themen[0].id : null;
    var th = smlThema(SML_THEMA);
    kopf.innerHTML = kopfHtml('Sammlung', SML.eintraege.length === 1 ? '1 Beitrag gespeichert' : SML.eintraege.length + ' Beiträge gespeichert', '');
    var h = '<div class="chips nav-chips">' + SML.themen.map(function (t) {
      var n = SML.eintraege.filter(function (e) { return e.thema === t.id; }).length;
      return '<button class="chip' + (t.id === SML_THEMA ? ' aktiv' : '') + '" data-id="' + esc(t.id) + '" onclick="smlThemaWahl(this.dataset.id)">' +
        esc(t.name) + '<span class="chip-zahl">' + n + '</span></button>';
    }).join('') + '</div>';
    if (!th) { inh.innerHTML = h + '<div class="leer">Lege zuerst unter Mehr → Einstellungen → Sammlung ein Thema an.</div>'; return; }
    h += '<input type="search" id="smlSuche" placeholder="Titel oder Notiz durchsuchen …" value="' + esc(SML_SUCHE) + '">';
    h += '<div class="chips" style="margin-top:10px"><button class="chip' + (!SML_KAT && !SML_FAV ? ' aktiv' : '') + '" onclick="smlKatWahl(\'\')">Alle</button>' +
      '<button class="chip' + (SML_FAV ? ' aktiv' : '') + '" onclick="smlFavWahl()">★ Favoriten</button>' +
      (th.kategorien || []).map(function (k) {
        return '<button class="chip' + (SML_KAT === k.id ? ' aktiv' : '') + '" data-id="' + esc(k.id) + '" onclick="smlKatWahl(this.dataset.id)">' + esc(k.name) + '</button>';
      }).join('') + '</div>';
    h += '<div id="smlListe">' + smlListeHtml() + '</div>';
    if (th.training) h += '<div class="g-neu"><button onclick="trainingOeffnen()">Pläne und Training ›</button></div>';
    h += '<div class="leer sml-tipp">Neues speichern: In Instagram oder Pinterest auf „Teilen“ und dann auf „Mein Manager“ tippen.</div>';
    inh.innerHTML = h;
    var f = document.getElementById('smlSuche');
    if (f) f.addEventListener('input', function () { SML_SUCHE = f.value; document.getElementById('smlListe').innerHTML = smlListeHtml(); });
  }

  function smlListeHtml() {
    var such = SML_SUCHE.trim().toLowerCase();
    var liste = SML.eintraege.filter(function (e) {
      if (e.thema !== SML_THEMA) return false;
      if (SML_FAV && !e.favorit) return false;
      if (SML_KAT && e.kategorie !== SML_KAT) return false;
      if (such && (e.titel + ' ' + e.notiz + ' ' + e.menge).toLowerCase().indexOf(such) === -1) return false;
      return true;
    });
    if (!liste.length) return '<div class="leer" style="margin-top:8px">' + (such ? 'Nichts gefunden.' : 'Hier ist noch nichts gespeichert.') + '</div>';
    return '<div class="g-box">' + liste.map(function (e) {
      var sub = [SML_KAT ? '' : smlKatName(e.thema, e.kategorie), e.menge].filter(Boolean).map(esc).join(' · ');
      return '<button class="sml-zeile" data-id="' + esc(e.id) + '" onclick="smlDetailOeffnen(this.dataset.id)">' + smlIkon(e) +
        '<span class="g-eintrag-text"><span class="g-eintrag-titel">' + esc(e.titel) + (e.favorit ? ' <span class="sml-stern">★</span>' : '') + '</span>' +
        (sub ? '<span class="g-eintrag-sub">' + sub + '</span>' : '') +
        (e.notiz ? '<span class="g-eintrag-sub sml-notiz-kurz">' + esc(e.notiz) + '</span>' : '') + '</span>' +
        '<span class="mehr-pfeil">›</span></button>';
    }).join('') + '</div>';
  }

  // ---------- Sammlung: ein Beitrag ----------
  function smlDetailOeffnen(id) {
    var e = smlEintrag(id);
    if (!e) return;
    ansicht = 'sammlung'; SML_DETAIL = id; SML_EDIT = false; SML_LOESCH = null; SML_THEMA = e.thema;
    window.scrollTo(0, 0); zeigen();
  }
  function smlZurListe() { SML_DETAIL = null; SML_EDIT = false; SML_LOESCH = null; zeigen(); }

  function smlDetailZeigen() {
    var e = smlEintrag(SML_DETAIL);
    if (!e) { SML_DETAIL = null; return smlZeigen(); }
    var th = smlThema(e.thema);
    document.getElementById('kopf').innerHTML = kopfHtml(e.titel, (th ? th.name + ' · ' : '') + smlKatName(e.thema, e.kategorie), '');
    var inh = document.getElementById('inhalt');
    if (SML_EDIT) {
      inh.innerHTML = smlFormularHtml(e, 'smlBearbeitenSpeichern()', 'smlBearbeitenAbbruch()');
      return;
    }
    var em = smlEinbettung(e.link);
    var h = em ? '<div class="sml-einbettung"><iframe src="' + esc(em.url) + '" style="height:' + em.hoehe + 'px" loading="lazy" allowfullscreen ' +
      'allow="autoplay; encrypted-media; picture-in-picture; clipboard-write" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>' : '';
    h += '<div class="karte">' +
      (e.menge ? '<div class="tl-sub">Umfang</div><div class="tl-titel" style="margin-bottom:8px">' + esc(e.menge) + '</div>' : '') +
      (e.notiz ? '<div class="sml-notiz">' + esc(e.notiz) + '</div>' : '<div class="leer">Keine Notiz.</div>') + '</div>';
    h += '<div class="zeile"><a class="sekundaer sml-knopf" href="' + esc(e.link) + '" target="_blank" rel="noopener">In ' + smlQuelleName(e.quelle) + ' öffnen ↗</a>' +
      '<button class="sekundaer" data-id="' + esc(e.id) + '" onclick="smlFavorit(this.dataset.id)">' + (e.favorit ? '★ Favorit' : '☆ Favorit') + '</button></div>';
    h += '<div class="zeile"><button class="sekundaer" onclick="smlBearbeiten()">Bearbeiten</button>' +
      '<button class="gefahr' + (SML_LOESCH === e.id ? ' sicher' : '') + '" data-id="' + esc(e.id) + '" onclick="smlLoeschen(this.dataset.id)">' +
      (SML_LOESCH === e.id ? 'Wirklich löschen?' : 'Löschen') + '</button></div>';
    if (!em) h += '<div class="leer" style="margin-top:10px">Für diesen Link gibt es keine Vorschau im Manager.</div>';
    inh.innerHTML = h;
  }
  function smlFavorit(id) { smlSpeichern('sammlungFavorit', [id], 'Gespeichert'); }
  function smlLoeschen(id) {
    if (SML_LOESCH !== id) { SML_LOESCH = id; return zeigen(); }
    smlSpeichern('sammlungEintragLoeschen', [id], 'Gelöscht', function () { SML_DETAIL = null; SML_LOESCH = null; });
  }
  function smlBearbeiten() { SML_EDIT = true; zeigen(); }
  function smlBearbeitenAbbruch() { SML_EDIT = false; zeigen(); }
  function smlBearbeitenSpeichern() {
    var e = smlEintrag(SML_DETAIL), f = smlFormDaten();
    if (!e || !f) return;
    f.id = e.id; f.link = e.link; f.datum = e.datum; f.favorit = e.favorit;
    smlSpeichern('sammlungEintragSpeichern', [f], 'Gespeichert', function () { SML_EDIT = false; });
  }

  // ---------- Formular (Teilen und Bearbeiten) ----------
  function smlFormularHtml(x, speichern, abbrechen) {
    var erstes = SML.themen[0] ? SML.themen[0].id : '';
    SML_FORM = { thema: smlThema(x.thema) ? x.thema : erstes, kategorie: x.kategorie || '' };
    var h = '<div class="karte">';
    if (x.link) h += '<div class="tl-sub sml-link">' + esc(smlQuelleName(/instagram/i.test(x.link) ? 'instagram' : /pin/i.test(x.link) ? 'pinterest' : '')) + ' · ' + esc(x.link) + '</div>';
    h += '<input type="text" id="smlTitel" placeholder="Titel, z. B. Vogel-Hund oder Kalk im Bad" value="' + esc(x.titel || '') + '">';
    h += '<div class="tl-tag">Thema</div><div class="chips" id="smlFThemen">' + smlFThemenHtml() + '</div>';
    h += '<div class="tl-tag">Kategorie</div><div class="chips" id="smlFKats">' + smlFKatsHtml() + '</div>';
    h += '<div id="smlFMenge"' + (smlFormIstTraining() ? '' : ' style="display:none"') + '><div class="tl-tag">Umfang (optional)</div>' +
      '<input type="text" id="smlMenge" placeholder="z. B. 3 × 12 oder 45 Sek." value="' + esc(x.menge || '') + '"></div>';
    h += '<div class="tl-tag">Notiz (optional)</div><textarea id="smlNotiz" placeholder="Das Wichtigste in einer Zeile, z. B. Backpulver + Essig, 10 Min. einwirken">' + esc(x.notiz || '') + '</textarea>';
    h += '<div class="zeile"><button class="primaer" onclick="' + speichern + '">Speichern</button><button class="sekundaer" onclick="' + abbrechen + '">Abbrechen</button></div></div>';
    return h;
  }
  function smlFormIstTraining() { var t = smlThema(SML_FORM.thema); return !!(t && t.training); }
  function smlFThemenHtml() {
    if (!SML.themen.length) return '<div class="leer">Noch keine Themen – lege sie unter Einstellungen → Sammlung an.</div>';
    return SML.themen.map(function (t) {
      return '<button class="chip' + (SML_FORM.thema === t.id ? ' aktiv' : '') + '" data-id="' + esc(t.id) + '" onclick="smlFThema(this.dataset.id)">' + esc(t.name) + '</button>';
    }).join('');
  }
  function smlFKatsHtml() {
    var t = smlThema(SML_FORM.thema);
    var ks = t ? t.kategorien || [] : [];
    if (!ks.length) return '<div class="leer">Dieses Thema hat noch keine Kategorien.</div>';
    return ks.map(function (k) {
      return '<button class="chip' + (SML_FORM.kategorie === k.id ? ' aktiv' : '') + '" data-id="' + esc(k.id) + '" onclick="smlFKat(this.dataset.id)">' + esc(k.name) + '</button>';
    }).join('');
  }
  function smlFThema(id) {
    if (SML_FORM.thema !== id) SML_FORM.kategorie = '';
    SML_FORM.thema = id;
    document.getElementById('smlFThemen').innerHTML = smlFThemenHtml();
    document.getElementById('smlFKats').innerHTML = smlFKatsHtml();
    document.getElementById('smlFMenge').style.display = smlFormIstTraining() ? '' : 'none';
  }
  function smlFKat(id) { SML_FORM.kategorie = SML_FORM.kategorie === id ? '' : id; document.getElementById('smlFKats').innerHTML = smlFKatsHtml(); }
  function smlFormDaten() {
    var titel = document.getElementById('smlTitel').value.trim();
    if (!titel) { melden('Bitte einen Titel eingeben.', 2200); document.getElementById('smlTitel').focus(); return null; }
    if (!SML_FORM.thema) { melden('Bitte ein Thema wählen.', 2200); return null; }
    var t = smlThema(SML_FORM.thema);
    if (t && (t.kategorien || []).length && !SML_FORM.kategorie) { melden('Bitte eine Kategorie wählen.', 2200); return null; }
    return {
      titel: titel, thema: SML_FORM.thema, kategorie: SML_FORM.kategorie,
      menge: smlFormIstTraining() ? document.getElementById('smlMenge').value.trim() : '',
      notiz: document.getElementById('smlNotiz').value.trim()
    };
  }

  // ---------- Teilen aus Instagram/Pinterest ----------
  function smlLinkAusText(text) {
    var m = String(text || '').match(/https?:\/\/[^\s"'<>]+/i);
    return m ? m[0].replace(/[).,!?]+$/, '') : '';
  }
  function teilenOeffnen(roh, titel) {
    var link = smlLinkAusText(roh) || smlLinkAusText(titel);
    if (!link) { melden('Im geteilten Inhalt war kein Link.', 3000); return; }
    var t = String(titel || '').trim();
    if (smlLinkAusText(t) || t.length > 80) t = '';
    SML_TEILEN = { link: link, titel: t };
    ansicht = 'teilen'; window.scrollTo(0, 0);
    if (!SML) { try { var alt = holen('sammlung_v1'); if (alt) SML = JSON.parse(alt); } catch (e) {} }
    zeigen();
    if (!SML) smlLaden(true);
  }
  function smlTeilenZeigen() {
    document.getElementById('kopf').innerHTML = kopfHtml('In Sammlung speichern', 'Aus Instagram oder Pinterest', '');
    var inh = document.getElementById('inhalt');
    if (!SML) { inh.innerHTML = '<div class="laden">Wird geladen …</div>'; return; }
    if (!SML_TEILEN) { inh.innerHTML = '<div class="leer">Nichts zum Speichern.</div>'; return; }
    inh.innerHTML = smlFormularHtml({ link: SML_TEILEN.link, titel: SML_TEILEN.titel, thema: SML_THEMA }, 'smlTeilenSpeichern()', 'smlTeilenAbbruch()');
    var f = document.getElementById('smlTitel');
    if (f && !f.value) f.focus();
  }
  function smlTeilenSpeichern() {
    var f = smlFormDaten();
    if (!f) return;
    f.link = SML_TEILEN.link;
    smlSpeichern('sammlungEintragSpeichern', [f], 'In der Sammlung gespeichert', function () {
      SML_THEMA = f.thema; SML_TEILEN = null; ansicht = 'sammlung'; SML_DETAIL = null; SML_KAT = ''; SML_FAV = false; SML_SUCHE = '';
    });
  }
  function smlTeilenAbbruch() { SML_TEILEN = null; tabWahl('heute'); }

  // ---------- Training ----------
  function trainingOeffnen() {
    ansicht = 'training'; TR_EDIT = null; TR_LOESCH = false; TR_KAT = '';
    window.scrollTo(0, 0);
    if (!SML) { try { var alt = holen('sammlung_v1'); if (alt) SML = JSON.parse(alt); } catch (e) {} }
    zeigen();
    smlLaden(!!SML);
  }
  function trWochentag(tag) { var d = new Date(tag + 'T12:00:00'); return (d.getDay() + 6) % 7 + 1; }
  function trIstFest(p) { return !!(p.tage && p.tage.length); }
  function trPlaeneAm(tag) { var wt = trWochentag(tag); return SML.plaene.filter(function (p) { return trIstFest(p) && p.tage.indexOf(wt) >= 0; }); }
  function trUebungen(p) { return (p.uebungen || []).map(smlEintrag).filter(Boolean); }
  function trHat(tag, plan, eintrag) { return SML.erledigt.some(function (x) { return x.tag === tag && x.plan === plan && x.eintrag === eintrag; }); }
  function trFertig(tag, p) {
    var u = trUebungen(p);
    if (trIstFest(p) && u.length) return u.every(function (e) { return trHat(tag, p.id, e.id); });
    return trHat(tag, p.id, '*');
  }
  function trWochenTage() { var a = []; for (var i = 0; i < 7; i++) a.push(datumPlus(SML.montag, i)); return a; }
  function trWocheZaehlen(p) { return trWochenTage().filter(function (t) { return trHat(t, p.id, '*'); }).length; }
  function trZiel() {
    var soll = 0, ist = 0;
    SML.plaene.forEach(function (p) {
      if (trIstFest(p)) { soll += p.tage.length; trWochenTage().forEach(function (t) { if (p.tage.indexOf(trWochentag(t)) >= 0 && trFertig(t, p)) ist++; }); }
      else if (p.proWoche) { soll += p.proWoche; ist += Math.min(p.proWoche, trWocheZaehlen(p)); }
    });
    return { soll: soll, ist: ist };
  }
  function trWocheHtml() {
    var heute = SML.heute;
    var h = '<div class="tr-woche">' + trWochenTage().map(function (t, i) {
      var fest = trPlaeneAm(t);
      var frei = SML.plaene.some(function (p) { return !trIstFest(p) && trHat(t, p.id, '*'); });
      var fertig = (fest.length && fest.every(function (p) { return trFertig(t, p); })) || (!fest.length && frei);
      var teil = !fertig && (frei || fest.some(function (p) { return trUebungen(p).some(function (e) { return trHat(t, p.id, e.id); }); }));
      var kl = fertig ? 'fertig' : teil ? 'teil' : fest.length ? 'geplant' : '';
      return '<div class="tr-tag' + (t === heute ? ' heute' : '') + '"><span>' + SML_WT[i] + '</span><span class="tr-kreis ' + kl + '">' + (fertig ? '✓' : '') + '</span></div>';
    }).join('') + '</div>';
    var z = trZiel();
    if (z.soll) h += '<div class="tl-sub tr-ziel">Wochenziel: ' + z.ist + ' von ' + z.soll + ' Trainings</div>';
    return h;
  }
  // Karte für "Heute" (immer = auch ohne Training heute anzeigen, für die Trainingsseite)
  function trainingHeuteHtml(immer) {
    if (!SML || !SML.plaene || !SML.plaene.length) return immer && SML ? '<div class="karte"><div class="leer">Noch kein Plan angelegt.</div></div>' : '';
    var heute = SML.heute;
    var fest = trPlaeneAm(heute);
    var woche = SML.plaene.filter(function (p) { return !trIstFest(p) && p.proWoche; });
    var wocheOffen = woche.filter(function (p) { return trWocheZaehlen(p) < p.proWoche || trHat(heute, p.id, '*'); });
    if (!immer && !fest.length && !wocheOffen.length) return '';
    var h = (immer ? '' : '<div class="tl-tag">Training</div>') + '<div class="karte tr-karte">' + trWocheHtml();
    fest.forEach(function (p) {
      var u = trUebungen(p);
      h += '<div class="tr-plan">' + esc(p.name) + '</div>';
      if (!u.length) {
        var an = trHat(heute, p.id, '*');
        h += '<div class="tr-zeile' + (an ? ' fertig' : '') + '"><div class="tr-text"><div class="tl-titel">Training gemacht</div><div class="tl-sub">Noch keine Übungen im Plan</div></div>' +
          '<button class="haken' + (an ? ' an' : '') + '" aria-label="Abhaken" data-p="' + esc(p.id) + '" onclick="trHaken(this.dataset.p, \'*\')"></button></div>';
      }
      u.forEach(function (e) {
        var an = trHat(heute, p.id, e.id);
        h += '<div class="tr-zeile' + (an ? ' fertig' : '') + '">' +
          '<button class="tr-play" aria-label="Video ansehen" data-id="' + esc(e.id) + '" onclick="smlDetailOeffnen(this.dataset.id)">' + smlIkon(e) + '</button>' +
          '<div class="tr-text" data-id="' + esc(e.id) + '" onclick="smlDetailOeffnen(this.dataset.id)"><div class="tl-titel">' + esc(e.titel) + '</div>' +
          '<div class="tl-sub">' + esc([smlKatName(e.thema, e.kategorie), e.menge].filter(Boolean).join(' · ')) + '</div></div>' +
          '<button class="haken' + (an ? ' an' : '') + '" aria-label="Abhaken" data-p="' + esc(p.id) + '" data-id="' + esc(e.id) + '" onclick="trHaken(this.dataset.p, this.dataset.id)"></button></div>';
      });
    });
    if (immer && !fest.length) h += '<div class="leer" style="margin-top:8px">Heute ist kein fester Trainingstag.</div>';
    if (woche.length) {
      h += '<div class="tr-plan">Diese Woche</div>';
      woche.forEach(function (p) {
        var an = trHat(heute, p.id, '*');
        var n = trWocheZaehlen(p);
        h += '<div class="tr-zeile' + (an ? ' fertig' : '') + '"><div class="tr-text" data-id="' + esc(p.id) + '" onclick="trUebungenZeigen(this.dataset.id)"><div class="tl-titel">' + esc(p.name) + '</div>' +
          '<div class="tl-sub">' + n + ' von ' + p.proWoche + ' diese Woche' + (an ? ' · heute erledigt' : '') + '</div></div>' +
          '<button class="haken' + (an ? ' an' : '') + '" aria-label="Heute gemacht" data-p="' + esc(p.id) + '" onclick="trHaken(this.dataset.p, \'*\')"></button></div>';
      });
    }
    return h + '</div>';
  }
  function trUebungenZeigen(id) { ansicht = 'training'; TR_EDIT = null; window.scrollTo(0, 0); TR_KAT = id; zeigen(); }
  function trHaken(plan, eintrag) {
    var heute = SML.heute, an = !trHat(heute, plan, eintrag);
    SML.erledigt = SML.erledigt.filter(function (x) { return !(x.tag === heute && x.plan === plan && x.eintrag === eintrag); });
    if (an) SML.erledigt.push({ tag: heute, plan: plan, eintrag: eintrag });
    var y = window.scrollY; zeigen(); window.scrollTo(0, y);
    google.script.run
      .withSuccessHandler(function (v) { smlSetzen(v); if (ansicht === 'start' || (ansicht === 'training' && !TR_EDIT)) { var y2 = window.scrollY; zeigen(); window.scrollTo(0, y2); } })
      .withFailureHandler(fehlschlag)
      .sammlungAbhaken(heute, plan, eintrag, an);
  }

  function trZeigen() {
    document.getElementById('kopf').innerHTML = kopfHtml(TR_EDIT ? (TR_EDIT.id ? 'Plan bearbeiten' : 'Neuer Plan') : 'Training', TR_EDIT ? '' : 'Pläne, Tage und Wochenziel', '');
    var inh = document.getElementById('inhalt');
    if (!SML) { inh.innerHTML = '<div class="laden">Wird geladen …</div>'; return; }
    if (TR_EDIT) { inh.innerHTML = trEditHtml(); return; }
    var h = '<div class="tl-tag">Heute</div>' + trainingHeuteHtml(true);
    if (TR_KAT) {
      var wp = SML.plaene.filter(function (p) { return p.id === TR_KAT; })[0];
      if (wp && trUebungen(wp).length) {
        h += '<div class="tl-tag">' + esc(wp.name) + '</div><div class="g-box">' + trUebungen(wp).map(function (e) {
          return '<button class="sml-zeile" data-id="' + esc(e.id) + '" onclick="smlDetailOeffnen(this.dataset.id)">' + smlIkon(e) +
            '<span class="g-eintrag-text"><span class="g-eintrag-titel">' + esc(e.titel) + '</span><span class="g-eintrag-sub">' +
            esc([smlKatName(e.thema, e.kategorie), e.menge].filter(Boolean).join(' · ')) + '</span></span><span class="mehr-pfeil">›</span></button>';
        }).join('') + '</div>';
      }
    }
    h += '<div class="tl-tag">Deine Pläne</div>';
    if (!SML.plaene.length) h += '<div class="leer">Noch kein Plan. Lege einen an und wähle die Übungen aus deiner Sammlung.</div>';
    else h += '<div class="g-box">' + SML.plaene.map(function (p) {
      var wann = trIstFest(p) ? p.tage.map(function (t) { return SML_WT[t - 1]; }).join(', ') : (p.proWoche || 0) + '× pro Woche';
      var n = trUebungen(p).length;
      return '<button class="sml-zeile" data-id="' + esc(p.id) + '" onclick="trBearbeiten(this.dataset.id)"><span class="sml-ik plan" aria-hidden="true">≡</span>' +
        '<span class="g-eintrag-text"><span class="g-eintrag-titel">' + esc(p.name) + '</span><span class="g-eintrag-sub">' + esc(wann) + ' · ' +
        (n === 1 ? '1 Übung' : n + ' Übungen') + '</span></span><span class="mehr-pfeil">›</span></button>';
    }).join('') + '</div>';
    h += '<div class="g-neu"><button onclick="trNeu()">+ Neuer Plan</button></div>';
    var sport = SML.themen.filter(function (t) { return t.training; })[0];
    if (sport) h += '<div class="g-neu" style="margin-top:8px"><button class="sml-leise" data-id="' + esc(sport.id) + '" onclick="sammlungOeffnen(this.dataset.id)">Alle Übungen in der Sammlung ›</button></div>';
    inh.innerHTML = h;
  }

  function trNeu() { TR_EDIT = { id: '', name: '', uebungen: [], tage: [], proWoche: 2, modus: 'tage' }; TR_LOESCH = false; TR_KAT = ''; window.scrollTo(0, 0); zeigen(); }
  function trBearbeiten(id) {
    var p = SML.plaene.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    TR_EDIT = JSON.parse(JSON.stringify(p));
    TR_EDIT.tage = TR_EDIT.tage || []; TR_EDIT.uebungen = TR_EDIT.uebungen || [];
    TR_EDIT.modus = trIstFest(p) ? 'tage' : 'woche';
    if (!TR_EDIT.proWoche) TR_EDIT.proWoche = 2;
    TR_LOESCH = false; TR_KAT = ''; window.scrollTo(0, 0); zeigen();
  }
  function trZurListe() { TR_EDIT = null; TR_LOESCH = false; TR_KAT = ''; zeigen(); }
  function trMerken() {
    var n = document.getElementById('trName'); if (n) TR_EDIT.name = n.value;
    var w = document.getElementById('trProWoche'); if (w) TR_EDIT.proWoche = Number(w.value) || 0;
  }
  function trNeuZeichnen() { trMerken(); var y = window.scrollY; zeigen(); window.scrollTo(0, y); }
  function trModus(m) { TR_EDIT.modus = m; trNeuZeichnen(); }
  function trTag(t) {
    t = Number(t);
    var i = TR_EDIT.tage.indexOf(t);
    if (i >= 0) TR_EDIT.tage.splice(i, 1); else TR_EDIT.tage.push(t);
    TR_EDIT.tage.sort();
    trNeuZeichnen();
  }
  function trDazu(id) { if (TR_EDIT.uebungen.indexOf(id) === -1) TR_EDIT.uebungen.push(id); trNeuZeichnen(); }
  function trWeg(id) { TR_EDIT.uebungen = TR_EDIT.uebungen.filter(function (x) { return x !== id; }); trNeuZeichnen(); }
  function trHoch(id) {
    var u = TR_EDIT.uebungen, i = u.indexOf(id);
    if (i > 0) { u.splice(i, 1); u.splice(i - 1, 0, id); }
    trNeuZeichnen();
  }
  function trKatFilter(id) { TR_KAT = TR_KAT === id ? '' : id; trNeuZeichnen(); }

  function trEditHtml() {
    var p = TR_EDIT;
    var h = '<div class="karte"><input type="text" id="trName" placeholder="Name, z. B. Rücken-Programm" value="' + esc(p.name) + '">' +
      '<div class="tl-tag">Wann trainierst du?</div><div class="seg">' +
      '<button class="' + (p.modus === 'tage' ? 'aktiv' : '') + '" onclick="trModus(\'tage\')">Feste Tage</button>' +
      '<button class="' + (p.modus === 'woche' ? 'aktiv' : '') + '" onclick="trModus(\'woche\')">Wochenziel</button></div>';
    if (p.modus === 'tage') {
      h += '<div class="chips">' + SML_WT.map(function (t, i) {
        return '<button class="chip' + (p.tage.indexOf(i + 1) >= 0 ? ' aktiv' : '') + '" onclick="trTag(' + (i + 1) + ')">' + t + '</button>';
      }).join('') + '</div><div class="tl-sub">Der Plan erscheint an diesen Tagen im Tab Heute.</div>';
    } else {
      h += '<div class="zeile" style="align-items:center"><span style="flex:1">Trainings pro Woche</span>' +
        '<input type="number" id="trProWoche" min="1" max="14" value="' + esc(p.proWoche || 2) + '" style="width:90px;flex:0 0 90px"></div>' +
        '<div class="tl-sub">Egal an welchem Tag – du hakst ab, wenn du trainiert hast.</div>';
    }
    h += '</div>';

    h += '<div class="tl-tag">Übungen im Plan</div>';
    var drin = p.uebungen.map(smlEintrag).filter(Boolean);
    if (!drin.length) h += '<div class="leer">Noch keine Übungen – füge unten welche hinzu.</div>';
    else h += '<div class="g-box">' + drin.map(function (e, i) {
      return '<div class="g-eintrag"><span class="tr-nr">' + (i + 1) + '</span><span class="g-eintrag-text"><span class="g-eintrag-titel">' + esc(e.titel) + '</span>' +
        '<span class="g-eintrag-sub">' + esc([smlKatName(e.thema, e.kategorie), e.menge].filter(Boolean).join(' · ')) + '</span></span>' +
        (i ? '<button class="g-loeschen" aria-label="Nach oben" data-id="' + esc(e.id) + '" onclick="trHoch(this.dataset.id)">↑</button>' : '') +
        '<button class="g-loeschen" aria-label="Entfernen" data-id="' + esc(e.id) + '" onclick="trWeg(this.dataset.id)">✕</button></div>';
    }).join('') + '</div>';

    var trainThemen = SML.themen.filter(function (t) { return t.training; });
    var kandidaten = SML.eintraege.filter(function (e) { return smlIstTraining(e) && p.uebungen.indexOf(e.id) === -1; });
    h += '<div class="tl-tag">Aus deiner Sammlung hinzufügen</div>';
    if (!trainThemen.length) h += '<div class="leer">Kein Thema mit Trainingsplänen. Schalte es unter Einstellungen → Sammlung ein.</div>';
    else if (!kandidaten.length && !SML.eintraege.some(smlIstTraining)) h += '<div class="leer">Speichere zuerst Übungen: in Instagram oder Pinterest auf „Teilen“ → „Mein Manager“.</div>';
    else {
      var kats = [];
      trainThemen.forEach(function (t) { (t.kategorien || []).forEach(function (k) { kats.push(k); }); });
      h += '<div class="chips"><button class="chip' + (!TR_KAT ? ' aktiv' : '') + '" onclick="trKatFilter(\'\')">Alle</button>' + kats.map(function (k) {
        return '<button class="chip' + (TR_KAT === k.id ? ' aktiv' : '') + '" data-id="' + esc(k.id) + '" onclick="trKatFilter(this.dataset.id)">' + esc(k.name) + '</button>';
      }).join('') + '</div>';
      var sicht = kandidaten.filter(function (e) { return !TR_KAT || e.kategorie === TR_KAT; });
      if (!sicht.length) h += '<div class="leer">Keine weiteren Übungen' + (TR_KAT ? ' in dieser Kategorie' : '') + '.</div>';
      else h += '<div class="g-box">' + sicht.map(function (e) {
        return '<div class="g-eintrag">' + smlIkon(e) + '<span class="g-eintrag-text"><span class="g-eintrag-titel">' + esc(e.titel) + '</span>' +
          '<span class="g-eintrag-sub">' + esc([smlKatName(e.thema, e.kategorie), e.menge].filter(Boolean).join(' · ')) + '</span></span>' +
          '<button class="g-loeschen sml-plus" aria-label="Hinzufügen" data-id="' + esc(e.id) + '" onclick="trDazu(this.dataset.id)">+</button></div>';
      }).join('') + '</div>';
    }

    h += '<div class="zeile" style="margin-top:18px"><button class="primaer" onclick="trSpeichern()">Speichern</button><button class="sekundaer" onclick="trZurListe()">Abbrechen</button></div>';
    if (p.id) h += '<div class="zeile"><button class="gefahr' + (TR_LOESCH ? ' sicher' : '') + '" onclick="trLoeschen()">' + (TR_LOESCH ? 'Plan wirklich löschen?' : 'Plan löschen') + '</button></div>';
    return h;
  }
  function trSpeichern() {
    trMerken();
    var p = TR_EDIT;
    if (!String(p.name).trim()) { melden('Bitte einen Namen eingeben.', 2200); return; }
    if (p.modus === 'tage' && !p.tage.length) { melden('Bitte mindestens einen Tag wählen.', 2200); return; }
    if (p.modus === 'woche' && !(p.proWoche >= 1)) { melden('Bitte angeben, wie oft pro Woche.', 2200); return; }
    var plan = { id: p.id, name: p.name.trim(), uebungen: p.uebungen, tage: p.modus === 'tage' ? p.tage : [], proWoche: p.modus === 'woche' ? p.proWoche : 0 };
    smlSpeichern('sammlungPlanSpeichern', [plan], 'Plan gespeichert', function () { TR_EDIT = null; TR_LOESCH = false; TR_KAT = ''; });
  }
  function trLoeschen() {
    if (!TR_LOESCH) { trMerken(); TR_LOESCH = true; return trNeuZeichnen(); }
    smlSpeichern('sammlungPlanLoeschen', [TR_EDIT.id], 'Plan gelöscht', function () { TR_EDIT = null; TR_LOESCH = false; });
  }

  // ---------- Einstellungen: Themen und Kategorien ----------
  function sammlungEinstOeffnen() {
    ansicht = 'sammlungeinst'; SML_EINST = null;
    window.scrollTo(0, 0);
    if (!SML) { try { var alt = holen('sammlung_v1'); if (alt) SML = JSON.parse(alt); } catch (e) {} }
    zeigen();
    if (!SML) smlLaden(true);
  }
  function smlEMerken() {
    if (!SML_EINST) return;
    document.querySelectorAll('.smlEThema').forEach(function (el) { var t = SML_EINST[Number(el.dataset.t)]; if (t) t.name = el.value; });
    document.querySelectorAll('.smlEKat').forEach(function (el) {
      var t = SML_EINST[Number(el.dataset.t)]; var k = t && t.kategorien[Number(el.dataset.k)]; if (k) k.name = el.value;
    });
  }
  function smlENeuZeichnen() { smlEMerken(); var y = window.scrollY; zeigen(); window.scrollTo(0, y); }
  function smlEinstZeigen() {
    document.getElementById('kopf').innerHTML = kopfHtml('Sammlung', 'Themen und Kategorien', '');
    var inh = document.getElementById('inhalt');
    if (!SML) { inh.innerHTML = '<div class="laden">Wird geladen …</div>'; return; }
    if (!SML_EINST) SML_EINST = JSON.parse(JSON.stringify(SML.themen));
    var h = '';
    SML_EINST.forEach(function (t, ti) {
      var n = SML.eintraege.filter(function (e) { return e.thema === t.id; }).length;
      h += '<div class="karte"><div class="tl-sub">Thema' + (n ? ' · ' + n + ' gespeichert' : '') + '</div>' +
        '<input type="text" class="smlEThema" data-t="' + ti + '" value="' + esc(t.name) + '" placeholder="Name des Themas">' +
        '<label class="sml-check"><input type="checkbox"' + (t.training ? ' checked' : '') + ' onchange="smlETraining(' + ti + ', this.checked)"> Mit Trainingsplänen und Abhaken</label>' +
        '<div class="tl-tag">Kategorien</div>';
      if (t.kategorien.length) h += '<div class="g-box">' + t.kategorien.map(function (k, ki) {
        return '<div class="g-eintrag"><input type="text" class="smlEKat" data-t="' + ti + '" data-k="' + ki + '" value="' + esc(k.name) + '">' +
          '<button class="g-loeschen" aria-label="Kategorie entfernen" onclick="smlEKatWeg(' + ti + ',' + ki + ')">✕</button></div>';
      }).join('') + '</div>';
      h += '<div class="zeile"><input type="text" id="smlEKatNeu' + ti + '" placeholder="Neue Kategorie"><button class="sekundaer" style="flex:0 0 auto" onclick="smlEKatNeu(' + ti + ')">Hinzufügen</button></div>' +
        '<div class="zeile"><button class="gefahr" onclick="smlEThemaWeg(' + ti + ')">Thema löschen</button></div></div>';
    });
    h += '<div class="karte"><div class="tl-sub">Neues Thema</div><div class="zeile" style="margin-top:4px"><input type="text" id="smlEThemaNeu" placeholder="z. B. Putztricks, Lifehacks, Büro">' +
      '<button class="sekundaer" style="flex:0 0 auto" onclick="smlEThemaNeu()">Anlegen</button></div></div>';
    h += '<div class="speichern-leiste"><button class="primaer" onclick="smlEinstSpeichern()">Speichern</button></div>';
    inh.innerHTML = h;
  }
  function smlETraining(ti, an) { smlEMerken(); SML_EINST[ti].training = !!an; }
  function smlEKatNeu(ti) {
    smlEMerken();
    var f = document.getElementById('smlEKatNeu' + ti), name = f ? f.value.trim() : '';
    if (!name) return melden('Bitte einen Namen eingeben.', 2000);
    SML_EINST[ti].kategorien.push({ id: smlNeueId(), name: name });
    smlENeuZeichnen();
  }
  function smlEKatWeg(ti, ki) {
    smlEMerken();
    var k = SML_EINST[ti].kategorien[ki];
    var n = SML.eintraege.filter(function (e) { return e.kategorie === k.id; }).length;
    if (n && SML_LOESCH !== 'k' + k.id) { SML_LOESCH = 'k' + k.id; return melden(n + (n === 1 ? ' Beitrag nutzt' : ' Beiträge nutzen') + ' diese Kategorie. Zum Entfernen nochmal tippen.', 3500); }
    SML_LOESCH = null;
    SML_EINST[ti].kategorien.splice(ki, 1);
    smlENeuZeichnen();
  }
  function smlEThemaNeu() {
    smlEMerken();
    var f = document.getElementById('smlEThemaNeu'), name = f ? f.value.trim() : '';
    if (!name) return melden('Bitte einen Namen eingeben.', 2000);
    SML_EINST.push({ id: smlNeueId(), name: name, training: false, kategorien: [] });
    smlENeuZeichnen();
  }
  function smlEThemaWeg(ti) {
    smlEMerken();
    var t = SML_EINST[ti];
    var n = SML.eintraege.filter(function (e) { return e.thema === t.id; }).length;
    if (n) return melden('Das Thema enthält noch ' + n + (n === 1 ? ' Beitrag' : ' Beiträge') + '. Lösche oder verschiebe sie zuerst.', 3500);
    SML_EINST.splice(ti, 1);
    smlENeuZeichnen();
  }
  function smlEinstSpeichern() {
    smlEMerken();
    var leer = SML_EINST.some(function (t) { return !String(t.name).trim(); });
    if (leer) return melden('Jedes Thema braucht einen Namen.', 2200);
    smlSpeichern('sammlungStrukturSpeichern', [SML_EINST], 'Gespeichert', function () { SML_EINST = null; });
  }

  // Wurde der Manager über "Teilen" geöffnet (Link im Aufruf), gleich das Speichern-Fenster zeigen
  try {
    google.script.url.getLocation(function (ort) {
      var p = (ort && ort.parameter) || {};
      if (p.teilen) teilenOeffnen(p.teilen, p.ttitel || '');
    });
  } catch (e) {}
