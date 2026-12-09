# Orchestre gestuel

**Binôme :** Adrien Tritarelli et Nicolas Claude
## Lancer l'application

Ouvrir le dossier avec VS Code et lancer le  html avec Live Server et ensuite plus qu'à ouvrir sur localhost dans Chrome

## Jouer

Commencer avec les deux mains de leur côté habituel. Pincer le pouce et l'index pour jouer, monter ou descendre la main pour changer de note, relâcher pour arrêter. Un poing fermé ou une main absente ne fait pas de son. Les deux mains peuvent jouer en même temps. Les échelles latérales affichent la note et l'état de chaque instrument.

## Choix techniques

- Distance 2D corrigée par le rapport largeur/hauteur puis normalisée par la distance poignet–base du majeur (0–9). Pincement avec seuils 0,35 à l'entrée et 0,50 à la sortie, vérification de l'index (facteur 1,15) et confirmation sur trois images consécutives comme expliqué dans le TP media pipe avant le projet.
- Identification : attribution initiale selon le côté affiché, puis association qui minimise la somme des distances aux positions estimées. La position estimée utilise les deux dernières positions du centre de la paume. Une perte de détection réinitialise la main concernée ; une occultation complète ou un croisement très serré peut rendre l'identité ambiguë.
- Hauteur : milieu des points 0 et 9, lissage exponentiel avec alpha = 0,5 (comme dans le TP précédent)
- Gamme de do majeur, Do3-Do4 pour la basse (carré), Do4–Do5 pour la mélodie (dents de requin).
- Web Audio API : un oscillateur permanent et un gain par instrument, un gain général de 0,3. Le gain revient à zéro quand la main relâche ou disparaît.
