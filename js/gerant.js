import * as s from './store.js';

const $ = q => document.querySelector(q);
const el = (tag, props = {}, ...enfants) => { const n = Object.assign(document.createElement(tag), props); n.append(...enfants); return n; };
let produits = [], commandes = [], suivi = false;
const STATUTS = ['En attente', 'Confirmée', 'Expédiée', 'Livrée', 'Annulée'];

// Détection d'anomalie : total incohérent, montant élevé ou commande de nuit.
function motifs(c) {
  const attendu = c.articles.reduce((t, a) => t + (produits.find(p => p.id === a.id)?.prix ?? 0) * a.qte, 0);
  const m = [];
  if (attendu !== c.total) m.push('total incohérent');
  if (c.total >= 500) m.push('montant élevé');
  if (new Date(c.date).getHours() < 6) m.push('commande de nuit');
  return m;
}

function dessiner() {
  const valides = commandes.filter(c => c.statut !== 'Annulée');
  const ca = valides.reduce((t, c) => t + c.total, 0);
  const vendus = valides.reduce((t, c) => t + c.articles.reduce((n, a) => n + a.qte, 0), 0);
  const restant = produits.reduce((t, p) => t + p.stock, 0);
  const delais = commandes.filter(c => c.confirmeeLe).map(c => ((c.confirmeeLe.toMillis?.() ?? c.confirmeeLe) - c.date) / 36e5);
  const kpi = (t, v) => el('div', { className: 'kpi' }, t, el('b', { textContent: v }));
  $('#kpis').replaceChildren(
    kpi('Commandes', commandes.length),
    kpi('Panier moyen', valides.length ? `${Math.round(ca / valides.length)} DH` : '—'),
    kpi('Délai de confirmation', delais.length ? `${(delais.reduce((a, b) => a + b, 0) / delais.length).toFixed(1)} h` : '—'),
    kpi('Articles vendus', vendus + restant ? `${Math.round((100 * vendus) / (vendus + restant))} %` : '—'));

  $('#commandes').replaceChildren(...(commandes.length ? commandes.map(c => {
    const m = motifs(c);
    const choix = el('select', { ariaLabel: 'Statut', onchange: async e => { await s.changerStatut(c.id, e.target.value); if (!s.enLigne) recharger(); } },
      ...STATUTS.map(x => el('option', { textContent: x, selected: x === c.statut })));
    return el('tr', {},
      el('td', { textContent: new Date(c.date).toLocaleString('fr-MA') }),
      el('td', { textContent: `${c.client} · ${c.telephone} · ${c.ville}, ${c.adresse}` }),
      el('td', { textContent: c.articles.map(a => `${a.qte} × ${a.nom}`).join(', ') }),
      el('td', { textContent: `${c.total} DH` }),
      el('td', { className: m.length ? 'verifier' : '', textContent: m.length ? `À vérifier : ${m.join(', ')}` : 'OK' }),
      el('td', {}, choix));
  }) : [el('tr', {}, el('td', { colSpan: 6, textContent: 'Aucune commande pour le moment.' }))]));

  $('#stock').replaceChildren(...produits.map(p => el('tr', { className: p.stock < 5 ? 'alerte' : '' },
    el('td', { textContent: p.nom + (p.stock < 5 ? ' (stock faible)' : '') }),
    el('td', { textContent: `${p.prix} DH` }),
    el('td', {}, el('input', { type: 'number', min: 0, value: p.stock, ariaLabel: `Stock ${p.nom}`, onchange: async e => { await s.changerStock(p.id, Math.max(0, parseInt(e.target.value, 10) || 0)); if (!s.enLigne) recharger(); } })))));
}

const refus = () => { $('#mode').textContent = 'Accès refusé : ce compte n’est pas gérant.'; };
function recharger() {
  s.suivreProduits(p => { produits = p; dessiner(); });
  s.suivreCommandes(c => { commandes = c; dessiner(); }, refus);
}

$('#mode').textContent = s.enLigne ? 'Connecté à Firestore.' : 'Mode démonstration : les données restent dans ce navigateur.';
$('#deconnexion').hidden = !s.enLigne;
$('#deconnexion').onclick = () => s.deconnecter().then(() => location.reload());
$('#initialiser').textContent = s.enLigne ? 'Initialiser le catalogue' : 'Réinitialiser la démonstration';
$('#initialiser').onclick = async () => {
  if (!confirm('Remettre le catalogue et les stocks à leurs valeurs de départ ?')) return;
  await s.initialiserCatalogue(); if (!s.enLigne) recharger();
};
$('#connexion').onsubmit = async e => {
  e.preventDefault();
  const f = new FormData(e.target);
  try { await s.connecter(f.get('email'), f.get('motdepasse')); }
  catch { e.target.querySelector('.erreur').textContent = 'Connexion impossible : vérifiez l’e-mail et le mot de passe.'; }
};
s.suivreSession(ok => {
  $('#connexion').hidden = ok;
  $('#tableau').hidden = !ok;
  if (ok && !suivi) { suivi = true; recharger(); }
});
