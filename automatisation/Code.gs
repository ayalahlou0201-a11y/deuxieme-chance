// Automatisations Deuxième Chance (Google Apps Script, gratuit).
// À créer sur script.google.com avec le compte Google propriétaire du projet Firebase.
// Lancer une fois « installer » et accepter les autorisations.
const PROJET = 'project-ia-70462';
const BASE = 'https://firestore.googleapis.com/v1/projects/' + PROJET + '/databases/(default)/documents/';
const SEUIL = 5;

function installer() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('alerteStock').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('confirmerCommandes').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('rapportHebdo').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(8).create();
  alerteStock(); confirmerCommandes(); rapportHebdo(); // premier passage immédiat
}

function lire_(collection) {
  const r = UrlFetchApp.fetch(BASE + collection + '?pageSize=300', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': PROJET } });
  return (JSON.parse(r.getContentText()).documents || []).map(d => Object.assign({ id: d.name.split('/').pop(), cree: d.createTime }, champs_(d.fields)));
}
function champs_(f) { const o = {}; Object.keys(f || {}).forEach(k => o[k] = valeur_(f[k])); return o; }
function valeur_(v) {
  if ('integerValue' in v) return Number(v.integerValue);
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(valeur_);
  if ('mapValue' in v) return champs_(v.mapValue.fields);
  return Object.values(v)[0];
}
function gerant_() { return Session.getEffectiveUser().getEmail(); }

// 1. Alerte rupture de stock : un seul e-mail par passage sous le seuil.
function alerteStock() {
  const memo = PropertiesService.getScriptProperties();
  const dejaSignales = JSON.parse(memo.getProperty('alertes') || '[]');
  const faibles = lire_('produits').filter(p => p.stock < SEUIL);
  const nouveaux = faibles.filter(p => dejaSignales.indexOf(p.id) < 0);
  if (nouveaux.length) {
    MailApp.sendEmail(gerant_(), 'Stock faible : ' + nouveaux.map(p => p.nom).join(', '),
      nouveaux.map(p => p.nom + ' : ' + p.stock + ' restant(s)').join('\n'));
  }
  memo.setProperty('alertes', JSON.stringify(faibles.map(p => p.id)));
}

// 2. Confirmation client : récapitulatif des nouvelles commandes avec e-mail.
function confirmerCommandes() {
  const memo = PropertiesService.getScriptProperties();
  const depuis = memo.getProperty('derniereConfirmation') || new Date().toISOString();
  let dernier = depuis;
  lire_('commandes').filter(c => c.cree > depuis).sort((a, b) => a.cree < b.cree ? -1 : 1).slice(0, 20).forEach(c => {
    if (c.email) {
      MailApp.sendEmail(c.email, 'Deuxième Chance : commande ' + c.id,
        'Bonjour,\n\nVotre commande ' + c.id + ' de ' + c.total + ' DH est bien reçue.\nLivraison estimée : 2 à 4 jours, paiement à la livraison.\n\n(Projet étudiant : commande fictive.)');
    }
    dernier = c.cree;
  });
  memo.setProperty('derniereConfirmation', dernier);
}

// 3. Rapport hebdomadaire : ventes, panier moyen et top 3 produits.
function rapportHebdo() {
  const limite = new Date(Date.now() - 7 * 864e5).toISOString();
  const commandes = lire_('commandes').filter(c => c.cree > limite && c.statut !== 'Annulée');
  const total = commandes.reduce((t, c) => t + c.total, 0);
  const ventes = {};
  commandes.forEach(c => c.articles.forEach(a => ventes[a.nom] = (ventes[a.nom] || 0) + a.qte));
  const top = Object.entries(ventes).sort((a, b) => b[1] - a[1]).slice(0, 3);
  MailApp.sendEmail(gerant_(), 'Deuxième Chance : rapport de la semaine',
    'Commandes : ' + commandes.length + '\nVentes : ' + total + ' DH\nPanier moyen : ' + (commandes.length ? Math.round(total / commandes.length) : 0) +
    ' DH\nTop 3 : ' + (top.map(t => t[0] + ' (' + t[1] + ')').join(', ') || 'aucune vente'));
}
