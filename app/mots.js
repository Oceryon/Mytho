// Les paires de mots, rangées par catégorie. Une ligne = « mot|mot voisin ».
// Une bonne paire : les trois premiers indices qui viennent pour un mot vont aussi à l'autre.
// Être de la même famille ne suffit pas. « Zèbre|Tapir » (deux animaux) a fait arrêter une partie dès le premier tour.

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
Camembert|Brie
Lasagnes|Cannellonis
Pizza|Tarte flambée
Frites|Potatoes
Sushi|Maki
Couscous|Tajine
Confiture|Miel
Nutella|Beurre de cacahuète
Yaourt|Fromage blanc
Macaron|Meringue
Éclair|Religieuse
Glace|Sorbet
Soupe|Bouillon
Jambon|Bacon
Saucisson|Chorizo
Hamburger|Kebab
Omelette|Œuf au plat
Ratatouille|Moussaka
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
Tiramisu|Panna cotta
Popcorn|Chips
Purée|Gratin dauphinois
Steak|Escalope
Saumon|Truite
Olive|Cornichon
Ketchup|Sauce tomate
Brioche|Pain au lait
Clafoutis|Far breton
Cerise|Prune
Crevette|Langoustine
Rillettes|Pâté
Sirop|Jus de fruits
Spaghettis|Tagliatelles
Paella|Risotto`],
  animaux: ["Animaux", `
Chien|Chat
Loup|Renard
Cheval|Poney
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
Cigogne|Héron
Pingouin|Manchot
Requin|Orque
Dauphin|Baleine
Phoque|Otarie
Pieuvre|Calamar
Méduse|Oursin
Crabe|Homard
Grenouille|Crapaud
Lézard|Caméléon
Vipère|Couleuvre
Tortue|Escargot
Crocodile|Alligator
Hippopotame|Rhinocéros
Lion|Tigre
Guépard|Panthère
Autruche|Émeu
Âne|Mulet
Chameau|Dromadaire
Lama|Alpaga
Kangourou|Koala
Gorille|Chimpanzé
Grizzly|Ours polaire
Abeille|Guêpe
Papillon|Libellule
Moustique|Mouche
Fourmi|Termite
Hérisson|Porc-épic
Écureuil|Marmotte
Castor|Loutre
Sardine|Anchois
Cerf|Chevreuil
Araignée|Scorpion
Cigale|Criquet
Ver de terre|Limace
Puce|Tique
Thon|Espadon
Bison|Buffle
Moineau|Rouge-gorge`],
  maison: ["À la maison", `
Canapé|Fauteuil
Chaise|Tabouret
Lit|Hamac
Couette|Couverture
Oreiller|Coussin
Douche|Baignoire
Savon|Shampoing
Serviette|Peignoir
Brosse à dents|Dentifrice
Fenêtre|Baie vitrée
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
Bougie|Lanterne
Marteau|Tournevis
Vis|Clou
Échelle|Escabeau
Escalier|Ascenseur
Cave|Grenier
Balcon|Terrasse
Cheminée|Poêle à bois
Ventilateur|Climatisation
Réveil|Horloge
Télévision|Ordinateur
Télécommande|Manette de jeu
Cadenas|Serrure
Sonnette|Interphone
Poubelle|Corbeille
Armoire|Commode
Sèche-cheveux|Fer à lisser
Aiguille|Épingle
Tire-bouchon|Décapsuleur
Évier|Lavabo
Miroir|Vitre
Lampe|Lustre
Cafetière|Bouilloire
Étagère|Bibliothèque
Table basse|Table de chevet
Passoire|Tamis
Tondeuse|Taille-haie
Arrosoir|Tuyau d'arrosage
Perceuse|Visseuse
Véranda|Serre`],
  lieux: ["Lieux", `
