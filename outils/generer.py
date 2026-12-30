#!/usr/bin/env python3
"""Génère les pages HTML, les images WebP, js/data.js, sitemap.xml et robots.txt.
Usage : python3 outils/generer.py [URL_DU_SITE]"""
import json, sys, html, pathlib
R = pathlib.Path(__file__).resolve().parent.parent
URL = (sys.argv[1] if len(sys.argv) > 1 else "https://2chance.xyz").rstrip("/")
jf, ov = "Jamais ouvert", "Ouvert et vérifié"
def p(i, nom, cat, prix, stock, etat, motif, verif, desc):
    return dict(id=i, nom=nom, categorie=cat, prix=prix, stock=stock, etat=etat, motif=motif,
                verifications=verif, description=desc, image=f"img/{i}.webp")
P = [
 p("lampe-bureau-led","Lampe de bureau LED","Maison",69,8,jf,"Client absent lors de la livraison",["Emballage d'origine intact","Câble présent","Allumage testé sur un article du lot"],"Lampe LED orientable pour réviser ou travailler, issue d'un colis refusé et contrôlée avant remise en vente."),
 p("chargeur-usb-c","Chargeur rapide USB-C","Téléphone",65,12,jf,"Commande annulée à la porte",["Sachet scellé","Prise compatible Maroc","Référence vérifiée"],"Chargeur USB-C neuf sous sachet, revenu après une commande annulée et vendu à prix réduit."),
 p("support-voiture","Support téléphone voiture","Téléphone",45,10,ov,"Refusé : modèle non désiré",["Fixation testée","Toutes les pièces présentes","Aucune rayure visible"],"Support de téléphone pour voiture, colis ouvert puis vérifié pièce par pièce avant revente."),
 p("sac-a-dos","Sac à dos urbain","Mode",109,6,jf,"Client injoignable",["Étiquette présente","Fermetures contrôlées","Aucune tache"],"Sac à dos urbain jamais utilisé, compartiment pour ordinateur, retourné sans avoir été livré."),
 p("montre-classique","Montre classique","Mode",129,5,ov,"Refusé : taille ou style inadapté",["Fonctionnement vérifié","Bracelet en bon état","Boîte présente"],"Montre classique à aiguilles, ouverte au contrôle, fonctionnement vérifié avant remise en vente."),
 p("boites-cuisine","Lot de boîtes de cuisine","Maison",69,7,jf,"Adresse incomplète",["Lot complet","Film d'emballage intact","Aucune fissure au contrôle extérieur"],"Lot de boîtes de rangement pour la cuisine, neuf, revenu à cause d'une adresse incomplète."),
 p("bouteille-isotherme","Bouteille isotherme","Maison",69,9,jf,"Client absent lors de la livraison",["Emballage intact","Bouchon présent","Aucun choc visible"],"Bouteille isotherme neuve pour l'école, le bureau ou le sport, à prix de seconde chance."),
 p("organisateur","Organisateur de rangement","Maison",49,11,ov,"Refusé : dimensions non attendues",["Nettoyé","Tous les compartiments présents","Coutures contrôlées"],"Organisateur de rangement ouvert puis vérifié, pratique pour un bureau, une armoire ou une salle de bain."),
 p("box-surprise","Box surprise de 3 articles","Box",119,6,"Articles vérifiés","Plusieurs colis retournés regroupés",["3 articles contrôlés","Valeur neuve estimée d'au moins 180 DH","Aucun produit d'hygiène"],"Trois articles issus de colis refusés, tous vérifiés, pour une valeur neuve estimée d'au moins 180 DH."),
]
# Photos d'illustration (générées avec Muse Image 2.0) dans img/ ; ce script ne les modifie pas.
e = html.escape
def ico(d): return f'<svg class="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{d}</svg>'
I_SAC = ico('<path d="M6 8h12l1 13H5L6 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>')
I_OK = ico('<path d="M20 6 9 17l-5-5"/>')
I_LOUPE = ico('<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>')
I_CAMION = ico('<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/>')
I_PRIX = ico('<path d="M3 12V3h9l9 9-9 9-9-9z"/><circle cx="8" cy="8" r="1.5"/>')
def page(chemin, titre, desc, corps, prof="", extra="", index=True, script="app.js"):
    canon = f"{URL}/{chemin}".replace("/index.html","/").removesuffix(".html")
    robots = "" if index else '<meta name="robots" content="noindex">'
    (R/chemin).write_text(f"""<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
{'<meta name="google-site-verification" content="1fzgx4eOlTmXsTbdu-3LQAct8ZsQRgaEKgQroM914SE"><meta name="google-site-verification" content="uCKgSQLewPM2NOtNVDxQ1CTy5QAwsQ94BIVE3cSEtKM">' if chemin == 'index.html' else ''}
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(titre)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{canon}">
<meta property="og:title" content="{e(titre)}">
<meta property="og:description" content="{e(desc)}">
<!-- google-site-verification -->
{robots}
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nunito+Sans:wght@400;700&family=Rubik:wght@600;700&display=swap">
<link rel="stylesheet" href="{prof}css/style.css">
{extra}
</head>
<body data-racine="{prof}">
<p class="bandeau">Projet étudiant : données fictives, aucune commande n'est livrée.</p>
<header><a class="logo" href="{prof or './'}">Deuxième <b>Chance</b></a>
<nav><a class="secondaire" href="{prof or './'}#catalogue">Boutique</a><a class="secondaire" href="{prof}gerant">Espace gérant</a><button id="ouvrir-panier" type="button">{I_SAC}<span>Panier (<span id="nb-panier">0</span>)</span></button></nav></header>
<main>
{corps}
</main>
<aside id="panier" hidden aria-label="Panier"></aside>
<footer>Deuxième Chance · Colis refusés à prix réduit au Maroc · Paiement à la livraison<br>Photos d'illustration générées par IA<br><a href="{prof}gerant" style="color:#fff">Espace gérant</a></footer>
<script type="module" src="{prof}js/{script}"></script>
</body>
</html>
""", encoding="utf-8")

