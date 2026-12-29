# Plume — app pour Mac, iPad et iPhone

Une seule app native (SwiftUI) pour les trois appareils, qui embarque la page Plume (dossier `Web/`).
Tout est local : Python (Pyodide + numpy, matplotlib, sympy…) et pdf.js sont dans l'app, donc rien n'est
téléchargé au lancement.

## Installer (sur ton Mac)

Il faut **Xcode 26** (App Store, gratuit) et ton **compte Apple**.

1. Télécharge le projet : sur GitHub, bouton vert **Code › Download ZIP**, puis décompresse-le
   (ou `git clone` si tu préfères).
2. Double-clique sur **Plume.xcodeproj** : Xcode s'ouvre.
3. Xcode › Réglages › **Comptes** › « + » › Apple ID : connecte ton compte Apple (une seule fois).
4. Dans la colonne de gauche, clique sur **Plume** (tout en haut), puis l'onglet **Signing & Capabilities** :
   dans **Team**, choisis ton nom. Si Xcode dit que l'identifiant est déjà pris, change
   **Bundle Identifier** (par ex. `fr.tonprenom.plume`).
5. **Mac** : en haut, choisis « My Mac », puis ▶︎ (ou ⌘R). Plume s'ouvre. Pour la garder :
   Product › Archive › Distribute App › Copy App, puis glisse Plume.app dans Applications.
6. **iPhone / iPad** : branche-le au Mac avec le câble, déverrouille-le, accepte « Faire confiance ».
   Sur l'appareil : Réglages › Confidentialité et sécurité › **Mode développeur** › activé (il redémarre).
   Dans Xcode, choisis ton iPhone en haut, puis ▶︎.
   La première fois : sur l'iPhone, Réglages › Général › VPN et gestion de l'appareil › ton compte › **Faire confiance**.

Avec un compte Apple gratuit, l'app installée sur l'iPhone/iPad s'arrête au bout de 7 jours :
rebranche et refais ▶︎ (tes documents restent). Avec le programme Apple Developer (99 €/an),
elle dure un an et peut s'installer sans câble via TestFlight.

## Widgets (iPhone, iPad, Mac)

Trois widgets, ajoutés comme ceux des autres apps (appui long sur l'écran d'accueil › « + », ou sur Mac :
clic droit sur le bureau › Modifier les widgets) :