Plage|Piscine
Mer|Océan
Montagne|Colline
Forêt|Jungle
Désert|Savane
Île|Presqu'île
Paris|Londres
Rome|Athènes
Espagne|Portugal
Belgique|Suisse
Canada|Alaska
Égypte|Mexique
Bretagne|Normandie
Corse|Sardaigne
Tour Eiffel|Arc de Triomphe
Versailles|Chambord
Hôtel|Camping
Restaurant|Cantine
Boulangerie|Pâtisserie
Supermarché|Marché
Cinéma|Théâtre
Musée|Galerie d'art
École|Université
Hôpital|Clinique
Gare|Aéroport
Métro|Tramway
Parking|Garage
Autoroute|Périphérique
Pont|Tunnel
Église|Cathédrale
Château|Manoir
Prison|Commissariat
Cimetière|Catacombes
Zoo|Aquarium
Parc d'attractions|Fête foraine
Casino|Hippodrome
Mairie|Préfecture
Ferme|Écurie
Moulin|Éolienne
Grotte|Mine
Boucherie|Charcuterie
Lac|Étang
Stade|Gymnase
Spa|Hammam
Pressing|Laverie
Colonie de vacances|Centre aéré
Falaise|Canyon
Crèche|Maternelle`],
  metiers: ["Métiers", `
Médecin|Infirmier
Dentiste|Orthodontiste
Chirurgien|Anesthésiste
Pharmacien|Chimiste
Vétérinaire|Toiletteur
Avocat|Juge
Policier|Gendarme
Pompier|Secouriste
Détective|Espion
Garde du corps|Vigile
Professeur|Éducateur
Directeur d'école|Surveillant
Boulanger|Pâtissier
Cuisinier|Serveur
Coiffeur|Barbier
Fleuriste|Jardinier
Facteur|Livreur
Chauffeur de taxi|Conducteur de bus
Pilote d'avion|Steward
Marin|Pêcheur
Maçon|Carreleur
Plombier|Électricien
Menuisier|Ébéniste
Mécanicien|Carrossier
Architecte|Décorateur
Peintre|Sculpteur
Photographe|Cameraman
Journaliste|Présentateur
Acteur|Humoriste
Chanteur|Musicien
Danseur|Patineur
Clown|Magicien
Banquier|Comptable
Vendeur|Caissier
Agriculteur|Vigneron
Bibliothécaire|Libraire
Archéologue|Historien
Maire|Député
Traducteur|Interprète
Horloger|Bijoutier
Couvreur|Ramoneur
Styliste|Couturier
Éboueur|Balayeur
Agent immobilier|Notaire
Astronaute|Astronome
Psychologue|Psychiatre
Arbitre|Entraîneur
Douanier|Contrôleur
Hôtesse d'accueil|Réceptionniste
DJ|Animateur radio`],
  loisirs: ["Sports et loisirs", `
Football|Rugby
Tennis|Badminton
Basket|Handball
Squash|Padel
Baby-foot|Flipper
Golf|Minigolf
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
Jardinage|Bricolage
Ping-pong|Volley
Trampoline|Château gonflable
Karting|Formule 1
Luge|Bobsleigh
Tarot|Bridge
Dominos|Mah-jong
Sudoku|Mots fléchés
Flûte|Clarinette
Saxophone|Trompette
Marathon|Triathlon
Accrobranche|Tyrolienne
Tango|Salsa`],
  culture: ["Culture et fiction", `
Gandalf|Dumbledore
Dark Vador|Voldemort
Batman|Zorro
Superman|Spider-Man
James Bond|OSS 117
Indiana Jones|Lara Croft
Astérix|Vercingétorix
Tintin|Spirou
Hulk|Shrek
Les Minions|Les Lapins Crétins
Mario|Sonic
Pikachu|Salamèche
Mickey|Jerry
Bugs Bunny|Roger Rabbit
La Bête|Quasimodo
Blanche-Neige|Cendrillon
La Belle au bois dormant|Raiponce
Peter Pan|Le Petit Prince
Buzz l'Éclair|Woody
Le Petit Chaperon rouge|Boucle d'or
Robin des Bois|Guillaume Tell
D'Artagnan|Cyrano de Bergerac
Vampire|Loup-garou
Fantôme|Zombie
Sorcière|Fée
Dragon|Phénix
Licorne|Pégase
Sirène|Triton
Zeus|Poséidon
Hercule|Achille
Christophe Colomb|Marco Polo
Napoléon|Jules César
Louis XIV|Louis XVI
Cléopâtre|Néfertiti
Jeanne d'Arc|Marianne
Molière|Shakespeare
Victor Hugo|Émile Zola
Mozart|Beethoven
Picasso|Dalí
La Joconde|La Vénus de Milo
Van Gogh|Monet
Star Wars|Star Trek
Harry Potter|Merlin
Sherlock Holmes|Hercule Poirot
Arsène Lupin|Fantômas
Aladdin|Ali Baba
Tarzan|Mowgli
Frankenstein|Dracula
Einstein|Newton
Marie Curie|Louis Pasteur
Gandhi|Nelson Mandela
Obélix|Gargantua`],
  nature: ["Nature et sciences", `
