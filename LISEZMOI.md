# Mon Vol — suivre son avion sans internet

Mon Vol est une appli web qui s'installe sur l'écran d'accueil du téléphone, comme une vraie appli.
Elle suit ton avion **en temps réel grâce au GPS du téléphone**. Le GPS reçoit les satellites même en mode avion : pas besoin d'internet à bord.

- **Mon vol** : départ, arrivée, ta place (moyen ou long-courrier), ton personnage homme ou femme (coiffure, barbe, tenue, accessoires).
- **Carte** : une carte satellite façon Google Maps (images NASA), ou le plan OpenStreetMap avec internet. Touche l'avion pour passer en 3D. Elle montre l'altitude, la vitesse, le temps restant, l'heure d'arrivée et le pays ou l'océan survolé.
- **3D** : l'avion au-dessus de la Terre (jour et nuit réels), la cabine avec ton personnage assis à ta place, la vue par le hublot, le globe.
- **Radar** : les avions autour de toi en direct (il faut internet : au sol ou avec le wifi de bord).
- **Ton parcours à l'aéroport, en temps réel** : entre la date et l'heure de départ dans « Mon vol ». Le jour J, l'onglet 3D (vue « Aéroport ») montre ton personnage à la même heure que toi : arrivée en taxi, enregistrement avec la pièce d'identité et la valise, sécurité, repas, attente à la porte, embarquement par la passerelle, installation à ta place, repoussage, roulage et décollage. Bouton « Retard +15 min » si ton vol est retardé.
- **Vol de démo** : pour tout essayer chez toi.

## Mettre l'appli en ligne (une seule fois, gratuit)

Il faut une adresse en https pour que le téléphone accepte le GPS et le mode hors-ligne.

**Avec GitHub Pages**
1. Crée un compte gratuit sur github.com.
2. « New repository », nom `mon-vol`, public, puis « uploading an existing file ».
3. Envoie **tous les fichiers** de ce dossier (pas le dossier lui-même), puis « Commit changes ».
4. Settings → Pages → Branch : `main`, dossier `/ (root)` → Save.
5. Une à deux minutes après, l'appli est à l'adresse `https://TON-PSEUDO.github.io/mon-vol/`.

**Autre solution** : Netlify Drop (app.netlify.com/drop), en glissant le dossier, avec un compte gratuit pour le garder.

## L'installer sur le téléphone
- **iPhone (Safari)** : ouvre l'adresse → bouton Partager → « Sur l'écran d'accueil ».
- **Android (Chrome)** : ouvre l'adresse → menu ⋮ → « Installer l'application ».

## Avant chaque vol (avec le wifi)
1. Ouvre l'appli une fois : elle enregistre la carte du monde et la 3D (étape 1 « Prête pour le hors-ligne » en vert).
2. Choisis ton trajet, ta place et ton personnage.
3. Étape 2 : touche « Télécharger » pour garder la carte satellite de ton trajet (environ 10 à 20 Mo).
4. Appuie sur « Tester » pour le GPS et accepte la localisation.

## Retard ou à l'heure ? (clé API gratuite)
1. Crée un compte gratuit sur RapidAPI, abonne-toi à **AeroDataBox**, offre **Basic à 0 $** (400 unités par mois, environ 200 vérifications, sans dépassement payant).
2. Dans l'appli, onglet Mon vol, ouvre « Ta clé API gratuite » et colle ta clé. Elle reste seulement sur ton téléphone, jamais sur GitHub.
3. Mets la date et le numéro de vol. De 4 h avant le départ jusqu'au décollage, l'appli vérifie toute seule toutes les 15 minutes (seulement quand elle est ouverte) : « À l'heure » ou « Retard +35 min », le terminal et la porte. Le terminal et la porte s'écrivent tout seuls dès qu'ils sont annoncés (avec une alerte, et aussi si la porte change). En cas de retard, ton parcours à l'aéroport se décale tout seul. Dans l'avion, elle garde la dernière info.

## Ce que tu survoles (villes, pays, mers)
- Onglet **Carte** : « Au-dessus de » indique la ville survolée (« Bordeaux · France ») ou la plus proche (« France · à 23 km au nord de Bordeaux »).
- **Ce que tu survoles** : la liste des villes près de la route (à gauche ou à droite, à combien de km, et 👀 si tu les vois de ton hublot), les frontières et les mers, avec l'heure de passage. Avant le vol, les heures viennent de l'horaire ; en vol, de ta vraie vitesse GPS.
- Une alerte quand tu passes une frontière ou une mer, et quand tu survoles une grande ville.
- La liste d'environ 7 300 villes se télécharge toute seule la première fois que tu ouvres l'appli avec internet, puis reste dans le téléphone pour le vol.

## L'arrivée en 3D
Après le vol, la 3D continue toute seule : l'approche (vue Dehors ou Hublot), le toucher des roues avec un petit nuage de fumée, le freinage, le roulage jusqu'à la porte, le débarquement dans la cabine (les rangs de devant sortent d'abord), la salle des bagages avec ta valise qui arrive sur le tapis, la sortie et le taxi. Avec le GPS, l'heure du vrai atterrissage est repérée toute seule.

## Recaler sur le vrai décollage et le vrai atterrissage
- Avec le GPS (« Embarquer et suivre mon vol »), tout est automatique : l'avion 3D attend au bout de la piste et décolle quand le vrai avion accélère ; le vrai atterrissage est repéré tout seul.
- Sans GPS (position estimée) : touche **✈️ Je décolle maintenant** quand tu sens l'avion décoller, puis **🛬 J'ai atterri** à l'arrivée. Tout se recale à la minute près (position, villes survolées, heure d'arrivée, débarquement, bagages). Les boutons apparaissent sur la carte et dans la 3D au bon moment, et marchent en mode avion. Un lien « annuler » permet de revenir à l'horaire.
- Les boutons « −5 min / Retard +5 min » corrigent l'heure plus finement.

## Radar
Les services radar gratuits refusent maintenant les sites web. Le radar passe donc par ton petit relais gratuit sur Cloudflare (`monvol-radar.entreprisechubb.workers.dev`, code dans `radar-worker.js`) : il va chercher les avions sur adsb.lol et ne répond qu'au site de Mon Vol. Il faut internet (pas en mode avion).

## Dans l'avion
- Appuie sur « Embarquer et suivre mon vol ».
- Mets le téléphone près du hublot. Sans internet, le premier calage GPS peut prendre 2 à 5 minutes.
- Garde l'écran allumé, l'appli ouverte : une appli web ne reçoit pas le GPS écran éteint. Ton trajet est gardé et reprend dès que tu rouvres.

## Limites à connaître
- L'altitude dépend du téléphone (certains ne la donnent pas).
- Le plan (style Google Maps avec les rues) a besoin d'internet ; la carte satellite, elle, marche hors-ligne une fois téléchargée. Ses images vont jusqu'au niveau d'une région, pas des rues.
- Le radar en direct a besoin d'internet et dépend de services gratuits (adsb.lol, airplanes.live, OpenSky).
- La 3D est un dessin (avion et nuages agrandis pour être visibles), la position, elle, est réelle.
