# Orchestre gestuel

Projet réalisé en binôme (Adrien Tritarelli et Nicolas Claude) dans le cadre du module Multimédia de 3e année de BUT Informatique à l'IUT Nancy-Charlemagne.

## Présentation

L'objectif de ce projet est de transformer la webcam en instrument de musique interactif directement dans le navigateur. En utilisant la détection des mains de Google MediaPipe et la Web Audio API, l'application permet de jouer deux instruments simultanément (une basse et une mélodie) uniquement avec les mouvements des deux mains.

## Comment utiliser l'application

1. Ouvrir le dossier du projet dans VS Code.
2. Lancer `index.html` avec une extension de serveur local (par exemple Live Server) puis ouvrir l'adresse locale dans Chrome.
3. Autoriser l'accès à la webcam.

## Fonctionnement et gestes

- **Jouer une note** : pincer le pouce et l'index pour déclencher le son.
- **Changer de hauteur** : monter ou descendre la main pour parcourir la gamme de Do majeur (Do3 à Do4 pour la basse, Do4 à Do5 pour la mélodie).
- **Arrêter le son** : relâcher le pincement, fermer le poing ou sortir la main du champ de la caméra.
- **Jeu à deux mains** : chaque main contrôle un instrument distinct et les deux peuvent jouer en même temps. Des repères visuels sur les côtés affichent la note active et l'état de chaque instrument.

## Principes mis en place

- **Détection des gestes (MediaPipe)** : suivi des points clés de chaque main avec normalisation de la distance pouce-index et double seuil pour éviter les déclenchements involontaires.
- **Suivi des deux mains** : suivi de la position de chaque paume entre deux images afin de conserver l'attribution de chaque main à son instrument, et lissage de la hauteur pour stabiliser les notes.
- **Synthèse sonore (Web Audio API)** : génération du son en temps réel dans le navigateur avec deux formes d'onde distinctes (onde carrée pour la basse, dents de scie pour la mélodie) et coupure propre du volume dès qu'une main relâche.