Soleil|Lune
Étoile|Planète
Mars|Jupiter
Comète|Astéroïde
Fusée|Navette spatiale
Pluie|Neige
Orage|Tempête
Éclair|Tonnerre
Brouillard|Nuage
Arc-en-ciel|Aurore boréale
Vent|Courant d'air
Tornade|Cyclone
Volcan|Geyser
Séisme|Tsunami
Rivière|Ruisseau
Cascade|Fontaine
Vague|Marée
Sable|Gravier
Rocher|Caillou
Diamant|Rubis
Or|Argent
Rose|Tulipe
Marguerite|Tournesol
Muguet|Jonquille
Chêne|Érable
Sapin|Cyprès
Cactus|Aloe vera
Herbe|Foin
Champignon|Truffe
Ortie|Ronce
Racine|Branche
Printemps|Automne
Aube|Crépuscule
Estomac|Intestin
Main|Pied
Genou|Coude
Squelette|Momie
Microscope|Télescope
Boussole|GPS
Drone|Avion télécommandé
Panneau solaire|Éolienne
Glacier|Iceberg
Avalanche|Éboulement
Grêle|Givre
Corail|Algue
Bambou|Roseau
Lavande|Thym
Palmier|Cocotier
Sourcil|Cil
Marais|Mare
Virus|Bactérie`],
  quotidien: ["Vie de tous les jours", `
Mariage|Fiançailles
Anniversaire|Baptême
Vacances|Week-end
Samedi|Dimanche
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
SMS|Message vocal
Mot de passe|Code secret
Selfie|Photo d'identité
Rumeur|Secret
Mensonge|Blague
Premier rendez-vous|Premier baiser
Rupture|Divorce
Belle-mère|Grand-mère
Voisin|Colocataire
Jumeau|Sosie
Déménagement|Travaux
Pique-nique|Barbecue
Apéro|Goûter
Gueule de bois|Mal de mer
Tatouage|Piercing
Moustache|Barbe
Perruque|Extensions
Coup de soleil|Bronzage
Insomnie|Décalage horaire
Hoquet|Éternuement
Crédit|Loyer
Ménage|Rangement
Vaisselle|Lessive
Carte bancaire|Chèque
Abonnement|Cotisation
Cicatrice|Bleu
Stage|Alternance
Examen|Concours
Autostop|Covoiturage
Héritage|Donation`],
  objets: ["Vêtements et objets", `
Pantalon|Short
Jupe|Robe
Chemise|T-shirt
Pull|Gilet
Manteau|Imperméable
Écharpe|Foulard
Cravate|Nœud papillon
Gants|Moufles
Chaussettes|Collants
Baskets|Crampons
Sandales|Tongs
Chapeau|Bonnet
Couronne|Diadème
Ceinture|Bretelles
Lunettes|Lentilles
Montre|Chronomètre
Collier|Boucles d'oreilles
Bague|Broche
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
Clavier|Machine à écrire
Téléphone|Talkie-walkie
Appareil photo|Caméra
Micro|Mégaphone
Écouteurs|Bouchons d'oreilles
Pile|Batterie
Briquet|Allumettes
Parfum|Déodorant
Rouge à lèvres|Vernis à ongles
Peigne|Brosse à cheveux
Corde|Ficelle
Ballon de baudruche|Bulle de savon
Casquette|Béret
Pyjama|Robe de chambre
Blouson|Veste
Sifflet|Klaxon
Lampe de poche|Lampe frontale
Boîte à outils|Trousse de secours
Loupe|Jumelles
Enveloppe|Timbre
Porte-clés|Badge
Canne|Béquille
Rasoir|Tondeuse à cheveux
Classeur|Pochette
Porte-monnaie|Tirelire`],
  fetes: ["Fêtes et traditions", `
