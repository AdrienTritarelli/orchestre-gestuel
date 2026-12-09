// TD 4bis : trier des formes avec la main
// À compléter en suivant les étapes de l'énoncé.
//
// Éléments de la page : demarrer, voirCamera, voirPoints, etat, video, calque,
//                       ips, duree, ecart, doigts, geste, score, message

import { SIMULATION, demarrerCameraSimulee, creerDetecteurSimule } from './simulation.js';
import { FilesetResolver, HandLandmarker } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs';
import { initialiserAudio, majInstrument } from './audio.js';

const video = document.getElementById('video');
const calque = document.getElementById('calque');
const ctx = calque.getContext('2d');
const W = calque.width, H = calque.height;          // 1280 x 720
const etat = document.getElementById('etat');

// Étape 1 : la caméra

let aspect = 16 / 9;

// récupérer flux de caméra
async function demarrerCamera() {

    if (SIMULATION) {
        await demarrerCameraSimulee(video);
    } else {
        // permet de demander l'autorisation pour la caméra au navigateur
        video.srcObject = await navigator.mediaDevices.getUserMedia({
            video: {
                width: 1280,
                height: 720
            },
            audio: false
        });

        await video.play();
    }

    // renvoie le rapport largeur/hauteur réel de la caméra après son démarrage
    return video.videoWidth / video.videoHeight;
}


// Étape 2 : le modèle MediaPipe


let detecteur;

async function chargerModele() {

    if (SIMULATION) {
        return creerDetecteurSimule();
    }

    const moteur = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm'
    );

    return await HandLandmarker.createFromOptions(moteur, {
        baseOptions: {
            modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU'
        },
        runningMode: 'VIDEO',
        numHands: 2
    });
}


// Étape 3 : la boucle et le dessin de la main

function versEcran(point) {
    return {
        x: (1 - point.x) * W,
        y: point.y * H
    };
}

const SEGMENTS = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
];


const mains = [
    {
        nom: 'Gauche',
        couleur: '#a855f7',
        pince: false,
        compteurFrame: 0,
        positionDerniereImage: null,
        positionAvantDerniereImage: null,
        positionVerticaleLissee: null,
        indiceNote: null,
        octave: 3
    },
    {
        nom: 'Droite',
        couleur: '#00ff88',
        pince: false,
        compteurFrame: 0,
        positionDerniereImage: null,
        positionAvantDerniereImage: null,
        positionVerticaleLissee: null,
        indiceNote: null,
        octave: 4
    }
];

let nbImages = 0;
let dernierTemps = performance.now();

function majFPS(temps) {

    nbImages++;

    const duree = temps - dernierTemps;

    if (duree >= 1000) {

        const fps = nbImages * 1000 / duree;

        document.getElementById('ips').textContent = fps.toFixed(1);

        nbImages = 0;
        dernierTemps = temps;
    }
}




function boucle(maintenant) {

    const debut = performance.now();
    // récupérer les points grâce au modele
    const res = detecteur.detectForVideo(video, maintenant);
    const dureeDetection = performance.now() - debut;

    document.getElementById('duree').textContent = dureeDetection.toFixed(1) + ' ms';

    ctx.clearRect(0, 0, W, H);

    // identifier les mains au tout début quand une main apparait à l'écran
    const mainsAssociees = associerMains(res.landmarks);

    const ecartsPouceIndex = [];
    const gestesDetectes = [];
    const notesDetectees = [];

    // pour chaque main, donc gauche et droite
    for (let i = 0; i < mains.length; i++) {

        const main = mains[i];
        const points = mainsAssociees[i];

        // Si cette main est absente
        if (points === null) {

            majInstrument(i, false);

            main.pince = false;
            main.compteurFrame = 0;

            main.positionDerniereImage = null;
            main.positionAvantDerniereImage = null;
            main.positionVerticaleLissee = null;
            main.indiceNote = null;

            ecartsPouceIndex.push(main.nom + ' : –');
            gestesDetectes.push(main.nom + ' : Absente');
            notesDetectees.push(main.nom + ' : –');

            continue;
        }

        // enregistrement position de la main
        const centre = centreMain(points);

        main.positionAvantDerniereImage = main.positionDerniereImage;

        main.positionDerniereImage = centre;

        // mesurer et reconnaître le pincement
        const mesures = mesurer(points);
        majPincement(main, mesures);

        // déterminer la note en fonction du centre de la main
        majNote(main, centre);

        majInstrument(i, main.pince, frequenceNote(main));

        // Dessiner la main
        const couleur = main.pince ? '#ff4444' : main.couleur;

        if (document.getElementById('voirPoints').checked) {

            dessinerMain(points, couleur);

            // afficher l'identité de la main
            const positionEcran = versEcran(centre);

            ctx.fillStyle = main.couleur;
            ctx.font = 'bold 22px Arial';

            ctx.fillText(main.nom, positionEcran.x + 15, positionEcran.y + 30);
        }

        // préparer les informations à afficher
        ecartsPouceIndex.push(main.nom + ' : ' + mesures.ecartPouceIndex.toFixed(2));

        gestesDetectes.push(main.nom + ' : ' + (main.pince ? 'Pincement' : 'Repos'));

        notesDetectees.push(main.nom + ' : ' + nomNote(main));
    }

    // afficher les informations
    document.getElementById('ecart').textContent = ecartsPouceIndex.join(' / ');

    document.getElementById('geste').textContent = gestesDetectes.join(' / ');

    document.getElementById('notes').textContent = notesDetectees.join(' / ');

    majFPS(maintenant);

    dessinerEchelle(mains[0], 20);
    dessinerEchelle(mains[1], W - 130);

    video.requestVideoFrameCallback(boucle);
}




