// Couche de données : Firestore si configuré, sinon localStorage (démonstration).
import { FIREBASE_CONFIG } from './config.js';
import { PRODUITS } from './data.js';

export const enLigne = Boolean(FIREBASE_CONFIG);
const lire = (cle, defaut) => { try { return JSON.parse(localStorage.getItem(cle)) ?? defaut; } catch { return defaut; } };
const ecrire = (cle, v) => { try { localStorage.setItem(cle, JSON.stringify(v)); } catch { /* stockage indisponible */ } };

let fb;
async function firebase() {
  if (fb) return fb;
  const base = 'https://www.gstatic.com/firebasejs/10.12.5/firebase-';
  const [app, fs, au] = await Promise.all(['app', 'firestore', 'auth'].map(m => import(`${base}${m}.js`)));
  const a = app.initializeApp(FIREBASE_CONFIG);
  return (fb = { db: fs.getFirestore(a), auth: au.getAuth(a), fs, au });
}

const stockLocal = () => ({ ...Object.fromEntries(PRODUITS.map(p => [p.id, p.stock])), ...lire('dc_stock', {}) });

export async function suivreProduits(cb) {
  if (!enLigne) return cb(PRODUITS.map(p => ({ ...p, stock: stockLocal()[p.id] })));
  const { db, fs } = await firebase();
  return fs.onSnapshot(fs.collection(db, 'produits'), s => {
    const distants = Object.fromEntries(s.docs.map(d => [d.id, d.data()]));
    cb(PRODUITS.map(p => ({ ...p, ...distants[p.id] })));
  });
}

export async function commander(client, lignes) {
  if (!enLigne) {
    const stock = stockLocal();
    const articles = lignes.map(l => {
      const p = PRODUITS.find(x => x.id === l.id);
      if (stock[l.id] < l.qte) throw new Error(`Stock insuffisant : ${p.nom}`);
      stock[l.id] -= l.qte;
      return { id: p.id, nom: p.nom, prix: p.prix, qte: l.qte };
    });
    const c = { ...client, articles, total: articles.reduce((t, a) => t + a.prix * a.qte, 0), statut: 'En attente', date: Date.now(), id: 'DEMO-' + Date.now().toString(36).toUpperCase() };
    ecrire('dc_stock', stock);
    ecrire('dc_commandes', [c, ...lire('dc_commandes', [])]);
    return c;
  }
  const { db, fs } = await firebase();
  const ref = fs.doc(fs.collection(db, 'commandes'));
  return fs.runTransaction(db, async t => {
    const snaps = await Promise.all(lignes.map(l => t.get(fs.doc(db, 'produits', l.id))));
    const articles = snaps.map((s, i) => {
      if (!s.exists()) throw new Error('Produit indisponible.');
      const p = s.data();
      if (p.stock < lignes[i].qte) throw new Error(`Stock insuffisant : ${p.nom}`);
      return { id: s.id, nom: p.nom, prix: p.prix, qte: lignes[i].qte };
    });
    const c = { ...client, articles, total: articles.reduce((x, a) => x + a.prix * a.qte, 0), statut: 'En attente' };
    snaps.forEach((s, i) => t.update(s.ref, { stock: s.data().stock - lignes[i].qte, derniereCommande: ref.id }));
    t.set(ref, { ...c, date: fs.serverTimestamp() });
    return { ...c, id: ref.id };
  });
}

// --- Gérant ---
export async function suivreSession(cb) {
  if (!enLigne) return cb(true);
  const { auth, au } = await firebase();
  au.onAuthStateChanged(auth, u => cb(Boolean(u)));
}
export async function connecter(email, motdepasse) { const { auth, au } = await firebase(); await au.signInWithEmailAndPassword(auth, email, motdepasse); }
export async function deconnecter() { const { auth, au } = await firebase(); await au.signOut(auth); }
export async function suivreCommandes(cb, erreur) {
  if (!enLigne) return cb(lire('dc_commandes', []));
  const { db, fs } = await firebase();
  return fs.onSnapshot(fs.query(fs.collection(db, 'commandes'), fs.orderBy('date', 'desc')),
    s => cb(s.docs.map(d => ({ ...d.data(), id: d.id, date: d.data().date?.toMillis() ?? Date.now() }))), erreur);
}
export async function changerStatut(id, statut) {
  if (!enLigne) return ecrire('dc_commandes', lire('dc_commandes', []).map(c => c.id === id ? { ...c, statut, confirmeeLe: c.confirmeeLe ?? (statut === 'En attente' ? null : Date.now()) } : c));
  const { db, fs } = await firebase();
  const maj = { statut };
  if (statut === 'Confirmée') maj.confirmeeLe = fs.serverTimestamp();
  await fs.updateDoc(fs.doc(db, 'commandes', id), maj);
}
export async function changerStock(id, stock) {
  if (!enLigne) return ecrire('dc_stock', { ...stockLocal(), [id]: stock });
  const { db, fs } = await firebase();
  await fs.updateDoc(fs.doc(db, 'produits', id), { stock });
}
export async function initialiserCatalogue() {
  if (!enLigne) { ecrire('dc_stock', {}); return ecrire('dc_commandes', []); }
  const { db, fs } = await firebase();
  const lot = fs.writeBatch(db);
  PRODUITS.forEach(({ id, ...p }) => lot.set(fs.doc(db, 'produits', id), p));
  await lot.commit();
}