def carte(x):
    return f"""<article class="carte" data-id="{x['id']}" data-categorie="{e(x['categorie'])}">
<a href="produits/{x['id']}"><img src="{x['image']}" alt="{e(x['nom'])} issu d'un colis refusé" width="800" height="800" loading="lazy"></a>
<div class="corps"><p class="etat">{e(x['etat'])}</p><h3><a href="produits/{x['id']}" style="color:inherit;text-decoration:none">{e(x['nom'])}</a></h3>
<p class="ligne-prix"><strong class="prix">{x['prix']} DH</strong><span class="stock" data-stock="{x['id']}"></span></p>
<button type="button" data-ajouter="{x['id']}">Ajouter</button></div>
</article>"""
cats = ["Tout"]+list(dict.fromkeys(x["categorie"] for x in P))
mosaique = "".join(f'<img src="img/{i}.webp" alt="" width="800" height="800">' for i in ["sac-a-dos","montre-classique","bouteille-isotherme","box-surprise"])
accueil = f"""<section class="hero"><div><p class="surtitre">Seconde chance, petit prix</p><h1>Colis refusés à prix réduit au Maroc</h1>
<p>Chaque fiche dit pourquoi le colis est revenu et ce qui a été vérifié. Vous payez à la livraison.</p>
<div class="actions"><a class="btn cta" href="#catalogue">Voir le catalogue</a><a class="btn clair" href="produits/box-surprise">Box surprise 119 DH</a></div></div>
<div class="mosaique">{mosaique}</div></section>
<ul class="atouts"><li>{I_LOUPE}<div><b>Carte de transparence</b><span>Motif du retour et points vérifiés</span></div></li>
<li>{I_PRIX}<div><b>Prix réduit fixe</b><span>Le même prix pour tous</span></div></li>
<li>{I_CAMION}<div><b>Paiement à la livraison</b><span>Partout au Maroc (démonstration)</span></div></li></ul>
<section id="catalogue"><h2>Le catalogue</h2>
<div class="filtres" role="group" aria-label="Filtrer par catégorie">{''.join(f'<button type="button" data-filtre="{e(c)}" aria-pressed="{str(c=="Tout").lower()}">{e(c)}</button>' for c in cats)}</div>
<div class="grille">{''.join(map(carte,P))}</div></section>
<section><h2>Comment ça marche</h2><ol class="etapes"><li>Un colis est refusé ou non récupéré à la livraison.</li><li>Il est contrôlé et reçoit sa carte de transparence.</li><li>Vous commandez, puis vous payez à la réception.</li></ol></section>"""
page("index.html","Deuxième Chance : colis refusés à prix réduit au Maroc",
     "Achetez au Maroc des articles de colis refusés, contrôlés et à prix réduit. Carte de transparence sur chaque produit, paiement à la livraison.",accueil)