function dessinerMain(points, couleur) {

    ctx.strokeStyle = couleur;
    ctx.lineWidth = 3;

    // dessiner les 21 articulations
    ctx.fillStyle = 'white';

    for (const p of points) {

        const position = versEcran(p);

        ctx.beginPath();
        ctx.arc(position.x, position.y, 4, 0, 2 * Math.PI);
        ctx.fill();
    }

    // dessiner les segments de la main
    for (const [i, j] of SEGMENTS) {

        // inversion à cause du mode miroir
        const a = versEcran(points[i]);
        const b = versEcran(points[j]);

        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
    }


}


// Étape 4 : mesurer la main

function dist(pointA, pointB) {
    return Math.hypot((pointA.x - pointB.x) * aspect, pointA.y - pointB.y);
}

function tailleMain(points) {
    return dist(points[0], points[9]); // point 0 ça correspond à base de la main et le 9 c'est le point juste en dessous du début du majeur
}

function mesurer(points) {

    const ecartPouceIndex = dist(points[4], points[8]) / tailleMain(points);

    const indexLoin = dist(points[8], points[0]) > dist(points[5], points[0]) * 1.15;

    return { ecartPouceIndex, indexLoin };
}

// Étape 5 : reconnaître le geste

const ENTREE_PINCE = 0.35;
const SORTIE_PINCE = 0.50;
const STABILITE = 3;

function estPince(mesures, pinceAvant) {

    const seuil = pinceAvant ? SORTIE_PINCE : ENTREE_PINCE;
    return mesures.indexLoin && mesures.ecartPouceIndex < seuil;
}

function majPincement(main, mesures) {

    const pincementDetecte = estPince(mesures, main.pince);

    if (pincementDetecte === main.pince) {
        main.compteurFrame = 0;
    } else {
        main.compteurFrame++;

        if (main.compteurFrame >= STABILITE) {
            main.pince = pincementDetecte;
            main.compteurFrame = 0;
        }
    }

    return main.pince;
}

// Étape 6 : le curseur

function centreMain(points) {

    return {
        x: (points[0].x + points[9].x) / 2,
        y: (points[0].y + points[9].y) / 2
    };
}

function distanceSuivi(main, centreDetecte) {
    const dernierePosition = main.positionDerniereImage;
    const anciennePosition = main.positionAvantDerniereImage;

    if (dernierePosition === null) {
        return Infinity;
    }

    if (anciennePosition === null) {
        return dist(dernierePosition, centreDetecte);
    }

    const positionEstimee = {
        x: dernierePosition.x + (dernierePosition.x - anciennePosition.x),
        y: dernierePosition.y + (dernierePosition.y - anciennePosition.y)
    };

    return dist(positionEstimee, centreDetecte);
}



function associerMains(landmarks) {

    // resultat : [points main gauche, points main droite]
    const mainsAssociees = [null, null];

    const centres = landmarks.map(points => centreMain(points));

    const gaucheConnue = mains[0].positionDerniereImage !== null;
    const droiteConnue = mains[1].positionDerniereImage !== null;

    // aucune main détectée
    if (landmarks.length === 0) {
        return mainsAssociees;
    }

    // une seule main détectée
    if (landmarks.length === 1) {

        let indiceMain;

        if (!gaucheConnue && !droiteConnue) {
            // coordonnées caméra : inversion à cause du miroir
            indiceMain = centres[0].x > 0.5 ? 0 : 1;
        } else {
            const distanceGauche = distanceSuivi(mains[0], centres[0]);
            const distanceDroite = distanceSuivi(mains[1], centres[0]);

            indiceMain = distanceGauche <= distanceDroite ? 0 : 1;
        }

        mainsAssociees[indiceMain] = landmarks[0];

        return mainsAssociees;
    }

    // deux mains détectées
    let indiceGauche;

    if (gaucheConnue && droiteConnue) {
        // Association : première à gauche, deuxième à droite
        const distanceA =
            distanceSuivi(mains[0], centres[0]) + distanceSuivi(mains[1], centres[1]);

        // Association inverse
        const distanceB =
            distanceSuivi(mains[0], centres[1]) + distanceSuivi(mains[1], centres[0]);

        indiceGauche = distanceA <= distanceB ? 0 : 1;
    } else if (gaucheConnue) {
        indiceGauche = distanceSuivi(mains[0], centres[0]) <= distanceSuivi(mains[0], centres[1]) ? 0 : 1;
    } else if (droiteConnue) {
        indiceGauche = distanceSuivi(mains[1], centres[0]) <= distanceSuivi(mains[1], centres[1]) ? 1 : 0;
    } else {
        // première apparition des deux mains
        indiceGauche = centres[0].x > centres[1].x ? 0 : 1;
    }

    mainsAssociees[0] = landmarks[indiceGauche];
    mainsAssociees[1] = landmarks[1 - indiceGauche];

    return mainsAssociees;
}


