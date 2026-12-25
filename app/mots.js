// Les paires de mots, rangées par catégorie. Une ligne = « mot|mot voisin ».
// Une bonne paire partage assez de points communs pour que l'imposteur se croie citoyen,
// et une vraie différence pour qu'on finisse par le démasquer.

const brut = {
  table: ["À table", `
Croissant|Pain au chocolat
Crêpe|Gaufre
Beurre|Margarine
Moutarde|Mayonnaise
Thé|Café
Vin|Bière
Champagne|Cidre
Raclette|Fondue
Camembert|Roquefort
Lasagnes|Cannellonis
Pizza|Quiche
Frites|Chips
Sushi|Maki
Couscous|Paella
Confiture|Miel
Nutella|Beurre de cacahuète
Yaourt|Fromage blanc
Macaron|Meringue
Éclair|Religieuse
Glace|Sorbet
Soupe|Purée
Jambon|Bacon
Saucisson|Chorizo
Hamburger|Kebab
Omelette|Œuf au plat
Ratatouille|Tian
Pomme|Poire
Citron|Pamplemousse
Fraise|Framboise
Abricot|Pêche
Melon|Pastèque
Courgette|Concombre
Oignon|Échalote
Brocoli|Chou-fleur
Limonade|Eau gazeuse
Huître|Moule
Crème brûlée|Flan
Baguette|Pain de mie
Tiramisu|Forêt-noire
Popcorn|Barbe à papa`],
  animaux: ["Animaux", `
Chien|Loup
Chat|Lynx
Cheval|Âne
Mouton|Chèvre
Lapin|Lièvre
Souris|Rat
Hamster|Cochon d'Inde
Poule|Dinde
Canard|Oie
Pigeon|Tourterelle
Corbeau|Pie
Aigle|Faucon
Hibou|Chouette
Perroquet|Perruche
Cygne|Flamant rose
Pingouin|Manchot
Requin|Orque
Dauphin|Baleine
Phoque|Otarie
Pieuvre|Méduse
Crabe|Homard
Grenouille|Crapaud
Lézard|Caméléon
Serpent|Ver de terre
Tortue|Escargot
Crocodile|Hippopotame
Lion|Tigre
Guépard|Panthère
Girafe|Autruche
Zèbre|Tapir
Chameau|Lama
Kangourou|Koala
Gorille|Chimpanzé
Panda|Ours polaire
Abeille|Guêpe
Papillon|Libellule
Moustique|Mouche
Fourmi|Termite
Hérisson|Porc-épic
Écureuil|Castor`],
  maison: ["À la maison", `
Canapé|Fauteuil
Chaise|Tabouret
Lit|Hamac
Couette|Couverture
Oreiller|Coussin
Douche|Baignoire
Savon|Shampoing
Serviette|Peignoir
Brosse à dents|Fil dentaire
Miroir|Fenêtre
Rideau|Volet
Tapis|Moquette
Balai|Aspirateur
Éponge|Serpillière
Lave-linge|Lave-vaisselle
Four|Micro-ondes
Réfrigérateur|Congélateur
Casserole|Poêle
Fourchette|Cuillère
Assiette|Bol
Verre|Tasse
Bougie|Lampe de poche
Marteau|Tournevis
Vis|Clou
Échelle|Escabeau
Escalier|Ascenseur
Cave|Grenier
Balcon|Terrasse
Cheminée|Radiateur
Ventilateur|Climatisation
Réveil|Horloge
Télévision|Ordinateur
Télécommande|Manette de jeu
Clé|Cadenas
Sonnette|Interphone
Poubelle|Corbeille
Armoire|Commode
Fer à repasser|Sèche-cheveux
Aiguille|Épingle
Tire-bouchon|Décapsuleur`],
  lieux: ["Lieux", `
Plage|Piscine
Mer|Lac
Montagne|Colline
Forêt|Jungle
Désert|Banquise
Île|Presqu'île
Paris|Londres
Rome|Athènes
Espagne|Portugal
Belgique|Suisse
Canada|Alaska
Égypte|Maroc
Bretagne|Normandie
Corse|Sardaigne
Tour Eiffel|Arc de Triomphe
Versailles|Chambord
Hôtel|Camping
Restaurant|Cantine
Boulangerie|Pâtisserie
Supermarché|Marché
Cinéma|Théâtre
Musée|Bibliothèque
École|Université
Hôpital|Pharmacie
Gare|Aéroport
Métro|Tramway
Parking|Garage
Autoroute|Périphérique
Pont|Tunnel
Église|Cathédrale
Château|Manoir
Prison|Caserne
Cimetière|Catacombes
Zoo|Cirque
Parc d'attractions|Fête foraine
Casino|Salle d'arcade
Mairie|Préfecture
Ferme|Écurie
Phare|Moulin
Grotte|Terrier`],
  metiers: ["Métiers", `
Médecin|Infirmier
Dentiste|Orthodontiste
Chirurgien|Boucher
Pharmacien|Chimiste
Vétérinaire|Éleveur
Avocat|Juge
Policier|Gendarme
Pompier|Secouriste
Détective|Espion
Militaire|Garde du corps
Professeur|Éducateur
Directeur d'école|Surveillant
Boulanger|Pâtissier
Cuisinier|Serveur
Coiffeur|Barbier
Fleuriste|Jardinier
Facteur|Livreur
Chauffeur de taxi|Conducteur de bus
Pilote d'avion|Astronaute
Marin|Pêcheur
Maçon|Carreleur
Plombier|Électricien
Menuisier|Bûcheron
Mécanicien|Chauffagiste
Architecte|Décorateur
Peintre|Sculpteur
Photographe|Cameraman
Journaliste|Romancier
Acteur|Mannequin
Chanteur|Musicien
Danseur|Acrobate
Clown|Magicien
Banquier|Comptable
Vendeur|Caissier
Agriculteur|Vigneron
Bibliothécaire|Libraire
Archéologue|Historien
Maire|Député
Traducteur|Interprète
Horloger|Bijoutier`],
  loisirs: ["Sports et loisirs", `
Football|Rugby
Tennis|Badminton
Basket|Handball
Volley|Balle au prisonnier
Ping-pong|Baby-foot
Golf|Croquet
Pétanque|Bowling
Natation|Plongée
Surf|Planche à voile
Ski|Snowboard
Patinage|Roller
Judo|Karaté
Boxe|Catch
Escrime|Tir à l'arc
Équitation|Rodéo
Vélo|Trottinette
Course à pied|Marche rapide
Randonnée|Escalade
Yoga|Pilates
Musculation|Gymnastique
Parachute|Parapente
Canoë|Aviron
Pêche à la ligne|Chasse
Échecs|Dames
Poker|Belote
Monopoly|La Bonne Paye
Scrabble|Mots croisés
Puzzle|Rubik's Cube
Fléchettes|Billard
Cache-cache|Chat perché
Loup-garou|Cluedo
Tricot|Couture
Peinture|Coloriage
Poterie|Pâte à modeler
Guitare|Violon
Piano|Accordéon
Batterie|Tambour
Karaoké|Chorale
Jeu vidéo|Jeu de société
Jardinage|Bricolage`],
  culture: ["Culture et fiction", `
Harry Potter|Gandalf
Dark Vador|Voldemort
Batman|Zorro
Superman|Spider-Man
James Bond|Sherlock Holmes
Indiana Jones|Lara Croft
Astérix|Lucky Luke
Tintin|Spirou
Obélix|Hulk
Les Schtroumpfs|Les Minions
Mario|Sonic
Pikachu|Totoro
Mickey|Bugs Bunny
Shrek|La Bête
Blanche-Neige|Cendrillon
La Belle au bois dormant|Raiponce
Peter Pan|Le Petit Prince
Pinocchio|Buzz l'Éclair
Le Petit Chaperon rouge|Boucle d'or
Robin des Bois|D'Artagnan
Vampire|Loup-garou
Fantôme|Zombie
Sorcière|Fée
Dragon|Dinosaure
Licorne|Pégase
Sirène|Triton
Zeus|Poséidon
Hercule|Achille
Ulysse|Christophe Colomb
Napoléon|Jules César
Louis XIV|Louis XVI
Cléopâtre|Néfertiti
Jeanne d'Arc|Marianne
Molière|Shakespeare
Victor Hugo|Émile Zola
Mozart|Beethoven
Picasso|Dalí
La Joconde|La Vénus de Milo
Titanic|Avatar
Star Wars|Star Trek`],
  nature: ["Nature et sciences", `
Soleil|Lune
Étoile|Planète
Mars|Jupiter
Comète|Astéroïde
Fusée|Satellite
Pluie|Neige
Orage|Tempête
Éclair|Feu d'artifice
Brouillard|Fumée
Arc-en-ciel|Aurore boréale
Vent|Courant d'air
Tornade|Tourbillon
Volcan|Geyser
Séisme|Avalanche
Rivière|Canal
Cascade|Fontaine
Vague|Marée
Sable|Gravier
Rocher|Caillou
Diamant|Cristal
Or|Bronze
Rose|Tulipe
Marguerite|Tournesol
Muguet|Lavande
Chêne|Érable
Sapin|Cactus
Herbe|Mousse
Champignon|Truffe
Trèfle|Ortie
Racine|Branche
Printemps|Automne
Aube|Crépuscule
Cœur|Cerveau
Main|Pied
Genou|Coude
Squelette|Momie
Microscope|Télescope
Aimant|Boussole
Robot|Drone
Électricité|Magnétisme`],
  quotidien: ["Vie de tous les jours", `
Mariage|Fiançailles
Anniversaire|Baptême
Vacances|Week-end
Lundi|Dimanche
Sieste|Grasse matinée
Rêve|Cauchemar
Rire|Sourire
Bâiller|Ronfler
Rhume|Allergie
Pansement|Plâtre
Régime|Jeûne
Embouteillage|File d'attente
Panne de voiture|Pneu crevé
Permis de conduire|Carte d'identité
Amende|Impôt
Loterie|Tombola
Pourboire|Argent de poche
Facture|Ticket de caisse
Réunion|Entretien d'embauche
Démission|Licenciement
Grève|Manifestation
Élection|Sondage
Courriel|Lettre
SMS|Carte postale
Mot de passe|Code secret
Selfie|Photo de classe
Rumeur|Secret
Mensonge|Blague
Premier rendez-vous|Rupture
Belle-mère|Grand-mère
Voisin|Colocataire
Jumeau|Sosie
Déménagement|Ménage
Pique-nique|Barbecue
Apéro|Goûter
Gueule de bois|Mal de mer
Tatouage|Piercing
Moustache|Barbe
Perruque|Casquette
Coup de soleil|Bronzage`],
  objets: ["Vêtements et objets", `
Pantalon|Short
Jupe|Robe
Chemise|T-shirt
Pull|Gilet
Manteau|Imperméable
Écharpe|Cravate
Gants|Moufles
Chaussettes|Collants
Baskets|Chaussons
Bottes|Sandales
Chapeau|Bonnet
Casque|Couronne
Ceinture|Bretelles
Lunettes|Jumelles
Montre|Bracelet
Collier|Boucles d'oreilles
Bague|Médaille
Sac à dos|Valise
Sac à main|Portefeuille
Parapluie|Parasol
Stylo|Crayon
Gomme|Correcteur
Cahier|Agenda
Livre|Journal
Dictionnaire|Encyclopédie
Ciseaux|Couteau
Colle|Ruban adhésif
Règle|Équerre
Calculatrice|Clavier
Téléphone|Talkie-walkie
Appareil photo|Caméra
Micro|Haut-parleur
Écouteurs|Bouchons d'oreilles
Pile|Prise électrique
Briquet|Allumettes
Parfum|Déodorant
Rouge à lèvres|Vernis à ongles
Peigne|Brosse à cheveux
Corde|Ficelle
Ballon|Bulle de savon`],
  fetes: ["Fêtes et traditions", `
Noël|Nouvel An
Pâques|Chandeleur
Halloween|Carnaval
Saint-Valentin|Fête des mères
Fête nationale|Fête de la musique
Bûche de Noël|Galette des rois
Sapin de Noël|Crèche
Guirlande|Boule de Noël
Cadeau|Enveloppe
Chocolats de Pâques|Calendrier de l'avent
Poisson d'avril|Canular
Muguet du 1er mai|Bouquet de mariée
Pétard|Cotillon
Confettis|Serpentins
Piñata|Chasse au trésor
Bal masqué|Soirée pyjama
Discothèque|Concert
Fête foraine|Cirque
Grande roue|Montagnes russes
Manège|Autos tamponneuses
Pomme d'amour|Churros
Kermesse|Brocante
Défilé|Procession
Majorette|Pom-pom girl
Fanfare|Orchestre
Discours|Toast
Demoiselle d'honneur|Témoin
Alliance|Bague de fiançailles
Robe de mariée|Robe de soirée
Smoking|Costume
Pièce montée|Gâteau d'anniversaire
Dragées|Bonbons
Faire-part|Invitation
Nappe|Chemin de table
Traiteur|Buffet
Crémaillère|Fête des voisins
Lune de miel|Croisière
Départ à la retraite|Remise de diplôme
Réveillon|Banquet
Minuit|Midi`],
  monde: ["Autour du monde", `
Madrid|Barcelone
Marseille|Nice
Lyon|Bordeaux
Strasbourg|Lille
La Réunion|La Guadeloupe
Alsace|Savoie
Moulin Rouge|Opéra Garnier
Notre-Dame de Paris|Sacré-Cœur
Louvre|Château de Versailles
Mont Blanc|Everest
Mont-Saint-Michel|Carcassonne
Seine|Loire
Statue de la Liberté|Big Ben
Colisée|Tour de Pise
Pyramides|Sphinx
Grande Muraille|Mur de Berlin
Taj Mahal|Alhambra
New York|Los Angeles
Istanbul|Le Caire
Venise|Amsterdam
Tokyo|Pékin
Rio de Janeiro|Buenos Aires
Las Vegas|Monaco
Hollywood|Cannes
Cuba|Jamaïque
Italie|Grèce
Pologne|Hongrie
Allemagne|Autriche
Suède|Norvège
Irlande|Écosse
Canada|États-Unis
Mexique|Brésil
Japon|Chine
Inde|Thaïlande
Maroc|Tunisie
Égypte|Jordanie
Australie|Nouvelle-Zélande
Islande|Groenland
Sahara|Amazonie
Pôle Nord|Pôle Sud`],
  ecrans: ["Écrans et musique", `
Netflix|YouTube
Instagram|TikTok
Facebook|LinkedIn
WhatsApp|Messenger
Google|Wikipédia
Série|Feuilleton
Dessin animé|Bande dessinée
Comédie musicale|Opéra
Film d'horreur|Film policier
Western|Film de guerre
Documentaire|Journal télévisé
Météo|Horoscope
Publicité|Bande-annonce
Télé-réalité|Jeu télévisé
Koh-Lanta|Fort Boyard
The Voice|Star Academy
Top Chef|Le Meilleur Pâtissier
Friends|The Big Bang Theory
Kaamelott|Monty Python
Game of Thrones|Le Seigneur des anneaux
Jurassic Park|King Kong
Les Dents de la mer|Le Grand Bleu
Matrix|Terminator
Retour vers le futur|Doctor Who
La Reine des neiges|Vaiana
Le Roi lion|Le Livre de la jungle
Toy Story|Cars
Intouchables|Bienvenue chez les Ch'tis
Les Bronzés|Camping
Louis de Funès|Bourvil
Charlie Chaplin|Mr. Bean
Johnny Hallyday|Elvis Presley
Édith Piaf|Barbara
ABBA|Queen
Les Beatles|Les Rolling Stones
Michael Jackson|Prince
Beyoncé|Rihanna
Rap|Slam
Rock|Métal
Vinyle|Cassette
Casque audio|Enceinte
Podcast|Radio`],
  enfants: ["Pour les petits", `
Chaton|Chiot
Vache|Taureau
Cochon|Sanglier
Coccinelle|Araignée
Poussin|Caneton
Banane|Ananas
Carotte|Radis
Bonbon|Sucette
Chocolat chaud|Lait
Gâteau|Tarte
Biberon|Tétine
Poupée|Doudou
Lego|Playmobil
Toupie|Yo-yo
Balançoire|Toboggan
Bac à sable|Pataugeoire
Voiture|Camion
Bus|Train
Avion|Hélicoptère
Bateau|Sous-marin
Tracteur|Grue
Cabane|Tente
Bonhomme de neige|Épouvantail
Père Noël|Saint Nicolas
Petite souris|Lapin de Pâques
Roi|Prince
Pirate|Viking
Chevalier|Cow-boy
Monstre|Ogre
Déguisement|Pyjama
Récréation|Mercredi
Maîtresse|Baby-sitter
Cartable|Trousse
Craie|Feutre
Nuage|Coton
Nez|Oreille
Papa|Papi
Comptine|Berceuse
Marionnette|Peluche
Cerf-volant|Avion en papier`],
};

export const CATEGORIES = Object.entries(brut).map(([id, [nom, lignes]]) => ({
  id,
  nom,
  paires: lignes.trim().split("\n").map((l) => l.split("|")),
}));

/** Catégorie réservée aux paires ajoutées par les joueurs. */
export const MES_MOTS = "perso";

/** Nom affichable d'une catégorie. */
export const nomCategorie = (id) =>
  id === MES_MOTS ? "Mes mots" : (CATEGORIES.find((c) => c.id === id)?.nom ?? "");