- **Récents** : les derniers fichiers ouverts (toutes sections, ou une seule : appui long › Modifier le widget).
  Un toucher ouvre ce fichier précis ; ▲ ▼ montrent les suivants. Un widget ne peut pas défiler au doigt
  (Apple n'y permet que des boutons et des liens), d'où les flèches.
- **Plume** : les quatre sections (PDF, Documents, Code, Carnets) ; un toucher ouvre la section, « + » crée un fichier.
- **Nouveau** : un nouveau carnet (Page, Infini ou Tableau), document, code ou PDF en un toucher.
  Sur iPhone/iPad, aussi en rond sur l'écran verrouillé.

L'app et les widgets partagent la liste des fichiers récents sans rien à régler, avec un compte Apple gratuit :
sur iPhone/iPad par le trousseau de l'équipe (`<équipe>.fr.plume.ecriture.partage`), sur Mac par le groupe d'apps
`<équipe>.fr.plume.ecriture`.

## Ce que l'app ajoute à la page

| Fonction | Comment |
|---|---|
| Affichage d'un bord à l'autre, sans bande noire derrière l'heure | `viewport-fit=cover` + couleur de fond de la page autour |
| Enregistrer / exporter | « Enregistrer dans Fichiers » (iPhone/iPad), fenêtre Enregistrer (Mac) |
| Double-tap de l'Apple Pencil | `UIPencilInteraction` → `window.plumePencilDoubleTap()` (action choisie dans le carnet) |
| IA « Apple » | Apple Intelligence sur l'appareil (Foundation Models, iOS/macOS 26) |
| IA « Claude » | API Claude avec ta clé (demandée à la première utilisation, gardée sur l'appareil) |
| Impression | impression système |
| 120 images/s | `CADisableMinimumFrameDurationOnPhone` |

## Mettre à jour la page

Le dossier `Web/` est une copie de l'artifact Plume publié (`index.html`, `pdfjs/`, `pyodide/`).
Pour une nouvelle version de Plume, on remplace `Web/index.html` (et les autres fichiers s'ils ont changé),
puis on relance ▶︎ dans Xcode.

## Versions

- **1.17.8** (29 déc. 2026) — Défilement allégé partout : le verre n’est plus découpé à part à chaque image, les verres invisibles sont éteints, la page ne remesure plus ses bulles en défilant, un PDF ne redessine que les pages qui arrivent. Un fichier modifié sur deux appareils à la fois garde les deux versions ; renommer, déplacer et les réglages passent bien d’un appareil à l’autre ; plus de texte perdu quand la mémoire est pleine ou quand l’app se ferme. La paume n’abîme plus un trait. Un programme bavard ne fige plus la page. Menus, recherche et Échap corrigés.
- **1.17.7** (29 déc. 2026) — Le bouton de la barre latérale reste en haut quand on fait défiler la liste (iPad et Mac).
- **1.17.6** (28 déc. 2026) — Mac : la bulle de la barre du haut glisse sans déplacer la fenêtre. Échap dans la recherche de la bibliothèque referme le champ au lieu d’ouvrir un fichier. La recherche a plus de place à côté de la barre.
- **1.17.3** (28 déc. 2026) — Mac : barres du haut au format des apps Mac. Tout tient sur une ligne de 52 pt avec les boutons rouge, orange et vert ; capsules de 38 pt au lieu de 50, texte de 13 pt. La barre des sections est proportionnelle à l’écran (42 % de sa largeur, moins si la fenêtre est plus petite ; dans une fenêtre étroite, un menu remplace les noms, comme dans Photos), noms écartés, plus d’air au-dessus des boutons Nouveau, Ouvrir… Mêmes barres fines dans Documents, Code, Carnets et PDF. Barres de l’iPad et de l’iPhone inchangées. Nouveau carnet : les papiers se reconnaissent d’un coup d’œil, et Créer est visible sans défiler sur iPhone.
- **1.17.1** (28 déc. 2026) — Couvertures : un seul système. Toucher « Couverture » l’applique tout de suite et montre les 12 modèles au même endroit, dans Réglages comme dans le menu d’un fichier (Cuir et Coloré prennent la couleur de la section). Le dernier choix l’emporte toujours : un choix dans Réglages change toute la section, un choix sur un fichier ne change que lui. Avec un dossier de synchro, la couverture de chaque fichier est maintenant la même sur tous les appareils. Sur iPad et Mac, les fichiers sont espacés : 8 par ligne au plus. iPhone : la barre d’outils de Code est à la même hauteur que les autres ; un menu ne passe plus sous l’encoche ; un carnet ou un PDF jamais modifié a un aperçu.
- **1.17** (28 déc. 2026) — Widgets sur iPhone, iPad et Mac. « Récents » : les derniers fichiers ouverts, toutes sections ou une seule ; un toucher ouvre ce fichier précis, même app fermée, dans la même fenêtre sur Mac ; ▲ ▼ montrent les suivants (un widget ne défile pas au doigt). « Plume » : les quatre sections, un toucher pour les ouvrir, « + » pour créer. « Nouveau » : un carnet Page, Infini ou Tableau, un document, un code ou un PDF en un toucher (aussi sur l'écran verrouillé de l'iPhone et de l'iPad).
- **1.16.2** (28 déc. 2026) — L’interface ne zoome plus jamais : ni en pinçant une barre, un menu, un panneau ou la bibliothèque, ni en touchant deux fois, ni en écrivant dans un champ. Le zoom reste là où il sert : pages des carnets et des PDF, tableau blanc, et taille du texte en pinçant le texte d’un document.
- **1.16.1** (28 déc. 2026) — Couvertures en cuir, avec coutures et élastique, une couleur par section ; dans Réglages, « Style des couvertures » permet de choisir Cuir ou Coloré. Menu Vignette : les échantillons montrent enfin les vraies couvertures (Cuir et Rayures étaient vides). Bibliothèque : les « ⋯ » des fichiers et des dossiers sont plus gros et se touchent facilement (46 × 48 points), dans les quatre sections. Plan d’un document : au doigt, aller à un titre n’ouvre plus le clavier et n’active plus Annuler.
- **1.16** (28 déc. 2026) — Barre latérale collée au bord de l’écran, sur toute la hauteur ; un nom de fichier trop long y finit par « … ». Vignettes : Aperçu, Titre ou Couverture dans les quatre sections (dans Code, l’aperçu montre les premières lignes du fichier). Les quatre sections se ressemblent partout : un fichier supprimé (PDF, code, carnet) va dans « Supprimés récemment » et peut être récupéré, Dupliquer et Enregistrer dans Fichiers existent partout, la vue liste montre les dossiers en lignes et une petite vignette pour chaque fichier, les panneaux Plan et Pages ont la même forme et sont collés au bord, et sur iPhone les barres d’outils ont la même hauteur avec ✦ et ⋯ à droite. Corrigé : « Tout » sélectionner ne prend plus les fichiers d’une rubrique repliée sans les montrer ; un lien [[…]] vers un titre au début identique ouvrait le mauvais document ; un nom donné à la main pouvait changer ; un document pouvait rester bloqué après un toucher sur le plan ; liseré clair dans les coins arrondis des couvertures ; noms des documents coupés à 32 lettres.
- **1.15** (27 déc. 2026) — Fluidité : l’app demande la cadence maximale de l’écran dès qu’un doigt se pose ou que quelque chose bouge, et ne recalcule plus rien pendant un trait au Pencil ni pendant le défilement des fichiers. Changer de section : boutons, icônes et contours prennent leur couleur en même temps que la bulle (plus de fondu d’une demi-seconde, qui redessinait toute la page) et ne bougent plus. Annuler et Rétablir sont juste après le bouton bibliothèque, dans toutes les sections. Bibliothèque : les fichiers vont jusqu’au bord bas de l’écran, visibles derrière la barre. Réglages : le menu prend toute la hauteur disponible. iPhone et iPad : le défilement dans les menus est celui d’iOS (120 images par seconde, élan et rebond), même en partant d’un choix glissant. Vignettes de la bibliothèque : trois par ligne sur iPhone, réduites d’autant sur iPad et Mac. Une seule chose défile à la fois : le document reste immobile derrière un menu, la bibliothèque ou un carnet, et un document court ne défile plus dans le vide. Plus de points de suspension dans les boutons, les menus et les noms trop longs. Vignettes : « Couverture » remplace « Aucune », un dessin différent pour chaque fichier dans la couleur de sa section. Les champs et réglettes des menus sont posés sur le verre, sans trou. Au doigt, plus de ligne grise qui reste ni de premier toucher perdu. Carnets : « Page », « Infini », « Tableau ». Bibliothèque : les dossiers passent avant les fichiers récents, et chaque titre plie ou déplie sa rubrique. Choix glissants : la couleur est coupée au bord exact de la bulle. « Titre » remplace « Titre en grand ». Corrigé : outils du carnet qui disparaissaient en faisant défiler la barre, menu resté ouvert en changeant de section, recherche cachée mais active, interrupteurs dessinés éteints, case du panneau Formule, aperçus du soulignement et du surlignage, code sous l’heure quand la barre est masquée.
- **1.14** (27 déc. 2026) — Menus fluides : dessinés une seule fois, ils s’ouvrent et se ferment avec une animation de l’app. Textes dessinés à la résolution exacte de l’écran. iPhone et iPad : les choix glissants des menus sont les vrais sélecteurs d’Apple. Barre du haut d’après Apple News : bouton standard de la barre latérale, noms des sections, loupe, dans une seule capsule de verre. Le même bouton sert dans la barre latérale, et l’une passe à l’autre d’un seul mouvement. Grande fenêtre : titre et sections sur une ligne. Corrigé : toucher à côté d’un menu n’ouvre plus le fichier qui se trouve dessous ; iPhone, la barre du Code reste sous l’heure ; Réglages, le texte de la synchronisation ne s’écrit plus sous l’IA.
- **1.13** (27 déc. 2026) — iPad et Mac : quand la barre latérale est masquée, une barre fine en haut, comme dans Apple News : une seule capsule de verre avec le bouton de la barre latérale puis les noms des sections (sur iPad, c’est l’affichage par défaut). Barre latérale plus grande. Menus et Réglages : la barre des choix glissants est en vrai verre et ses bords se creusent sous la bulle touchée. Menus lisibles en mode sombre avec le réglage Transparente.
- **1.12** (27 déc. 2026) — Barre des sections sur iPhone et iPad : ce qui passe sous la bulle prend la couleur de sa propre section (PDF rouge, Documents orange, Code vert, Carnets bleu), coupée au bord de la bulle, même entre deux sections. Sur Mac et dans les menus, la couleur des icônes ne coule plus vers le haut de la bulle. Bibliothèque : les fichiers s'effacent avant d'arriver sous les bulles, leur texte ne se déforme plus sur les bords.
- **1.11** (27 déc. 2026) — Un dossier ouvert montre tous ses fichiers ensemble (PDF, documents, code et carnets), sur la page et dans la barre latérale, quelle que soit la catégorie d'où l'on vient. Dans un dossier, les Réglages proposent le tri par catégorie (celle en cours en premier) ou par date de création, de modification, titre ou taille. Sélectionner, déplacer et supprimer marchent sur des fichiers de types différents.
- **1.10** (27 déc. 2026) — Vérification complète : titre des dossiers sur une ligne (les réglages restent accessibles sur iPhone), grille des dossiers à noms longs, recherche depuis le début, recherche du code sous la barre d'outils, plan plus fluide au trackpad avec son titre fixe.
- **1.9** (27 déc. 2026) — Verre partout : boutons de l'accueil, recherche, barre latérale, plans et grands menus qui défilent utilisent aussi le verre d'Apple. Les boutons de l'accueil restent épinglés sous le titre ; ce qui défile avec la page (dossiers, ⋯ des fichiers) reste à plat.
- **1.8** (27 déc. 2026) — Barre latérale : les fichiers apparaissent aussi, sous leurs dossiers et sous-dossiers ; un appui ouvre le fichier. Sur iPad, quand la barre latérale est masquée, la barre des sections en verre passe en haut, au centre.
- **1.7** (27 déc. 2026) — iPad et Mac : barre latérale dans la bibliothèque, avec les sections et les dossiers à gauche et les fichiers à droite. Un bouton la masque ; la barre du bas revient alors. L'iPhone garde sa barre du bas.
- **1.6** (27 déc. 2026) — Bulle Liquid Glass refaite d'après celle d'Apple. iPhone et iPad : la barre des sections est la vraie barre d'onglets d'Apple. Mac et choix glissants : une sous-bulle invisible déforme icônes et lettres tout autour du bord, le centre reste net.
- **1.5** (25 déc. 2026) — Nouveau logo : plume dorée sur fond bleu nuit, sur Mac, iPad et iPhone.
- **1.4** (24 déc. 2026) — La barre qui contient les boutons est la même, et toujours visible, dans Documents, Code, Carnets et PDF ; sa transparence suit le réglage. Mac : pincer sur le trackpad zoome dans les carnets, PDF et tableaux blancs ; boutons à 16 px des bords en plein écran ; tirer une bulle ne fait plus défiler la page de côté.
- **1.3** (24 déc. 2026) — Mode sombre : de nouveau le vrai verre d'Apple en direct, assombri par sa propre teinte. En réglage Transparente, on voit l'arrière au travers. Barre du haut assombrie elle aussi, avec une part de transparence, et plus d'ancien dessin figé derrière elle. Carnet et tableau blanc : seules les parties qui apparaissent sont redessinées, jusqu'à 120 images par seconde sur les écrans qui le permettent. iPhone : les boutons du carnet ne sont plus décalés vers la gauche.
- **1.2** (24 déc. 2026) — Mode sombre : le verre est nettement assombri et reste lisible au-dessus d'une page blanche (outils, zoom, numéro de page). Une page blanche en haut de l'écran ne fait plus passer les boutons en clair. Outils du carnet et du PDF : même verre que les autres boutons. Tableau blanc : la carte suit le mouvement sans saccades.
- **1.1** (24 déc. 2026, numérotation reprise) — Barres du haut à la même place et à la même taille dans Documents, Code, Carnets et PDF, sur iPhone, iPad et Mac. iPhone : dans le code, ✦ et ⋯ restent fixés à droite ; dans le carnet, les outils d'écriture sont visibles tout de suite.
- **1.66** (24 déc. 2026) — Même bulle que la barre du bas sur tous les choix glissants. Plus de bulles en double (fond de la page resté sous le verre). Carnet au stylet nettement plus fluide, frappe allégée, menus qui apparaissent plus vite. Boutons du haut de la bibliothèque jamais coupés au premier lancement. Coche du choix visible dans les menus, anneau de la couleur choisie et contours des pastilles dans le verre, ⋯ des carnets et PDF visible en sombre.
- **1.65** (20 déc. 2026) — Barre du bas : même bulle que partout ailleurs dans Plume. Plus large quand on appuie (1,28 × 1,45), et goutte vivante : deux bords à ressort (l'avant part vite, l'arrière suit), elle s'étire en glissant puis se reforme avec un petit rebond.
- **1.64** (20 déc. 2026) — Barre du bas : la version noire des icônes n'apparaît plus sous la bulle (plus de doublon derrière la version colorée déformée).
- **1.63** (20 déc. 2026) — Barre du bas : les autres sections restent visibles (la déformation ne touche plus que la bulle), bulle un peu plus épaisse (au repos et quand on appuie). Réglages et menus dont le contenu défile : verre de la page, collé, plus de bug.
- **1.62** (20 déc. 2026) — Choix d'Estéban : tout ce qui défile (bibliothèque, ⋯ des fichiers, barres dans le document) garde le verre dessiné par la page, collé au pixel ; le verre d'Apple reste sur les barres fixes et les menus.
- **1.61** (20 déc. 2026) — Bords de la bulle déformants (Liquid Glass) : ce qui passe près d'une paroi est serré vers elle, uniquement sur les côtés (shader Lens.metal), barre du bas et tous les choix glissants. Menus dessinés déjà finis (plus gris puis noirs). Boutons de la bibliothèque refaits à neuf pour chaque section (jamais la couleur de la section d'avant).
- **1.60** (20 déc. 2026) — Retour de la petite bulle grise d'origine (barre du bas et tous les choix glissants), la pilule garde son verre. Moins de lag : une bulle dont rien de visible n'a changé n'est plus redessinée, et l'image est encodée sans figer la page.
- **1.59** (20 déc. 2026) — Mac : la page défile elle-même au même instant que le verre (molette et trackpad, avec l'élan), les bulles restent collées à leurs boutons pendant le défilement.
- **1.58** (19 déc. 2026) — Bulle touchée aux proportions de celle d'Apple (1,5× plus large, 1,6× plus haute, elle dépasse nettement de la pilule) avec un bord de verre plus large. Les boutons Nouveau / Ouvrir / Scanner gardent leur verre sous la barre de recherche (plus de passage au gris). Les couleurs des boutons suivent l'onglet actuel (plus celle de l'onglet précédent). Les menus apparaissent directement finis (plus de passage du gris au noir).
- **1.57** (19 déc. 2026) — Bulle touchée : même largeur, plus haute (elle dépasse de la pilule en haut et en bas). Son bord de verre déforme ce qui passe dessous, son centre reste net et en couleur ; elle reste levée pendant qu'elle glisse vers la section touchée. Pareil sur tous les choix glissants. Les boutons qui passent sous la barre de recherche gardent le même verre (plus d'assombrissement). Le verre suit les boutons dans le même instant pendant le défilement ; la page ne rebondit plus.
- **1.56** (19 déc. 2026) — Verre sans aucune teinte : partout le même Liquid Glass d'Apple (une texture, pas une couleur). Bulle touchée comme celle d'Apple : bien plus grosse (plus large et plus haute, sans être étirée), débordant de la pilule, en verre clair posé sous les icônes qui restent nettes. Même bulle sur tous les choix glissants. Réglages : la bulle n'est plus un aplat vert qui cache le texte. Le verre reste sur les boutons à moitié cachés quand on fait défiler.
- **1.55** (19 déc. 2026) — Fluidité : le verre n'est plus redessiné en boucle (défilement et barres à 120 images/s). Les boutons gardent leur largeur d'avant : deux capsules voisines ne fusionnent plus (le bouton ✦ ⋯ n'est plus élargi pour rien).
- **1.54** (19 déc. 2026) — Bulle touchée bien plus large (elle déborde de la pilule), jamais plus haute ni étirée en hauteur. Tous les choix glissants (Réglages, menus, carnet…) ont la même bulle que la barre du bas, dessinée par l'app : fond gris, couleur seulement dans la bulle, goutte de verre quand on la touche. Le réglage « Transparence de la barre et des menus » change le verre : Transparente = verre clair, Intermédiaire = verre normal, Opaque = verre teinté.
- **1.53** (19 déc. 2026) — Icônes et textes des bulles de nouveau noirs et nets : ils sont posés au-dessus du verre (la 1.52 les mettait dessous, d'où le gris). Plus de déformation verticale de la bulle de la barre du bas.
- **1.52** (19 déc. 2026) — Verre plus fluide (positions seules relues à chaque image, plus de dessin au survol ni pendant les animations, images décodées hors du fil principal, toutes les bulles dans un seul conteneur de verre). La bulle de la barre du bas devient une goutte de verre d'Apple quand on la touche ou la fait glisser, et s'étire avec la vitesse.
- **1.51** (19 déc. 2026) — Vrai Liquid Glass d'Apple sur toutes les bulles (barres, menus, boutons ronds, bibliothèque, carnet, code, PDF) : l'app dessine le verre puis, par-dessus, les mêmes icônes et textes. Plus rien ne se reflète à l'envers. Mêmes boutons, mêmes places.
- **1.50** (19 déc. 2026) — Plus de verre posé par-dessus les bulles ni de lentille sur les onglets (reflets à l'envers des textes). Pilule du bas inchangée.
- **1.49** (19 déc. 2026) — Barre des sections : la bulle déborde plus de la pilule quand on appuie ou glisse ; icône PDF sans texte dedans.
- **1.48** (19 déc. 2026) — Vrai Liquid Glass d'Apple de retour sur toutes les bulles, gardé seulement sur leur bord (anneau fin) : plus de reflet à l'envers des icônes et textes. Même chose pour la bulle de la barre des sections.
- **1.47** (19 déc. 2026) — Barre des sections : la bulle est une lentille en verre d'Apple qui déforme un peu les icônes et les noms dessous (pilule inchangée).
- **1.46** (19 déc. 2026) — Retour des bulles de la 1.44 (le verre posé par-dessus déformait leurs icônes et textes). Barre des sections : la bulle ne reste plus gonflée si un appui est interrompu.
- **1.45** (19 déc. 2026) — Vrai Liquid Glass d'Apple sur toutes les bulles : barres d'outils (Documents, Code, Carnets, PDF), menus, boutons de l'accueil, zoom, barres de recherche et de sélection (iOS 26 / macOS 26).
- **1.44** (19 déc. 2026) — iPhone : la barre des sections descend (21 pt du bord de l'écran, comme les applications Apple).
- **1.43** (19 déc. 2026) — Barre des sections native : seule la partie dans la bulle est colorée, chaque section dans sa couleur (à cheval sur deux, chaque moitié prend la couleur de dessous).
- **1.42** (19 déc. 2026) — Barre des sections (PDF, Documents, Code, Carnets) native : vrai Liquid Glass d'Apple (iOS 26 / macOS 26), qui déforme en direct ce qui passe dessous. Plus de copie de la page.
- **1.41** (19 déc. 2026) — Retour en arrière sur la 1.40 (le reflet animé vibrait).
- **1.40** (19 déc. 2026) — Changement de section : le reflet dans la barre en verre glisse et apparaît en même temps que le contenu (il ne montre plus l'arrivée en avance).
- **1.39** (19 déc. 2026) — Reflet de la barre réaligné aussi dans PDF, Code, Carnets (vérifié dans WebKit) ; plus de curseur ni de clavier automatique à l'ouverture ; éditeur de code sans rebond qui vibre ; capsule de la roue redessinée dès la fermeture du menu ; iPhone/iPad : la page rétrécit au-dessus du clavier, la barre ne saute plus.
- **1.38** (19 déc. 2026) — Verre liquide de la barre des sections : le reflet du contenu derrière est de nouveau exactement aligné (décalé de 16 points depuis la 1.28).
- **1.37** (19 déc. 2026) — iPhone/iPad : pendant un glissement de côté dans l'accueil, la page ne défile plus vers le haut ou le bas (le sens est décidé au premier mouvement).
- **1.36** (19 déc. 2026) — iPhone/iPad : ouvrir un document (ou un fichier de code) depuis l'accueil ne sort plus le clavier ; il apparaît quand on touche le texte.
- **1.35** (19 déc. 2026) — La barre de sections en verre liquide (et les autres choix en verre) ne grossit plus quand on appuie : elle reste fixe, seule la bulle bouge.
- **1.34** (19 déc. 2026) — IA de l'appareil : message clair quand l'appareil ne l'a pas (proposer un autre fournisseur dans les Réglages, sans basculer tout seul).
- **1.33** (19 déc. 2026) — iPhone/iPad : le défilement vers le bas ne change plus de section par erreur (le sens du geste est décidé au début) ; chaque section garde sa position de défilement.
- **1.32** (19 déc. 2026) — Bibliothèque : plus de croix en haut à droite (toutes les sections, tous les appareils).
- **1.31** (19 déc. 2026) — Code : la couverture remplit la vignette (elle ne passe plus dessous), contour de sélection entier.
- **1.30** (19 déc. 2026) — Bibliothèque identique dans les 4 sections : vignettes de même taille, ⋯ à côté du nom (grille) ou à droite (liste), nom puis date et détails dessous, mêmes messages « vide », menu ⋯ sans titre, plus de « · · » ni de « PDF » répété.
- **1.29** (19 déc. 2026) — Bibliothèque : sous chaque fichier, toujours la date d'abord, puis les détails (Documents, PDF, Code, Carnets).
- **1.28** (19 déc. 2026) — Bibliothèque : plus d'espace entre la ligne « Récents » et les vignettes, le même dans les 4 sections.
- **1.27** (19 déc. 2026) — Bibliothèque : plus de second titre « Carnets » / « PDF » / « Fichiers de code » sous « Récents », comme dans Documents.
- **1.26** (19 déc. 2026) — Retour à l'accueil sans zoom ni ralentissement (iPhone/iPad : plus de fenêtre Enregistrer, la copie va dans Fichiers) ; menus (concentration…) sans faire sauter le clavier ; glisser de côté dans la bibliothèque immédiat et jamais perdu (iPhone/iPad) ; zoom des carnets et PDF en bas à gauche, comme le tableau blanc.
- **1.25** (19 déc. 2026) — Code, Carnets, PDF : la barre qui contient les outils revient, comme dans Documents, et suit le même réglage d'opacité (Transparente / Intermédiaire / Opaque).
- **1.24** (19 déc. 2026) — Mac : balayage de côté = changement de section immédiat, même animation que le clic sur l'onglet ; un geste = une section.
- **1.23** (19 déc. 2026) — Mac : balayage de section avec le suivi natif d'AppKit (trackSwipeEvent, comme « Précédent » dans Safari) ; iPhone/iPad inchangés.
- **1.22** (19 déc. 2026) — Mac : balayage trackpad refait, la liste suit les doigts (sens naturel du trackpad), bascule après un quart de largeur, sinon revient ; élastique aux bouts.
- **1.21** (19 déc. 2026) — Mac : glisser à deux doigts vers le côté sur le trackpad, dans la bibliothèque, passe à la section voisine (comme le balayage sur iPad/iPhone).
- **1.20** (19 déc. 2026) — Mac : la page couvre toute la fenêtre (zone de la barre de titre comprise, plein écran aussi), sans marge de sécurité en haut.
- **1.19** (19 déc. 2026) — Mac : correction du plantage au lancement de la 1.18.
- **1.18** (19 déc. 2026) — Mac : plus de bande noire en haut (WebKit réservait la hauteur de la barre de titre).
- **1.17** (19 déc. 2026) — Carnets, PDF, Code : plus de bande en haut ; petits traits verticaux entre les outils de chaque bulle, comme dans Documents.
- **1.16** (19 déc. 2026) — Trait de couleur du surligneur aligné sur celui du « A » (même place, même taille).
- **1.15** (19 déc. 2026) — Code, Carnets et PDF : même barre du haut que Documents (même fond et même flou derrière les outils).
- **1.14** (19 déc. 2026) — Carnets/PDF : plus d'espaces vides réservés dans la barre (ni défilement dans le vide) ; étoile de l'IA dessinée et parfaitement centrée partout.
- **1.13** (19 déc. 2026) — Carnets et PDF : plus de petite bulle vide entre l'épaisseur du trait et l'IA (groupe caché qui restait affiché).
- **1.12** (19 déc. 2026) — Plus de trait ni de bande sous les barres du haut (documents, carnets, PDF, code) ; zoom du carnet lisible jusqu'à 600 %.
- **1.11** (19 déc. 2026) — Mode sombre noir (fond #000, menus et cartes gris Apple #1C1C1E).
- **1.10** (19 déc. 2026) — iPhone/iPad : l'heure reste visible, plus de bande grise en haut des documents (fond qui se fond dans la page).
- **1.9** (19 déc. 2026) — iPad : barre heure/batterie masquée, plus de bande en haut.
- **1.8** (19 déc. 2026) — Mac en plein écran : plus de bande vide au-dessus de la barre d'outils.
- **1.7** (19 déc. 2026) — Synchro iCloud Drive plus fiable sur iPhone/iPad : lecture coordonnée du dossier et téléchargement forcé des versions modifiées sur un autre appareil.
- **1.6** (19 déc. 2026) — iPhone : le bouton ✦ de l'IA est dans la bulle de ⋯ (plus de bulle vide écrasée
  dans la barre).
- **1.5** (19 déc. 2026) — synchro entre iPhone, iPad et Mac par un dossier iCloud Drive choisi dans
  Réglages › Synchronisation (compte Apple gratuit suffisant) : documents, carnets, PDF, code, réglages.
- **1.4** (19 déc. 2026) — dossier Plume de Fichiers rangé par section : Documents (.docx), Carnets et PDF
  (.pdf avec les annotations), Code (fichiers tels quels). Renommer/supprimer suit dans Fichiers.
- **1.3** (19 déc. 2026) — iPhone et iPad : dossier « Plume » dans l'app Fichiers (Sur mon iPhone/iPad),
  chaque document y est recopié en .docx tout seul quand il change (renommé et supprimé avec lui).
- **1.2** (19 déc. 2026) — iPhone, iPad et Mac : la page va d'un bord à l'autre (plus de bande blanche
  sous l'heure), barre des sections plus basse, numéro de page du carnet en bas, bouton ✦ de l'IA
  toujours dans la barre de l'iPhone (quelle que soit l'IA choisie), « Demander à l'IA » partout.
- **1.1** (18 déc. 2026, 22h35) — Mac : plus de bande noire en haut, la page monte sous les boutons
  de la fenêtre ; halo de la bibliothèque jusqu'en haut ; icône bleue clair/sombre avec texture.
- **1.0** (18 déc. 2026) — première version : Plume embarqué (Python, pdf.js), enregistrement dans Fichiers,
  double-tap du Pencil, Apple Intelligence, Claude, impression, 120 Hz.

Pour vérifier la version installée sur le Mac : menu Plume › À propos de Plume.