// Étape 7 : attraper, déplacer, déposer

const GAMME = [
    { nom: 'Do', freq: 261.63 },
    { nom: 'Ré', freq: 293.66 },
    { nom: 'Mi', freq: 329.63 },
    { nom: 'Fa', freq: 349.23 },
    { nom: 'Sol', freq: 392.00 },
    { nom: 'La', freq: 440.00 },
    { nom: 'Si', freq: 493.88 },
    { nom: 'Do', freq: 523.25 }
];

const ALPHA_HAUTEUR = 0.5;
const MARGE_NOTE = 0.15;

const LIMITE_HAUTE = 0.15;
const LIMITE_BASSE = 0.85;


function majNote(main, centre) {

    if (main.positionVerticaleLissee === null) {
        main.positionVerticaleLissee = centre.y;
    } else {
        main.positionVerticaleLissee += ALPHA_HAUTEUR * (centre.y - main.positionVerticaleLissee);
    }

    // convertir la hauteur en position dans la gamme
    const hauteur = (LIMITE_BASSE - main.positionVerticaleLissee) / (LIMITE_BASSE - LIMITE_HAUTE);

    const positionDansGamme = Math.max(0, Math.min(GAMME.length, hauteur * GAMME.length));

    const indiceNoteDetectee = Math.min(GAMME.length - 1, Math.floor(positionDansGamme));

    // première note de la main
    if (main.indiceNote === null) {

        main.indiceNote = indiceNoteDetectee;

    } else if (positionDansGamme >= main.indiceNote + 1 + MARGE_NOTE || positionDansGamme < main.indiceNote - MARGE_NOTE) {
        // changer uniquement si on dépasse la marge
        main.indiceNote = indiceNoteDetectee;
    }
}

function nomNote(main) {
    const note = GAMME[main.indiceNote];
    const octave = main.indiceNote === GAMME.length - 1 ? main.octave + 1 : main.octave;

    return note.nom + octave;
}

function frequenceNote(main) {
    const note = GAMME[main.indiceNote];
    return note.freq * Math.pow(2, main.octave - 4);
}

// affiche les règles des notes sur les cotés, sur le canva
function dessinerEchelle(main, x) {
    const largeur = 110;
    const hauteurBande = (LIMITE_BASSE - LIMITE_HAUTE) * H / GAMME.length;


    for (let i = 0; i < GAMME.length; i++) {
        const y = LIMITE_HAUTE * H + (GAMME.length - 1 - i) * hauteurBande;

        if (main.indiceNote === i) {
            ctx.fillStyle = main.pince ? main.couleur : '#777';
        } else {
            ctx.fillStyle = '#333';
        }

        ctx.fillRect(x, y, largeur, hauteurBande);

        ctx.strokeStyle = main.couleur;
        ctx.strokeRect(x, y, largeur, hauteurBande);

        const octave = i === GAMME.length - 1 ? main.octave + 1 : main.octave;

        ctx.fillStyle = 'white';
        ctx.fillText(GAMME[i].nom + octave, x + 10, y + hauteurBande / 2 + 7);
    }

    ctx.fillStyle = main.couleur;
    ctx.fillText(main.nom, x, LIMITE_HAUTE * H - 15);

    ctx.fillText(main.pince ? 'Joue' : 'Repos', x, LIMITE_BASSE * H + 30);
}




// liaison du bouton demarrer avec la fonction de démarrage de la caméra
const boutonDemarrer = document.getElementById('demarrer');

boutonDemarrer.addEventListener('click', async () => {

    boutonDemarrer.disabled = true;

    try {
        await initialiserAudio();   

        detecteur = await chargerModele();
        console.log("modele charger");

        aspect = await demarrerCamera();

        etat.textContent = 'Caméra active';

        video.requestVideoFrameCallback(boucle);

        console.log('Aspect :', aspect);
        console.log('Résolution :', video.videoWidth, video.videoHeight);
        console.log('Détecteur :', detecteur);


    } catch (err) {
        etat.textContent = 'Erreur : ' + err.message;
        boutonDemarrer.disabled = false;
    }
});