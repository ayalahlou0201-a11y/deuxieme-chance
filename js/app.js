import { suivreProduits, commander, enLigne } from './store.js';

const racine = document.body.dataset.racine;
const $ = s => document.querySelector(s);
const panneau = $('#panier');
let produits = [];
let panier = (() => { try { return JSON.parse(localStorage.getItem('dc_panier')) || {}; } catch { return {}; } })();
const sauver = () => { try { localStorage.setItem('dc_panier', JSON.stringify(panier)); } catch { /* ignore */ } };
const produit = id => produits.find(p => p.id === id);
const MAX = 5;

function el(tag, props = {}, ...enfants) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...enfants);
  return n;
}

function majStock() {
  document.querySelectorAll('[data-stock]').forEach(n => {
    const p = produit(n.dataset.stock);
    if (p) n.textContent = p.stock > 0 ? `${p.stock} en stock` : 'Épuisé';
  });
  document.querySelectorAll('[data-ajouter]').forEach(b => { const p = produit(b.dataset.ajouter); if (p) b.disabled = p.stock < 1; });
}

function compter() { $('#nb-panier').textContent = Object.values(panier).reduce((a, b) => a + b, 0); }

function changer(id, delta) {
  const max = Math.min(produit(id)?.stock ?? 0, MAX);
  panier[id] = Math.min((panier[id] || 0) + delta, max);
  if (panier[id] <= 0) delete panier[id];
  sauver(); compter(); dessiner();
}

// Le formulaire est créé une seule fois pour ne pas effacer la saisie quand le panier change.
const liste = el('div');
const total = el('p');
const message = el('p', { className: 'erreur' });
message.setAttribute('role', 'alert');
const champ = (label, name, props = {}) => el('label', {}, label, el('input', { name, required: true, ...props }));
// Champ piège : invisible pour une personne, souvent rempli par les robots simples.
const piege = el('input', { name: 'dc_piege', tabIndex: -1, autocomplete: 'off' });
const boitePiege = el('div', { className: 'piege' }, el('label', {}, 'Ne pas remplir', piege));
boitePiege.setAttribute('aria-hidden', 'true');
const formulaire = el('form', {},
  el('h3', { textContent: 'Livraison' }),
  champ('Nom complet', 'client', { minLength: 2, maxLength: 80, autocomplete: 'name' }),
  champ('Téléphone (06… ou 07…)', 'telephone', { type: 'tel', pattern: '0[5-7][0-9]{8}', autocomplete: 'tel' }),
  champ('Ville', 'ville', { maxLength: 60 }),
  champ('Adresse', 'adresse', { maxLength: 200 }),
  champ('E-mail (facultatif, pour le récapitulatif)', 'email', { type: 'email', required: false, maxLength: 100 }),
  el('button', { textContent: 'Commander (paiement à la livraison)' }),
  boitePiege,
  message);
panneau.append(
  el('button', { type: 'button', className: 'clair', textContent: 'Fermer', onclick: () => (panneau.hidden = true) }),
  el('h2', { textContent: 'Votre panier' }), liste, total, formulaire);

// Gardé à l'écran même quand Firestore renvoie le nouveau stock et redessine le panier.
let merci = '';

function dessiner() {
  let somme = 0;
  liste.replaceChildren(...Object.entries(panier).filter(([id]) => produit(id)).map(([id, q]) => {
    const p = produit(id);
    somme += p.prix * q;
    return el('div', { className: 'ligne' },
      el('span', { textContent: `${p.nom} · ${p.prix} DH` }),
      el('span', {},
        el('button', { type: 'button', textContent: '−', ariaLabel: 'Retirer un', onclick: () => changer(id, -1) }),
        ` ${q} `,
        el('button', { type: 'button', textContent: '+', ariaLabel: 'Ajouter un', onclick: () => changer(id, 1) })));
  }));
  if (somme) merci = '';
  if (merci) liste.replaceChildren(el('p', { className: 'note', textContent: merci }));
  total.textContent = somme ? `Total : ${somme} DH (${MAX} unités maximum par article)` : merci ? '' : 'Le panier est vide.';
  formulaire.hidden = !somme;
}

formulaire.addEventListener('submit', async ev => {
  ev.preventDefault();
  const bouton = formulaire.querySelector('button');
  bouton.disabled = true; message.textContent = '';
  const client = Object.fromEntries([...new FormData(formulaire)].map(([k, v]) => [k, v.trim()]));
  delete client.dc_piege; // Firestore refuse tout champ inconnu.
  try {
    if (piege.value) throw new Error('La commande a échoué. Réessayez.');
    const c = await commander(client, Object.entries(panier).map(([id, qte]) => ({ id, qte })));
    panier = {}; sauver(); compter(); formulaire.reset();
    merci = `Merci ! Commande ${c.id} enregistrée, total ${c.total} DH. Livraison estimée : 2 à 4 jours.`;
    if (!enLigne) suivreProduits(recevoir);
    dessiner();
  } catch (e) {
    message.textContent = e.message || 'La commande a échoué. Réessayez.';
  } finally { bouton.disabled = false; }
});

document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-ajouter]');
  if (b) { changer(b.dataset.ajouter, 1); panneau.hidden = false; }
  const f = ev.target.closest('[data-filtre]');
  if (f) {
    document.querySelectorAll('[data-filtre]').forEach(x => x.setAttribute('aria-pressed', x === f));
    document.querySelectorAll('.carte').forEach(c => (c.hidden = f.dataset.filtre !== 'Tout' && c.dataset.categorie !== f.dataset.filtre));
  }
});
$('#ouvrir-panier').onclick = () => { panneau.hidden = !panneau.hidden; };

function recevoir(liste_) {
  produits = liste_;
  document.querySelectorAll('[data-id]').forEach(n => {
    const p = produit(n.dataset.id);
    const prix = n.querySelector('.prix');
    if (p && prix) prix.textContent = `${p.prix} DH`;
  });
  majStock(); compter();
}
suivreProduits(ps => { recevoir(ps); dessiner(); }).catch(() => { message.textContent = 'Base de données injoignable.'; });
