// Guide client 2.0 et règles métier vérifiées dans Laravel.
export const documents = [
  {
    "id": "buy",
    "title": "Demande d'achat",
    "keywords": "besoin achat interne",
    "text": "1. Aller dans Achats fournisseurs.\n2. Basculer sur les demandes si nécessaire.\n3. Cliquer sur Nouvelle demande.\n4. Ajouter l'objet, l'urgence, les produits et quantités.\n5. Soumettre la demande.\n6. Le responsable approuve ou rejette.\n7. Convertir en bon de commande si approuvée.",
    "line": 718
  },
  {
    "id": "order",
    "title": "Bon de commande fournisseur",
    "keywords": "approuver commande achat",
    "text": "1. Cliquer sur Bon de commande.\n2. Choisir le fournisseur.\n3. Ajouter les produits et quantités.\n4. Vérifier prix, TVA, remise, date de livraison.\n5. Enregistrer.\n6. Soumettre.\n7. Faire approuver.\n\nUne réception ne doit être possible que si la commande est approuvée.",
    "line": 728
  },
  {
    "id": "receive",
    "title": "Réception fournisseur",
    "keywords": "réceptionner commande reçue fournisseur",
    "text": "1. Ouvrir la commande approuvée.\n2. Cliquer sur Réception.\n3. Choisir l'entrepôt et l'emplacement.\n4. Saisir le numéro BL fournisseur.\n5. Saisir les quantités réellement reçues.\n6. Indiquer le contrôle qualité.\n7. Enregistrer la réception.\n\nLa réception alimente le stock des produits stockables.",
    "line": 740
  },
  {
    "id": "bill",
    "title": "Facture fournisseur",
    "keywords": "saisir fournisseur échéance",
    "text": "Apres réception, générer ou saisir la facture fournisseur:\n\n- référence de facture fournisseur;\n- date facture;\n- date échéance;\n- montant HT, TVA, total TTC;\n- lien avec la commande si applicable.",
    "line": 752
  },
  {
    "id": "return",
    "title": "Retours et avoirs fournisseurs",
    "keywords": "retour marchandise abîmée incorrecte",
    "text": "Utilisez un retour quand la marchandise recue est abimee, incorrecte ou en trop. Si une facture fournisseur existe, un avoir fournisseur peut être génère.",
    "line": 762
  },
  {
    "id": "rate",
    "title": "Evaluation fournisseur",
    "keywords": "noter qualité fournisseur",
    "text": "Après réception complète, notez le fournisseur sur:\n\n- qualité;\n- delai;\n- prix;\n- service.\n\nCette evaluation aide a choisir les fournisseurs fiables.",
    "line": 766
  },
  {
    "id": "debt",
    "title": "Pilotage dettes",
    "keywords": "tableau dettes fournisseurs",
    "text": "L'onglet Pilotage dettes se trouve dans Règlements fournisseurs. Il permet de voir:\n\n- dette totale;\n- factures en retard;\n- factures a 7 jours;\n- factures bloquees;\n- factures bon a payer;\n- top fournisseurs;\n- derniers règlements.",
    "line": 779
  },
  {
    "id": "check",
    "title": "Contrôler une facture fournisseur",
    "keywords": "contrôle litigieuse paiement bloquée",
    "text": "Avant paiement, une facture peut être:\n\n- A contrôler;\n- Bon a payer;\n- Bloquée.\n\nCe contrôle évite de payer une facture litigieuse ou incomplète.",
    "line": 791
  },
  {
    "id": "settle",
    "title": "Régler un fournisseur",
    "keywords": "payer fournisseur règlement",
    "text": "1. Aller dans Règlements fournisseurs.\n2. Ouvrir l'onglet Factures.\n3. Filtrer les factures impayees ou bon a payer.\n4. Cliquer sur Payer.\n5. Choisir le fournisseur, la date, le mode et le montant.\n6. Affecter le paiement aux factures.\n7. Enregistrer.\n8. Valider le règlement si le processus le demande.",
    "line": 801
  },
  {
    "id": "account",
    "title": "Situation fournisseur",
    "keywords": "situation fournisseur résumé",
    "text": "La situation fournisseur resume:\n\n- total facture;\n- total paye;\n- reste du;\n- retard;\n- factures impayees;\n- règlements recents.",
    "line": 812
  },
  {
    "id": "cash",
    "title": "Trésorerie",
    "keywords": "trésorerie comptes",
    "text": "La trésorerie suit les comptes:\n\n- caisse principale;\n- banque principale;\n- Wave;\n- Orange Money;\n- autres comptes.\n\nChaque compte peut avoir un solde, un type, un statut actif et un rapprochement.",
    "line": 825
  },
  {
    "id": "ledger",
    "title": "Grand livre et balance",
    "keywords": "balance comptable",
    "text": "- Grand livre: detail des mouvements par compte.\n- Balance: synthese des debits, credits et soldes.",
    "line": 856
  },
  {
    "id": "leave",
    "title": "Gérer les congés",
    "keywords": "congé absence employé",
    "text": "1. Ouvrir Temps & absences.\n2. Créer une demande de conge.\n3. Joindre un justificatif si nécessaire.\n4. Le responsable valide ou refuse.\n5. Le planning se met a jour.",
    "line": 992
  },
  {
    "id": "attendance",
    "title": "Suivre présences et horaires",
    "keywords": "présence horaire pointage",
    "text": "Les présences permettent de suivre les pointages et les absences. Les horaires RH definissent les plages attendues.",
    "line": 1000
  },
  {
    "id": "access",
    "title": "Droits insuffisants",
    "keywords": "permission accès refusé",
    "text": "Vérifier:\n\n- role de l'utilisateur;\n- permissions du role;\n- modules autorises par la licence;\n- statut actif du compte.",
    "line": 1290
  },
  {
    "id": "client",
    "title": "Créer un client",
    "keywords": "nouveau tiers ajouter client",
    "text": "1. Aller dans Ventes > Clients.\n2. Cliquer sur Nouveau client.\n3. Renseigner le nom ou la raison sociale.\n4. Ajouter téléphone, email, adresse et informations fiscales.\n5. Renseigner le commercial responsable si besoin.\n6. Completer les notes internes si nécessaire.\n7. Enregistrer.",
    "line": 237
  },
  {
    "id": "service",
    "title": "Créer un service",
    "keywords": "prestation non stockable sans stock",
    "text": "1. Aller dans Produits.\n2. Cliquer sur Nouveau produit.\n3. Choisir le type Service.\n4. Renseigner désignation, prix et description.\n5. Ne pas activer la gestion de stock.\n6. Enregistrer.\n\nUn service vendu en caisse ou en facture ne doit pas déclencher une erreur de stock insuffisant.",
    "line": 336
  },
  {
    "id": "pack",
    "title": "Créer un pack de vente",
    "keywords": "composer lot composants",
    "text": "1. Créer d'abord les produits composants: ordinateur, cle USB, souris, sacoche, licence, etc.\n2. Aller dans Produits puis Nouveau produit.\n3. Choisir le type Pack de vente.\n4. Renseigner le nom du pack, exemple Pack Démarrage.\n5. Renseigner le prix de vente du pack.\n6. Ajouter chaque composant avec sa quantité par pack.\n7. Enregistrer.\n\nLors de la vente d'un pack, Saytu contrôle les composants et deduit chacun du stock. Si un composant manque, l'application doit signaler clairement quel produit est insuffisant.",
    "line": 347
  },
  {
    "id": "tva",
    "title": "TVA : choisir un taux",
    "keywords": "taux nul exonéré zéro pourcent",
    "text": "Dans les formulaires de produits, devis et factures, choisissez 0 % ou 18 % dans la liste TVA. Le taux proposé par défaut est 18 %. Si aucune TVA ne doit être appliquée à la ligne, choisissez explicitement 0 % ; ne laissez pas le champ vide. Vérifiez le taux adapté à votre opération avant de valider.",
    "line": 359
  },
  {
    "id": "entree",
    "title": "Entrée de stock",
    "keywords": "réceptionner marchandise entrée stock",
    "text": "Utilisez une entrée de stock quand un produit arrive sans passer par une réception fournisseur ou pour initialiser le stock.\n\n1. Aller dans Stock > Stock ou Stock > Mouvements.\n2. Choisir Entrée.\n3. Sélectionner produit, entrepôt, emplacement.\n4. Saisir la quantité.\n5. Ajouter une justification.\n6. Enregistrer.",
    "line": 391
  },
  {
    "id": "sortie",
    "title": "Sortie de stock",
    "keywords": "retirer article perte casse",
    "text": "La sortie sert aux pertes, consommations internes, corrections ou sorties hors vente.\n\n1. Choisir Sortie.\n2. Sélectionner le produit et l'emplacement.\n3. Saisir la quantité.\n4. Ajouter un motif clair.\n5. Enregistrer ou soumettre a validation si sensible.",
    "line": 402
  },
  {
    "id": "transfer",
    "title": "Transfert",
    "keywords": "déplacer articles dépôt entrepôt",
    "text": "Le transfert deplace un stock entre deux entrepôts ou emplacements:\n\n1. Choisir Transfert.\n2. Indiquer l'origine.\n3. Indiquer la destination.\n4. Saisir les quantités.\n5. Enregistrer.\n6. Confirmer la réception si le flux le demande.",
    "line": 412
  },
  {
    "id": "inventory",
    "title": "Inventaire",
    "keywords": "comptage écart quantité réelle",
    "text": "L'inventaire sert a comparer le stock théorique avec le stock compte réellement.\n\n1. Ouvrir Stock > Inventaire.\n2. Rechercher ou filtrer les produits.\n3. Saisir la quantité comptee réellement.\n4. Ajouter une justification.\n5. Valider ligne par ligne ou valider l'inventaire.",
    "line": 448
  },
  {
    "id": "reorder",
    "title": "Réapprovisionnement intelligent",
    "keywords": "réassort quantité commander préconisée",
    "text": "Cet onglet aide a decider quoi commander:\n\n- quantité conseillée;\n- urgence;\n- fournisseur potentiel;\n- budget estimé.",
    "line": 466
  },
  {
    "id": "reserve",
    "title": "Reservations",
    "keywords": "bloquer réserver disponibilité marchandise",
    "text": "Les reservations permettent de bloquer du stock pour un devis, une commande ou une vente prevue. Cela evite de vendre deux fois la meme disponibilite.",
    "line": 475
  },
  {
    "id": "quote",
    "title": "Créer un devis",
    "keywords": "nouveau devis établir offre",
    "text": "1. Aller dans Ventes > Devis.\n2. Cliquer sur Nouveau devis.\n3. Sélectionner le client ou en créer un.\n4. Saisir la date, la validité, l'objet et les conditions.\n5. Ajouter les lignes: produits, services ou packs.\n6. Vérifier quantités, prix, remises et TVA.\n7. Enregistrer.\n8. Ouvrir le PDF pour contrôle.\n9. Envoyer au client si tout est correct.",
    "line": 518
  },
  {
    "id": "convert",
    "title": "Conversion depuis devis",
    "keywords": "transformer convertir devis accepté facture",
    "text": "Si le client accepte un devis:\n\n1. Ouvrir la fiche devis.\n2. Cliquer sur Accepter si nécessaire.\n3. Cliquer sur Convertir en facture.\n4. Vérifier la facture créée.\n5. Valider puis encaisser.",
    "line": 573
  },
  {
    "id": "invoice",
    "title": "Créer une facture",
    "keywords": "nouvelle facture facturation client",
    "text": "1. Aller dans Ventes > Factures.\n2. Cliquer sur Nouvelle facture.\n3. Choisir le client.\n4. Ajouter les lignes: produits, services ou packs.\n5. Vérifier total HT, TVA, remise, total TTC.\n6. Enregistrer en brouillon.\n7. Valider quand la facture est correcte.\n8. Générér le PDF.\n9. Envoyer ou remettre au client.",
    "line": 557
  },
  {
    "id": "pay",
    "title": "Encaisser une facture",
    "keywords": "règlement paiement facture reçu",
    "text": "1. Ouvrir la facture.\n2. Aller dans l'onglet Paiements.\n3. Saisir le montant encaisse.\n4. Choisir le mode de paiement.\n5. Ajouter référence, date et note si besoin.\n6. Enregistrer paiement.\n7. Télécharger le reçu PDF si nécessaire.",
    "line": 583
  },
  {
    "id": "credit",
    "title": "Avoirs et annulations",
    "keywords": "rectifier corriger annuler facture payée avoir",
    "text": "Utilisez un avoir quand une facture payée doit être corrigée. Utilisez l'annulation uniquement pour une facture non payée et avec motif obligatoire. Une annulation de facture doit remettre le stock sorti lorsque c'est applicable et garder une trace.",
    "line": 593
  },
  {
    "id": "follow",
    "title": "Relance client",
    "keywords": "relancer impayé recouvrement rappel",
    "text": "Pour une relance efficace:\n\n1. Ouvrir la facture ou le recouvrement.\n2. Vérifier le montant restant du.\n3. Vérifier le contact email ou téléphone.\n4. Envoyer une relance depuis Saytu ou ouvrir dans Outlook.\n5. Noter l'action dans le suivi.",
    "line": 627
  },
  {
    "id": "posopen",
    "title": "Ouvrir la caisse",
    "keywords": "fond ouverture caisse",
    "text": "1. Aller dans Caisse.\n2. Saisir le solde d'ouverture.\n3. Ajouter une note si nécessaire.\n4. Cliquer sur Ouvrir la caisse.\n\nLe caissier peut ensuite vendre tant que la caisse est ouverte.",
    "line": 639
  },
  {
    "id": "split",
    "title": "Paiement fractionné",
    "keywords": "paiement plusieurs moyens deux moyens mixte partager espèces wave comptoir",
    "text": "Utilisez le paiement fractionné quand le client paie avec plusieurs moyens. Exemple: une partie en espèces et une partie par Wave.",
    "line": 684
  },
  {
    "id": "close",
    "title": "Clôturer la caisse",
    "keywords": "fermer fin journée écart caisse",
    "text": "1. Ouvrir l'onglet Clôture.\n2. Saisir le montant réel compte.\n3. Vérifier les ventes, entrees, sorties et ecarts.\n4. Ajouter une note si ecart.\n5. Valider la clôture.",
    "line": 693
  },
  {
    "id": "dashboard",
    "title": "Lire le tableau de bord",
    "keywords": "différence chiffre affaires encaissements CA",
    "text": "Les cartes distinguent Chiffre d'affaires, Encaissements, Reste à encaisser et Factures impayées. Consultez la période indiquée sous chaque montant : les indicateurs ne couvrent pas nécessairement la même période. Les encaissements du mois peuvent concerner des factures antérieures et différer du chiffre d'affaires du mois.\n\nLes comptes de trésorerie détaillent les disponibilités par banque, caisse ou portefeuille mobile. Les couleurs et icônes facilitent le repérage ; les libellés et les périodes restent la référence pour interpréter les chiffres.",
    "line": 883
  },
  {
    "id": "agenda",
    "title": "Agenda",
    "keywords": "planifier rendez vous intervention",
    "text": "L'agenda sert a planifier:\n\n- rendez-vous client;\n- relances;\n- interventions;\n- taches internes;\n- evenements commerciaux.",
    "line": 889
  },
  {
    "id": "revenue",
    "title": "CA global, boutique et facturation",
    "keywords": "",
    "text": "Le CA global additionne les ventes TTC en boutique et hors comptoir. Le CA boutique correspond aux ventes au comptoir. Le CA facturation couvre les autres ventes. Comparez la même période et le même périmètre. Le détail boutique dépend du droit d’accès à la caisse."
  },
  {
    "id": "unpaid",
    "title": "Impayés et retards",
    "keywords": "",
    "text": "Le tableau de bord retient les factures standard hors comptoir dont le reste à payer dépasse 0,01. Les avoirs, brouillons et factures annulées sont exclus. Une facture impayée est en retard si son échéance est antérieure à la date du jour."
  },
  {
    "id": "alerts",
    "title": "Alertes de stock et services",
    "keywords": "",
    "text": "Seuls les produits actifs de type produit avec gestion du stock activée entrent dans ces alertes. Une prestation de service en est exclue. Vérifiez le type de la fiche et son paramétrage."
  },
  {
    "id": "coverage",
    "title": "Délai estimé de rupture",
    "keywords": "",
    "text": "La couverture estimé combien de jours dure le stock disponible, après déduction des réservations, au rythme moyen des sorties. Elle vaut zéro si le disponible est nul ou négatif. Sans sorties sur la période et avec du stock, le délai reste indéterminé."
  },
  {
    "id": "quantity",
    "title": "Quantité à commander",
    "keywords": "",
    "text": "La cible est la plus élevée entre le seuil augmenté du stock de sécurité et trente jours de sorties estimées. SAYTU déduit le stock disponible, arrondit la différence au supérieur et recommande au minimum zéro unité."
  }
]