for x in P:
    ld = {"@context":"https://schema.org","@type":"Product","name":x["nom"],"image":f"{URL}/{x['image']}","description":x["description"],
          "offers":{"@type":"Offer","priceCurrency":"MAD","price":x["prix"],"availability":"https://schema.org/InStock",
                    "itemCondition":"https://schema.org/NewCondition" if x["etat"]==jf else "https://schema.org/UsedCondition","url":f"{URL}/produits/{x['id']}"}}
    titre = f"{x['nom']} à {x['prix']} DH | Deuxième Chance Maroc"
    if len(titre) < 50: titre = f"{x['nom']} à {x['prix']} DH, colis refusé | Deuxième Chance"
    if len(titre) > 60: titre = f"{x['nom']} à {x['prix']} DH | Deuxième Chance"
    corps = f"""<a class="retour" href="../">← Retour à la boutique</a>
<article class="fiche" data-id="{x['id']}">
<img src="../{x['image']}" alt="{e(x['nom'])} issu d'un colis refusé, {e(x['etat'].lower())}" width="800" height="800">
<div><h1>{e(x['nom'])}</h1><p class="etat">{e(x['etat'])}</p>
<p><strong class="prix">{x['prix']} DH</strong> <span class="stock" data-stock="{x['id']}"></span></p>
<p>{e(x['description'])}</p>
<button type="button" data-ajouter="{x['id']}">Ajouter au panier</button>
<section class="transparence"><h2>Carte de transparence</h2>
<p><b>Motif du retour :</b> {e(x['motif'])}</p><p><b>Points vérifiés :</b></p>
<ul>{''.join(f'<li>{I_OK}{e(v)}</li>' for v in x['verifications'])}</ul></section></div></article>"""
    page(f"produits/{x['id']}.html",titre,(x["description"]+" Paiement à la livraison.")[:160],corps,"../",
         f'<script type="application/ld+json">{json.dumps(ld,ensure_ascii=False)}</script>')
gerant = """<h1>Espace gérant</h1>
<p id="mode" class="note"></p>
<form id="connexion" hidden><label>E-mail <input type="email" name="email" required autocomplete="username"></label>
<label>Mot de passe <input type="password" name="motdepasse" required autocomplete="current-password"></label><button>Se connecter</button><p class="erreur" role="alert"></p></form>
<div id="tableau" hidden>
<div class="kpis" id="kpis"></div>
<p><button type="button" id="initialiser">Initialiser le catalogue</button> <button type="button" id="deconnexion">Se déconnecter</button></p>
<h2>Commandes</h2><div class="defile"><table><thead><tr><th>Date</th><th>Client</th><th>Articles</th><th>Total</th><th>Contrôle</th><th>Statut</th></tr></thead><tbody id="commandes"></tbody></table></div>
<h2>Stock</h2><div class="defile"><table><thead><tr><th>Produit</th><th>Prix</th><th>Stock</th></tr></thead><tbody id="stock"></tbody></table></div>
</div>"""
page("gerant.html","Espace gérant | Deuxième Chance","Tableau de bord du gérant : commandes, statuts et stock.",gerant,index=False,script="gerant.js")
page("404.html","Page introuvable | Deuxième Chance","Cette page n'existe pas.",'<h1>Page introuvable</h1><p><a href="/">Retour à la boutique</a></p>',"/",index=False)
(R/"js/data.js").write_text("// Généré par outils/generer.py\nexport const PRODUITS = "+json.dumps(P,ensure_ascii=False,indent=1)+";\n",encoding="utf-8")
urls = [f"{URL}/"]+[f"{URL}/produits/{x['id']}" for x in P]
(R/"sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+"".join(f"  <url><loc>{u}</loc></url>\n" for u in urls)+"</urlset>\n")
(R/"robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {URL}/sitemap.xml\n")
print("OK", len(P), "produits", URL)