Noël|Nouvel An
Épiphanie|Chandeleur
Halloween|Carnaval
Saint-Valentin|Fête des mères
Fête nationale|Fête de la musique
Bûche de Noël|Galette des rois
Sapin de Noël|Crèche
Guirlande|Boule de Noël
Cadeau|Colis
Chocolats de Pâques|Calendrier de l'avent
Poisson d'avril|Canular
Bouquet de mariée|Couronne de fleurs
Pétard|Feu d'artifice
Confettis|Serpentins
Chasse aux œufs|Chasse au trésor
Boum|Soirée pyjama
Discothèque|Concert
Fête foraine|Cirque
Grande roue|Montagnes russes
Manège|Autos tamponneuses
Pomme d'amour|Barbe à papa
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
Minuit|Midi
Foie gras|Saumon fumé
Carte de vœux|Carte postale
Valse|Slow
Baptême|Communion
Fête des pères|Fête des grands-mères
Marché de Noël|Vide-grenier
Karaoké|Blind test
Toussaint|Armistice
Bal masqué|Bal de promo`],
  monde: ["Autour du monde", `
Madrid|Barcelone
Marseille|Nice
Lyon|Bordeaux
Strasbourg|Lille
La Réunion|La Guadeloupe
Alsace|Lorraine
Moulin Rouge|Opéra Garnier
Notre-Dame de Paris|Sacré-Cœur
Louvre|Château de Versailles
Mont Blanc|Everest
Mont-Saint-Michel|Carcassonne
Seine|Loire
Statue de la Liberté|Christ Rédempteur
Colisée|Tour de Pise
Pyramides|Sphinx
Grande Muraille|Mur de Berlin
Pompéi|Acropole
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
Brésil|Argentine
Japon|Chine
Inde|Thaïlande
Maroc|Tunisie
Dubaï|Abou Dhabi
Australie|Nouvelle-Zélande
Islande|Groenland
Sahara|Vallée de la Mort
Pôle Nord|Pôle Sud
Toulouse|Montpellier
Pérou|Bolivie
Finlande|Danemark
Sénégal|Côte d'Ivoire
Vietnam|Cambodge
Madagascar|Île Maurice
Machu Picchu|Chichén Itzá
Big Ben|Tower Bridge
Berlin|Munich
Biarritz|Saint-Malo
Sicile|Crète`],
  ecrans: ["Écrans et musique", `
Netflix|Disney+
YouTube|Twitch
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
Kaamelott|Caméra Café
Game of Thrones|Le Seigneur des anneaux
Jurassic Park|King Kong
Taxi|Fast and Furious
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
Podcast|Radio
Titanic|Pearl Harbor
Avengers|Les Quatre Fantastiques
Les Simpson|South Park
Pac-Man|Tetris
Fortnite|Minecraft
Stromae|Orelsan
Céline Dion|Lara Fabian
Daft Punk|David Guetta
Plus belle la vie|Demain nous appartient
Columbo|Navarro`],
  enfants: ["Pour les petits", `
Chaton|Chiot
Vache|Taureau
Cochon|Sanglier
Coccinelle|Scarabée
Poussin|Caneton
Banane|Ananas
Petits pois|Haricots verts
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
Tracteur|Pelleteuse
Cabane|Tente
Bonhomme de neige|Épouvantail
Père Noël|Saint Nicolas
Petite souris|Lapin de Pâques
Roi|Prince
Pirate|Viking
Chevalier|Cow-boy
Monstre|Ogre
Déguisement|Maquillage
Récréation|Vacances
Maîtresse|Baby-sitter
Cartable|Trousse
Craie|Feutre
Docteur|Dentiste
Doigt|Orteil
Papa|Papi
Comptine|Berceuse
Marionnette|Peluche
Cerf-volant|Avion en papier
Princesse|Reine
Fusée|Soucoupe volante
Ballon|Balle
Compote|Purée
Puzzle|Mémory
Bottes de pluie|Parapluie
Crayon de couleur|Pinceau`],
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
